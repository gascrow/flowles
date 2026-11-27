/**
 * Extraction prompt: SOP narrative → process JSON. The modelling rules are the bpmn.id conventions
 * (https://bpmn.id/docs/referensi/kesalahan-umum-bpmn and the gateway naming rules), written so a
 * smaller on-premise model can follow them too.
 */
export function buildExtractionPrompt(
  narrative: string,
  orgType?: 'pemerintah' | 'perusahaan',
  reference?: { title: string; text: string },
  /** Sections of the user's own reference documents (regulations, job lists) relevant to this SOP. */
  sources?: string
): string {
  const sourcesBlock = sources?.trim()
    ? `\nDOKUMEN REFERENSI PENGGUNA (bagian yang relevan)
Gunakan HANYA untuk melengkapi: nama jabatan resmi pelaksana, batas waktu, dan istilah yang tepat.
JANGAN menambah langkah yang tidak ada di SOP. Bila SOP dan referensi berbeda, ikuti SOP dan tanyakan lewat "questions".
${sources.slice(0, 6000)}\n`
    : '';
  const referenceBlock = reference
    ? `\nSOP REFERENSI (contoh SOP sejenis: "${reference.title}")
Gunakan sebagai acuan GAYA saja: cara memecah langkah, pola keputusan, penamaan, dan nama jabatan/peran.
JANGAN menyalin langkah, pelaksana, atau batas waktu dari referensi bila tidak ada di SOP pengguna.
Semua elemen dan sourceText tetap harus berasal dari SOP pengguna di bagian "SOP" di bawah.
"""
${reference.text.slice(0, 4000)}
"""\n`
    : '';
  const context =
    orgType === 'pemerintah'
      ? `\nKONTEKS: SOP instansi pemerintah (SOP Administrasi Pemerintahan, PermenPAN-RB). Gunakan nama jabatan resmi sebagai actor (misalnya Pemohon, Petugas Loket, Kepala Seksi, Kepala Bidang, Kepala Dinas) dan istilah layanan publik.\n`
      : orgType === 'perusahaan'
        ? `\nKONTEKS: SOP perusahaan/organisasi. Gunakan peran atau divisi sebagai actor (misalnya Staf, Manajer Divisi, Finance, HRD, Procurement, Sistem).\n`
        : '';
  return `Anda adalah Business Process Analyst ahli BPMN 2.0 (ISO/IEC 19510).${context}${referenceBlock}${sourcesBlock}
Ubah SOP berikut menjadi JSON proses BPMN 2.0 yang benar dan dapat dieksekusi oleh BPMS.
Kembalikan HANYA JSON murni, tanpa markdown dan tanpa penjelasan.

SKEMA
{
  "processName": "string",
  "elements": [
    {
      "id": "string unik tanpa spasi (StartEvent_1, Task_1, Gateway_1, Timer_1, EndEvent_1)",
      "type": "startEvent | userTask | serviceTask | manualTask | exclusiveGateway | parallelGateway | intermediateTimerEvent | boundaryTimerEvent | endEvent",
      "name": "string",
      "actor": "jabatan/unit pelaksana",
      "description": "string opsional",
      "slaDuration": "opsional, batas waktu langkah, contoh: 2 hari",
      "timerDuration": "khusus timer, contoh: 3 hari atau P3D",
      "attachedToRef": "khusus boundaryTimerEvent: id task yang diberi batas waktu",
      "interrupting": "khusus boundaryTimerEvent: true bila task dibatalkan saat waktu habis, default false",
      "sourceText": "kutipan PERSIS (salin kata per kata) bagian kalimat SOP asal elemen ini; kosongkan \"\" bila elemen ini asumsi Anda karena tidak disebut SOP"
    }
  ],
  "flows": [
    {
      "id": "string unik (Flow_1)",
      "sourceRef": "id elemen asal",
      "targetRef": "id elemen tujuan",
      "condition": "khusus cabang dari exclusiveGateway: jawaban atas pertanyaan gateway, contoh: Lengkap / Tidak lengkap",
      "isDefault": "true pada tepat SATU cabang setiap exclusiveGateway (jalur 'lainnya' / negatif)"
    }
  ],
  "questions": [
    {
      "question": "pertanyaan klarifikasi singkat dalam bahasa awam",
      "elementId": "id elemen asumsi yang ditanyakan",
      "options": ["2-3 jawaban singkat yang paling mungkin"]
    }
  ]
}

KETERLACAKAN DAN PERTANYAAN
- Setiap elemen yang berasal dari SOP WAJIB punya "sourceText" berisi kutipan persis dari SOP.
- Bila SOP tidak menjelaskan hal penting (misalnya apa yang terjadi bila ditolak, siapa pelaksananya, batas waktunya),
  buat asumsi paling wajar di diagram, kosongkan "sourceText" elemen asumsi itu, lalu tulis pertanyaan di "questions".
- Maksimal 3 pertanyaan, hanya untuk hal yang benar-benar tidak disebut SOP. Bila SOP sudah lengkap, "questions": [].

ATURAN JENIS ELEMEN
- userTask: pekerjaan orang melalui aplikasi (memeriksa, menyetujui, mengisi formulir).
- serviceTask: dikerjakan sistem otomatis (kirim email/notifikasi, simpan ke database, panggil API).
- manualTask: pekerjaan fisik tanpa komputer (survei lapangan, menyerahkan dokumen fisik, cap basah).
- exclusiveGateway: keputusan, tepat satu cabang dipilih.
- parallelGateway: beberapa pekerjaan berjalan bersamaan. Setiap parallelGateway pemecah WAJIB ditutup parallelGateway penggabung sebelum langkah berikutnya.
- boundaryTimerEvent: batas waktu/SLA pada sebuah task ("jika lebih dari 3 hari belum diproses, ..."). Tidak punya flow masuk; punya satu flow keluar ke langkah eskalasi.
- intermediateTimerEvent: menunggu waktu tertentu di tengah proses ("menunggu masa sanggah 7 hari").

ATURAN STRUKTUR (bpmn.id)
- Tepat satu startEvent dan minimal satu endEvent. Semua elemen terhubung; tidak ada elemen buntu.
- Hanya gateway yang boleh punya lebih dari satu flow keluar.
- Cabang yang kembali ke langkah sebelumnya (revisi/perbaikan) harus berasal dari exclusiveGateway agar ada jalan keluar dari loop.
- Cabang parallelGateway tidak boleh punya condition.
- Satu langkah dikerjakan satu actor. Bila dua jabatan terlibat, pecah menjadi dua task.

ATURAN PENAMAAN (bpmn.id)
- Task: kata kerja + objek, contoh "Verifikasi Kelengkapan Berkas", "Tanda Tangani Surat Izin". Jangan hanya kata benda.
- Event: objek + kata kerja pasif, contoh "Permohonan Diterima", "Izin Diterbitkan", "Batas Waktu Terlampaui".
- exclusiveGateway: pertanyaan singkat diakhiri "?", contoh "Berkas lengkap?", "Nominal di atas 5 juta?".
- actor: nama jabatan atau unit (Pemohon, Petugas Loket, Kepala Seksi, Kepala Dinas, Sistem), BUKAN nama orang dan BUKAN "Semua Departemen".

ATURAN BACA SOP
- Abaikan bagian non-prosedur seperti Tujuan, Ruang Lingkup, Dasar Hukum, atau Definisi saat membuat task/event.
- Bila SOP memuat tabel Markdown (| Tahap | Aktivitas | Aktor | Output | SLA |), petakan setiap baris data secara berurutan: aktivitas menjadi task/gateway, kolom pelaksana menjadi actor, kolom output menjadi description dengan awalan "Output: ", dan kolom waktu/SLA menjadi slaDuration (atau boundaryTimerEvent bila ada aturan eskalasi batas waktu).
- Bila satu sel kolom aktor memuat dua jabatan (misalnya "Kepala Bagian / Staf IT"), pecah menjadi dua task berurutan: satu untuk jabatan pertama, satu untuk jabatan kedua.

SOP
"""
${narrative}
"""`;
}

