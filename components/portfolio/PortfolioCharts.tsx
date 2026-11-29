'use client';

import React, { useMemo, useRef, useState } from 'react';
import { ArrowRight, Clock, ExternalLink } from 'lucide-react';
import { InfoTip } from '@/components/ui/InfoTip';
import { SopListDialog } from '@/components/portfolio/SopListDialog';
import type { FlowNode, Handoff, SopSummary, Workload } from '@/lib/portfolio/portfolio';
import { formatMinutes } from '@/lib/validation/approvals';

/**
 * Charts of the Peta SOP. Plain HTML bars (no chart library): thin marks, a 2px surface gap between
 * segments, one legend for two series, a tooltip on every mark, and the numbers also in text beside
 * the bars so nothing is read from color alone. Colors come from the .viz tokens in globals.css.
 */

// ---------- Tooltip shared by the charts ----------
type Tip = { x: number; y: number; width: number; title: string; lines: string[] } | null;

function useTip() {
  const ref = useRef<HTMLDivElement>(null);
  const [tip, setTip] = useState<Tip>(null);
  const show = (e: React.MouseEvent, title: string, lines: string[]) => {
    const box = ref.current?.getBoundingClientRect();
    if (!box) return;
    // Inside a scrolling panel the tooltip sits in the scrolled content, so add the scroll offset.
    setTip({ x: e.clientX - box.left + (ref.current?.scrollLeft ?? 0), y: e.clientY - box.top + (ref.current?.scrollTop ?? 0), width: box.width, title, lines });
  };
  const hide = () => setTip(null);
  const node = tip && (
    <div
      role="tooltip"
      className="pointer-events-none absolute z-20 max-w-[260px] rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 px-2.5 py-1.5 text-xs shadow-lg"
      style={{ left: Math.max(0, Math.min(tip.x + 12, tip.width - 200)), top: tip.y + 12 }}
    >
      <p className="font-semibold text-neutral-900 dark:text-white">{tip.title}</p>
      {tip.lines.map((l, i) => (
        <p key={i} className="text-neutral-600 dark:text-neutral-300">
          {l}
        </p>
      ))}
    </div>
  );
  return { ref, show, hide, node };
}

/** A titled panel; its explanation sits behind the info icon so the title stays one short line. */
export const Card: React.FC<{ title: string; hint?: React.ReactNode; icon?: React.ReactNode; right?: React.ReactNode; children: React.ReactNode; className?: string }> = ({
  title,
  hint,
  icon,
  right,
  children,
  className = '',
}) => (
  <div className={`rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-4 space-y-3 min-w-0 ${className}`}>
    <div className="flex items-center gap-2 min-h-5">
      <p className="flex-1 min-w-0 text-sm font-semibold text-neutral-900 dark:text-white flex items-center gap-1.5">
        {icon}
        <span className="truncate">{title}</span>
        {hint && <InfoTip label={`Tentang ${title}`}>{hint}</InfoTip>}
      </p>
      {right}
    </div>
    {children}
  </div>
);

const Swatch: React.FC<{ color: string; label: string }> = ({ color, label }) => (
  <span className="inline-flex items-center gap-1.5 text-xs text-neutral-500 dark:text-neutral-400 whitespace-nowrap">
    <span className="w-2 h-2 rounded-sm" style={{ background: color }} /> {label}
  </span>
);

const Legend: React.FC<{ items: Array<[string, string]> }> = ({ items }) => (
  <span className="hidden sm:flex items-center gap-3 shrink-0">
    {items.map(([c, l]) => (
      <Swatch key={l} color={c} label={l} />
    ))}
  </span>
);

