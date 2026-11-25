'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { X, Play, Pause, RotateCcw, ChevronRight, ArrowUp, Flag, Quote } from 'lucide-react';
import type { SOPProcessExtraction } from '@/lib/types/process';
import { advance, choicesAt, currentStep, narrate, startRun, summarizeRun, type SimRun } from '@/lib/simulation/narrate';
import { summarizeProcess } from '@/lib/ai/assistant';
import { MessageText } from '@/components/chat/MessageText';
import { AiWorking } from '@/components/ui/AiWorking';

export interface SimHighlight {
  active: string | null;
  visited: string[];
  flows: string[];
}

interface Props {
  process: SOPProcessExtraction;
  onClose: () => void;
  /** Steps to show on the canvas (null clears it). */
  onHighlight: (h: SimHighlight | null) => void;
  /** Context for questions to the assistant. */
  ask: { sop: string; referenceIds: string[]; model?: string; orgType?: string | null };
  /** Send a correction to the chat as a change proposal (confirmed there). */
  onProposeChange: (userText: string, instruction: string) => void;
}

type QA = { stepId: string; question: string; answer?: string; error?: string; proposal?: string };

/** Text that types itself out; a click shows it all at once. */
const TypeText: React.FC<{ text: string; speed: number; onDone?: () => void }> = ({ text, speed, onDone }) => {
  const [shown, setShown] = useState(0);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  useEffect(() => {
    setShown(0);
    const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      setShown(text.length);
      doneRef.current?.();
      return;
    }
    let i = 0;
    const step = Math.max(1, Math.round(2 * speed));
    const id = setInterval(() => {
      i = Math.min(text.length, i + step);
      setShown(i);
      if (i >= text.length) {
        clearInterval(id);
        doneRef.current?.();
      }
    }, 18);
    return () => clearInterval(id);
  }, [text, speed]);
  const complete = shown >= text.length;
  return (
    <span
      onClick={() => {
        if (!complete) {
          setShown(text.length);
          doneRef.current?.();
        }
      }}
      className={complete ? '' : 'cursor-pointer'}
    >
      {text.slice(0, shown)}
      {!complete && <span className="inline-block w-[2px] h-3 align-middle bg-neutral-400 ml-0.5 animate-pulse" />}
    </span>
  );
};

/** Small round "assistant" mark next to the narration. */
const AssistantMark: React.FC<{ speaking?: boolean }> = ({ speaking }) => (
  <span className={`relative w-6 h-6 rounded-full shrink-0 bg-gradient-to-br from-sky-500 via-indigo-500 to-violet-500 ${speaking ? 'shadow-[0_0_0_3px_rgba(99,102,241,0.18)]' : ''}`}>
    <span className="absolute inset-[5px] rounded-full bg-white/90 dark:bg-neutral-900/90" />
    {speaking && <span className="absolute inset-0 rounded-full animate-ping bg-indigo-400/30" />}
  </span>
);

/**
 * Narrated simulation beside the canvas: the token walks the diagram, each step is explained (typed out),
 * the user picks the answer at decisions, can ask the assistant about the current step, or report that a
 * step is wrong (which becomes a change proposal in the chat).
 */
