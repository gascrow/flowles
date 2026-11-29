'use client';

import React, { useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Clock, Download, HardDrive, Power, Scale, Users, GitCompare } from 'lucide-react';
import { DemoCursor, DemoFrame, useDemoScript, type DemoStep } from './engine';
import { Btn, Dot, Lane, Task } from './scenes-hero';

/** Scenes for the feature rows; each loops while visible. */

const fade = (on: boolean) => `transition-all duration-500 ${on ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2'}`;

// ---------- Siap deploy: form dari kalimat SOP ----------
export const FormScene: React.FC = () => {
  const stage = useRef<HTMLDivElement>(null);
  const [mark, setMark] = useState(0);
  const [press, setPress] = useState('');
  const words = ['jenis cuti', 'tanggal mulai', 'tanggal selesai', 'alasan'];
  const cursor = useDemoScript(
    stage,
    () => [
      { run: () => setMark(0) },
      { wait: 400 },
      { move: 'auto' },
      { run: () => setPress('auto') },
      { click: true },
      { run: () => setPress('') },
      ...[1, 2, 3, 4].flatMap((k) => [{ move: `w${k}`, ms: 450 }, { run: () => setMark(k) }, { wait: 250 }] as DemoStep[]),
      { move: 'ready', ms: 500 },
      { wait: 2000 },
    ],
    { onReduced: () => setMark(4) }
  );
  const types = ['Teks', 'Tanggal', 'Tanggal', 'Teks'];
  return (
    <DemoFrame title="flowles / kesiapan deploy" stageRef={stage}>
      <div className="grid min-h-[380px] grid-cols-1 gap-4 p-5 sm:grid-cols-2">
        <div className="space-y-3">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-neutral-400">Kalimat SOP</p>
          <p className="text-[13px] leading-relaxed text-neutral-800">
            Pegawai mengisi formulir cuti berisi{' '}
            {words.map((w, i) => (
              <React.Fragment key={w}>
                <span data-demo={`w${i + 1}`} className={`rounded px-0.5 transition-colors duration-300 ${mark > i ? 'bg-neutral-950 text-white' : ''}`}>
                  {w}
                </span>
                {i < 2 ? ', ' : i === 2 ? ', dan ' : '.'}
              </React.Fragment>
            ))}
          </p>
          <Btn id="auto" dark active={press === 'auto'}>Lengkapi otomatis dari SOP</Btn>
        </div>
        <div className="rounded-xl border border-neutral-200 p-3">
          <p className="text-xs font-semibold text-neutral-900">Form &ldquo;Ajukan permohonan cuti&rdquo;</p>
          <div className="mt-2 space-y-1.5">
            {words.map((w, i) => (
              <div key={w} className={`flex items-center justify-between rounded-lg bg-neutral-50 px-2.5 py-1.5 text-[11px] ${fade(mark > i)}`}>
                <span className="text-neutral-800">{w.charAt(0).toUpperCase() + w.slice(1)}</span>
                <span className="text-neutral-400">{types[i]} · wajib</span>
              </div>
            ))}
          </div>
          <p data-demo="ready" className={`mt-3 flex items-center gap-1.5 text-[11px] font-medium text-neutral-950 ${fade(mark >= 4)}`}>
            <CheckCircle2 className="h-3.5 w-3.5" /> Tanpa pengaturan manual sebelum deploy
          </p>
        </div>
      </div>
      <DemoCursor size="lg" state={cursor} label="Analis SOP" />
    </DemoFrame>
  );
};

