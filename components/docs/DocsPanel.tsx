'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { SOPProcessExtraction } from '@/lib/types/process';
import { traceProcess } from '@/lib/ai/trace';
import { Sparkles, Pencil, ScanSearch } from 'lucide-react';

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
}

export const DocsPanel: React.FC<DocsPanelProps> = ({
  currentText,
  onUpdateText,
  onGenerateBpmn,
  title,
  onTitleChange,
  process,
  selectedElementId,
  onSelectElement,
}) => {
  const [mode, setMode] = useState<'edit' | 'trace'>('edit');
  const selectedRef = useRef<HTMLSpanElement | null>(null);

  const trace = useMemo(
    () => (process && currentText.trim() ? traceProcess(process, currentText) : null),
    [process, currentText]
  );
  const selectedElement = process?.elements.find((e) => e.id === selectedElementId) || null;
  const selectedSentence = selectedElementId && trace ? trace.elementSentence[selectedElementId] ?? null : null;

  // Selecting an element on the canvas shows where it comes from in the SOP.
  useEffect(() => {
    if (selectedElementId && trace) setMode('trace');
  }, [selectedElementId, trace]);

  useEffect(() => {
    if (mode === 'trace') selectedRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [mode, selectedSentence]);

  const renderTrace = () => {
    if (!trace) return null;
    const pieces: React.ReactNode[] = [];
    let cursor = 0;
    for (const s of trace.sentences) {
      if (s.start > cursor) pieces.push(currentText.slice(cursor, s.start));
      const isSelected = s.index === selectedSentence;
      const covered = s.elementIds.length > 0;
      const tone = isSelected
        ? 'bg-blue-200/80 dark:bg-blue-500/40 ring-2 ring-blue-500 rounded'
        : covered
          ? 'bg-emerald-100/70 dark:bg-emerald-500/15 hover:bg-emerald-200/80 dark:hover:bg-emerald-500/30 cursor-pointer rounded'
          : s.isStep
            ? 'bg-amber-100/80 dark:bg-amber-500/20 rounded'
            : '';
      pieces.push(
        <span
          key={s.index}
          ref={isSelected ? selectedRef : undefined}
          className={`${tone} transition-colors`}
          title={
            covered
              ? `${s.elementIds.length} elemen: ${s.elementIds
                  .map((id) => process?.elements.find((e) => e.id === id)?.name || id)
                  .join(', ')}`
              : s.isStep
                ? 'Belum tergambar di diagram'
                : undefined
          }
          onClick={() => covered && onSelectElement?.(s.elementIds[0])}
        >
          {currentText.slice(s.start, s.end)}
        </span>
      );
      cursor = s.end;
    }
    if (cursor < currentText.length) pieces.push(currentText.slice(cursor));
    return pieces;
  };


  return (
    <div className="w-full h-full flex flex-col bg-white dark:bg-neutral-900 select-text relative transition-colors">
      {/* Document Content Area */}
      <div className="flex-1 overflow-y-auto px-6 sm:px-8 py-6 sm:py-8 space-y-4">
        {/* Document Title */}
        <input
          type="text"
          value={title}
          onChange={(e) => onTitleChange(e.target.value)}
          placeholder="Untitled File"
          className="w-full text-2xl sm:text-3xl font-bold text-neutral-900 dark:text-white placeholder-neutral-300 dark:placeholder-neutral-600 outline-none bg-transparent"
        />

        <p className="text-xs text-neutral-400 dark:text-neutral-500 font-normal">
          Tulis atau tempel naskah SOP di sini, lalu klik &quot;Buat Diagram BPMN&quot;.
        </p>

        {/* Traceability bar */}
        {trace && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-800/50 px-3 py-2 text-[11px] text-neutral-600 dark:text-neutral-300">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="font-semibold text-neutral-900 dark:text-white tabular-nums">
                Cakupan SOP: {trace.coverage.covered}/{trace.coverage.steps} kalimat ({trace.coverage.percent}%)
              </span>
              {mode === 'trace' && (
                <>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-sm bg-emerald-200 dark:bg-emerald-500/40" /> tergambar
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-sm bg-amber-200 dark:bg-amber-500/40" /> belum tergambar
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-sm bg-blue-300 dark:bg-blue-500/60" /> elemen terpilih
                  </span>
                </>
              )}
            </div>
            <button
              onClick={() => setMode(mode === 'trace' ? 'edit' : 'trace')}
              className="inline-flex items-center gap-1 rounded-lg border border-neutral-200 dark:border-neutral-700 px-2 py-1 font-medium hover:bg-white dark:hover:bg-neutral-800"
            >
              {mode === 'trace' ? <Pencil size={12} /> : <ScanSearch size={12} />}
              <span>{mode === 'trace' ? 'Edit teks' : 'Lihat sumber'}</span>
            </button>
          </div>
        )}
        {mode === 'trace' && selectedElement && selectedSentence === null && (
          <div className="rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/40 px-3 py-2 text-[11px] text-amber-900 dark:text-amber-100">
            &quot;{selectedElement.name || selectedElement.id}&quot; tidak disebut di SOP. Elemen ini asumsi AI atau
            tambahan struktur (gateway penggabung, titik mulai/akhir).
          </div>
        )}

        {/* Main Document: editable text, or the traceability view */}
        {mode === 'trace' && trace ? (
          <div
            className="w-full text-xs sm:text-sm text-neutral-900 dark:text-neutral-100 font-sans leading-relaxed pt-2 whitespace-pre-wrap break-words"
            onDoubleClick={() => setMode('edit')}
          >
            {renderTrace()}
          </div>
        ) : (
          <textarea
            value={currentText}
            onChange={(e) => onUpdateText(e.target.value)}
            placeholder={`1. Tujuan Prosedur:\n...\n2. Pihak Terkait:\n- Karyawan\n- Manajer\n\n3. Langkah-langkah:\na. Karyawan mengajukan berkas\nb. Manajer memeriksa kelengkapan...`}
            className="w-full h-[calc(100%-120px)] text-xs sm:text-sm text-neutral-900 dark:text-neutral-100 placeholder-neutral-300 dark:placeholder-neutral-600 outline-none resize-none font-sans leading-relaxed pt-2 bg-transparent"
          />
        )}
      </div>

      {/* Bottom bar: generate the diagram from this document */}
      <div className="h-12 border-t border-neutral-100 dark:border-neutral-800 px-4 flex items-center justify-between bg-white dark:bg-neutral-900 text-xs transition-colors">
        <span className="text-neutral-400 dark:text-neutral-500 tabular-nums">
          {currentText.trim() ? `${currentText.trim().split(/\s+/).length} kata` : 'Dokumen kosong'}
        </span>
        <button
          onClick={() => onGenerateBpmn(currentText)}
          disabled={!currentText.trim()}
          className="h-8 px-3 rounded-lg bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 font-semibold flex items-center gap-1.5 hover:bg-neutral-800 dark:hover:bg-neutral-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          title="Buat diagram BPMN dari naskah SOP ini"
        >
          <Sparkles size={14} />
          <span>Buat Diagram BPMN</span>
        </button>
      </div>
    </div>
  );
};
