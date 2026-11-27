'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { SOPProcessExtraction } from '@/lib/types/process';
import { traceProcess } from '@/lib/ai/trace';
import { diffSopSentences } from '@/lib/ai/sopSync';
import { ApprovalSlaCard, type SlaSource } from './ApprovalSlaCard';
import { SopEditor } from './SopEditor';
import { DocsSourcesTab } from './DocsSourcesTab';
import { useSelectedReferences } from '@/lib/references/selection';
import { Sparkles, AlertTriangle, Plus, Check, RefreshCw, Trash2, Search } from 'lucide-react';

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
  /** Propose a diagram change in the chat (confirmed there). `sourceText`: the SOP sentence new elements quote. */
  onProposeChange?: (userText: string, instruction: string, sourceText?: string) => void;
  /** Accept an element the AI assumed: it is recorded in the SOP as a clarification. */
  onAcceptAssumption?: (elementId: string) => void;
  /** Set a deadline (SLA + reminder timer) on an approval. */
  onApplySla?: (elementId: string, duration: string, source?: SlaSource) => void;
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
 * Document panel: the SOP text (Edit), its traceability to the diagram (Telusur), and reference sources (Sumber).
 * Telusur lists every SOP sentence with what it became in the diagram.
 * Sumber manages reference files, web URLs, regulations and notes used by the AI.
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
  onApplySla,
  busy = false,
}) => {
  const [mode, setMode] = useState<'edit' | 'trace' | 'sources'>('edit');
  const selectedRef = useRef<HTMLElement | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [panelWidth, setPanelWidth] = useState<number>(400);
  const { selected: selectedRefs } = useSelectedReferences();

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        setPanelWidth(entry.contentRect.width);
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const isNarrow = panelWidth < 360;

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

  const tab = (id: 'edit' | 'trace' | 'sources', label: string, count?: number) => (
    <button
      onClick={() => setMode(id)}
      aria-pressed={mode === id}
      className={`h-8 rounded-full text-xs font-semibold transition-all inline-flex items-center whitespace-nowrap shrink-0 ${
        isNarrow ? 'px-2.5 gap-1' : 'px-3.5 gap-1.5'
      } ${
        mode === id
          ? 'bg-white dark:bg-neutral-900 text-neutral-900 dark:text-white shadow-xs font-bold'
          : 'text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200'
      }`}
    >
      <span>{label}</span>
      {count !== undefined && count > 0 && (
        <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-neutral-200 dark:bg-neutral-700 text-neutral-800 dark:text-neutral-200 tabular-nums">
          {count}
        </span>
      )}
    </button>
  );

  return (
    <div ref={containerRef} className="w-full h-full flex flex-col bg-white dark:bg-neutral-900 select-text relative transition-colors border-r border-neutral-200 dark:border-neutral-800">
      {/* Top Header: Height 64px, matching ChatPanel's h-[64px] perfectly */}
      <div className="h-[64px] px-3 sm:px-6 border-b border-neutral-100 dark:border-neutral-800 flex items-center justify-between shrink-0 gap-2 overflow-hidden">
        <div className="inline-flex rounded-full bg-neutral-100 dark:bg-neutral-800 p-1 border border-neutral-200/60 dark:border-neutral-700/60 shrink-0">
          {tab('edit', 'Edit')}
          {tab('trace', 'Telusur')}
          {tab('sources', 'Sumber', selectedRefs.length)}
        </div>

        {!isNarrow && (
          <div className="shrink-0 text-right truncate">
            {trace && mode === 'trace' ? (
              <span className="text-xs text-neutral-500 dark:text-neutral-400 tabular-nums whitespace-nowrap">
                Cakupan {trace.coverage.covered}/{trace.coverage.steps} ({trace.coverage.percent}%)
              </span>
            ) : mode === 'sources' ? (
              <span className="text-xs text-neutral-500 dark:text-neutral-400 tabular-nums whitespace-nowrap">
                {selectedRefs.length} aktif
              </span>
            ) : (
              <span className="text-xs text-neutral-400 dark:text-neutral-500 tabular-nums whitespace-nowrap">
                {currentText.trim() ? `${currentText.trim().split(/\s+/).length} kata` : 'Draf kosong'}
              </span>
            )}
          </div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-4">
        {mode !== 'sources' && (
          <TitleField value={title} onChange={onTitleChange} />
        )}

        {/* Out of sync: the text changed after the diagram was made */}
        {process && outOfSync && mode !== 'sources' && (
          <div className="rounded-full border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/40 px-3 py-2.5 text-[11px] text-amber-900 dark:text-amber-100 space-y-1.5">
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
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-900 dark:bg-amber-200 text-white dark:text-amber-950 font-semibold disabled:opacity-40"
            >
              <RefreshCw size={12} /> Perbarui diagram
            </button>
          </div>
        )}

        {mode === 'sources' ? (
          <DocsSourcesTab isNarrow={isNarrow} />
        ) : mode === 'trace' ? (
          trace ? (
            <div className="space-y-4">
              {/* Approval layers and deadlines (computed from the diagram) */}
              {process && <ApprovalSlaCard process={process} onSelectElement={onSelectElement} onApplySla={onApplySla} busy={busy} />}

              {/* Every SOP sentence on a timeline, and what it became in the diagram */}
              <ol className="relative">
                <span className="absolute left-[6px] top-2 bottom-2 w-px bg-neutral-300 dark:bg-neutral-700" aria-hidden />
                {trace.sentences.map((s) => {
                  const covered = s.elementIds.length > 0;
                  const isSelected = s.index === selectedSentence;
                  if (!s.isStep && !covered) {
                    return (
                      <li key={s.index} className="relative pl-6 pt-3 pb-1 first:pt-0">
                        <span className="absolute left-[3px] top-[18px] first:top-[6px] w-[7px] h-[7px] rounded-full border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-900" aria-hidden />
                        <p className="text-[11px] font-medium uppercase tracking-wide text-neutral-400 dark:text-neutral-500">{s.text}</p>
                      </li>
                    );
                  }
                  return (
                    <li key={s.index} ref={isSelected ? (selectedRef as React.Ref<HTMLLIElement>) : undefined} className="relative pl-6 py-1.5">
                      <span
                        className={`absolute left-0 top-[9px] w-[13px] h-[13px] rounded-full ring-4 ring-white dark:ring-neutral-900 flex items-center justify-center ${
                          covered ? 'bg-emerald-500' : 'bg-amber-400'
                        } ${isSelected ? 'scale-125' : ''} transition-transform`}
                        aria-label={covered ? 'tergambar' : 'belum tergambar'}
                      >
                        {covered ? <Check size={8} strokeWidth={4} className="text-white" /> : <span className="w-1 h-1 rounded-full bg-white" />}
                      </span>
                      <div className={`rounded-full px-2 py-1 -mx-2 ${isSelected ? 'bg-blue-50 dark:bg-blue-950/40' : ''}`}>
                        <p className="text-[13px] leading-relaxed text-neutral-800 dark:text-neutral-100">{s.text}</p>
                        {covered ? (
                          <div className="mt-1 flex flex-wrap gap-1">
                            {s.elementIds.map((id) => (
                              <button
                                key={id}
                                onClick={() => onSelectElement?.(id)}
                                className={`text-[10px] px-1.5 py-px rounded-full ${
                                  id === selectedElementId
                                    ? 'bg-blue-600 text-white'
                                    : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-neutral-700'
                                }`}
                                title="Pilih di kanvas"
                              >
                                {elementName(id)}
                              </button>
                            ))}
                          </div>
                        ) : (
                          <div className="mt-1 flex items-center gap-2 text-[10px]">
                            <span className="text-amber-700 dark:text-amber-300">Belum tergambar</span>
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
                                className="inline-flex items-center gap-0.5 text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-white underline underline-offset-2 disabled:opacity-40"
                              >
                                <Plus size={10} /> Tambahkan ke diagram
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ol>

              {/* Elements the AI added that are not in the SOP */}
              {assumptions.length > 0 && (
                <div className="rounded-full border border-neutral-200 dark:border-neutral-800 p-3 space-y-2">
                  <div>
                    <p className="text-md font-semibold text-neutral-900 dark:text-white">Asumsi AI ({assumptions.length})</p>
                    <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                      Elemen ini tidak disebut di SOP. Terima bila memang benar (dicatat ke SOP sebagai klarifikasi), atau hapus dari diagram.
                    </p>
                  </div>
                  {assumptions.map((el) => (
                    <div key={el.id} className="flex items-center gap-2 rounded-full border border-neutral-100 dark:border-neutral-800 px-2 py-1.5">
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
            <div className="rounded-xl border border-dashed border-neutral-300 dark:border-neutral-700 p-8 text-center space-y-3">
              <div className="w-10 h-10 rounded-full bg-grey dark:bg-black text-black dark:text-white flex items-center justify-center mx-auto">
                <Search size={18} />
              </div>
              <div>
                <h4 className="text-md font-semibold text-neutral-900 dark:text-white">Penelusuran Kalimat ke BPMN</h4>
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-1 max-w-sm mx-auto leading-relaxed">
                  Belum ada diagram BPMN yang dibuat. Tuliskan naskah SOP pada tab <b>Edit</b> atau pilih <b>Sumber</b> referensi, lalu klik <b>Buat Diagram BPMN</b> untuk melihat pemetaan setiap kalimat ke simpul proses secara interaktif.
                </p>
              </div>
              <button
                onClick={() => setMode('edit')}
                className="h-7 px-3 rounded-full bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 text-neutral-800 dark:text-neutral-200 text-xs font-medium inline-flex items-center gap-1 transition-colors"
              >
                Tulis Naskah di Tab Edit
              </button>
            </div>
          )
        ) : (
          <SopEditor value={currentText} onChange={onUpdateText} title={title} />
        )}
      </div>

      <div className="h-[56px] border-t border-neutral-100 dark:border-neutral-800 px-3 sm:px-6 flex items-center justify-between bg-white dark:bg-neutral-900 text-md sm:text-sm transition-colors shrink-0 gap-2">
        <span className="text-neutral-500 dark:text-neutral-400 text-xs tabular-nums truncate min-w-0">
          {mode === 'sources'
            ? `${selectedRefs.length} acuan aktif`
            : currentText.trim() ? `${currentText.trim().split(/\s+/).length} kata` : 'Dokumen kosong'}
        </span>
        <button
          onClick={() => onGenerateBpmn(currentText)}
          disabled={!currentText.trim() || busy}
          className="h-8.5 px-3.5 py-1.5 rounded-full bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-xs sm:text-sm font-semibold flex items-center gap-1.5 hover:bg-neutral-800 dark:hover:bg-neutral-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors shrink-0 shadow-xs whitespace-nowrap"
          title="Buat diagram BPMN dari naskah SOP ini"
        >
          <Sparkles size={14} />
          <span>{process ? 'Buat ulang' : 'Buat BPMN'}</span>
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
      className="block w-full resize-none overflow-hidden leading-tight text-xl sm:text-2xl font-bold text-neutral-900 dark:text-white placeholder-neutral-300 dark:placeholder-neutral-600 outline-none bg-transparent"
    />
  );
};