// ---------- Workload per position: approvals and other steps ----------
export const WorkloadChart: React.FC<{ workload: Workload[]; onPick: (actor: string) => void }> = ({ workload, onPick }) => {
  const { ref, show, hide, node } = useTip();
  // Longest bar first, so the busiest positions read at a glance.
  const rows = [...workload].sort((a, b) => b.steps - a.steps || b.approvals - a.approvals);
  const max = Math.max(1, ...rows.map((w) => w.steps));
  return (
    <Card
      title="Beban jabatan"
      hint={
        <>
          Berapa banyak langkah yang dikerjakan tiap jabatan di semua SOP yang dinilai. <b>Biru</b> adalah langkah persetujuan (menyetujui, menandatangani,
          memverifikasi), <b>oranye</b> langkah lainnya. Bar terpanjang adalah jabatan tersibuk, calon penyebab antrean. Klik nama jabatan untuk membuka
          panduan kerjanya.
        </>
      }
      right={<Legend items={[['var(--viz-series-1)', 'Persetujuan'], ['var(--viz-series-2)', 'Langkah lain']]} />}
    >
      <div ref={ref} className="relative space-y-1.5 max-h-[420px] overflow-y-auto pr-1" onMouseLeave={hide}>
        {rows.length === 0 && <p className="text-xs text-neutral-500">Belum ada langkah.</p>}
        {rows.map((w) => {
          const other = w.steps - w.approvals;
          const lines = [
            `${w.steps} langkah di ${w.sops} SOP`,
            `${w.approvals} persetujuan, ${other} langkah lain`,
            w.deadlineMinutes ? `Total batas waktu ${formatMinutes(w.deadlineMinutes)}` : 'Belum ada batas waktu',
            ...(w.withoutSla ? [`${w.withoutSla} langkah tanpa batas waktu`] : []),
          ];
          return (
            <button
              key={w.actor}
              onClick={() => onPick(w.actor)}
              onMouseMove={(e) => show(e, w.actor, lines)}
              className="w-full grid grid-cols-[minmax(0,9rem)_1fr_2.5rem] items-center gap-2 text-left group py-0.5"
            >
              <span className="text-xs text-neutral-700 dark:text-neutral-300 truncate group-hover:underline underline-offset-2">{w.actor}</span>
              <span className="flex h-3.5 gap-[2px]" style={{ width: `${Math.max(3, (w.steps / max) * 100)}%` }}>
                {w.approvals > 0 && <span className="h-full rounded-l-[4px] last:rounded-r-[4px]" style={{ flex: w.approvals, background: 'var(--viz-series-1)' }} />}
                {other > 0 && <span className="h-full first:rounded-l-[4px] rounded-r-[4px]" style={{ flex: other, background: 'var(--viz-series-2)' }} />}
              </span>
              <span className="text-xs tabular-nums text-right text-neutral-700 dark:text-neutral-300">{w.steps}</span>
            </button>
          );
        })}
        {node}
      </div>
    </Card>
  );
};

// ---------- Service time per SOP ----------
export const ServiceTimeChart: React.FC<{ summaries: SopSummary[]; selected: string | null; onSelect: (id: string) => void }> = ({ summaries, selected, onSelect }) => {
  const { ref, show, hide, node } = useTip();
  // Every SOP is listed (scroll inside the panel), so any of them can be opened in the flow view.
  const rows = summaries;
  const max = Math.max(1, ...rows.map((s) => s.totalMinutes));
  return (
    <Card
      title="Waktu layanan per SOP"
      hint={
        <>
          Jumlah batas waktu (SLA) semua langkah dalam satu SOP: perkiraan lama layanan terlama bila setiap langkah memakai seluruh batas waktunya.
          Langkah tanpa batas waktu tidak dihitung. Klik sebuah SOP untuk melihat alurnya di panel sebelah.
        </>
      }
    >
      <div ref={ref} className="relative space-y-1.5 max-h-[460px] overflow-y-auto pr-1" onMouseLeave={hide}>
        {rows.length === 0 && <p className="text-xs text-neutral-500">Belum ada SOP.</p>}
        {rows.map((s) => {
          const on = selected === s.sopId;
          const lines = [
            s.totalMinutes ? `Total ${formatMinutes(s.totalMinutes)}` : 'Belum ada batas waktu',
            `${s.steps.length} langkah · ${s.actors} jabatan · ${s.approvals} persetujuan`,
            ...(s.withoutSla ? [`${s.withoutSla} langkah tanpa batas waktu (tidak dihitung)`] : []),
          ];
          return (
            <button
              key={s.sopId}
              onClick={() => onSelect(s.sopId)}
              onMouseMove={(e) => show(e, s.sop, lines)}
              aria-pressed={on}
              className={`w-full grid grid-cols-[minmax(0,10rem)_1fr_auto] items-center gap-2 text-left rounded-md px-1 py-0.5 ${on ? 'bg-neutral-100 dark:bg-neutral-800' : ''}`}
            >
              <span className={`text-xs truncate ${on ? 'font-semibold text-neutral-900 dark:text-white' : 'text-neutral-700 dark:text-neutral-300'}`}>{s.sop}</span>
              <span className="h-3.5 flex items-center">
                {s.totalMinutes > 0 ? (
                  <span className="h-full rounded-r-[4px]" style={{ width: `${Math.max(2, (s.totalMinutes / max) * 100)}%`, background: 'var(--viz-series-1)' }} />
                ) : (
                  <span className="h-px w-full border-t border-dashed" style={{ borderColor: 'var(--viz-muted)' }} />
                )}
              </span>
              <span className="text-xs tabular-nums text-right whitespace-nowrap text-neutral-700 dark:text-neutral-300">{s.totalMinutes ? formatMinutes(s.totalMinutes) : '-'}</span>
            </button>
          );
        })}
        {node}
      </div>
    </Card>
  );
};

