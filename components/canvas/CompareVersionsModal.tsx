'use client';

import React, { useEffect, useRef } from 'react';
import { X, Plus, Minus, PenLine } from 'lucide-react';
import type { ProcessDiff } from '@/lib/bpmn/diff';
import { typeLabel } from '@/lib/bpmn/diff';

interface Props {
  beforeXml: string;
  afterXml: string;
  diff: ProcessDiff;
  onClose: () => void;
}

/** Read-only diagram with change markers (bpmn-js viewer, so nothing here can edit the real diagram). */
const DiagramView: React.FC<{ xml: string; markers: Array<[string, string]> }> = ({ xml, markers }) => {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let viewer: any = null;
    let alive = true;
    (async () => {
      // @ts-ignore no type declarations for the bundled build
      const Viewer = (await import('bpmn-js/dist/bpmn-navigated-viewer.production.min.js')).default;
      if (!alive || !ref.current) return;
      viewer = new Viewer({ container: ref.current });
      try {
        await viewer.importXML(xml);
        const canvas = viewer.get('canvas');
        const registry = viewer.get('elementRegistry');
        for (const [id, cls] of markers) if (registry.get(id)) canvas.addMarker(id, cls);
        canvas.zoom('fit-viewport', 'auto');
      } catch {
        // an invalid version simply stays empty
      }
    })();
    return () => {
      alive = false;
      viewer?.destroy();
    };
  }, [xml, markers]);
  return <div ref={ref} className="w-full h-full" />;
};

/**
 * Before and after an AI revision, side by side: removed elements in red on the left, added in green
 * and changed in amber on the right, with the change list underneath.
 */
export const CompareVersionsModal: React.FC<Props> = ({ beforeXml, afterXml, diff, onClose }) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const beforeMarkers = React.useMemo<Array<[string, string]>>(
    () => [...diff.removed.map((d) => [d.id, 'diff-removed'] as [string, string]), ...diff.flowsRemoved.map((id) => [id, 'diff-removed'] as [string, string])],
    [diff]
  );
  const afterMarkers = React.useMemo<Array<[string, string]>>(
    () => [
      ...diff.added.map((d) => [d.id, 'diff-added'] as [string, string]),
      ...diff.changed.map((d) => [d.id, 'diff-changed'] as [string, string]),
      ...diff.flowsAdded.map((id) => [id, 'diff-added'] as [string, string]),
    ],
    [diff]
  );

  return (
    <div className="fixed inset-0 z-[60] bg-black/50 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4" onClick={onClose}>
      <div
        className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-2xl shadow-2xl w-full max-w-7xl h-[90vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="Bandingkan versi diagram"
      >
        <div className="px-4 sm:px-5 py-3 border-b border-neutral-100 dark:border-neutral-800 flex items-center justify-between">
          <div>
            <p className="text-sm font-semibold text-neutral-900 dark:text-white">Bandingkan versi</p>
            <p className="text-[11px] text-neutral-500 dark:text-neutral-400">Sebelum dan sesudah perubahan. Hanya untuk dilihat; diagram Anda tidak berubah.</p>
          </div>
          <button onClick={onClose} aria-label="Tutup" className="p-2 rounded-lg text-neutral-400 hover:text-neutral-700 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800">
            <X size={18} />
          </button>
        </div>
        <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-2">
          {[
            { title: 'Sebelum', xml: beforeXml, markers: beforeMarkers, legend: diff.removed.length ? `${diff.removed.length} dihapus (merah)` : '' },
            { title: 'Sesudah', xml: afterXml, markers: afterMarkers, legend: [diff.added.length ? `${diff.added.length} baru (hijau)` : '', diff.changed.length ? `${diff.changed.length} diubah (kuning)` : ''].filter(Boolean).join(' · ') },
          ].map((side, i) => (
            <div key={side.title} className={`relative min-h-0 bg-[#fafbfc] dark:bg-neutral-950 ${i === 0 ? 'md:border-r border-b md:border-b-0 border-neutral-200 dark:border-neutral-800' : ''}`}>
              <div className="absolute top-3 left-3 z-10 flex items-center gap-2 rounded-lg bg-white/95 dark:bg-neutral-900/95 border border-neutral-200 dark:border-neutral-800 px-2.5 py-1 text-[11px]">
                <span className="font-semibold text-neutral-900 dark:text-white">{side.title}</span>
                {side.legend && <span className="text-neutral-500">{side.legend}</span>}
              </div>
              <DiagramView xml={side.xml} markers={side.markers} />
            </div>
          ))}
        </div>
        <ChangeList diff={diff} className="border-t border-neutral-100 dark:border-neutral-800 px-4 sm:px-5 py-3 max-h-[24vh] overflow-y-auto" />
      </div>
    </div>
  );
};

/** The change list (also used in the chat card). */
export const ChangeList: React.FC<{ diff: ProcessDiff; onSelect?: (id: string) => void; className?: string }> = ({ diff, onSelect, className = '' }) => {
  const row = (icon: React.ReactNode, color: string, id: string, name: string, type: string, detail?: string[], clickable = true) => (
    <li key={`${color}${id}`} className="flex items-start gap-1.5">
      <span className={`mt-0.5 shrink-0 ${color}`}>{icon}</span>
      <span className="min-w-0">
        {onSelect && clickable ? (
          <button onClick={() => onSelect(id)} className="text-left font-medium text-neutral-900 dark:text-neutral-100 hover:underline" title="Pilih di kanvas">
            {name}
          </button>
        ) : (
          <span className={`font-medium ${clickable ? 'text-neutral-900 dark:text-neutral-100' : 'text-neutral-500 line-through'}`}>{name}</span>
        )}
        <span className="text-neutral-400"> · {typeLabel(type)}</span>
        {detail?.map((d) => (
          <span key={d} className="block text-neutral-500 dark:text-neutral-400">
            {d}
          </span>
        ))}
      </span>
    </li>
  );
  return (
    <ul className={`space-y-1 text-[11px] ${className}`}>
      {diff.added.map((d) => row(<Plus size={11} strokeWidth={3} />, 'text-emerald-600', d.id, d.name, d.type))}
      {diff.changed.map((d) => row(<PenLine size={11} />, 'text-amber-600', d.id, d.name, d.type, d.changes))}
      {diff.removed.map((d) => row(<Minus size={11} strokeWidth={3} />, 'text-rose-600', d.id, d.name, d.type, undefined, false))}
      {!diff.added.length && !diff.changed.length && !diff.removed.length && (diff.flowsAdded.length > 0 || diff.flowsRemoved.length > 0) && (
        <li className="text-neutral-500">Hanya sambungan alur yang berubah ({diff.flowsAdded.length + diff.flowsRemoved.length} alur).</li>
      )}
    </ul>
  );
};
