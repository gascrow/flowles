import type { ProcessElement, ProcessFlow, SOPProcessExtraction } from '../types/process';
import { traceProcess } from '../ai/trace';

/**
 * Process quality check on the process data, following the bpmn.id rule catalog
 * (https://bpmn.id/rules) and its modelling conventions (common mistakes, gateway naming, pool/lane).
 *
 * Every finding says who can fix it:
 * - `auto`: the deterministic normalizer fixes it when the XML is generated,
 * - `ai`: needs understanding of the SOP, so it goes back to the LLM (self-repair loop),
 * - `user`: only the process owner knows (e.g. a real deadline).
 *
 * Messages are plain Indonesian for non-technical users; `hint` says what to do.
 */

export type QualitySeverity = 'error' | 'warning' | 'info';
export type QualityFixer = 'auto' | 'ai' | 'user';

export interface QualityIssue {
  /** bpmn.id rule id (slug), or a convention id for naming rules. */
  rule: string;
  severity: QualitySeverity;
  message: string;
  hint: string;
  elementId?: string;
  fixableBy: QualityFixer;
  docUrl: string;
  /** For SOP traceability findings: the full SOP sentence. */
  sentence?: string;
}

export interface QualityReport {
  score: number;
  /** SOP coverage: step sentences of the SOP that have at least one element in the diagram. */
  coverage?: { steps: number; covered: number; percent: number };
  errors: number;
  warnings: number;
  infos: number;
  issues: QualityIssue[];
}

const RULES_URL = 'https://bpmn.id/rules';
const MISTAKES_URL = 'https://bpmn.id/docs/referensi/kesalahan-umum-bpmn';
const GATEWAY_NAMING_URL = 'https://bpmn.id/docs/referensi/notasi/gateway/penamaan-dan-aturan';
const LANE_URL = 'https://bpmn.id/docs/referensi/notasi/pool-lane';

const ruleUrl = (slug: string) => `${RULES_URL}/${slug}`;

const TASK_TYPES = new Set(['userTask', 'serviceTask', 'manualTask']);
const GATEWAYS = new Set(['exclusiveGateway', 'parallelGateway']);

/** Base verbs common in Indonesian SOPs (imperative form, as bpmn.id writes task names). */
const VERBS = new Set(
  (
    'ajukan isi lengkapi unggah upload kirim terima periksa cek verifikasi validasi review tinjau evaluasi analisis nilai ' +
    'setujui tolak putuskan tetapkan tanda tangani paraf sahkan terbitkan cetak buat susun siapkan rancang hitung bayar ' +
    'transfer catat input rekam simpan arsipkan perbarui update ubah hapus kelola distribusikan serahkan sampaikan ' +
    'informasikan beritahu notifikasi konfirmasi koordinasikan jadwalkan survei ukur uji inspeksi kembalikan revisi ' +
    'perbaiki proses lakukan laksanakan buka tutup daftarkan registrasi cari pilih tentukan minta ajukan laporkan ' +
    'publikasikan umumkan teruskan disposisikan agendakan scan pindai salin gandakan ambil antar kirimkan hubungi ' +
    'wawancarai klarifikasi rekap rekapitulasi monitor pantau audit approve submit beri berikan tanggapi balas jawab tunjuk tugaskan alokasikan salurkan kirimkan input-kan siapkan lengkapi tindaklanjuti tindak lanjuti orientasi perkenalkan tutup tagih lunasi sesuaikan negosiasikan nego susun tetapkan pasang perbaiki ganti'
  ).split(/\s+/)
);

/** Active prefix forms: memeriksa, mengirim, menyetujui, menerbitkan, berkoordinasi. */
const ACTIVE_PREFIX = /^(me(m|n|ng|ny)?[a-z]{3,}|ber[a-z]{3,})$/;
/** Passive form used for events: diterima, disetujui, diterbitkan. */
const PASSIVE = /^di[a-z]{3,}$/;
const EVENT_STATE_WORDS = new Set(['selesai', 'terbit', 'tercatat', 'terkirim', 'terlampaui', 'habis', 'lengkap', 'gagal', 'batal', 'berakhir', 'masuk', 'tiba', 'muncul', 'dimulai', 'tersedia', 'kedaluwarsa', 'lunas']);

