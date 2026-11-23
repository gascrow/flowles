'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { SOPProcessExtraction } from '@/lib/types/process';
import { traceProcess } from '@/lib/ai/trace';
import { diffSopSentences } from '@/lib/ai/sopSync';
import { Sparkles, CheckCircle2, AlertTriangle, Plus, Check, Trash2, RefreshCw } from 'lucide-react';

interface DocsPanelProps {
  currentText: string;
  onUpdateText: (text: string) => void;
  onGenerateBpmn: (text: string) => void;
  title: string;
  onTitleChange: (title: string) => void;
  /** Current diagram, for traceability between SOP sentences and elements. */
  process?: SOPProcessExtraction | null;
  /** Element selected on the canvas: its source sentence is highlighted. */
  selectedElementId?: string | null;
  /** Clicking a traced sentence selects its element on the canvas. */
  onSelectElement?: (elementId: string) => void;
  /** Propose a diagram change in the chat (the user confirms it there). */
  /** Propose a diagram change in the chat (confirmed there). `sourceText`: the SOP sentence new elements quote. */
  onProposeChange?: (userText: string, instruction: string, sourceText?: string) => void;
  /** Accept an element the AI assumed: it is recorded in the SOP as a clarification. */
  onAcceptAssumption?: (elementId: string) => void;
  /** AI is working: action buttons are disabled. */
  busy?: boolean;
}

const TYPE_LABEL: Record<string, string> = {
  userTask: 'Tugas',
  serviceTask: 'Tugas sistem',
  manualTask: 'Tugas manual',
  exclusiveGateway: 'Keputusan',
  parallelGateway: 'Paralel',
};

/**
 * Document panel: the SOP text (Edit) and its traceability to the diagram (Telusur). Telusur lists
 * every SOP sentence with what it became in the diagram, offers to add sentences that are not modeled,
 * lists the elements the AI assumed (not in the SOP) to accept or remove, and warns when the text has
 * changed since the diagram was made.
 */