export const SimulationPanel: React.FC<Props> = ({ process, onClose, onHighlight, ask, onProposeChange }) => {
  const [run, setRun] = useState<SimRun>(() => startRun(process));
  const [typed, setTyped] = useState(false);
  const [auto, setAuto] = useState(false);
  const [speed, setSpeed] = useState<1 | 2>(1);
  const [qa, setQa] = useState<QA[]>([]);
  const [input, setInput] = useState('');
  const [mode, setMode] = useState<'ask' | 'flag'>('ask');
  const [asking, setAsking] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  const stepId = currentStep(run);
  const choices = useMemo(() => choicesAt(process, run), [process, run]);
  const narration = useMemo(() => (stepId ? narrate(process, stepId) : null), [process, stepId]);
  const total = useMemo(() => process.elements.filter((e) => e.type !== 'boundaryTimerEvent').length, [process]);
  const summary = useMemo(() => (run.done ? summarizeRun(process, run) : null), [process, run]);

  // Canvas follows the token.
  useEffect(() => {
    onHighlight({ active: stepId, visited: run.visited, flows: run.flows });
  }, [stepId, run, onHighlight]);
  useEffect(() => () => onHighlight(null), [onHighlight]);
  useEffect(() => {
    setTyped(false);
  }, [stepId]);
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end', behavior: 'smooth' });
  }, [stepId, qa, typed, run.done]);

  useEffect(() => {
    if (run.done) setAuto(false);
  }, [run.done]);

  const next = useCallback(
    (flowId?: string) => {
      setRun((r) => advance(process, r, flowId));
    },
    [process]
  );

  // Auto play: continue a moment after the text is typed, but stop at decisions and questions.
  useEffect(() => {
    if (!auto || !typed || run.done || choices.length || asking) return;
    const id = setTimeout(() => next(), speed === 2 ? 700 : 1400);
    return () => clearTimeout(id);
  }, [auto, typed, run.done, choices.length, asking, next, speed]);

  const restart = () => {
    abortRef.current?.abort();
    setRun(startRun(process));
    setQa([]);
    setAuto(false);
  };

  const send = async () => {
    const text = input.trim();
    if (!text || !narration || !stepId) return;
    setInput('');
    if (mode === 'flag') {
      onProposeChange(
        `Saat simulasi, langkah "${narration.title}" tidak sesuai: ${text}`,
        `Perbaiki langkah "${narration.title}" (id ${stepId}${narration.who ? `, pelaksana ${narration.who}` : ''}) sesuai masukan pengguna dari simulasi: ${text}. Jaga alur tetap valid.`
      );
      setQa((prev) => [...prev, { stepId, question: `Ditandai tidak sesuai: ${text}`, answer: 'Usulan perubahan dikirim ke chat. Periksa dan konfirmasi di sana; perubahannya akan disorot di diagram.' }]);
      setMode('ask');
      return;
    }
    setAuto(false);
    const entry: QA = { stepId, question: text };
    setQa((prev) => [...prev, entry]);
    setAsking(true);
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const res = await fetch('/api/chat-assist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          turns: [
            {
              sender: 'user',
              content: `Saya sedang menjalankan simulasi proses. Langkah saat ini: "${narration.title}"${narration.who ? ` oleh ${narration.who}` : ''}. Penjelasan langkah: ${narration.text}${narration.quote ? ` Kalimat SOP: "${narration.quote}".` : ''}\n\nPertanyaan saya: ${text}`,
            },
          ],
          sop: ask.sop,
          diagramSummary: summarizeProcess(process),
          referenceIds: ask.referenceIds,
          model: ask.model || undefined,
          orgType: ask.orgType || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Asisten tidak dapat menjawab.');
      const proposal = json.action?.kind === 'refine' ? String(json.action.instruction || '') : undefined;
      setQa((prev) => prev.map((q) => (q === entry ? { ...q, answer: String(json.reply || ''), proposal } : q)));
    } catch (err: any) {
      if (err?.name === 'AbortError') return;
      setQa((prev) => prev.map((q) => (q === entry ? { ...q, error: err?.message || 'Asisten tidak dapat menjawab.' } : q)));
    } finally {
      setAsking(false);
    }
  };

  const pastSteps = run.visited;

  return (
    <aside
      className="fixed z-40 right-3 top-[58px] bottom-12 w-[min(400px,calc(100vw-24px))] flex flex-col rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-2xl status-enter"
      aria-label="Simulasi proses"
    >
      {/* Header */}
      <div className="px-4 py-3 border-b border-neutral-100 dark:border-neutral-800 flex items-center gap-2.5">
        <AssistantMark speaking={!typed && !run.done} />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-neutral-900 dark:text-white">Simulasi proses</p>
          <p className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate">
            {run.done ? 'Selesai' : `Langkah ${pastSteps.length + 1}${narration?.who ? ` · ${narration.who}` : ''}`}
          </p>
        </div>
        <button onClick={onClose} aria-label="Tutup simulasi" className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-800 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800">
          <X size={16} />
        </button>
      </div>
      <div className="h-[2px] bg-neutral-100 dark:bg-neutral-800">
        <div className="h-full bg-indigo-500 transition-[width] duration-500" style={{ width: `${Math.min(100, Math.round(((pastSteps.length + (run.done ? 0 : 1)) / Math.max(1, total)) * 100))}%` }} />
      </div>

      {/* Story */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
        {pastSteps.map((id) => {
          const n = narrate(process, id);
          const questions = qa.filter((q) => q.stepId === id);
          return (
            <div key={id} className="space-y-1.5">
              <button onClick={() => onHighlight({ active: id, visited: run.visited, flows: run.flows })} className="w-full text-left flex items-start gap-2 text-[11px] text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-200">
                <span className="w-1.5 h-1.5 mt-1.5 rounded-full bg-indigo-300 dark:bg-indigo-700 shrink-0" />
                <span className="min-w-0">
                  <span className="font-medium">{n.title}</span>
                  {n.who && <span> · {n.who}</span>}
                </span>
              </button>
              {questions.map((q, i) => (
                <QaBlock key={i} qa={q} onPropose={onProposeChange} stepTitle={n.title} />
              ))}
            </div>
          );
        })}

        {narration && stepId && !run.done && (
          <div className="rounded-xl border border-indigo-100 dark:border-indigo-900/60 bg-indigo-50/40 dark:bg-indigo-950/20 p-3 space-y-2">
            <div className="flex items-start gap-2">
              <AssistantMark speaking={!typed} />
              <div className="min-w-0 space-y-1">
                <p className="text-xs font-semibold text-neutral-900 dark:text-white">
                  {narration.title}
                  {narration.who && <span className="font-normal text-neutral-500"> · {narration.who}</span>}
                </p>
                <p className="text-xs leading-relaxed text-neutral-800 dark:text-neutral-100">
                  <TypeText text={narration.text} speed={speed} onDone={() => setTyped(true)} />
                </p>
              </div>
            </div>
            {typed && (narration.quote || narration.facts.length > 0) && (
              <div className="pl-8 space-y-1.5 status-enter">
                {narration.quote && (
                  <p className="flex gap-1.5 text-[11px] text-neutral-600 dark:text-neutral-300">
                    <Quote size={11} className="mt-0.5 shrink-0 text-neutral-400" />
                    <span>
                      <span className="text-neutral-400">Dari SOP: </span>
                      {narration.quote}
                    </span>
                  </p>
                )}
                {narration.facts.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {narration.facts.map((f) => (
                      <span key={f} className={`text-[10px] px-1.5 py-0.5 rounded border ${f === 'Tanpa SLA' ? 'border-amber-300 text-amber-700 dark:text-amber-300' : 'border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300'}`}>
                        {f}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}
            {typed && choices.length > 0 && (
              <div className="pl-8 space-y-1.5 status-enter">
                {choices.map((c) => (
                  <button
                    key={c.flowId}
                    onClick={() => next(c.flowId)}
                    className="w-full text-left rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 px-2.5 py-1.5 hover:border-indigo-400 dark:hover:border-indigo-600"
                  >
                    <span className="block text-xs font-medium text-neutral-900 dark:text-white">{c.label}</span>
                    <span className="block text-[10px] font-mono text-neutral-500">{c.isDefault ? 'cabang bawaan (default flow)' : c.expression}</span>
                  </button>
                ))}
              </div>
            )}
            {qa
              .filter((q) => q.stepId === stepId)
              .map((q, i) => (
                <QaBlock key={i} qa={q} onPropose={onProposeChange} stepTitle={narration.title} />
              ))}
            {asking && <AiWorking label="Asisten menjawab pertanyaan Anda" className="pl-8" />}
          </div>
        )}

        {summary && (
          <div className="rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/60 dark:bg-emerald-950/20 p-3 space-y-1.5 status-enter">
            <p className="text-xs font-semibold text-emerald-900 dark:text-emerald-100">Simulasi selesai</p>
            <p className="text-xs leading-relaxed text-emerald-900/90 dark:text-emerald-100/90">{summary.text}</p>
            {summary.positions.length > 0 && <p className="text-[11px] text-emerald-800/80 dark:text-emerald-200/80">Jabatan: {summary.positions.join(' → ')}</p>}
            <button onClick={restart} className="text-[11px] px-2 py-1 rounded-md border border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-100">
              Coba jalur lain
            </button>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Controls */}
      <div className="border-t border-neutral-100 dark:border-neutral-800 px-3 pt-2 pb-3 space-y-2">
        <div className="flex items-center gap-1.5">
          <button onClick={restart} title="Ulangi dari awal" aria-label="Ulangi dari awal" className="p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800">
            <RotateCcw size={14} />
          </button>
          <button
            onClick={() => setAuto((v) => !v)}
            disabled={run.done}
            className="h-8 px-2.5 rounded-lg border border-neutral-300 dark:border-neutral-600 text-xs flex items-center gap-1 text-neutral-800 dark:text-neutral-100 disabled:opacity-40"
          >
            {auto ? <Pause size={13} /> : <Play size={13} />} {auto ? 'Jeda' : 'Putar otomatis'}
          </button>
          <button onClick={() => setSpeed((s) => (s === 1 ? 2 : 1))} className="h-8 px-2 rounded-lg text-xs text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800 tabular-nums" title="Kecepatan">
            {speed}×
          </button>
          <button
            onClick={() => next()}
            disabled={run.done || choices.length > 0}
            className="ml-auto h-8 px-3 rounded-lg bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-xs font-medium flex items-center gap-1 disabled:opacity-40"
            title={choices.length ? 'Pilih jawaban keputusan terlebih dahulu' : 'Langkah berikutnya'}
          >
            Berikutnya <ChevronRight size={14} />
          </button>
        </div>
        {!run.done && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
            className={`flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 ${mode === 'flag' ? 'border-amber-300 dark:border-amber-800' : 'border-neutral-200 dark:border-neutral-700'}`}
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={mode === 'flag' ? 'Apa yang salah di langkah ini?' : 'Tanya tentang langkah ini...'}
              className="min-w-0 flex-1 bg-transparent text-xs outline-none text-neutral-900 dark:text-neutral-100"
              disabled={asking}
            />
            <button
              type="button"
              onClick={() => setMode((m) => (m === 'flag' ? 'ask' : 'flag'))}
              title={mode === 'flag' ? 'Kembali ke bertanya' : 'Tandai langkah ini tidak sesuai'}
              aria-pressed={mode === 'flag'}
              className={`p-1 rounded-md ${mode === 'flag' ? 'text-amber-600 bg-amber-50 dark:bg-amber-950/40' : 'text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200'}`}
            >
              <Flag size={13} />
            </button>
            <button type="submit" disabled={!input.trim() || asking} aria-label="Kirim" className="p-1 rounded-full bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 disabled:opacity-30">
              <ArrowUp size={13} />
            </button>
          </form>
        )}
      </div>
    </aside>
  );
};

const QaBlock: React.FC<{ qa: QA; stepTitle: string; onPropose: (userText: string, instruction: string) => void }> = ({ qa, stepTitle, onPropose }) => (
  <div className="pl-8 space-y-1.5 status-enter">
    <p className="ml-auto w-fit max-w-[90%] rounded-2xl rounded-br-md bg-neutral-100 dark:bg-neutral-800 px-3 py-1.5 text-xs text-neutral-900 dark:text-neutral-100">{qa.question}</p>
    {qa.answer && (
      <div className="text-xs text-neutral-800 dark:text-neutral-100">
        <MessageText text={qa.answer} />
      </div>
    )}
    {qa.error && <p className="text-xs text-rose-600">{qa.error}</p>}
    {qa.proposal && (
      <button
        onClick={() => onPropose(`Dari simulasi, langkah "${stepTitle}": ${qa.question}`, qa.proposal!)}
        className="text-[10px] px-2 py-1 rounded-md border border-neutral-300 dark:border-neutral-600 text-neutral-800 dark:text-neutral-100"
      >
        Kirim usulan perubahan ke chat
      </button>
    )}
  </div>
);
