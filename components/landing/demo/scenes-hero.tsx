'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Check, FileText, Paperclip, ShieldCheck, Sparkles, GitBranch, Activity, Shuffle, MessageSquareText, Loader2, RotateCcw, ArrowRight, Pointer } from 'lucide-react';

/**
 * Hero demo, driven by the visitor: nothing plays on its own. Each scene waits for a click on the
 * product controls (attach a file, generate, open a step, answer the AI, run all paths, simulate) and
 * responds right away. A soft pulse marks the next thing to try. Black and white only.
 */

type SceneProps = { onNext?: () => void };

/** Where a guide tip sits around its target. */
export type GuideSide = 'top' | 'bottom' | 'top-start' | 'bottom-start' | 'top-end' | 'bottom-end';

/**
 * Guidance in the style of a product tour: a pointing hand tapping the target and a dark tip with the
 * next step. Shown on the one control the visitor should try next.
 */
export const Guide: React.FC<{ text: string; side?: GuideSide }> = ({ text, side = 'bottom' }) => {
  const vertical = side.startsWith('top') ? 'bottom-full mb-4' : 'top-full mt-4';
  const horizontal = side.endsWith('start') ? 'left-0' : side.endsWith('end') ? 'right-0' : 'left-1/2 -translate-x-1/2';
  return (
    <>
      <span aria-hidden className="demo-tap pointer-events-none absolute -bottom-5 -right-4 z-40 text-neutral-950">
        <Pointer className="h-7 w-7 fill-white drop-shadow-md" strokeWidth={1.8} />
      </span>
      <span
        role="note"
        className={`demo-tip pointer-events-none absolute z-40 w-56 rounded-2xl bg-neutral-950 p-3 text-left text-[11.5px] font-normal leading-snug text-white shadow-2xl ${vertical} ${horizontal}`}
      >
        <span className="mb-1 flex items-center gap-1.5 text-[10px] font-semibold text-neutral-400">
          <span className="flex h-4 w-4 items-center justify-center rounded-full bg-white text-[8px] font-bold text-neutral-950">F</span>
          Panduan Flowles
        </span>
        {text}
      </span>
    </>
  );
};

/** A product button. `guide` marks it as the next step to try. */
export const Btn: React.FC<{
  id?: string;
  children: React.ReactNode;
  dark?: boolean;
  active?: boolean;
  guide?: string;
  side?: GuideSide;
  disabled?: boolean;
  onClick?: () => void;
  className?: string;
}> = ({ id, children, dark, active, guide, side, disabled, onClick, className = '' }) => {
  const cls = `relative inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[11px] font-semibold transition-all duration-200 ${
    dark ? 'bg-neutral-950 text-white hover:bg-neutral-800' : 'border border-neutral-300 bg-white text-neutral-900 hover:border-neutral-950'
  } ${active ? 'scale-[0.97] ring-2 ring-neutral-950/15' : ''} ${guide && !disabled ? 'ring-2 ring-neutral-950 ring-offset-2' : ''} ${disabled ? 'pointer-events-none opacity-40' : ''} ${className}`;
  const inner = (
    <>
      {children}
      {guide && !disabled && <Guide text={guide} side={side} />}
    </>
  );
  return onClick ? (
    <button type="button" data-demo={id} onClick={onClick} disabled={disabled} className={cls}>
      {inner}
    </button>
  ) : (
    <span data-demo={id} className={cls}>
      {inner}
    </span>
  );
};

/** Product surface without window chrome; tips may extend past its edges. */
const Stage: React.FC<{ children: React.ReactNode; badge?: string }> = ({ children, badge }) => (
  <div className="relative rounded-2xl border border-neutral-200 bg-white shadow-sm">
    {badge && <span className="absolute right-3 top-3 z-10 rounded-full border border-neutral-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-neutral-600">{badge}</span>}
    {children}
  </div>
);

const fade = (on: boolean) => `transition-all duration-500 ${on ? 'opacity-100 translate-y-0' : 'pointer-events-none opacity-0 translate-y-2'}`;