const GENERIC_EVENT_NAMES = /^(mulai|start|selesai|end|akhir|proses selesai|proses dimulai|finish|done|stop)$/i;
const GENERIC_GATEWAY_NAMES = /^(gateway\s*\d*|exclusive gateway|parallel gateway|keputusan|kondisi|cek status|cek|decision|xor|pilihan|keputusan diambil\?)$/i;
const PLACEHOLDER_LABEL = /^(opsi\s*\d+|option\s*\d+|cabang\s*\d+|jalur\s*\d+|ya\/tidak|kondisi\s*\d*)$/i;
const GENERIC_ACTORS = /^(semua( departemen| bagian| pihak)?|tim\s*\d+|aplikasi|pelaksana( proses)?|user|pengguna|pihak terkait|lainnya|-)$/i;

const firstWord = (name: string) => (name.trim().split(/\s+/)[0] || '').toLowerCase().replace(/[^a-z]/g, '');

export function analyzeProcess(data: SOPProcessExtraction): QualityReport {
  const issues: QualityIssue[] = [];
  const { elements, flows } = data;
  const byId = new Map(elements.map((e) => [e.id, e]));
  const outOf = (id: string) => flows.filter((f) => f.sourceRef === id);
  const into = (id: string) => flows.filter((f) => f.targetRef === id);
  const label = (el: ProcessElement) => (el.name && el.name.trim()) || el.id;
  const add = (i: QualityIssue) => issues.push(i);

  const starts = elements.filter((e) => e.type === 'startEvent');
  const ends = elements.filter((e) => e.type === 'endEvent');

  // --- Start and end -------------------------------------------------------------------------
  if (starts.length === 0) {
    add({
      rule: 'start-event-required',
      severity: 'error',
      message: 'Proses belum punya titik mulai (Start Event).',
      hint: 'Tambahkan Start Event yang menyebut pemicunya, misalnya "Permohonan Diterima".',
      fixableBy: 'ai',
      docUrl: ruleUrl('start-event-required'),
    });
  }
  if (starts.length > 1) {
    add({
      rule: 'single-blank-start-event',
      severity: 'error',
      message: `Ada ${starts.length} Start Event. Satu proses hanya boleh punya satu titik mulai.`,
      hint: 'Gabungkan pemicu menjadi satu Start Event, atau pisahkan menjadi proses berbeda.',
      fixableBy: 'ai',
      docUrl: ruleUrl('single-blank-start-event'),
    });
  }
  if (ends.length === 0) {
    add({
      rule: 'end-event-required',
      severity: 'error',
      message: 'Proses belum punya titik akhir (End Event).',
      hint: 'Tambahkan End Event yang menyebut hasilnya, misalnya "Izin Diterbitkan".',
      fixableBy: 'ai',
      docUrl: ruleUrl('end-event-required'),
    });
  }

  // --- Connectivity ---------------------------------------------------------------------------
  for (const el of elements) {
    const inc = into(el.id);
    const out = outOf(el.id);
    if (el.type === 'startEvent' && inc.length > 0) {
      add({
        rule: 'start-event-no-incoming',
        severity: 'error',
        message: `Start Event "${label(el)}" menerima alur masuk. Titik mulai tidak boleh didatangi alur lain.`,
        hint: 'Arahkan alur tersebut ke langkah pertama setelah Start Event.',
        elementId: el.id,
        fixableBy: 'ai',
        docUrl: ruleUrl('start-event-no-incoming'),
      });
    }
    if (el.type === 'endEvent' && out.length > 0) {
      add({
        rule: 'end-event-no-outgoing',
        severity: 'error',
        message: `End Event "${label(el)}" punya alur keluar. Titik akhir harus benar-benar mengakhiri proses.`,
        hint: 'Ganti End Event dengan task, atau hapus alur keluarnya.',
        elementId: el.id,
        fixableBy: 'ai',
        docUrl: ruleUrl('end-event-no-outgoing'),
      });
    }
    if (el.type === 'boundaryTimerEvent') {
      const host = byId.get(el.attachedToRef || '');
      if (!host || !TASK_TYPES.has(host.type)) {
        add({
          rule: 'boundary-event-valid-attachment',
          severity: 'error',
          message: `Timer batas waktu "${label(el)}" tidak menempel pada task.`,
          hint: 'Tempelkan timer pada task yang punya batas waktu (SLA).',
          elementId: el.id,
          fixableBy: 'ai',
          docUrl: ruleUrl('boundary-event-valid-attachment'),
        });
      }
      if (out.length === 0) {
        add({
          rule: 'boundary-event-has-outgoing',
          severity: 'error',
          message: `Timer batas waktu "${label(el)}" tidak punya langkah penanganan.`,
          hint: 'Tambahkan langkah eskalasi setelah timer, misalnya "Kirim Pengingat ke Atasan".',
          elementId: el.id,
          fixableBy: 'ai',
          docUrl: ruleUrl('boundary-event-has-outgoing'),
        });
      }
      continue;
    }
    if (el.type === 'startEvent' || el.type === 'endEvent') continue;

    if (inc.length === 0 && out.length === 0) {
      add({
        rule: 'no-disconnected',
        severity: 'error',
        message: `"${label(el)}" tidak terhubung ke langkah mana pun.`,
        hint: 'Sambungkan ke langkah sebelum dan sesudahnya, atau hapus bila tidak diperlukan.',
        elementId: el.id,
        fixableBy: 'ai',
        docUrl: ruleUrl('no-disconnected'),
      });
      continue;
    }
    if (inc.length === 0) {
      add({
        rule: 'task-has-incoming',
        severity: 'error',
        message: `"${label(el)}" tidak pernah dicapai: tidak ada langkah yang mengarah ke sini.`,
        hint: 'Tambahkan alur dari langkah sebelumnya.',
        elementId: el.id,
        fixableBy: 'ai',
        docUrl: ruleUrl('task-has-incoming'),
      });
    }
    if (out.length === 0) {
      const slug = el.type === 'intermediateTimerEvent' ? 'intermediate-event-has-outgoing' : 'task-has-outgoing';
      add({
        rule: slug,
        severity: 'error',
        message: `"${label(el)}" adalah jalan buntu: proses berhenti tanpa titik akhir.`,
        hint: 'Sambungkan ke langkah berikutnya atau ke End Event.',
        elementId: el.id,
        fixableBy: 'ai',
        docUrl: ruleUrl(slug),
      });
    }
  }

  // --- Every element on a path from start to an end (start-event-reachable) ---------------------
  if (starts.length > 0 && ends.length > 0) {
    const forward = reach(starts.map((s) => s.id), (id) => [
      ...outOf(id).map((f) => f.targetRef),
      ...elements.filter((b) => b.type === 'boundaryTimerEvent' && b.attachedToRef === id).map((b) => b.id),
    ]);
    const backward = reach(ends.map((e) => e.id), (id) => {
      const el = byId.get(id);
      const prev = into(id).map((f) => f.sourceRef);
      return el?.type === 'boundaryTimerEvent' && el.attachedToRef ? [...prev, el.attachedToRef] : prev;
    });
    for (const el of elements) {
      const connected = into(el.id).length > 0 || outOf(el.id).length > 0 || el.type === 'boundaryTimerEvent';
      if (!connected) continue; // already reported as no-disconnected
      if (!forward.has(el.id) || !backward.has(el.id)) {
        add({
          rule: 'start-event-reachable',
          severity: 'error',
          message: !forward.has(el.id)
            ? `"${label(el)}" tidak bisa dicapai dari titik mulai.`
            : `Dari "${label(el)}" proses tidak pernah sampai ke titik akhir.`,
          hint: 'Pastikan setiap langkah berada di jalur utuh dari Start Event sampai End Event.',
          elementId: el.id,
          fixableBy: 'ai',
          docUrl: ruleUrl('start-event-reachable'),
        });
      }
    }
  }

  // --- Gateways --------------------------------------------------------------------------------
  for (const gw of elements) {
    if (!GATEWAYS.has(gw.type)) continue;
    const out = outOf(gw.id);
    const inc = into(gw.id);
    if (out.length === 1 && inc.length === 1) {
      add({
        rule: 'superfluous-gateway',
        severity: 'warning',
        message: `Gateway "${label(gw)}" hanya punya satu jalur masuk dan satu keluar, jadi tidak berfungsi.`,
        hint: 'Hapus gateway dan sambungkan langsung.',
        elementId: gw.id,
        fixableBy: 'auto',
        docUrl: ruleUrl('superfluous-gateway'),
      });
    }
    if (out.length > 1 && inc.length > 1) {
      add({
        rule: 'no-gateway-join-fork',
        severity: 'warning',
        message: `Gateway "${label(gw)}" sekaligus menggabung dan memecah alur.`,
        hint: 'Pisahkan menjadi gateway penggabung dan gateway pemecah.',
        elementId: gw.id,
        fixableBy: 'auto',
        docUrl: ruleUrl('no-gateway-join-fork'),
      });
    }
    if (gw.type !== 'exclusiveGateway' || out.length < 2) continue;

    const name = (gw.name || '').trim();
    if (!name || GENERIC_GATEWAY_NAMES.test(name) || !name.endsWith('?')) {
      add({
        rule: 'gateway-question-label',
        severity: 'warning',
        message: name
          ? `Keputusan "${name}" belum berupa pertanyaan yang jelas.`
          : 'Ada keputusan (gateway) tanpa pertanyaan.',
        hint: 'Tulis sebagai pertanyaan singkat diakhiri "?", misalnya "Berkas lengkap?" atau "Nominal di atas 5 juta?".',
        elementId: gw.id,
        fixableBy: 'ai',
        docUrl: GATEWAY_NAMING_URL,
      });
    }

    const branchLabels = out.filter((f) => !f.isDefault).map((f) => (f.condition || '').trim());
    const meaningless = out.filter((f) => !f.isDefault && (!f.condition?.trim() || PLACEHOLDER_LABEL.test(f.condition.trim())));
    if (meaningless.length > 0) {
      add({
        rule: 'xor-gateway-has-condition',
        severity: 'warning',
        message: `${meaningless.length} cabang dari "${label(gw)}" belum punya kondisi yang bermakna.`,
        hint: 'Beri label setiap cabang dengan jawaban atas pertanyaan gateway, misalnya "Lengkap" dan "Tidak lengkap".',
        elementId: gw.id,
        fixableBy: 'ai',
        docUrl: ruleUrl('xor-gateway-has-condition'),
      });
    }
    const allLabels = out.map((f) => (f.condition || '').trim().toLowerCase()).filter(Boolean);
    if (new Set(allLabels).size < allLabels.length || branchLabels.length !== new Set(branchLabels).size) {
      add({
        rule: 'xor-conditions-overlap',
        severity: 'warning',
        message: `Beberapa cabang dari "${label(gw)}" punya kondisi yang sama, sehingga hasilnya tidak pasti.`,
        hint: 'Pastikan setiap cabang punya kondisi yang berbeda dan tidak tumpang tindih.',
        elementId: gw.id,
        fixableBy: 'ai',
        docUrl: GATEWAY_NAMING_URL,
      });
    }
    const defaults = out.filter((f) => f.isDefault).length;
    if (defaults > 1) {
      add({
        rule: 'xor-single-default',
        severity: 'error',
        message: `"${label(gw)}" punya ${defaults} jalur default. Hanya boleh satu.`,
        hint: 'Tandai satu cabang saja sebagai jalur "lainnya".',
        elementId: gw.id,
        fixableBy: 'auto',
        docUrl: GATEWAY_NAMING_URL,
      });
    }
  }
  for (const gw of elements) {
    if (gw.type !== 'parallelGateway') continue;
    const conditioned = outOf(gw.id).filter((f) => f.expression || f.isDefault);
    if (conditioned.length > 0) {
      add({
        rule: 'parallel-gateway-no-condition',
        severity: 'warning',
        message: `Cabang dari gateway paralel "${label(gw)}" diberi kondisi, padahal semua cabang paralel selalu berjalan.`,
        hint: 'Hapus kondisinya, atau ganti dengan exclusive gateway bila hanya satu cabang yang dipilih.',
        elementId: gw.id,
        fixableBy: 'auto',
        docUrl: GATEWAY_NAMING_URL,
      });
    }
  }
  const parallelSplits = elements.filter((e) => e.type === 'parallelGateway' && outOf(e.id).length > 1).length;
  const parallelJoins = elements.filter((e) => e.type === 'parallelGateway' && into(e.id).length > 1).length;
  if (parallelSplits !== parallelJoins) {
    add({
      rule: 'parallel-gateway-balanced',
      severity: 'warning',
      message: `Ada ${parallelSplits} pemecah paralel tetapi ${parallelJoins} penggabung paralel.`,
      hint: 'Setiap pekerjaan paralel harus digabung kembali dengan gateway paralel sebelum lanjut.',
      // The normalizer only inserts a parallel join when every branch clearly comes from one split.
      fixableBy: 'ai',
      docUrl: ruleUrl('parallel-gateway-balanced'),
    });
  }
  for (const el of elements) {
    if (GATEWAYS.has(el.type) || el.type === 'endEvent' || el.type === 'boundaryTimerEvent') continue;
    if (outOf(el.id).length > 1) {
      add({
        rule: 'no-implicit-split',
        severity: 'warning',
        message: `"${label(el)}" bercabang tanpa gateway.`,
        hint: 'Gunakan gateway eksplisit untuk percabangan.',
        elementId: el.id,
        fixableBy: 'auto',
        docUrl: ruleUrl('no-implicit-split'),
      });
    }
  }

  // --- Loops (common mistake #8 and loop-without-wait-state) ------------------------------------
  for (const cycle of findCycles(elements, flows)) {
    const members = cycle.map((id) => byId.get(id)!).filter(Boolean);
    const hasExit = members.some((m) => m.type === 'exclusiveGateway' && outOf(m.id).some((f) => !cycle.includes(f.targetRef)));
    const hasWait = members.some((m) => m.type === 'userTask' || m.type === 'manualTask' || m.type === 'intermediateTimerEvent');
    const where = members.find((m) => TASK_TYPES.has(m.type)) || members[0];
    if (!hasExit) {
      add({
        rule: 'loop-has-exit',
        severity: 'error',
        message: `Ada perulangan di sekitar "${label(where)}" yang tidak punya jalan keluar.`,
        hint: 'Tambahkan keputusan di dalam perulangan, misalnya "Berkas sudah lengkap?", dengan satu cabang keluar.',
        elementId: where.id,
        fixableBy: 'ai',
        docUrl: MISTAKES_URL,
      });
    } else if (!hasWait) {
      add({
        rule: 'loop-without-wait-state',
        severity: 'warning',
        message: `Perulangan di sekitar "${label(where)}" hanya berisi langkah otomatis, sehingga bisa berputar tanpa henti.`,
        hint: 'Tambahkan langkah oleh orang atau timer tunggu di dalam perulangan.',
        elementId: where.id,
        fixableBy: 'ai',
        docUrl: ruleUrl('loop-without-wait-state'),
      });
    }
  }

  // --- SOP coverage: the SOP describes a decision the diagram does not model ---------------------
  const narrative = data.sopNarrative || '';
  const conditionalSentences = narrative
    .split(/(?<=[.!?\n])\s+/)
    .filter((s) => /\b(jika|apabila|bila|bilamana|kalau|jikalau|seandainya|dalam hal)\b/i.test(s));
  const decisions = elements.filter((e) => e.type === 'exclusiveGateway' && outOf(e.id).length > 1).length;
  if (conditionalSentences.length > 0 && decisions === 0) {
    add({
      rule: 'sop-decision-missing',
      severity: 'warning',
      message: `SOP menyebut ${conditionalSentences.length} kondisi (misalnya "${conditionalSentences[0].trim().slice(0, 70)}"), tetapi diagram tidak punya keputusan.`,
      hint: 'Tambahkan exclusive gateway berupa pertanyaan, dengan cabang untuk setiap kemungkinan yang disebut SOP.',
      fixableBy: 'ai',
      docUrl: GATEWAY_NAMING_URL,
    });
  }

  // --- Traceability: SOP sentences not in the diagram, diagram steps not in the SOP --------------
  let coverage: QualityReport['coverage'];
  if (narrative.trim()) {
    const trace = traceProcess(data, narrative);
    coverage = trace.coverage;
    // The same line can appear twice (a repeated table cell): report it once.
    const missing = trace.sentences
      .filter((s) => s.isStep && s.elementIds.length === 0)
      .filter((s, i, all) => all.findIndex((o) => o.text === s.text) === i);
    for (const s of missing.slice(0, 5)) {
      add({
        rule: 'sop-sentence-not-modeled',
        severity: 'warning',
        message: `Kalimat SOP belum tergambar di diagram: "${s.text.slice(0, 90)}${s.text.length > 90 ? '…' : ''}"`,
        hint: 'Tambahkan langkah, keputusan, atau event yang mewakili kalimat ini.',
        fixableBy: 'ai',
        docUrl: MISTAKES_URL,
        sentence: s.text,
      });
    }
    const asked = new Set((data.clarifications || []).filter((c) => !c.answer).map((c) => c.elementId));
    for (const id of trace.inferredElementIds) {
      const el = byId.get(id)!;
      add({
        rule: 'element-not-in-sop',
        severity: 'info',
        message: `"${label(el)}" tidak disebut di SOP (asumsi AI).`,
        hint: asked.has(id)
          ? 'AI sudah mengajukan pertanyaan klarifikasi tentang langkah ini. Jawab di panel chat.'
          : 'Pastikan langkah ini sesuai praktik, atau lengkapi SOP-nya.',
        elementId: id,
        fixableBy: 'user',
        docUrl: MISTAKES_URL,
      });
    }
  }

  // --- Naming (common mistake #10) ---------------------------------------------------------------
  const actors = new Set(elements.map((e) => (e.actor || '').trim().toLowerCase()).filter(Boolean));
  for (const el of elements) {
    const name = (el.name || '').trim();
    if (TASK_TYPES.has(el.type)) {
      if (!name) {
        add({
          rule: 'label-required',
          severity: 'error',
          message: `Ada task tanpa nama (${el.id}).`,
          hint: 'Beri nama dengan pola kata kerja + objek, misalnya "Verifikasi Berkas".',
          elementId: el.id,
          fixableBy: 'ai',
          docUrl: ruleUrl('label-required'),
        });
        continue;
      }
      const words = name.toLowerCase().split(/\s+/);
      const startsWithActor = Array.from(actors).some((a) => a && name.toLowerCase().startsWith(`${a} `));
      const w = firstWord(name);
      if (startsWithActor) {
        add({
          rule: 'task-name-without-actor',
          severity: 'warning',
          message: `Nama task "${name}" diawali nama pelaksana.`,
          hint: 'Pelaksana sudah ditunjukkan oleh lane. Cukup tulis kata kerja + objek, misalnya "Periksa Pengajuan".',
          elementId: el.id,
          fixableBy: 'ai',
          docUrl: MISTAKES_URL,
        });
      } else if (!VERBS.has(w) && !ACTIVE_PREFIX.test(w)) {
        add({
          rule: 'task-name-verb-object',
          severity: 'info',
          message: `Nama task "${name}" tidak diawali kata kerja.`,
          hint: 'Gunakan pola kata kerja + objek, misalnya "Verifikasi Kelengkapan Berkas".',
          elementId: el.id,
          fixableBy: 'ai',
          docUrl: MISTAKES_URL,
        });
      } else if (words.length < 2) {
        add({
          rule: 'task-name-verb-object',
          severity: 'info',
          message: `Nama task "${name}" belum menyebut objek pekerjaannya.`,
          hint: 'Tambahkan objek, misalnya "Verifikasi Berkas" alih-alih "Verifikasi".',
          elementId: el.id,
          fixableBy: 'ai',
          docUrl: MISTAKES_URL,
        });
      }
    }
    if (el.type === 'startEvent' || el.type === 'endEvent' || el.type === 'intermediateTimerEvent' || el.type === 'boundaryTimerEvent') {
      if (!name || GENERIC_EVENT_NAMES.test(name)) {
        add({
          rule: 'event-name-descriptive',
          severity: 'info',
          message: name ? `Nama event "${name}" kurang menjelaskan apa yang terjadi.` : `Ada event tanpa nama (${el.id}).`,
          hint: el.type === 'startEvent' ? 'Sebut pemicunya, misalnya "Permohonan Izin Diterima".' : 'Sebut hasilnya, misalnya "Izin Diterbitkan".',
          elementId: el.id,
          fixableBy: 'ai',
          docUrl: MISTAKES_URL,
        });
        continue;
      }
      const w = firstWord(name);
      const lastWords = name.toLowerCase().split(/\s+/).map((x) => x.replace(/[^a-z]/g, ''));
      const describesState = lastWords.some((x) => PASSIVE.test(x) || EVENT_STATE_WORDS.has(x));
      if ((VERBS.has(w) || ACTIVE_PREFIX.test(w)) && !describesState) {
        add({
          rule: 'event-name-noun-passive',
          severity: 'info',
          message: `Nama event "${name}" berbentuk perintah, padahal event adalah kejadian.`,
          hint: 'Gunakan pola objek + kata kerja pasif, misalnya "Email Terkirim" alih-alih "Kirim Email".',
          elementId: el.id,
          fixableBy: 'ai',
          docUrl: MISTAKES_URL,
        });
      }
    }
  }

  // --- Lanes / actors (pool-lane rules) -----------------------------------------------------------
  const actorList = Array.from(new Set(elements.filter((e) => e.type !== 'boundaryTimerEvent').map((e) => (e.actor || '').trim()).filter(Boolean)));
  for (const actor of actorList) {
    if (GENERIC_ACTORS.test(actor)) {
      add({
        rule: 'lane-name-role',
        severity: 'warning',
        message: `Pelaksana "${actor}" terlalu umum.`,
        hint: 'Gunakan nama jabatan atau unit yang jelas, misalnya "Petugas Loket" atau "Kepala Seksi".',
        fixableBy: 'ai',
        docUrl: LANE_URL,
      });
    }
    const members = elements.filter((e) => (e.actor || '').trim() === actor && e.type !== 'boundaryTimerEvent');
    if (!members.some((m) => TASK_TYPES.has(m.type)) && !members.some((m) => m.type === 'startEvent')) {
      add({
        rule: 'lane-has-activity',
        severity: 'info',
        message: `Lane "${actor}" tidak berisi satu pun pekerjaan.`,
        hint: 'Pindahkan event atau gateway ke lane pelaksana pekerjaan sebelumnya, atau hapus lane ini.',
        fixableBy: 'ai',
        docUrl: ruleUrl('lane-has-activity'),
      });
    }
  }
  if (actorList.length > 6) {
    add({
      rule: 'lane-count',
      severity: 'warning',
      message: `Diagram punya ${actorList.length} pelaksana (lane). Lebih dari 6 lane sulit dibaca.`,
      hint: 'Pecah menjadi beberapa diagram atau gunakan sub-proses.',
      fixableBy: 'user',
      docUrl: LANE_URL,
    });
  }
  const start = starts[0];
  if (start?.actor) {
    const firstTask = outOf(start.id).map((f) => byId.get(f.targetRef)).find((e) => e && TASK_TYPES.has(e.type));
    if (firstTask && firstTask.actor && firstTask.actor.trim() !== start.actor.trim()) {
      add({
        rule: 'start-event-same-lane-successor',
        severity: 'info',
        message: `Proses dimulai di lane "${start.actor}" tetapi langkah pertama dikerjakan "${firstTask.actor}".`,
        hint: 'Letakkan Start Event di lane yang mengerjakan langkah pertama.',
        elementId: start.id,
        fixableBy: 'ai',
        docUrl: ruleUrl('start-event-same-lane-successor'),
      });
    }
  }

  return { ...summarize(dedupe(issues)), ...(coverage ? { coverage } : {}) };
}