// ---------- Flow of one SOP: its own diagram in swimlanes, plus its timeline ----------
const LANE_W = 132;
const COL_W = 168;
const BOX_W = 136;
const BOX_H = 46;
const ROW_H = 70;

type Shape = { cx: number; cy: number; w: number; h: number };
/** The BPMN file in the editor, optionally with one step selected. */
const diagramUrl = (sopId: string, elementId?: string) => `/tools?id=${encodeURIComponent(sopId)}${elementId ? `&focus=${encodeURIComponent(elementId)}` : ''}`;
const sizeOf = (kind: FlowNode['kind']) => (kind === 'task' ? { w: BOX_W, h: BOX_H } : kind === 'decision' || kind === 'parallel' ? { w: 30, h: 30 } : { w: 24, h: 24 });

export const SopFlow: React.FC<{ summary: SopSummary | null }> = ({ summary }) => {
  const { ref, show, hide, node } = useTip();
  const layout = useMemo(() => {
    if (!summary) return null;
    const nodes = [...summary.flow.nodes].sort((a, b) => a.col - b.col);
    const lanes: string[] = [];
    for (const n of nodes) if (!lanes.includes(n.actor)) lanes.push(n.actor);
    // Nodes sharing a lane and a column (parallel branches) stack in sub-rows.
    const slot = new Map<string, number>();
    const rows = new Map<string, number>(lanes.map((l) => [l, 1]));
    const used = new Map<string, number>();
    for (const n of nodes) {
      const key = `${n.actor}|${n.col}`;
      const k = used.get(key) || 0;
      used.set(key, k + 1);
      slot.set(n.id, k);
      rows.set(n.actor, Math.max(rows.get(n.actor) || 1, k + 1));
    }
    const laneTop = new Map<string, number>();
    let y = 0;
    for (const l of lanes) {
      laneTop.set(l, y);
      y += (rows.get(l) || 1) * ROW_H;
    }
    const cols = Math.max(1, ...nodes.map((n) => n.col + 1));
    const shapes = new Map<string, Shape>();
    for (const n of nodes) {
      const { w, h } = sizeOf(n.kind);
      shapes.set(n.id, { cx: LANE_W + 16 + n.col * COL_W + BOX_W / 2, cy: (laneTop.get(n.actor) || 0) + (slot.get(n.id) || 0) * ROW_H + ROW_H / 2, w, h });
    }
    return { nodes, lanes, rows, laneTop, shapes, width: LANE_W + 16 + cols * COL_W, height: y };
  }, [summary]);

  if (!summary || !layout) {
    return (
      <Card title="Alur SOP">
        <p className="text-xs text-neutral-500">Pilih SOP di daftar untuk melihat alurnya.</p>
      </Card>
    );
  }
  const ends = summary.steps.reduce<number[]>((acc, s) => [...acc, (acc[acc.length - 1] || 0) + (s.minutes || 0)], []);
  const timed = summary.steps.filter((s) => s.minutes);
  const sliver = timed.length ? Math.max(...timed.map((s) => s.minutes!)) * 0.04 : 1;
  const total = summary.steps.reduce((n, s) => n + (s.minutes || sliver), 0) || 1;
  const fill = (s: { minutes: number | null; isApproval: boolean }) => (!s.minutes ? 'var(--viz-muted)' : s.isApproval ? 'var(--viz-series-1)' : 'var(--viz-series-2)');
  const stepTip = (s: SopSummary['steps'][number], i: number) => [
    s.actor,
    s.isApproval ? 'Langkah persetujuan' : 'Langkah kerja',
    s.minutes ? `Batas waktu ${formatMinutes(s.minutes)}, selesai paling lambat ${formatMinutes(ends[i])} sejak mulai` : 'Tanpa batas waktu',
  ];
  const nodeTip = (n: FlowNode) =>
    n.kind === 'task'
      ? [n.actor, n.isApproval ? 'Langkah persetujuan' : 'Langkah kerja', n.minutes ? `Batas waktu ${formatMinutes(n.minutes)}` : 'Tanpa batas waktu']
      : [n.actor, { start: 'Awal proses', end: 'Akhir proses', decision: 'Keputusan: satu cabang dipilih', parallel: 'Cabang paralel: dikerjakan bersamaan', timer: 'Menunggu waktu', task: '' }[n.kind]];
  const { shapes, width, height } = layout;

  return (
    <Card
      title={`Alur: ${summary.sop}`}
      hint={
        <>
          Diagram BPMN SOP terpilih, digambar ulang dari file aslinya: lingkaran tipis adalah <b>mulai</b>, lingkaran tebal <b>selesai</b>, belah ketupat{' '}
          <b>keputusan</b> (×) atau <b>cabang paralel</b> (+) dengan label cabangnya, dan kotak adalah langkah. Setiap <b>lajur</b> satu jabatan. Garis putus-putus
          adalah alur kembali (mis. dikembalikan untuk diperbaiki). Warna di kiri kotak: <b>biru</b> persetujuan, <b>oranye</b> langkah kerja, <b>abu-abu</b> tanpa
          batas waktu. Bar di atas adalah <b>linimasa</b>: panjang tiap blok sebanding dengan batas waktunya. Klik kotak mana pun, atau <b>Buka diagram</b>, untuk membuka file BPMN-nya.
        </>
      }
      right={
        <span className="flex items-center gap-3 shrink-0">
          <Legend
            items={[
              ['var(--viz-series-1)', 'Persetujuan'],
              ['var(--viz-series-2)', 'Langkah kerja'],
              ['var(--viz-muted)', 'Tanpa batas waktu'],
            ]}
          />
          <a
            href={diagramUrl(summary.sopId)}
            target="_blank"
            rel="noopener"
            className="h-8 px-3 rounded-full border border-neutral-200 dark:border-neutral-700 text-sm font-medium inline-flex items-center gap-1.5 text-neutral-800 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800"
          >
            Buka diagram <ExternalLink size={12} />
          </a>
        </span>
      }
    >
      <div ref={ref} className="relative space-y-3" onMouseLeave={hide}>
        <p className="text-xs text-neutral-500 tabular-nums">
          {summary.steps.length} langkah · {summary.actors} jabatan · {summary.approvals} persetujuan · total{' '}
          <b className="text-neutral-800 dark:text-neutral-200">{summary.totalMinutes ? formatMinutes(summary.totalMinutes) : 'belum ada batas waktu'}</b>
        </p>
        <div className="flex h-2.5 gap-[2px]" aria-label="Linimasa batas waktu">
          {summary.steps.map((s, i) => (
            <span
              key={i}
              onMouseMove={(e) => show(e, `${i + 1}. ${s.step}`, stepTip(s, i))}
              className="h-full first:rounded-l-[4px] last:rounded-r-[4px]"
              style={{ flex: (s.minutes || sliver) / total, background: fill(s), minWidth: 3 }}
            />
          ))}
        </div>
        <div className="overflow-x-auto rounded-lg border border-neutral-100 dark:border-neutral-800">
          <svg width={width} height={height} className="block text-neutral-900 dark:text-white" role="img" aria-label={`Diagram ${summary.sop}`}>
            <defs>
              <marker id="flow-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto">
                <path d="M0,0 L8,4 L0,8 z" fill="currentColor" opacity="0.5" />
              </marker>
            </defs>
            {layout.lanes.map((lane, l) => {
              const top = layout.laneTop.get(lane) || 0;
              const h = (layout.rows.get(lane) || 1) * ROW_H;
              return (
                <g key={lane}>
                  <rect x={0} y={top} width={width} height={h} fill={l % 2 ? 'var(--viz-seq-0)' : 'transparent'} />
                  <line x1={0} x2={width} y1={top + h} y2={top + h} stroke="var(--viz-grid)" />
                  <foreignObject x={8} y={top} width={LANE_W - 16} height={h}>
                    <div className="h-full flex items-center text-[11px] leading-tight text-neutral-500 dark:text-neutral-400" title={lane}>
                      <span className="line-clamp-3">{lane}</span>
                    </div>
                  </foreignObject>
                </g>
              );
            })}
            <line x1={LANE_W} x2={LANE_W} y1={0} y2={height} stroke="var(--viz-grid)" />
            {summary.flow.edges.map((e, k) => {
              const a = shapes.get(e.from);
              const b = shapes.get(e.to);
              if (!a || !b) return null;
              let d: string;
              let lx: number;
              let ly: number;
              if (e.back) {
                // A loop goes under both shapes and comes back into the earlier one from below.
                const yb = Math.max(a.cy + a.h / 2, b.cy + b.h / 2) + 12;
                d = `M${a.cx},${a.cy + a.h / 2} L${a.cx},${yb} L${b.cx},${yb} L${b.cx},${b.cy + b.h / 2 + 2}`;
                lx = (a.cx + b.cx) / 2;
                ly = yb - 3;
              } else {
                const x1 = a.cx + a.w / 2;
                const x2 = b.cx - b.w / 2;
                const mid = x1 + Math.max(10, (x2 - x1) / 2);
                d = a.cy === b.cy ? `M${x1},${a.cy} L${x2 - 2},${b.cy}` : `M${x1},${a.cy} L${mid},${a.cy} L${mid},${b.cy} L${x2 - 2},${b.cy}`;
                lx = a.cy === b.cy ? (x1 + x2) / 2 : mid + 4;
                ly = a.cy === b.cy ? a.cy - 5 : b.cy - 5;
              }
              return (
                <g key={k}>
                  <path d={d} fill="none" stroke="currentColor" strokeOpacity={0.4} strokeWidth={1.5} strokeDasharray={e.back ? '4 3' : undefined} markerEnd="url(#flow-arrow)" />
                  {e.label && (
                    <text x={lx} y={ly} fontSize={9} textAnchor={e.back || a.cy === b.cy ? 'middle' : 'start'} className="fill-neutral-500 dark:fill-neutral-400">
                      {e.label.length > 18 ? `${e.label.slice(0, 17)}…` : e.label}
                    </text>
                  )}
                </g>
              );
            })}
            {layout.nodes.map((n) => {
              const sh = shapes.get(n.id)!;
              const onMove = (ev: React.MouseEvent) =>
                show(ev, n.name || (n.kind === 'start' ? 'Mulai' : n.kind === 'end' ? 'Selesai' : 'Gateway'), [...nodeTip(n), 'Klik untuk membukanya di diagram']);
              const open = () => window.open(diagramUrl(summary.sopId, n.id), '_blank', 'noopener');
              if (n.kind === 'task') {
                const x = sh.cx - sh.w / 2;
                const y = sh.cy - sh.h / 2;
                return (
                  <g key={n.id} onMouseMove={onMove} onClick={open} className="cursor-pointer">
                    <rect x={x} y={y} width={sh.w} height={sh.h} rx={6} className="fill-white dark:fill-neutral-900" stroke="var(--viz-grid)" />
                    <rect x={x} y={y} width={3} height={sh.h} rx={1.5} fill={fill(n)} />
                    <foreignObject x={x + 8} y={y + 3} width={sh.w - 12} height={sh.h - 6}>
                      <div className="h-full flex flex-col justify-center text-[11px] leading-tight">
                        <span className="font-medium text-neutral-900 dark:text-white line-clamp-2">{n.name}</span>
                        <span className="text-neutral-500 tabular-nums">{n.minutes ? formatMinutes(n.minutes) : 'tanpa batas'}</span>
                      </div>
                    </foreignObject>
                  </g>
                );
              }
              if (n.kind === 'decision' || n.kind === 'parallel') {
                const r = sh.w / 2;
                return (
                  <g key={n.id} onMouseMove={onMove} onClick={open} className="cursor-pointer">
                    <path d={`M${sh.cx},${sh.cy - r} L${sh.cx + r},${sh.cy} L${sh.cx},${sh.cy + r} L${sh.cx - r},${sh.cy} z`} className="fill-white dark:fill-neutral-900" stroke="currentColor" strokeOpacity={0.55} />
                    <text x={sh.cx} y={sh.cy + 4} fontSize={12} textAnchor="middle" className="fill-neutral-600 dark:fill-neutral-300">
                      {n.kind === 'decision' ? '×' : '+'}
                    </text>
                    {n.name && (
                      <text x={sh.cx} y={sh.cy - r - 4} fontSize={9} textAnchor="middle" className="fill-neutral-600 dark:fill-neutral-300">
                        {n.name.length > 24 ? `${n.name.slice(0, 23)}…` : n.name}
                      </text>
                    )}
                  </g>
                );
              }
              return (
                <g key={n.id} onMouseMove={onMove} onClick={open} className="cursor-pointer">
                  <circle cx={sh.cx} cy={sh.cy} r={sh.w / 2} className="fill-white dark:fill-neutral-900" stroke="currentColor" strokeOpacity={0.6} strokeWidth={n.kind === 'end' ? 3 : 1.5} />
                  {n.kind === 'timer' && <circle cx={sh.cx} cy={sh.cy} r={sh.w / 2 - 3} fill="none" stroke="currentColor" strokeOpacity={0.6} />}
                </g>
              );
            })}
          </svg>
        </div>
        {node}
      </div>
    </Card>
  );
};