/** Run steps one after another in real time (after a click), cancelled on unmount or reset. */
function useSequence() {
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const clear = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };
  const run = (steps: Array<[number, () => void]>) => {
    clear();
    let t = 0;
    for (const [ms, fn] of steps) {
      t += ms;
      timers.current.push(window.setTimeout(fn, t));
    }
  };
  return { run, clear };
}

const Reset: React.FC<{ onClick: () => void }> = ({ onClick }) => (
  <button type="button" onClick={onClick} className="inline-flex items-center gap-1 text-[11px] font-medium text-neutral-500 hover:text-neutral-950">
    <RotateCcw className="h-3 w-3" /> Ulangi
  </button>
);

const Next: React.FC<{ label: string; onClick?: () => void; show: boolean }> = ({ label, onClick, show }) =>
  onClick ? (
    <button type="button" onClick={onClick} className={`relative inline-flex items-center gap-1 text-[11px] font-semibold text-neutral-950 underline underline-offset-4 ${fade(show)}`}>
      {label} <ArrowRight className="h-3 w-3" />
      {show && <Guide text="Selesai. Lanjutkan ke langkah berikutnya." side="top-end" />}
    </button>
  ) : null;

// ---------- Mini BPMN atoms (shared with the feature scenes) ----------
export const Lane: React.FC<{ name: string; children?: React.ReactNode; last?: boolean }> = ({ name, children, last }) => (
  <div className={`relative flex h-[76px] items-center ${last ? '' : 'border-b border-neutral-200'}`}>
    <div className="flex h-full w-7 shrink-0 items-center justify-center border-r border-neutral-200 bg-neutral-50">
      <span className="-rotate-90 whitespace-nowrap text-[9px] font-semibold text-neutral-500">{name}</span>
    </div>
    <div className="relative h-full flex-1">{children}</div>
  </div>
);

export const Task: React.FC<{
  id?: string;
  x: number;
  y: number;
  label: string;
  on?: boolean;
  tone?: 'new' | 'warn' | 'bad' | 'focus';
  sla?: string;
  onClick?: () => void;
  guide?: string;
  side?: GuideSide;
}> = ({ id, x, y, label, on = true, tone, sla, onClick, guide, side }) => (
  <div
    data-demo={id}
    role={onClick ? 'button' : undefined}
    tabIndex={onClick ? 0 : undefined}
    onClick={onClick}
    onKeyDown={(e) => onClick && (e.key === 'Enter' || e.key === ' ') && onClick()}
    className={`absolute flex h-11 w-[24%] items-center justify-center rounded-lg border-2 px-1.5 text-center text-[9.5px] font-medium leading-tight transition-all duration-500 sm:w-[104px] ${
      tone === 'new' || tone === 'bad'
        ? 'border-neutral-950 bg-neutral-950 text-white'
        : tone === 'warn'
          ? 'border-dashed border-neutral-950 bg-neutral-100 text-neutral-900'
          : tone === 'focus'
            ? 'border-neutral-950 bg-white text-neutral-900 ring-4 ring-neutral-200'
            : 'border-neutral-800 bg-white text-neutral-800'
    } ${tone === 'bad' ? 'ring-4 ring-neutral-300' : ''} ${onClick ? 'cursor-pointer hover:-translate-y-0.5' : ''} ${on ? 'scale-100 opacity-100' : 'pointer-events-none scale-75 opacity-0'} ${guide ? 'z-30 ring-2 ring-neutral-950 ring-offset-2' : ''}`}
    style={{ left: `${x}%`, top: y }}
  >
    {label}
    {guide && <Guide text={guide} side={side} />}
    {sla && <span className="absolute -bottom-2 -right-2 rounded-full border border-neutral-300 bg-white px-1 text-[8px] text-neutral-600">{sla}</span>}
  </div>
);

export const Dot: React.FC<{ id?: string; x: number; y: number; end?: boolean; on?: boolean }> = ({ id, x, y, end, on = true }) => (
  <div
    data-demo={id}
    className={`absolute h-6 w-6 rounded-full bg-white transition-all duration-500 ${end ? 'border-[3px] border-neutral-900' : 'border-2 border-neutral-800'} ${on ? 'opacity-100' : 'opacity-0'}`}
    style={{ left: `${x}%`, top: y }}
  />
);