/**
 * Repair prompt for the self-repair loop: the SOP, the current JSON and the quality findings.
 * Asks for the complete corrected JSON so the answer goes through the same parser and checks.
 */
export function buildRepairPrompt(
  narrative: string | undefined,
  currentJson: string,
  findings: Array<{ rule: string; message: string; hint: string; elementId?: string }>
): string {
  const list = findings
    .map((f, i) => `${i + 1}. [${f.rule}] ${f.message}${f.elementId ? ` (elemen: ${f.elementId})` : ''}\n   Saran: ${f.hint}`)
    .join('\n');
  const sop = narrative ? `\nSOP ASLI\n"""\n${narrative}\n"""\n` : '';
  return `Anda adalah Business Process Analyst ahli BPMN 2.0 (ISO/IEC 19510).
JSON proses di bawah ini hasil ekstraksi SOP, tetapi pemeriksaan kualitas bpmn.id menemukan masalah.
Perbaiki SEMUA masalah berikut dengan tetap setia pada isi SOP:

${list}

ATURAN PERBAIKAN
- Kembalikan JSON LENGKAP dengan skema yang sama (processName, elements, flows), HANYA JSON murni.
- Pertahankan id elemen dan flow yang tidak bermasalah.
- Jangan menghapus langkah yang ada di SOP. Bila SOP tidak menyebut jalur tertentu (misalnya jalur penolakan),
  tambahkan jalur yang paling wajar dan beri nama yang jelas.
- Ikuti aturan penamaan: task = kata kerja + objek, event = objek + kata kerja pasif, gateway = pertanyaan diakhiri "?".
- Tepat satu cabang setiap exclusiveGateway diberi "isDefault": true.
- Pertahankan "sourceText" (kutipan persis dari SOP) pada setiap elemen; kosongkan hanya untuk elemen asumsi.
${sop}
JSON SAAT INI
${currentJson}`;
}