// ---------- Hand-offs between positions ----------
const SEQ = ['var(--viz-seq-1)', 'var(--viz-seq-2)', 'var(--viz-seq-3)', 'var(--viz-seq-4)', 'var(--viz-seq-5)'];

export const HandoffMatrix: React.FC<{ handoffs: Handoff[] }> = ({ handoffs }) => {
  const { ref, show, hide, node } = useTip();
  const [hover, setHover] = useState<{ from: string; to: string } | null>(null);
  const [picked, setPicked] = useState<Handoff | null>(null);
  const { actors, cell, max } = useMemo(() => {
    const weight = new Map<string, number>();
    for (const h of handoffs) {
      weight.set(h.from, (weight.get(h.from) || 0) + h.count);
      weight.set(h.to, (weight.get(h.to) || 0) + h.count);
    }
    const actors = Array.from(weight.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([a]) => a);
    const cell = new Map(handoffs.map((h) => [`${h.from}→${h.to}`, h]));
    return { actors, cell, max: Math.max(1, ...handoffs.map((h) => h.count)) };
  }, [handoffs]);
  const level = (n: number) => Math.min(SEQ.length - 1, Math.floor((n / max) * SEQ.length - 0.0001));
  const top = handoffs.slice(0, 5);
  const topMax = Math.max(1, ...top.map((h) => h.count));

  return (
    <Card
      title="Serah terima antar-jabatan"
      hint={
        <>
          Siapa menyerahkan pekerjaan kepada siapa. Baca dari <b>baris</b> (jabatan yang menyerahkan) ke <b>kolom</b> (jabatan yang menerima); angka di kotak
          adalah berapa kali itu terjadi di semua SOP yang dinilai, makin gelap makin sering. Arahkan kursor ke kotak untuk menyorot baris dan kolomnya, dan <b>klik</b> kotak untuk melihat SOP dan langkah mana saja yang dimaksud. Serah
          terima yang sering adalah titik rawan tertunda atau berkas tercecer.
        </>
      }
    >
      <div ref={ref} className="relative" onMouseLeave={() => (hide(), setHover(null))}>
        {actors.length < 2 ? (
          <p className="text-xs text-neutral-500">Belum ada serah terima antar-jabatan.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="border-separate text-xs" style={{ borderSpacing: 3 }}>
              <thead>
                <tr>
                  <th className="align-bottom text-left pb-1 pr-2">
                    <span className="inline-flex flex-col text-[11px] font-normal text-neutral-400 leading-tight">
                      <span>dari ↓</span>
                      <span>ke →</span>
                    </span>
                  </th>
                  {actors.map((a) => (
                    <th key={a} className="align-bottom h-28 w-9 p-0">
                      <span
                        title={a}
                        className={`block w-9 max-h-28 overflow-hidden text-ellipsis whitespace-nowrap text-left font-normal [writing-mode:vertical-rl] rotate-180 ${
                          hover?.to === a ? 'text-neutral-900 dark:text-white font-semibold' : 'text-neutral-500'
                        }`}
                      >
                        {a}
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {actors.map((from) => (
                  <tr key={from}>
                    <th
                      title={from}
                      className={`text-left font-normal pr-2 max-w-[10rem] truncate ${hover?.from === from ? 'text-neutral-900 dark:text-white font-semibold' : 'text-neutral-600 dark:text-neutral-300'}`}
                    >
                      {from}
                    </th>
                    {actors.map((to) => {
                      const h = cell.get(`${from}→${to}`);
                      const self = from === to;
                      const lv = h ? level(h.count) : -1;
                      const dim = hover && hover.from !== from && hover.to !== to;
                      const isPicked = picked?.from === from && picked?.to === to;
                      return (
                        <td
                          key={to}
                          onClick={() => h && setPicked(isPicked ? null : h)}
                          onMouseMove={(e) => {
                            setHover({ from, to });
                            if (h) show(e, `${from} → ${to}`, [`${h.count} kali serah terima`, `di ${h.sops} SOP`, 'Klik untuk melihat SOP-nya']);
                            else hide();
                          }}
                          className={`w-9 h-9 rounded-md text-center tabular-nums text-[13px] font-semibold transition-opacity ${h ? 'cursor-pointer' : ''} ${dim ? 'opacity-40' : ''} ${
                            isPicked || (hover?.from === from && hover?.to === to) ? 'ring-2 ring-neutral-900 dark:ring-white' : ''
                          }`}
                          style={{
                            background: self ? 'repeating-linear-gradient(45deg, transparent 0 4px, var(--viz-grid) 4px 5px)' : h ? SEQ[lv] : 'var(--viz-seq-0)',
                            color: lv >= 2 ? '#fff' : undefined,
                          }}
                        >
                          {h ? h.count : ''}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {actors.length >= 2 && (
          <div className="mt-3 flex items-center gap-2 text-[11px] text-neutral-500">
            <span>jarang</span>
            <span className="flex gap-[2px]">
              {SEQ.map((c, i) => (
                <span key={i} className="w-6 h-2.5 first:rounded-l-[4px] last:rounded-r-[4px]" style={{ background: c }} />
              ))}
            </span>
            <span>sering (maks. {max}×)</span>
            <span className="ml-auto">Kotak bergaris: jabatan yang sama</span>
          </div>
        )}

        {picked && (
          <SopListDialog
            title={
              <span className="flex items-center gap-1.5 min-w-0">
                <span className="truncate">{picked.from}</span>
                <ArrowRight size={14} className="text-neutral-400 shrink-0" />
                <span className="truncate">{picked.to}</span>
              </span>
            }
            subtitle={`${picked.count} kali serah terima di ${picked.sops} SOP`}
            rows={picked.items.map((it) => ({ sopId: it.sopId, sop: it.sop, elementId: it.fromId, detail: `${it.fromStep} → ${it.toStep}` }))}
            onClose={() => setPicked(null)}
          />
        )}

        {top.length > 0 && (
          <div className="mt-4 space-y-1.5">
            <p className="text-xs font-semibold text-neutral-900 dark:text-white">Serah terima terbanyak</p>
            {top.map((h) => (
              <button
                key={`${h.from}→${h.to}`}
                onClick={() => setPicked(picked?.from === h.from && picked?.to === h.to ? null : h)}
                className="w-full text-left grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_minmax(4rem,30%)_auto] items-center gap-2 text-xs rounded-lg px-1 -mx-1 py-0.5 hover:bg-neutral-50 dark:hover:bg-neutral-800"
              >
                <span className="truncate text-neutral-700 dark:text-neutral-300" title={h.from}>
                  {h.from}
                </span>
                <ArrowRight size={12} className="text-neutral-400" />
                <span className="truncate text-neutral-700 dark:text-neutral-300" title={h.to}>
                  {h.to}
                </span>
                <span className="h-2.5 rounded-r-[4px]" style={{ width: `${(h.count / topMax) * 100}%`, background: 'var(--viz-seq-3)' }} />
                <span className="tabular-nums text-neutral-500 whitespace-nowrap">
                  {h.count}× · {h.sops} SOP
                </span>
              </button>
            ))}
          </div>
        )}
        {node}
      </div>
    </Card>
  );
};