export const DocsPanel: React.FC<DocsPanelProps> = ({
  currentText,
  onUpdateText,
  onGenerateBpmn,
  title,
  onTitleChange,
  process,
  selectedElementId,
  onSelectElement,
  onProposeChange,
  onAcceptAssumption,
  busy = false,
}) => {
  const [mode, setMode] = useState<'edit' | 'trace'>('edit');
  const selectedRef = useRef<HTMLDivElement | null>(null);

  const trace = useMemo(
    () => (process && currentText.trim() ? traceProcess(process, currentText) : null),
    [process, currentText]
  );
  const changes = useMemo(() => (process ? diffSopSentences(process.sopNarrative, currentText) : { added: [], removed: [] }), [process, currentText]);
  const outOfSync = changes.added.length + changes.removed.length > 0;
  const selectedSentence = selectedElementId && trace ? trace.elementSentence[selectedElementId] ?? null : null;
  const elementName = (id: string) => process?.elements.find((e) => e.id === id)?.name || id;
  const assumptions = (trace?.inferredElementIds || []).map((id) => process!.elements.find((e) => e.id === id)!).filter(Boolean);

  // A new diagram opens the Telusur view; selecting an element on the canvas shows its source.
  const lastProcess = useRef<SOPProcessExtraction | null | undefined>(undefined);
  useEffect(() => {
    if (process && process !== lastProcess.current && currentText.trim()) setMode('trace');
    lastProcess.current = process;
  }, [process, currentText]);
  useEffect(() => {
    if (selectedElementId && trace) setMode('trace');
  }, [selectedElementId, trace]);
  useEffect(() => {
    if (mode === 'trace') selectedRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [mode, selectedSentence]);

  const tab = (id: 'trace' | 'edit', label: string) => (
    <button
      onClick={() => setMode(id)}
      aria-pressed={mode === id}
      className={`px-2.5 py-1 rounded-md text-[11px] font-medium ${
        mode === id ? 'bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white shadow-xs' : 'text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200'
      }`}
    >
      {label}
    </button>
  );

  return (
    <div className="w-full h-full flex flex-col bg-white dark:bg-neutral-900 select-text relative transition-colors">
      <div className="flex-1 overflow-y-auto px-6 sm:px-8 py-6 sm:py-8 space-y-4">
        <TitleField value={title} onChange={onTitleChange} />

        {!trace && (
          <p className="text-xs text-neutral-400 dark:text-neutral-500">Tulis atau tempel naskah SOP di sini, lalu klik &quot;Buat Diagram BPMN&quot;.</p>
        )}

        {/* Out of sync: the text changed after the diagram was made */}
        {process && outOfSync && (
          <div className="rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/40 px-3 py-2.5 text-[11px] text-amber-900 dark:text-amber-100 space-y-1.5">
            <p className="font-semibold flex items-center gap-1.5">
              <AlertTriangle size={13} /> Naskah berubah sejak diagram dibuat
            </p>
            <p>
              {changes.added.length > 0 && `${changes.added.length} kalimat baru/berubah`}
              {changes.added.length > 0 && changes.removed.length > 0 && ', '}
              {changes.removed.length > 0 && `${changes.removed.length} kalimat dihapus`}. Diagram belum mengikuti perubahan ini.
            </p>
            <button
              onClick={() => onGenerateBpmn(currentText)}
              disabled={busy}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-900 dark:bg-amber-200 text-white dark:text-amber-950 font-semibold disabled:opacity-40"
            >
              <RefreshCw size={12} /> Perbarui diagram
            </button>
          </div>
        )}

        {trace && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex rounded-lg bg-neutral-100 dark:bg-neutral-800 p-0.5">
              {tab('trace', 'Telusur')}
              {tab('edit', 'Edit')}
            </div>
            <span className="text-[11px] text-neutral-500 dark:text-neutral-400 tabular-nums">
              Cakupan {trace.coverage.covered}/{trace.coverage.steps} kalimat ({trace.coverage.percent}%)
              {assumptions.length > 0 && ` · ${assumptions.length} asumsi AI`}
            </span>
          </div>
        )}

        {mode === 'trace' && trace ? (
          <div className="space-y-4">
            {/* Every SOP sentence and what it became in the diagram */}
            <div className="space-y-1">
              {trace.sentences.map((s) => {
                const covered = s.elementIds.length > 0;
                const isSelected = s.index === selectedSentence;
                if (!s.isStep && !covered) {
                  return (
                    <p key={s.index} className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 pt-2 px-2">
                      {s.text}
                    </p>
                  );
                }
                return (
                  <div
                    key={s.index}
                    ref={isSelected ? selectedRef : undefined}
                    className={`rounded-lg px-2 py-1.5 flex gap-2 ${isSelected ? 'bg-blue-50 dark:bg-blue-950/40 ring-1 ring-blue-300 dark:ring-blue-800' : 'hover:bg-neutral-50 dark:hover:bg-neutral-800/50'}`}
                  >
                    <span className="pt-0.5 shrink-0">
                      {covered ? (
                        <CheckCircle2 size={13} className="text-emerald-600 dark:text-emerald-400" aria-label="tergambar" />
                      ) : (
                        <AlertTriangle size={13} className="text-amber-500" aria-label="belum tergambar" />
                      )}
                    </span>
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="text-xs sm:text-[13px] leading-relaxed text-neutral-900 dark:text-neutral-100">{s.text}</p>
                      {covered ? (
                        <div className="flex flex-wrap gap-1">
                          {s.elementIds.map((id) => (
                            <button
                              key={id}
                              onClick={() => onSelectElement?.(id)}
                              className={`text-[10px] px-1.5 py-0.5 rounded border ${
                                id === selectedElementId
                                  ? 'border-blue-300 bg-blue-100 dark:bg-blue-900/50 text-blue-800 dark:text-blue-200'
                                  : 'border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300 hover:border-neutral-400'
                              }`}
                              title="Pilih di kanvas"
                            >
                              {elementName(id)}
                            </button>
                          ))}
                        </div>
                      ) : (
                        <div className="flex items-center gap-2 text-[10px]">
                          <span className="text-amber-700 dark:text-amber-300">Belum tergambar di diagram</span>
                          {onProposeChange && (
                            <button
                              onClick={() =>
                                onProposeChange(
                                  `Tambahkan kalimat SOP ini ke diagram: "${s.text}"`,
                                  `Tambahkan ke diagram langkah dari kalimat SOP berikut, yang belum tergambar: "${s.text}". Tempatkan sesuai urutan SOP dan jaga alur tetap valid.`,
                                  s.text
                                )
                              }
                              disabled={busy}
                              className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded border border-neutral-300 dark:border-neutral-600 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-40"
                            >
                              <Plus size={10} /> Tambahkan ke diagram
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Elements the AI added that are not in the SOP */}
            {assumptions.length > 0 && (
              <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 p-3 space-y-2">
                <div>
                  <p className="text-xs font-semibold text-neutral-900 dark:text-white">Asumsi AI ({assumptions.length})</p>
                  <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                    Elemen ini tidak disebut di SOP. Terima bila memang benar (dicatat ke SOP sebagai klarifikasi), atau hapus dari diagram.
                  </p>
                </div>
                {assumptions.map((el) => (
                  <div key={el.id} className="flex items-center gap-2 rounded-lg border border-neutral-100 dark:border-neutral-800 px-2 py-1.5">
                    <button onClick={() => onSelectElement?.(el.id)} className="min-w-0 flex-1 text-left" title="Pilih di kanvas">
                      <span className="block text-xs text-neutral-900 dark:text-white truncate">{el.name || el.id}</span>
                      <span className="block text-[10px] text-neutral-500">
                        {TYPE_LABEL[el.type] || el.type}
                        {el.actor ? ` · ${el.actor}` : ''}
                      </span>
                    </button>
                    {onAcceptAssumption && (
                      <button
                        onClick={() => onAcceptAssumption(el.id)}
                        disabled={busy}
                        title="Terima dan catat ke SOP"
                        className="inline-flex items-center gap-0.5 text-[10px] px-1.5 py-1 rounded border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800 disabled:opacity-40"
                      >
                        <Check size={11} /> Terima
                      </button>
                    )}
                    {onProposeChange && (
                      <button
                        onClick={() =>
                          onProposeChange(
                            `Hapus "${el.name || el.id}" dari diagram (tidak ada di SOP).`,
                            `Hapus elemen "${el.name || el.id}" (id ${el.id}) dari diagram karena tidak disebut di SOP. Sambungkan kembali alurnya agar proses tetap valid.`,
                            ''
                          )
                        }
                        disabled={busy}
                        title="Usulkan penghapusan (dikonfirmasi di chat)"
                        className="inline-flex items-center gap-0.5 text-[10px] px-1.5 py-1 rounded border border-neutral-200 dark:border-neutral-700 hover:bg-rose-50 dark:hover:bg-rose-950/40 hover:text-rose-700 disabled:opacity-40"
                      >
                        <Trash2 size={11} /> Hapus
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <textarea
            value={currentText}
            onChange={(e) => onUpdateText(e.target.value)}
            placeholder={`1. Tujuan Prosedur:\n...\n2. Pihak Terkait:\n- Karyawan\n- Manajer\n\n3. Langkah-langkah:\na. Karyawan mengajukan berkas\nb. Manajer memeriksa kelengkapan...`}
            className="w-full min-h-[50vh] text-xs sm:text-sm text-neutral-900 dark:text-neutral-100 placeholder-neutral-300 dark:placeholder-neutral-600 outline-none resize-none font-sans leading-relaxed pt-2 bg-transparent"
          />
        )}
      </div>

      <div className="h-12 border-t border-neutral-100 dark:border-neutral-800 px-4 flex items-center justify-between bg-white dark:bg-neutral-900 text-xs transition-colors">
        <span className="text-neutral-400 dark:text-neutral-500 tabular-nums">
          {currentText.trim() ? `${currentText.trim().split(/\s+/).length} kata` : 'Dokumen kosong'}
        </span>
        <button
          onClick={() => onGenerateBpmn(currentText)}
          disabled={!currentText.trim() || busy}
          className="h-8 px-3 rounded-lg bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 font-semibold flex items-center gap-1.5 hover:bg-neutral-800 dark:hover:bg-neutral-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          title="Buat diagram BPMN dari naskah SOP ini"
        >
          <Sparkles size={14} />
          <span>{process ? 'Buat ulang diagram' : 'Buat Diagram BPMN'}</span>
        </button>
      </div>
    </div>
  );
};

/** Document title that wraps onto more lines instead of being cut off in a narrow panel. */
const TitleField: React.FC<{ value: string; onChange: (v: string) => void }> = ({ value, onChange }) => {
  const ref = React.useRef<HTMLTextAreaElement>(null);
  const grow = React.useCallback(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, []);
  React.useLayoutEffect(grow, [value, grow]);
  React.useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(grow);
    observer.observe(el);
    return () => observer.disconnect();
  }, [grow]);
  return (
    <textarea
      ref={ref}
      rows={1}
      value={value}
      onChange={(e) => onChange(e.target.value.replace(/\n/g, ' '))}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          e.currentTarget.blur();
        }
      }}
      placeholder="Untitled File"
      aria-label="Judul dokumen"
      style={{ overflowWrap: 'normal' }}
      className="block w-full resize-none overflow-hidden leading-tight text-2xl xl:text-3xl font-bold text-neutral-900 dark:text-white placeholder-neutral-300 dark:placeholder-neutral-600 outline-none bg-transparent"
    />
  );
};