// ---------- Kepatuhan pengendalian intern ----------
export const ComplianceScene: React.FC = () => {
  const stage = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [proposed, setProposed] = useState(false);
  const [press, setPress] = useState('');
  const cursor = useDemoScript(
    stage,
    () => [
      { run: () => { setOpen(false); setProposed(false); } },
      { wait: 400 },
      { move: 'check' },
      { run: () => setPress('check') },
      { click: true },
      { run: () => { setPress(''); setOpen(true); } },
      { wait: 600 },
      { move: 'bad' },
      { wait: 900 },
      { move: 'propose' },
      { run: () => setPress('propose') },
      { click: true },
      { run: () => { setPress(''); setProposed(true); } },
      { wait: 2200 },
    ],
    { onReduced: () => { setOpen(true); setProposed(true); } }
  );
  return (
    <DemoFrame title="flowles / kepatuhan" stageRef={stage}>
      <div className="grid min-h-[380px] grid-cols-1 gap-4 p-4 sm:grid-cols-[1.25fr_1fr]">
        <div className="relative">
          <div className="overflow-hidden rounded-xl border border-neutral-200">
            <Lane name="Staf Keuangan">
              <Dot x={3} y={25} />
              <Task x={13} y={16} label="Buat permintaan bayar" tone={open ? 'bad' : undefined} />
              <Task id="bad" x={52} y={16} label="Setujui pembayaran" tone={open ? 'bad' : undefined} />
            </Lane>
            <Lane name="Bendahara" last>
              <Task x={52} y={16} label="Bayar tagihan" />
              <Dot x={88} y={25} end />
            </Lane>
          </div>
          <div className="pt-3">
            <Btn id="check" active={press === 'check'}>
              <Scale className="h-3.5 w-3.5" /> Kepatuhan
            </Btn>
          </div>
        </div>
        <div className={`space-y-2 ${fade(open)}`}>
          <div className="rounded-xl border border-neutral-950 bg-white p-3">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-neutral-950">
              <AlertTriangle className="h-3.5 w-3.5" /> Pemisahan tugas dilanggar
            </p>
            <p className="mt-1 text-[11px] text-neutral-700">Staf Keuangan membuat permintaan lalu juga menyetujuinya sendiri.</p>
            <p className="mt-1 text-[10px] text-neutral-500">Dasar: PP 60/2008 (SPIP), Pasal 18</p>
            <div className="mt-2">
              <Btn id="propose" dark active={press === 'propose'}>Usulkan perbaikan</Btn>
            </div>
          </div>
          <p className={`rounded-xl border border-neutral-200 bg-white p-2.5 text-[11px] text-neutral-700 ${fade(proposed)}`}>
            Usulan dikirim ke chat: pindahkan &ldquo;Setujui pembayaran&rdquo; ke Kepala Bagian Keuangan. <b>Menunggu konfirmasi Anda.</b>
          </p>
        </div>
      </div>
      <DemoCursor size="lg" state={cursor} label="Inspektorat" />
    </DemoFrame>
  );
};

// ---------- Dampak perubahan peraturan ----------
export const RegulationScene: React.FC = () => {
  const stage = useRef<HTMLDivElement>(null);
  const [diff, setDiff] = useState(false);
  const [done, setDone] = useState(false);
  const [press, setPress] = useState('');
  const sops = ['SOP Pengajuan Cuti Pegawai', 'SOP Cuti Tahunan PNS', 'SOP Cuti Besar'];
  const cursor = useDemoScript(
    stage,
    () => [
      { run: () => { setDiff(false); setDone(false); } },
      { wait: 400 },
      { move: 'version' },
      { run: () => setPress('version') },
      { click: true },
      { run: () => { setPress(''); setDiff(true); } },
      { wait: 900 },
      { move: 'all' },
      { run: () => setPress('all') },
      { click: true },
      { run: () => { setPress(''); setDone(true); } },
      { wait: 2200 },
    ],
    { onReduced: () => { setDiff(true); setDone(true); } }
  );
  return (
    <DemoFrame title="flowles / pustaka referensi · dampak perubahan" stageRef={stage}>
      <div className="min-h-[380px] space-y-3 p-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-neutral-900">Perbup 12/2025 Tata Cara Cuti</span>
          <Btn id="version" active={press === 'version'}>
            <GitCompare className="h-3.5 w-3.5" /> Versi baru
          </Btn>
        </div>
        <div className={`rounded-xl border border-neutral-200 p-3 text-[12px] leading-relaxed text-neutral-800 ${fade(diff)}`}>
          <b>Pasal 5</b> · Kepala Bagian menyetujui permohonan cuti paling lama{' '}
          <del className="text-neutral-400">2 (dua)</del> <ins className="bg-neutral-950 text-white text-neutral-950 no-underline">3 (tiga)</ins> hari kerja.
        </div>
        <div className={`space-y-1.5 ${fade(diff)}`}>
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-neutral-900">3 SOP terdampak</p>
            <Btn id="all" dark active={press === 'all'}>Perbarui semua batas waktu</Btn>
          </div>
          {sops.map((s) => (
            <p key={s} className="flex items-center gap-2 rounded-lg bg-neutral-50 px-2.5 py-1.5 text-[11px] text-neutral-700">
              {done ? <CheckCircle2 className="h-3.5 w-3.5 text-neutral-950" /> : <Clock className="h-3.5 w-3.5 text-neutral-500" />}
              <span className="flex-1">{s} · Setujui permohonan</span>
              <span className={done ? 'font-semibold text-neutral-950' : 'text-neutral-500'}>{done ? '3 hari kerja' : '2 → 3 hari kerja'}</span>
            </p>
          ))}
        </div>
      </div>
      <DemoCursor size="lg" state={cursor} label="Biro Hukum" />
    </DemoFrame>
  );
};

