'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronUp, ChevronDown, Trash2, TerminalSquare } from 'lucide-react';
import type { PipelineEvent } from '@/lib/ai/pipelineLog';
import { CopyButton } from '@/components/chat/ChatPanel';

interface Props {
  events: PipelineEvent[];
  open: boolean;
  running: boolean;
  onToggle: () => void;
  onClear: () => void;
}

const LEVEL_CLASS: Record<PipelineEvent['level'], string> = {
  info: 'text-neutral-300',
  ok: 'text-emerald-400',
  warn: 'text-amber-300',
  error: 'text-rose-400',
};

const HEIGHT_KEY = 'flowles.logHeight';
const DEFAULT_HEIGHT = 140;
const MIN_HEIGHT = 72;
const maxHeight = () => (typeof window === 'undefined' ? 400 : Math.round(window.innerHeight * 0.5));
const clampHeight = (h: number) => Math.max(MIN_HEIGHT, Math.min(maxHeight(), Math.round(h)));

function storedHeight(): number {
  try {
    const v = Number(window.localStorage.getItem(HEIGHT_KEY));
    return Number.isFinite(v) && v > 0 ? clampHeight(v) : DEFAULT_HEIGHT;
  } catch {
    return DEFAULT_HEIGHT;
  }
}

const time = (at: number) => new Date(at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

export function logAsText(events: PipelineEvent[]): string {
  return events.map((e) => `${time(e.at)}  ${e.stage.padEnd(11)} ${e.message}`).join('\n');
}

/**
 * Process log, like the terminal panel of an IDE: every step the pipeline really ran for this chat
 * (model calls, validation, quality findings, self-repair rounds, normalization, bpmnlint, saves).
 */
export const ProcessLogPanel: React.FC<Props> = ({ events, open, running, onToggle, onClear }) => {
  const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (open) endRef.current?.scrollIntoView({ block: 'end' });
  }, [events, open]);
  // Height: dragged from the top edge (like an IDE panel), remembered per browser, at most half the window.
  const [height, setHeight] = useState(DEFAULT_HEIGHT);
  useEffect(() => setHeight(storedHeight()), []);
  const startResize = useCallback(
    (e: React.PointerEvent) => {
      e.preventDefault();
      const startY = e.clientY;
      const startH = height;
      let last = startH;
      const move = (ev: PointerEvent) => {
        last = clampHeight(startH + (startY - ev.clientY));
        setHeight(last);
      };
      const up = () => {
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
        document.body.style.cursor = '';
        try {
          window.localStorage.setItem(HEIGHT_KEY, String(last));
        } catch {
          // not remembered
        }
      };
      document.body.style.cursor = 'row-resize';
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
    },
    [height]
  );
  const problems = events.filter((e) => e.level === 'error').length;
  const warnings = events.filter((e) => e.level === 'warn').length;

  return (
    <section className="relative border-t border-neutral-200 dark:border-neutral-800 bg-neutral-950 text-neutral-200 shrink-0" aria-label="Log proses">
      {open && events.length > 0 && (
        <div
          onPointerDown={startResize}
          className="absolute -top-1 left-0 right-0 h-2 cursor-row-resize z-10 hover:bg-sky-500/40"
          role="separator"
          aria-orientation="horizontal"
          aria-label="Ubah tinggi log"
          title="Seret untuk mengubah tinggi log"
        />
      )}
      <div className="h-8 px-3 flex items-center gap-3 text-[11px] select-none">
        <button onClick={onToggle} className="flex items-center gap-1.5 font-semibold tracking-wide uppercase text-neutral-300 hover:text-white" aria-expanded={open}>
          <TerminalSquare size={13} />
          Log proses
          {open ? <ChevronDown size={13} /> : <ChevronUp size={13} />}
        </button>
        <span className="text-neutral-500">{events.length} baris</span>
        {problems > 0 && <span className="text-rose-400">{problems} galat</span>}
        {warnings > 0 && <span className="text-amber-300">{warnings} peringatan</span>}
        {running && <span className="text-sky-300 animate-pulse">● berjalan</span>}
        <span className="ml-auto flex items-center gap-2 text-neutral-400">
          {events.length > 0 && <CopyButton text={() => logAsText(events)} label="Salin log" size={13} className="hover:text-white" />}
          {events.length > 0 && (
            <button onClick={onClear} title="Bersihkan log" aria-label="Bersihkan log" className="p-0.5 rounded hover:text-white">
              <Trash2 size={13} />
            </button>
          )}
        </span>
      </div>
      {open && (
        <div
          className="overflow-y-auto px-3 pb-2 font-mono text-[11px] leading-[1.55]"
          style={events.length === 0 ? undefined : { height }}
        >
          {events.length === 0 ? (
            <p className="text-neutral-500">Belum ada proses di sesi ini. Log menampilkan setiap langkah AI saat diagram dibuat, diubah, atau saat asisten menjawab.</p>
          ) : (
            events.map((e, i) => (
              <div key={i} className="flex gap-3 whitespace-pre-wrap">
                <span className="text-neutral-500 shrink-0">{time(e.at)}</span>
                <span className="text-sky-300 shrink-0 w-[84px]">{e.stage}</span>
                <span className={LEVEL_CLASS[e.level]}>{e.message}</span>
              </div>
            ))
          )}
          <div ref={endRef} />
        </div>
      )}
    </section>
  );
};
