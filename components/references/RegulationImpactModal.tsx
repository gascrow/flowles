'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { X, GitCompare, Upload, Loader2, CheckCircle2, AlertTriangle, ExternalLink, Clock, Plus, Minus } from 'lucide-react';
import { type ReferenceRow, createReference, getReference } from '@/lib/api/references';
import { getDiagram, listDiagrams, updateDiagram, type DiagramDetail } from '@/lib/api/diagrams';
import { applyDeadlineUpdate, diffRegulation, impactOnProcess, wordDiff, type RegulationDiff, type StepImpact } from '@/lib/references/impact';
import { generateBpmnXml } from '@/lib/bpmn/xmlGenerator';
import { ProgressGlide, ShimmerText } from '@/components/ui/AiWorking';

interface Affected {
  diagram: DiagramDetail;
  impacts: StepImpact[];
}

const KIND: Record<StepImpact['kind'], { label: string; tone: string }> = {
  deadline: { label: 'Batas waktu berubah', tone: 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200' },
  new: { label: 'Aturan baru', tone: 'bg-sky-50 dark:bg-sky-950/40 text-sky-800 dark:text-sky-200' },
  removed: { label: 'Batas waktu dihapus', tone: 'bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200' },
  review: { label: 'Perlu ditinjau', tone: 'bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-200' },
};

const MAX_DIAGRAMS = 60;

/**
 * Dampak perubahan peraturan: pick the revised version of a regulation (from the library or a new
 * upload), see what changed article by article, and which SOP steps in all your diagrams are affected.
 * Changed deadlines are applied by code in one click; everything else links to the SOP for review.
 */
export const RegulationImpactModal: React.FC<{ base: ReferenceRow; rows: ReferenceRow[]; onClose: () => void; onUploaded: () => void }> = ({ base, rows, onClose, onUploaded }) => {
  const [newId, setNewId] = useState('');
  const [diff, setDiff] = useState<RegulationDiff | null>(null);
  const [affected, setAffected] = useState<Affected[] | null>(null);
  const [checked, setChecked] = useState(0);
  const [phase, setPhase] = useState<'idle' | 'reading' | 'scanning' | 'done'>('idle');
  const [error, setError] = useState('');
  const [applied, setApplied] = useState<Record<string, 'busy' | 'ok' | string>>({});
  const fileRef = useRef<HTMLInputElement>(null);
  const others = rows.filter((r) => r.id !== base.id);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const run = async (revisedId: string) => {
    setError('');
    setDiff(null);
    setAffected(null);
    setApplied({});
    setPhase('reading');
    try {
      const [oldRef, newRef] = await Promise.all([getReference(base.id), getReference(revisedId)]);
      const oldDoc = { id: oldRef.id, title: oldRef.title, text: oldRef.text };
      const newDoc = { id: newRef.id, title: newRef.title, text: newRef.text };
      const d = diffRegulation(oldDoc.text, newDoc.text);
      setDiff(d);
      if (!d.hasArticles) throw new Error('Tidak ada "Pasal" di kedua dokumen. Fitur ini membandingkan peraturan pasal per pasal.');
      setPhase('scanning');
      const list = (await listDiagrams()).filter((r) => !r.deleted_at && r.has_diagram !== false).slice(0, MAX_DIAGRAMS);
      const found: Affected[] = [];
      for (let i = 0; i < list.length; i += 4) {
        const batch = await Promise.all(list.slice(i, i + 4).map((r) => getDiagram(r.id).catch(() => null)));
        for (const detail of batch) {
          if (!detail?.process) continue;
          const impacts = impactOnProcess(detail.process, oldDoc, newDoc, d);
          if (impacts.length) found.push({ diagram: detail, impacts });
        }
        setChecked(Math.min(list.length, i + 4));
      }
      setAffected(found);
      setPhase('done');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membandingkan dokumen.');
      setPhase('done');
    }
  };

  const uploadRevision = async (file: File) => {
    setError('');
    setPhase('reading');
    try {
      const form = new FormData();
      form.append('file', file);
      const res = await fetch('/api/upload-sop', { method: 'POST', body: form });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || typeof json.content !== 'string') throw new Error(json.error || `Gagal membaca ${file.name}.`);
      const ext = file.name.slice(file.name.lastIndexOf('.')).toLowerCase();
      const row = await createReference({
        title: `${base.title} (versi baru)`,
        filename: typeof json.filename === 'string' ? json.filename : file.name,
        kind: ext.slice(1),
        size: file.size,
        pages: typeof json.pages === 'number' ? json.pages : undefined,
        text: json.content,
      });
      onUploaded();
      setNewId(row.id);
      await run(row.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengunggah versi baru.');
      setPhase('idle');
    }
  };

  /** Apply the deadline changes of one diagram (all of them, or one step) and save it. */
  const apply = async (a: Affected, only?: StepImpact) => {
    const items = (only ? [only] : a.impacts).filter((i) => i.kind === 'deadline' || i.kind === 'new');
    const keys = items.map((i) => `${a.diagram.id}:${i.elementId}`);
    setApplied((s) => ({ ...s, ...Object.fromEntries(keys.map((k) => [k, 'busy'])) }));
    try {
      const fresh = await getDiagram(a.diagram.id);
      let process = fresh.process!;
      for (const item of items) {
        const next = applyDeadlineUpdate(process, item);
        if (next) process = next;
      }
      const xml = generateBpmnXml(process, { isSwimlane: /<(bpmn:)?laneSet\b/.test(fresh.xml || '') });
      await updateDiagram(a.diagram.id, { process, xml, elementsCount: process.elements.length });
      setApplied((s) => ({ ...s, ...Object.fromEntries(keys.map((k) => [k, 'ok'])) }));
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menyimpan.';
      setApplied((s) => ({ ...s, ...Object.fromEntries(keys.map((k) => [k, msg])) }));
    }
  };

  const totals = useMemo(() => {
    const steps = (affected || []).reduce((n, a) => n + a.impacts.length, 0);
    const actionable = (affected || []).reduce((n, a) => n + a.impacts.filter((i) => i.kind === 'deadline' || i.kind === 'new').length, 0);
    return { steps, actionable, deadlineArticles: (diff?.changes || []).filter((c) => c.deadlinesBefore.join() !== c.deadlinesAfter.join()).length };
  }, [affected, diff]);

  const btn = 'inline-flex items-center gap-1 text-[11px] px-2.5 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-600 text-neutral-800 dark:text-neutral-100 hover:bg-neutral-50 dark:hover:bg-neutral-800 disabled:opacity-50';

  return (
    <div className="fixed inset-0 z-[60] bg-black/40 backdrop-blur-sm flex items-center justify-center p-4" onClick={onClose}>
      <div className="w-full max-w-3xl max-h-[calc(100vh-32px)] flex flex-col rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-2xl" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Dampak perubahan peraturan">
        <div className="px-5 py-3.5 border-b border-neutral-100 dark:border-neutral-800 flex items-center gap-2">
          <GitCompare size={16} />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-neutral-900 dark:text-white">Dampak perubahan peraturan</p>
            <p className="text-[11px] text-neutral-500 truncate">Versi lama: {base.title}</p>
          </div>
          <button onClick={onClose} aria-label="Tutup" className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-800 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800">
            <X size={16} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-neutral-600 dark:text-neutral-300">Versi baru:</span>
            <select
              value={newId}
              onChange={(e) => {
                setNewId(e.target.value);
                if (e.target.value) run(e.target.value);
              }}
              disabled={phase === 'reading' || phase === 'scanning'}
              className="h-8 max-w-[320px] rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-2 text-xs"
            >
              <option value="">Pilih dari pustaka…</option>
              {others.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.title}
                </option>
              ))}
            </select>
            <span className="text-neutral-400">atau</span>
            <button onClick={() => fileRef.current?.click()} disabled={phase === 'reading' || phase === 'scanning'} className={btn}>
              <Upload size={12} /> Unggah versi baru
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".pdf,.docx,.txt,.md"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) uploadRevision(f);
                e.target.value = '';
              }}
            />
          </div>

          {(phase === 'reading' || phase === 'scanning') && (
            <div className="space-y-2">
              <ShimmerText className="font-medium">{phase === 'reading' ? 'Membandingkan pasal per pasal' : `Memeriksa SOP Anda (${checked})`}</ShimmerText>
              <ProgressGlide />
            </div>
          )}
          {error && (
            <p className="flex items-start gap-1.5 text-rose-700 dark:text-rose-300">
              <AlertTriangle size={13} className="mt-px shrink-0" /> {error}
            </p>
          )}
          {phase === 'idle' && !error && (
            <p className="text-neutral-500 leading-relaxed">
              Pilih versi revisi peraturan ini. Flowles membandingkan pasal per pasal, lalu mencari langkah di semua SOP Anda yang batas waktunya atau dasar aturannya berasal dari pasal
              yang berubah. Batas waktu yang berubah bisa diperbarui sekali klik, tanpa AI.
            </p>
          )}

          {diff && diff.hasArticles && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[
                [String(diff.changes.length), 'pasal berubah'],
                [String(totals.deadlineArticles), 'pasal dengan batas waktu baru'],
                [affected ? String(affected.length) : '…', 'SOP terdampak'],
                [affected ? String(totals.steps) : '…', 'langkah terdampak'],
              ].map(([n, label]) => (
                <div key={label} className="rounded-lg bg-neutral-50 dark:bg-neutral-800/60 px-3 py-2">
                  <p className="text-base font-semibold tabular-nums text-neutral-900 dark:text-white">{n}</p>
                  <p className="text-[10px] text-neutral-500">{label}</p>
                </div>
              ))}
            </div>
          )}

          {affected && (
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <p className="font-medium text-neutral-900 dark:text-white flex-1">SOP terdampak</p>
                {totals.actionable > 0 && (
                  <button
                    onClick={async () => {
                      for (const a of affected) if (a.impacts.some((i) => i.kind === 'deadline' || i.kind === 'new')) await apply(a);
                    }}
                    className="text-[11px] px-2.5 py-1.5 rounded-lg bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 font-medium"
                  >
                    Perbarui semua batas waktu ({totals.actionable})
                  </button>
                )}
              </div>
              {affected.length === 0 && <p className="text-neutral-500">Tidak ada SOP Anda yang memakai pasal yang berubah.</p>}
              {affected.map((a) => (
                <div key={a.diagram.id} className="rounded-xl border border-neutral-200 dark:border-neutral-800 p-3 space-y-2">
                  <div className="flex items-center gap-2">
                    <p className="flex-1 font-semibold text-neutral-900 dark:text-white truncate">{a.diagram.title}</p>
                    <a href={`/tools?id=${encodeURIComponent(a.diagram.id)}`} className="inline-flex items-center gap-1 text-[11px] text-neutral-600 dark:text-neutral-300 underline underline-offset-2">
                      Buka SOP <ExternalLink size={10} />
                    </a>
                  </div>
                  {a.impacts.map((i) => {
                    const key = `${a.diagram.id}:${i.elementId}`;
                    const state = applied[key];
                    const actionable = i.kind === 'deadline' || i.kind === 'new';
                    return (
                      <div key={key} className="rounded-lg bg-neutral-50 dark:bg-neutral-800/50 px-2.5 py-2 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${KIND[i.kind].tone}`}>{KIND[i.kind].label}</span>
                          <span className="font-medium text-neutral-900 dark:text-neutral-100">{i.step}</span>
                          {i.actor && <span className="text-neutral-500">· {i.actor}</span>}
                          <span className="text-neutral-500">· {i.locator}</span>
                        </div>
                        {(i.before || i.after) && (
                          <p className="flex items-center gap-1.5 text-neutral-700 dark:text-neutral-200">
                            <Clock size={11} className="text-neutral-400" />
                            {i.before && <span className={i.after && i.after !== i.before ? 'line-through text-neutral-400' : ''}>{i.before}</span>}
                            {i.before && i.after && i.after !== i.before && <span>→</span>}
                            {i.after && i.after !== i.before && <span className="font-medium">{i.after}</span>}
                            {i.current && <span className="text-neutral-400">(di diagram sekarang: {i.current})</span>}
                          </p>
                        )}
                        {i.quote && <p className="text-[11px] text-neutral-500 italic line-clamp-2">&ldquo;{i.quote}&rdquo;</p>}
                        {actionable && (
                          <div>
                            {state === 'ok' ? (
                              <span className="inline-flex items-center gap-1 text-[11px] text-emerald-700 dark:text-emerald-400">
                                <CheckCircle2 size={12} /> Diperbarui dan disimpan
                              </span>
                            ) : state === 'busy' ? (
                              <span className="inline-flex items-center gap-1 text-[11px] text-neutral-500">
                                <Loader2 size={12} className="animate-spin" /> Menyimpan
                              </span>
                            ) : (
                              <button onClick={() => apply(a, i)} className={btn}>
                                Perbarui batas waktu ke {i.after}
                              </button>
                            )}
                            {state && state !== 'ok' && state !== 'busy' && <span className="ml-2 text-[11px] text-rose-600">{state}</span>}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          )}

          {diff && diff.changes.length > 0 && (
            <div className="space-y-2">
              <p className="font-medium text-neutral-900 dark:text-white">Perubahan pasal</p>
              {diff.changes.map((c) => (
                <div key={c.locator} className="rounded-lg border border-neutral-200 dark:border-neutral-800 px-3 py-2 space-y-1">
                  <p className="flex items-center gap-1.5 font-medium text-neutral-900 dark:text-white">
                    {c.kind === 'added' ? <Plus size={12} className="text-emerald-600" /> : c.kind === 'removed' ? <Minus size={12} className="text-rose-600" /> : <GitCompare size={12} />}
                    {c.locator}
                    <span className="text-[10px] font-normal text-neutral-500">{c.kind === 'added' ? 'pasal baru' : c.kind === 'removed' ? 'dihapus' : 'diubah'}</span>
                  </p>
                  <p className="text-[11px] leading-relaxed text-neutral-700 dark:text-neutral-200">
                    {c.kind === 'changed'
                      ? wordDiff(c.before!, c.after!).map((p, idx) =>
                          p.op === 'same' ? (
                            <span key={idx}>{p.text} </span>
                          ) : p.op === 'del' ? (
                            <del key={idx} className="text-rose-600 dark:text-rose-400">{p.text} </del>
                          ) : (
                            <ins key={idx} className="no-underline bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300">{p.text} </ins>
                          )
                        )
                      : c.after || c.before}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