// ---------- Peta SOP & panduan jabatan ----------
export const PortfolioScene: React.FC = () => {
  const stage = useRef<HTMLDivElement>(null);
  const [guide, setGuide] = useState(false);
  const [press, setPress] = useState('');
  const load: Array<[string, number, number]> = [
    ['Kepala Bagian', 14, 92],
    ['Kasubbag Umum', 9, 60],
    ['Petugas Kepegawaian', 7, 46],
    ['Sekretaris Daerah', 5, 32],
  ];
  const cursor = useDemoScript(
    stage,
    () => [
      { run: () => setGuide(false) },
      { wait: 500 },
      { move: 'conflict' },
      { wait: 1100 },
      { move: 'kabag' },
      { run: () => setPress('kabag') },
      { click: true },
      { run: () => { setPress(''); setGuide(true); } },
      { wait: 2300 },
    ],
    { onReduced: () => setGuide(true) }
  );
  return (
    <DemoFrame title="flowles / peta SOP" badge="22 SOP" stageRef={stage}>
      <div className="grid min-h-[380px] grid-cols-1 gap-4 p-5 sm:grid-cols-2">
        <div className="space-y-3">
          <div data-demo="conflict" className="rounded-xl border border-dashed border-neutral-950 bg-white p-3">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-neutral-950">
              <AlertTriangle className="h-3.5 w-3.5" /> Konflik batas waktu
            </p>
            <p className="mt-1 text-[11px] text-neutral-700">&ldquo;Periksa berkas&rdquo; oleh Kasubbag Umum: 1 hari di SOP Cuti, 3 hari di SOP Izin.</p>
          </div>
          <div className="space-y-1.5">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-neutral-900">
              <Users className="h-3.5 w-3.5" /> Beban jabatan
            </p>
            {load.map(([name, steps, w]) => (
              <div key={name} data-demo={name === 'Kepala Bagian' ? 'kabag' : undefined} className={`rounded-lg px-2 py-1 ${press === 'kabag' && name === 'Kepala Bagian' ? 'bg-neutral-100' : ''}`}>
                <p className="flex justify-between text-[11px] text-neutral-700">
                  <span className="underline underline-offset-2">{name}</span>
                  <span className="text-neutral-400">{steps} langkah</span>
                </p>
                <div className="mt-0.5 h-1.5 rounded-full bg-neutral-100">
                  <div className="h-1.5 rounded-full bg-neutral-950" style={{ width: `${w}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className={`rounded-xl border border-neutral-200 p-3 ${fade(guide)}`}>
          <p className="text-xs font-semibold text-neutral-900">Panduan jabatan: Kepala Bagian</p>
          <p className="text-[10px] text-neutral-500">6 SOP · 14 langkah · 9 persetujuan</p>
          {[
            ['SOP Cuti Pegawai', 'Setujui permohonan · 2 hari · lanjut ke Sekretaris Daerah'],
            ['SOP Surat Keterangan', 'Tanda tangani surat · 1 hari · lanjut ke Petugas'],
            ['SOP Pengadaan ATK', 'Setujui pengadaan · 2 hari · lanjut ke Pejabat Pengadaan'],
          ].map(([sop, line]) => (
            <div key={sop} className="mt-2 border-t border-neutral-100 pt-2">
              <p className="text-[11px] font-semibold text-neutral-800">{sop}</p>
              <p className="text-[10.5px] text-neutral-600">{line}</p>
            </div>
          ))}
          <p className="mt-3 inline-flex items-center gap-1 rounded-lg border border-neutral-200 px-2 py-1 text-[10px] font-semibold text-neutral-700">
            <Download className="h-3 w-3" /> Cetak / PDF
          </p>
        </div>
      </div>
      <DemoCursor size="lg" state={cursor} label="Sekretariat" />
    </DemoFrame>
  );
};

// ---------- On-premise: model lokal ----------
export const OnPremScene: React.FC = () => {
  const stage = useRef<HTMLDivElement>(null);
  const [pct, setPct] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [press, setPress] = useState('');
  const cursor = useDemoScript(
    stage,
    () => [
      { run: () => { setPct(0); setLoaded(false); } },
      { wait: 400 },
      { move: 'pull' },
      { run: () => setPress('pull') },
      { click: true },
      { run: () => setPress('') },
      ...[18, 37, 58, 79, 100].flatMap((p) => [{ wait: 380 }, { run: () => setPct(p) }] as DemoStep[]),
      { wait: 400 },
      { move: 'load' },
      { run: () => setPress('load') },
      { click: true },
      { run: () => { setPress(''); setLoaded(true); } },
      { wait: 2200 },
    ],
    { onReduced: () => { setPct(100); setLoaded(true); } }
  );
  return (
    <DemoFrame title="flowles / admin · koneksi AI" badge="on-premise" stageRef={stage}>
      <div className="min-h-[360px] space-y-3 p-5">
        <p className="flex items-center gap-1.5 text-[11px] text-neutral-600">
          <CheckCircle2 className="h-3.5 w-3.5 text-neutral-950" /> Ollama berjalan di server instansi · data SOP tidak keluar
        </p>
        <div className="flex items-center gap-2 rounded-xl border border-neutral-200 p-2.5">
          <HardDrive className="h-4 w-4 text-neutral-400" />
          <span className="font-mono text-xs text-neutral-900">qwen2.5:7b</span>
          <span className="text-[10px] text-neutral-500">7.6B · Q4_K_M</span>
          {loaded && <span className="rounded-full bg-neutral-100 px-1.5 py-0.5 text-[10px] text-neutral-950">di memori</span>}
          <span className="flex-1" />
          <Btn id="pull" active={press === 'pull'}>
            <Download className="h-3.5 w-3.5" /> Unduh
          </Btn>
          <Btn id="load" active={press === 'load'}>
            <Power className="h-3.5 w-3.5" /> Muat
          </Btn>
        </div>
        <div className={fade(pct > 0)}>
          <div className="flex justify-between text-[10px] text-neutral-500">
            <span>{pct >= 100 ? 'selesai' : 'mengunduh model'}</span>
            <span className="tabular-nums">{pct}%</span>
          </div>
          <div className="mt-1 h-1.5 rounded-full bg-neutral-100">
            <div className="h-1.5 rounded-full bg-neutral-1000 transition-all duration-300" style={{ width: `${pct}%` }} />
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2 pt-1">
          {[
            ['0', 'data ke layanan AI publik'],
            ['Nama, NIK, email', 'disamarkan sebelum AI'],
            ['Admin', 'atur model tanpa terminal'],
          ].map(([v, l]) => (
            <div key={l} className="rounded-lg bg-neutral-50 p-2">
              <p className="text-[11px] font-bold text-neutral-900">{v}</p>
              <p className="text-[9.5px] text-neutral-500">{l}</p>
            </div>
          ))}
        </div>
      </div>
      <DemoCursor size="lg" state={cursor} label="Admin TI" />
    </DemoFrame>
  );
};