export const Gate: React.FC<{ id?: string; x: number; y: number; on?: boolean }> = ({ id, x, y, on = true }) => (
  <div data-demo={id} className={`absolute h-7 w-7 rotate-45 border-2 border-neutral-800 bg-white transition-all duration-500 ${on ? 'opacity-100' : 'opacity-0'}`} style={{ left: `${x}%`, top: y }}>
    <span className="absolute inset-0 flex -rotate-45 items-center justify-center text-[10px] font-bold">×</span>
  </div>
);

// ---------- 1. Unggah SOP ----------
export const UploadScene: React.FC<SceneProps> = ({ onNext }) => {
  const [s, setS] = useState(0); // 0 empty, 1 file + privacy, 2 generating, 3..6 logs, 7 done
  const seq = useSequence();
  const generate = () => {
    setS(2);
    seq.run([[600, () => setS(3)], [650, () => setS(4)], [650, () => setS(5)], [650, () => setS(6)], [500, () => setS(7)]]);
  };
  const logs = ['Teks dibaca dari PDF (OCR lokal)', 'AI menyusun jabatan, langkah, dan keputusan', 'Diperiksa dan diperbaiki sendiri (1 putaran)', 'bpmnlint: 0 galat'];
  return (
    <Stage>
      <div className="grid min-h-[360px] grid-cols-1 sm:grid-cols-[1fr_1.1fr]">
        <div className="space-y-3 border-b border-neutral-100 p-5 sm:border-b-0 sm:border-r">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400">Flowles AI</p>
            {s > 0 && <Reset onClick={() => { seq.clear(); setS(0); }} />}
          </div>
          <div className="rounded-xl bg-neutral-50 p-3 text-xs text-neutral-700">Tempel naskah SOP atau lampirkan PDF/DOCX.</div>
          <div className={fade(s >= 1)}>
            <div className="flex items-center gap-2 rounded-xl border border-neutral-200 bg-white p-2.5">
              <FileText className="h-4 w-4 text-neutral-900" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-neutral-900">sop-cuti-pegawai.pdf</p>
                <p className="text-[10px] text-neutral-500">3 halaman · 412 kata</p>
              </div>
            </div>
            <p className="mt-2 flex items-center gap-1.5 rounded-lg bg-neutral-100 px-2.5 py-1.5 text-[11px] text-neutral-800">
              <ShieldCheck className="h-3.5 w-3.5" /> 2 data pribadi disamarkan di server sebelum ke AI
            </p>
          </div>
          <div className="flex items-center gap-2 pt-1">
            <Btn onClick={() => setS(1)} guide={s === 0 ? 'Mulai di sini: lampirkan dokumen SOP. PDF hasil scan juga bisa.' : undefined} side="bottom-start" disabled={s > 0}>
              <Paperclip className="h-3.5 w-3.5" /> Lampirkan
            </Btn>
            <Btn dark onClick={generate} guide={s === 1 ? 'Data pribadi sudah disamarkan. Klik untuk menyusun diagramnya.' : undefined} side="bottom-start" disabled={s !== 1}>
              <Sparkles className="h-3.5 w-3.5" /> Buat diagram
            </Btn>
          </div>
        </div>
        <div className="space-y-2 bg-neutral-50/60 p-5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400">Log proses</p>
          {s < 2 && <p className="text-[11px] text-neutral-400">Belum ada proses.</p>}
          {logs.map((l, i) => (
            <p key={l} className={`flex items-center gap-2 text-xs text-neutral-800 ${fade(s >= 3 + i)}`}>
              <Check className="h-3.5 w-3.5" /> {l}
            </p>
          ))}
          {s === 2 && (
            <p className="flex items-center gap-2 text-xs text-neutral-500">
              <Loader2 className="h-3.5 w-3.5 animate-spin" /> Memproses…
            </p>
          )}
          <div className={`mt-3 space-y-2 rounded-xl border border-neutral-200 bg-white p-3 ${fade(s >= 7)}`}>
            <p className="text-xs font-semibold text-neutral-900">BPMN 2.0 siap · 14 elemen · 3 jabatan</p>
            <p className="text-[11px] text-neutral-500">Skor kualitas 100 · cakupan SOP 100%</p>
            <Next label="Lihat diagramnya" onClick={onNext} show={s >= 7} />
          </div>
        </div>
      </div>
    </Stage>
  );
};

