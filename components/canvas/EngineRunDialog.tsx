'use client';

import React, { useEffect, useMemo } from 'react';
import { X, CheckCircle2, AlertTriangle, ExternalLink, User, Cog, Timer, PlayCircle, GitBranch, ListChecks, Circle } from 'lucide-react';
import type { EngineRunResult } from '@/lib/engine/camunda';
import type { PathReport } from '@/lib/engine/paths';
import { deployReadiness } from '@/lib/validation/deployReady';
import { ProgressGlide, ShimmerText } from '@/components/ui/AiWorking';

export type EngineRunState =
  | { status: 'running'; mode?: 'run' | 'start' | 'paths' }
  | { status: 'paths'; result: PathReport & { engine?: string; cockpit?: string } }
  | { status: 'done'; result: EngineRunResult & { engine?: string; cockpit?: string } }
  | { status: 'started'; result: { engine?: string; processInstanceId?: string; firstTasks?: string[]; tasklist?: string; cockpit?: string } }
  | { status: 'error'; error: string; unreachable?: boolean };

const KIND: Record<string, { icon: React.ReactNode; label: string }> = {
  userTask: { icon: <User size={12} />, label: 'User task' },
  serviceTask: { icon: <Cog size={12} />, label: 'Service task' },
  timer: { icon: <Timer size={12} />, label: 'Timer' },
};

/**
 * Result of "Uji di engine": the diagram was deployed to Camunda 7 and one test instance was run to the
 * end. Shows what the engine executed, with a link to the process in Cockpit. "Mulai di Tasklist" starts
 * one instance and leaves it waiting, so people complete the tasks themselves in Camunda Tasklist.
 */