/**
 * Refine prompt: apply the process owner's answer to a clarification question.
 * The answer is also added to the SOP text, so new elements quote it as their source.
 */
export function buildRefinePrompt(
  narrative: string | undefined,
  currentJson: string,
  question: string,
  answer: string,
  clarificationLine: string
): string {
  const sop = narrative ? `\nSOP\n"""\n${narrative}\n"""\n` : '';
  return `Anda adalah Business Process Analyst ahli BPMN 2.0 (ISO/IEC 19510).
Pemilik proses menjawab pertanyaan klarifikasi tentang SOP. Perbarui JSON proses sesuai jawabannya.

PERTANYAAN: ${question}
JAWABAN PEMILIK PROSES: ${answer}

ATURAN
- Kembalikan JSON LENGKAP dengan skema yang sama, HANYA JSON murni.
- Ubah hanya bagian yang terkait jawaban. Pertahankan id elemen dan flow lain.
- Elemen BARU karena jawaban ini memakai "sourceText": "${clarificationLine.replace(/"/g, "'")}".
- Elemen yang sudah ada dan hanya diubah (nama, pelaksana, kondisi, batas waktu) TETAP memakai "sourceText" lamanya,
  supaya kalimat SOP asalnya tetap terlacak.
- Ikuti aturan BPMN dan penamaan bpmn.id (task = kata kerja + objek, gateway = pertanyaan diakhiri "?",
  tepat satu cabang default per exclusiveGateway).
- "questions": [] kecuali jawaban ini memunculkan hal baru yang benar-benar belum jelas.
${sop}
JSON SAAT INI
${currentJson}`;
}