// ---------- 2. Diagram & keterlacakan ----------
const SENTENCES: Record<string, string> = {
  ajukan: 'Pegawai mengajukan permohonan cuti melalui aplikasi kepegawaian.',
  periksa: 'Kepala Subbagian Umum memeriksa sisa cuti paling lama 1 hari kerja.',
  setujui: 'Kepala Bagian menyetujui permohonan cuti paling lama 2 hari kerja.',
};

/** A sequence flow between two diagram nodes (by `id`). `on` fades it with optional branches. */
export type Flow = { from: string; to: string; on?: boolean; label?: string };

type Box = { x: number; y: number; w: number; h: number; gate: boolean };

/**
 * Draws the sequence flows of a mini diagram as orthogonal arrows. Positions come from the nodes' layout
 * boxes (offsets, so hover and scale transitions don't move the lines) and follow resizes.
 */
export const Flows: React.FC<{ root: React.RefObject<HTMLDivElement | null>; flows: Flow[] }> = ({ root, flows }) => {
  const [boxes, setBoxes] = useState<Record<string, Box>>({});
  // A passive effect: the parent's ref is attached only after this component's layout effects run.
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const measure = () => {
      const next: Record<string, Box> = {};
      el.querySelectorAll<HTMLElement>('[data-demo]').forEach((n) => {
        let x = 0, y = 0, cur: HTMLElement | null = n;
        while (cur && cur !== el) {
          x += cur.offsetLeft;
          y += cur.offsetTop;
          cur = cur.offsetParent as HTMLElement | null;
        }
        if (cur !== el) return;
        const gate = n.className.includes('rotate-45');
        // A diamond's points reach past its unrotated box.
        const k = gate ? Math.SQRT2 : 1;
        const w = n.offsetWidth * k, h = n.offsetHeight * k;
        next[n.dataset.demo!] = { x: x + n.offsetWidth / 2 - w / 2, y: y + n.offsetHeight / 2 - h / 2, w, h, gate };
      });
      setBoxes(next);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [root]);

  const path = (a: Box, b: Box) => {
    const acx = a.x + a.w / 2, acy = a.y + a.h / 2, bcx = b.x + b.w / 2, bcy = b.y + b.h / 2;
    if (Math.abs(acy - bcy) < 6) {
      // Same lane: straight across, leftwards for a loop back.
      return bcx > acx ? `M${a.x + a.w} ${acy} H${b.x}` : `M${a.x} ${acy} H${b.x + b.w}`;
    }
    const down = bcy > acy;
    if (acx >= b.x && acx <= b.x + b.w) {
      // Target sits right above or below: go straight there.
      return `M${acx} ${down ? a.y + a.h : a.y} V${down ? b.y : b.y + b.h}`;
    }
    if (bcx > acx) {
      // Leave on the right, then turn into the target's top or bottom.
      return `M${a.x + a.w} ${acy} H${bcx} V${down ? b.y : b.y + b.h}`;
    }
    // Target lies behind: leave from the top or bottom, then run into its right side.
    return `M${acx} ${down ? a.y + a.h : a.y} V${bcy} H${b.x + b.w}`;
  };

  return (
    <svg aria-hidden className="pointer-events-none absolute inset-0 z-0 h-full w-full overflow-visible">
      <defs>
        <marker id="demo-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M0 0 L8 4 L0 8 z" fill="#171717" />
        </marker>
      </defs>
      {flows.map((f) => {
        const a = boxes[f.from], b = boxes[f.to];
        if (!a || !b) return null;
        const d = path(a, b);
        const on = f.on ?? true;
        return (
          <g key={f.from + f.to} className="transition-opacity duration-500" style={{ opacity: on ? 1 : 0 }}>
            <path d={d} fill="none" stroke="#171717" strokeWidth="1.5" strokeLinejoin="round" markerEnd="url(#demo-arrow)" />
            {f.label && (
              <text x={a.x + a.w / 2 + 8} y={a.gate && b.y < a.y ? a.y - 4 : a.y + a.h + 10} fontSize="8.5" fill="#525252">
                {f.label}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
};

export const DiagramScene: React.FC<SceneProps> = ({ onNext }) => {
  const [open, setOpen] = useState<string | null>(null);
  const [answer, setAnswer] = useState<'kembali' | 'tolak' | null>(null);
  const toggle = (k: string) => setOpen((o) => (o === k ? null : k));
  const diagram = useRef<HTMLDivElement>(null);
  return (
    <Stage badge="BPMN 2.0">
      <div className="relative min-h-[360px] p-4">
        <div className="mb-3 flex items-center justify-between">
          <p className="text-[11px] text-neutral-500">{open ? 'Kalimat SOP asal ditampilkan di bawah.' : 'Klik sebuah langkah untuk melihat kalimat SOP asalnya.'}</p>
          {answer && <Reset onClick={() => { setAnswer(null); setOpen(null); }} />}
        </div>
        <div ref={diagram} className="relative rounded-xl border border-neutral-200">
          <Flows
            root={diagram}
            flows={[
              { from: 'start', to: 'ajukan' },
              { from: 'ajukan', to: 'periksa' },
              { from: 'periksa', to: 'cukup' },
              { from: 'cukup', to: 'setujui', label: 'cukup' },
              { from: 'setujui', to: 'selesai' },
              { from: 'cukup', to: 'perbaiki', on: answer === 'kembali', label: 'tidak cukup' },
              { from: 'perbaiki', to: 'ajukan', on: answer === 'kembali' },
              { from: 'cukup', to: 'ditolak', on: answer === 'tolak', label: 'tidak cukup' },
            ]}
          />
          <Lane name="Pegawai">
            <Dot id="start" x={3} y={25} />
            <Task id="ajukan" x={12} y={16} label="Ajukan permohonan cuti" tone={open === 'ajukan' ? 'focus' : undefined} onClick={() => toggle('ajukan')} />
            <Task id="perbaiki" x={46} y={16} label="Perbaiki permohonan" on={answer === 'kembali'} tone="new" />
            <Dot id="ditolak" x={50} y={25} end on={answer === 'tolak'} />
          </Lane>
          <Lane name="Kasubbag Umum">
            <Task id="periksa" x={30} y={16} label="Periksa sisa cuti" sla="1 hari" tone={open === 'periksa' ? 'focus' : undefined} onClick={() => toggle('periksa')} guide={!open && !answer ? 'Klik langkah mana pun untuk melihat kalimat SOP asalnya.' : undefined} side="bottom" />
            <Gate id="cukup" x={55} y={23} />
          </Lane>
          <Lane name="Kepala Bagian" last>
            <Task id="setujui" x={64} y={16} label="Setujui permohonan" sla="2 hari" tone={open === 'setujui' ? 'focus' : undefined} onClick={() => toggle('setujui')} />
            <Dot id="selesai" x={90} y={25} end />
          </Lane>
        </div>
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className={`rounded-xl border border-neutral-200 bg-white p-3 ${open ? '' : 'opacity-50'}`}>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-neutral-400">Dari kalimat SOP</p>
            <p className="mt-1 text-[11px] leading-snug text-neutral-800">{open ? `“${SENTENCES[open]}”` : 'Pilih langkah di diagram.'}</p>
          </div>
          <div className="rounded-xl border border-neutral-200 bg-white p-3">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold text-neutral-900">
              <MessageSquareText className="h-3.5 w-3.5" /> AI butuh klarifikasi
            </p>
            {answer ? (
              <p className="mt-1 text-[11px] text-neutral-700">
                {answer === 'kembali' ? 'Diagram diperbarui: +1 langkah "Perbaiki permohonan" dan jalur kembalinya.' : 'Diagram diperbarui: jalur "Ditolak" berakhir dan pegawai diberi tahu.'}{' '}
                <Next label="Uji di engine" onClick={onNext} show />
              </p>
            ) : (
              <>
                <p className="mt-1 text-[11px] text-neutral-600">Apa yang terjadi bila sisa cuti tidak cukup?</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <Btn onClick={() => setAnswer('kembali')} guide={open ? 'AI bertanya, bukan menebak. Pilih jawaban, diagram langsung diperbarui.' : undefined} side="top-start">Dikembalikan ke pegawai</Btn>
                  <Btn onClick={() => setAnswer('tolak')}>Ditolak</Btn>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </Stage>
  );
};

// ---------- 3. Uji di engine ----------
export const EngineScene: React.FC<SceneProps> = ({ onNext }) => {
  const [formsOk, setFormsOk] = useState(false);
  const [run, setRun] = useState(0); // 0 idle, 1 running, 2..6 scenarios, 7 done
  const seq = useSequence();
  const checks: Array<[string, boolean]> = [
    ['Penanggung jawab tiap user task', true],
    ['Form isian tiap user task', formsOk],
    ['Kondisi tiap cabang keputusan', true],
    ['Implementasi service task', true],
  ];
  const scenarios = ['Berkas lengkap → disetujui', 'Berkas tidak lengkap → diperbaiki', 'Batas waktu pemeriksaan terlewat', 'Batas waktu persetujuan terlewat', 'Ditolak → pegawai diberi tahu'];
  const start = () => {
    setRun(1);
    seq.run([...[2, 3, 4, 5, 6].map((k) => [420, () => setRun(k)] as [number, () => void]), [300, () => setRun(7)]]);
  };
  return (
    <Stage>
      <div className="grid min-h-[360px] grid-cols-1 gap-4 p-5 sm:grid-cols-2">
        <div className="space-y-2">
          <p className="flex items-center justify-between text-xs font-semibold text-neutral-900">
            Kesiapan deploy
            <span className="text-[10px] font-medium text-neutral-500">{formsOk ? 'Tanpa pengaturan manual' : '1 pengaturan manual tersisa'}</span>
          </p>
          {checks.map(([c, ok]) => (
            <p key={c} className={`flex items-center gap-2 text-[11px] ${ok ? 'text-neutral-800' : 'font-semibold text-neutral-950'}`}>
              <span className={`flex h-3.5 w-3.5 items-center justify-center rounded-full border ${ok ? 'border-neutral-950 bg-neutral-950 text-white' : 'border-dashed border-neutral-950'}`}>
                {ok && <Check className="h-2.5 w-2.5" />}
              </span>
              {c}
            </p>
          ))}
          <div className="flex flex-wrap items-center gap-2 pt-2">
            {!formsOk && (
              <Btn onClick={() => setFormsOk(true)} guide="Satu form belum lengkap. Flowles mengisinya dari kalimat SOP." side="bottom-start">
                Lengkapi otomatis dari SOP
              </Btn>
            )}
            <Btn dark onClick={start} guide={formsOk && run === 0 ? 'Jalankan setiap jalur keputusan di engine Camunda 7.' : undefined} side="bottom-start" disabled={!formsOk || (run > 0 && run < 7)}>
              <GitBranch className="h-3.5 w-3.5" /> Uji semua jalur
            </Btn>
            {(formsOk || run > 0) && <Reset onClick={() => { seq.clear(); setRun(0); setFormsOk(false); }} />}
          </div>
        </div>
        <div className="space-y-1.5">
          <p className="text-xs font-semibold text-neutral-900">{run >= 7 ? '5 dari 5 skenario selesai di Camunda 7' : run >= 1 ? 'Menjalankan skenario di engine…' : 'Skenario'}</p>
          {scenarios.map((sc, i) => (
            <p key={sc} className={`flex items-center gap-2 rounded-lg border border-neutral-200 px-2.5 py-1.5 text-[11px] text-neutral-800 ${fade(run >= 2 + i)}`}>
              <Check className="h-3.5 w-3.5" /> S{i + 1} · {sc}
            </p>
          ))}
          <div className={`grid grid-cols-3 gap-1.5 pt-1 ${fade(run >= 7)}`}>
            {[
              ['2/2', 'cabang teruji'],
              ['4/4', 'akhir tercapai'],
              ['0', 'langkah terlewat'],
            ].map(([v, l]) => (
              <div key={l} className="rounded-lg bg-neutral-100 px-2 py-1.5">
                <p className="text-sm font-bold text-neutral-950">{v}</p>
                <p className="text-[9.5px] text-neutral-500">{l}</p>
              </div>
            ))}
          </div>
          <Next label="Pantau setelah berjalan" onClick={onNext} show={run >= 7} />
        </div>
      </div>
    </Stage>
  );
};

// ---------- 4. Pantau SLA & what-if ----------
type Change = 'eskalasi' | 'delegasi' | 'revisi';
const RESULTS: Record<Change, { label: string; avg: string; late: string; step: string }> = {
  eskalasi: { label: 'Eskalasi saat batas terlewat', avg: '4,1 hari', late: '0%', step: '52%' },
  delegasi: { label: 'Delegasi ke Plh (40% lebih cepat)', avg: '3,9 hari', late: '17%', step: '58%' },
  revisi: { label: 'Tanpa revisi berulang', avg: '4,3 hari', late: '83%', step: '92%' },
};

export const MonitorScene: React.FC<SceneProps> = () => {
  const [change, setChange] = useState<Change | null>(null);
  const rows: Array<[string, number, number, boolean]> = [
    ['Ajukan permohonan', 30, 0, false],
    ['Periksa sisa cuti', 45, 70, false],
    ['Setujui permohonan', 92, 55, true],
    ['Catat dan terbitkan surat', 35, 60, false],
  ];
  const r = change ? RESULTS[change] : null;
  return (
    <Stage badge="data simulasi">
      <div className="grid min-h-[360px] grid-cols-1 gap-5 p-5 sm:grid-cols-[1.2fr_1fr]">
        <div className="space-y-3">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-neutral-900">
            <Activity className="h-3.5 w-3.5" /> Waktu nyata per langkah vs batas waktu (garis)
          </p>
          {rows.map(([name, w, sla, late]) => (
            <div key={name} className="space-y-1">
              <p className="flex justify-between text-[11px] text-neutral-700">
                {name}
                <span className={late ? 'font-bold text-neutral-950' : 'text-neutral-400'}>
                  {late ? `${r ? r.late : '83%'} terlambat` : sla ? 'tepat waktu' : 'tanpa SLA'}
                </span>
              </p>
              <div className="relative h-2 rounded-full bg-neutral-100">
                <div className={`h-2 rounded-full transition-all duration-700 ${late ? 'bg-neutral-950' : 'bg-neutral-400'}`} style={{ width: late && r ? r.step : `${w}%` }} />
                {sla > 0 && <span className="absolute -top-1 h-4 w-0.5 bg-neutral-950" style={{ left: `${sla}%` }} />}
              </div>
            </div>
          ))}
        </div>
        <div className="space-y-3 rounded-xl border border-neutral-200 p-4">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-neutral-900">
            <Shuffle className="h-3.5 w-3.5" /> Simulasi what-if
          </p>
          <p className="text-[11px] text-neutral-600">Pilih perubahan untuk &ldquo;Setujui permohonan&rdquo;:</p>
          <div className="flex flex-col items-start gap-1.5">
            {(Object.keys(RESULTS) as Change[]).map((k) => (
              <Btn key={k} dark={change === k} onClick={() => setChange(k)} guide={!change && k === 'eskalasi' ? 'Pilih perubahan untuk melihat dampaknya sebelum SOP diubah.' : undefined} side="top-end">
                {RESULTS[k].label}
              </Btn>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2">
            {[
              ['Rata-rata waktu proses', '4,7 hari', r?.avg],
              ['Kasus terlambat', '83%', r?.late],
            ].map(([label, before, after]) => (
              <div key={label} className="rounded-lg bg-neutral-100 p-2.5">
                <p className="text-[10px] text-neutral-500">{label}</p>
                <p className="text-sm font-bold text-neutral-950">
                  <span className={after ? 'mr-1 font-medium text-neutral-400 line-through' : ''}>{before}</span>
                  {after}
                </p>
              </div>
            ))}
          </div>
          {change && <Reset onClick={() => setChange(null)} />}
        </div>
      </div>
    </Stage>
  );
};