export const EngineRunDialog: React.FC<{
  state: EngineRunState;
  onClose: () => void;
  onRetry: () => void;
  onStart?: () => void;
  /** Run one instance per decision scenario ("Uji semua jalur"). */
  onPaths?: () => void;
  /** Diagram XML, for the deploy-readiness checklist. */
  xml?: string;
  /** Focus an element on the canvas (an unreached step, a missing setting). */
  onFocus?: (elementId: string) => void;
  /** Fill in what Flowles can derive (task forms from the SOP sentences) and regenerate the diagram. */
  onAutoComplete?: () => void;
}> = ({ state, onClose, onRetry, onStart, onPaths, xml, onFocus, onAutoComplete }) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && state.status !== 'running' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, state.status]);

  const r = state.status === 'done' ? state.result : null;
  const started = state.status === 'started' ? state.result : null;
  const paths = state.status === 'paths' ? state.result : null;
  const readiness = useMemo(() => (xml ? deployReadiness(xml) : null), [xml]);
  const ok = Boolean(r?.completed);

  return (
    <div className="fixed inset-0 z-[60] bg-black/40 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => state.status !== 'running' && onClose()}>
      <div
        className="w-full max-w-lg max-h-[calc(100vh-32px)] flex flex-col rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-2xl overflow-hidden status-enter"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="Uji di engine"
      >
        <div className="px-4 py-3 border-b border-neutral-100 dark:border-neutral-800 flex items-center gap-2">
          <p className="flex-1 text-sm font-semibold text-neutral-900 dark:text-white">Uji di engine Camunda 7</p>
          {state.status !== 'running' && (
            <button onClick={onClose} aria-label="Tutup" className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-800 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800">
              <X size={16} />
            </button>
          )}
        </div>

        <div className="p-4 space-y-3 text-xs overflow-y-auto">
          {readiness && state.status !== 'running' && (
            <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 p-3 space-y-2">
              <p className="flex items-center gap-1.5 font-medium text-neutral-900 dark:text-white">
                <ListChecks size={13} /> Kesiapan deploy
                <span className={`ml-auto text-[11px] ${readiness.manualSteps ? 'text-amber-700 dark:text-amber-300' : 'text-emerald-700 dark:text-emerald-400'}`}>
                  {readiness.manualSteps ? `${readiness.manualSteps} pengaturan manual tersisa` : 'Tanpa pengaturan manual'}
                </span>
              </p>
              <ul className="space-y-1">
                {readiness.items.map((it) => (
                  <li key={it.key} className="flex items-start gap-2 text-[11px] text-neutral-700 dark:text-neutral-200">
                    {it.missing.length === 0 ? (
                      <CheckCircle2 size={12} className="mt-px shrink-0 text-emerald-600" />
                    ) : it.required ? (
                      <AlertTriangle size={12} className="mt-px shrink-0 text-amber-600" />
                    ) : (
                      <Circle size={12} className="mt-px shrink-0 text-neutral-400" />
                    )}
                    <span className="flex-1">
                      {it.label}
                      {!it.required && <span className="text-neutral-400"> (disarankan)</span>}
                      {it.missing.length > 0 && (
                        <span className="block text-neutral-500">
                          Belum:{' '}
                          {it.missing.slice(0, 3).map((m, i) => (
                            <React.Fragment key={m.id}>
                              {i > 0 && ', '}
                              <button onClick={() => onFocus?.(m.id)} className="underline underline-offset-2 hover:text-neutral-900 dark:hover:text-white">
                                {m.name}
                              </button>
                            </React.Fragment>
                          ))}
                          {it.missing.length > 3 && ` +${it.missing.length - 3} lainnya`}
                        </span>
                      )}
                    </span>
                    <span className="tabular-nums text-neutral-500">{it.total - it.missing.length}/{it.total}</span>
                  </li>
                ))}
              </ul>
              {readiness.manualSteps > 0 && onAutoComplete && (
                <button onClick={onAutoComplete} className="text-[11px] px-2.5 py-1.5 rounded-lg bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 font-medium">
                  Lengkapi otomatis dari SOP
                </button>
              )}
            </div>
          )}

          {paths && (
            <div className="space-y-2.5">
              <p className={`flex items-start gap-2 font-medium ${paths.totals.completed === paths.totals.scenarios && paths.totals.branchesCovered === paths.totals.branches ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-300'}`}>
                <GitBranch size={15} className="mt-px shrink-0" />
                <span>
                  {paths.totals.completed} dari {paths.totals.scenarios} skenario sampai selesai di {paths.engine || 'Camunda 7'}
                  {paths.sampled ? ' (sampel: setiap jawaban diuji minimal sekali)' : ''}.
                </span>
              </p>
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  [`${paths.totals.branchesCovered}/${paths.totals.branches}`, 'cabang keputusan teruji'],
                  [`${paths.totals.endEventsReached}/${paths.totals.endEvents}`, 'akhir proses tercapai'],
                  [String(paths.unreached.length), 'langkah tak pernah dilewati'],
                ].map(([n, label]) => (
                  <div key={label} className="rounded-lg bg-neutral-50 dark:bg-neutral-800/60 px-2.5 py-2">
                    <p className="text-sm font-semibold tabular-nums text-neutral-900 dark:text-white">{n}</p>
                    <p className="text-[10px] text-neutral-500">{label}</p>
                  </div>
                ))}
              </div>
              <ol className="max-h-56 overflow-y-auto space-y-1.5">
                {paths.scenarios.map((sc) => (
                  <li key={sc.id} className="rounded-lg border border-neutral-200 dark:border-neutral-800 px-2.5 py-1.5">
                    <p className="flex items-center gap-1.5 text-[11px]">
                      {sc.completed ? <CheckCircle2 size={12} className="text-emerald-600 shrink-0" /> : <AlertTriangle size={12} className="text-amber-600 shrink-0" />}
                      <span className="font-medium text-neutral-900 dark:text-white">{sc.id}</span>
                      <span className="text-neutral-500 truncate">{sc.completed ? `berakhir di "${sc.endEvent || 'Selesai'}" · ${sc.userTasks} user task` : sc.error}</span>
                    </p>
                    {sc.labels.length > 0 && (
                      <p className="pl-[18px] text-[10px] text-neutral-500">{sc.labels.map((l) => `${l.question} → ${l.answer}`).join(' · ')}</p>
                    )}
                  </li>
                ))}
              </ol>
              {(paths.branches.some((b) => !b.covered) || paths.unreached.length > 0) && (
                <div className="rounded-lg bg-amber-50 dark:bg-amber-950/30 px-2.5 py-2 text-[11px] text-amber-800 dark:text-amber-200 space-y-0.5">
                  {paths.branches.filter((b) => !b.covered).map((b) => (
                    <p key={b.flowId}>Cabang &ldquo;{b.label}&rdquo; di &ldquo;{b.gatewayName}&rdquo; tidak pernah teruji.</p>
                  ))}
                  {paths.unreached.slice(0, 5).map((n) => (
                    <button key={n.id} onClick={() => onFocus?.(n.id)} className="block text-left underline underline-offset-2">
                      Langkah &ldquo;{n.name || n.id}&rdquo; tidak pernah dilewati di skenario mana pun.
                    </button>
                  ))}
                </div>
              )}
              <p className="text-[10px] text-neutral-400 leading-relaxed">
                Setiap skenario adalah satu instance nyata di engine dengan kombinasi jawaban keputusan yang berbeda. Validator notasi hanya memeriksa gambar; uji ini memeriksa perilaku proses saat dijalankan.
              </p>
            </div>
          )}

          {state.status === 'running' && (
            <div className="space-y-2">
              <ShimmerText className="font-medium">{state.mode === 'start' ? 'Men-deploy diagram dan memulai instance' : state.mode === 'paths' ? 'Menjalankan setiap kombinasi keputusan di engine' : 'Men-deploy diagram dan menjalankan instance uji'}</ShimmerText>
              <ProgressGlide />
              <p className="text-[11px] text-neutral-500">
                {state.mode === 'start' ? 'Instance berhenti di langkah pertama dan menunggu dikerjakan di Tasklist.' : 'Engine menjalankan setiap user task, service task, dan timer sampai proses selesai.'}
              </p>
            </div>
          )}

          {state.status === 'error' && (
            <div className="space-y-2">
              <p className="flex items-start gap-2 text-rose-700 dark:text-rose-300">
                <AlertTriangle size={14} className="mt-px shrink-0" />
                <span>{state.error}</span>
              </p>
              {state.unreachable && (
                <p className="text-[11px] text-neutral-500 leading-relaxed">
                  Jalankan Camunda 7 Run di server (port 8090), atau atur alamat engine dengan variabel <code>CAMUNDA_URL</code>. Langkahnya ada di{' '}
                  <code>docs/demo/uji-manual-lokal.md</code>.
                </p>
              )}
            </div>
          )}

          {started && (
            <div className="space-y-2">
              <p className="flex items-start gap-2 font-medium text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 size={15} className="mt-px shrink-0" />
                <span>Ter-deploy dan instance dimulai di {started.engine || 'Camunda 7'}.</span>
              </p>
              {Boolean(started.firstTasks?.length) && (
                <p className="text-[11px] text-neutral-700 dark:text-neutral-200">
                  Menunggu dikerjakan: <span className="font-medium">{started.firstTasks!.join(', ')}</span>
                </p>
              )}
              <p className="text-[11px] text-neutral-500 leading-relaxed">
                Buka Tasklist (login akun Camunda dari admin server; bawaan lokal: demo / demo), pilih filter semua tugas, klik tugas, Claim, lalu Complete. Ulangi sampai tidak ada tugas
                tersisa.
              </p>
            </div>
          )}

          {r && (
            <>
              <p className={`flex items-start gap-2 font-medium ${ok ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-300'}`}>
                {ok ? <CheckCircle2 size={15} className="mt-px shrink-0" /> : <AlertTriangle size={15} className="mt-px shrink-0" />}
                <span>
                  {ok
                    ? `Ter-deploy dan berjalan sampai selesai di ${r.engine || 'Camunda 7'}.`
                    : r.deployed
                      ? `Ter-deploy di ${r.engine || 'Camunda 7'}, tetapi instance belum selesai: ${r.error}`
                      : `Engine menolak diagram: ${r.error}`}
                </span>
              </p>
              {r.deployed && (
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    [r.userTasks, 'user task'],
                    [r.externalTasks, 'service task'],
                    [r.timers, 'timer'],
                  ].map(([n, label]) => (
                    <div key={label as string} className="rounded-lg bg-neutral-50 dark:bg-neutral-800/60 px-2.5 py-2">
                      <p className="text-sm font-semibold tabular-nums text-neutral-900 dark:text-white">{n}</p>
                      <p className="text-[10px] text-neutral-500">{label} dijalankan</p>
                    </div>
                  ))}
                </div>
              )}
              {r.trace.length > 0 && (
                <ol className="max-h-48 overflow-y-auto space-y-1">
                  {r.trace.map((s, i) => (
                    <li key={i} className="flex items-center gap-2 text-[11px] text-neutral-700 dark:text-neutral-200">
                      <span className="w-4 text-right tabular-nums text-neutral-400">{i + 1}</span>
                      <span className="text-neutral-400" title={KIND[s.kind]?.label}>
                        {KIND[s.kind]?.icon}
                      </span>
                      <span className="truncate">{s.name}</span>
                    </li>
                  ))}
                </ol>
              )}
              <p className="text-[10px] text-neutral-400 leading-relaxed">
                Uji otomatis: jawaban keputusan dipilih dari kondisi di diagram, seperti peserta yang menyelesaikan proses. Di AlurKerja, langkah ini dikerjakan
                orang sungguhan lewat task inbox.
              </p>
            </>
          )}
        </div>

        {state.status !== 'running' && (
          <div className="px-4 py-3 border-t border-neutral-100 dark:border-neutral-800 flex flex-wrap items-center justify-end gap-2">
            {started?.tasklist && (
              <a href={started.tasklist} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[11px] px-2.5 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-600 text-neutral-800 dark:text-neutral-100">
                Buka Tasklist <ExternalLink size={11} />
              </a>
            )}
            {(r?.deployed || paths) && onPaths && !paths && (
              <button onClick={onPaths} title="Jalankan satu instance untuk setiap kombinasi jawaban keputusan" className="inline-flex items-center gap-1 text-[11px] px-2.5 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-600 text-neutral-800 dark:text-neutral-100">
                <GitBranch size={11} /> Uji semua jalur
              </button>
            )}
            {r?.deployed && onStart && (
              <button
                onClick={onStart}
                title="Deploy dan mulai satu instance tanpa menyelesaikannya, lalu kerjakan tugasnya sendiri di Camunda Tasklist"
                className="inline-flex items-center gap-1 text-[11px] px-2.5 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-600 text-neutral-800 dark:text-neutral-100"
              >
                <PlayCircle size={11} /> Mulai di Tasklist
              </button>
            )}
            {(r?.cockpit || started?.cockpit || paths?.cockpit) && (r?.deployed || started || paths) && (
              <a href={(r?.cockpit || started?.cockpit || paths?.cockpit)!} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[11px] px-2.5 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-600 text-neutral-800 dark:text-neutral-100">
                Buka di Cockpit <ExternalLink size={11} />
              </a>
            )}
            <button onClick={onRetry} className="text-[11px] px-2.5 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-600 text-neutral-800 dark:text-neutral-100">
              {started || paths ? 'Uji satu instance' : 'Uji lagi'}
            </button>
            <button onClick={onClose} className="text-[11px] px-2.5 py-1.5 rounded-lg bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 font-medium">
              Selesai
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