export function summarize(issues: QualityIssue[]): QualityReport {
  const errors = issues.filter((i) => i.severity === 'error').length;
  const warnings = issues.filter((i) => i.severity === 'warning').length;
  const infos = issues.filter((i) => i.severity === 'info').length;
  return {
    score: Math.max(0, 100 - errors * 15 - warnings * 5 - infos * 1),
    errors,
    warnings,
    infos,
    issues,
  };
}

/** Issues the LLM should repair: needs understanding of the SOP and is not just style. */
export function issuesForAi(report: QualityReport, includeInfo = false): QualityIssue[] {
  return report.issues.filter((i) => i.fixableBy === 'ai' && (includeInfo || i.severity !== 'info'));
}

function dedupe(issues: QualityIssue[]): QualityIssue[] {
  const seen = new Set<string>();
  return issues.filter((i) => {
    const key = `${i.rule}|${i.elementId || ''}|${i.message}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function reach(seeds: string[], next: (id: string) => string[]): Set<string> {
  const seen = new Set<string>(seeds);
  const stack = [...seeds];
  while (stack.length) {
    const id = stack.pop()!;
    for (const n of next(id)) {
      if (!seen.has(n)) {
        seen.add(n);
        stack.push(n);
      }
    }
  }
  return seen;
}

/** Strongly connected components with more than one node (or a self-loop): Tarjan's algorithm. */
function findCycles(elements: ProcessElement[], flows: ProcessFlow[]): string[][] {
  const index = new Map<string, number>();
  const low = new Map<string, number>();
  const onStack = new Set<string>();
  const stack: string[] = [];
  const result: string[][] = [];
  let i = 0;
  const succ = (id: string) => flows.filter((f) => f.sourceRef === id).map((f) => f.targetRef);

  const strong = (v: string) => {
    index.set(v, i);
    low.set(v, i);
    i++;
    stack.push(v);
    onStack.add(v);
    for (const w of succ(v)) {
      if (!index.has(w)) {
        strong(w);
        low.set(v, Math.min(low.get(v)!, low.get(w)!));
      } else if (onStack.has(w)) {
        low.set(v, Math.min(low.get(v)!, index.get(w)!));
      }
    }
    if (low.get(v) === index.get(v)) {
      const comp: string[] = [];
      let w: string;
      do {
        w = stack.pop()!;
        onStack.delete(w);
        comp.push(w);
      } while (w !== v);
      if (comp.length > 1 || succ(v).includes(v)) result.push(comp);
    }
  };
  for (const el of elements) if (!index.has(el.id)) strong(el.id);
  return result;
}
