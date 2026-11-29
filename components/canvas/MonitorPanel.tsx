'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Activity, X, Upload, Server, Download, FlaskConical, AlertTriangle, Lightbulb, Loader2, Shuffle } from 'lucide-react';
import { simulateWhatIf, type WhatIfKind } from '@/lib/engine/whatif';
import { analyzeLog, formatDuration, logTemplateCsv, parseEventLogCsv, simulatedLog, type EventRow, type MonitorReport } from '@/lib/engine/monitor';
import type { InspectMarks } from '@/components/canvas/QualityPanel';

type Source = { kind: 'engine' | 'csv' | 'simulated'; label: string };

interface Props {
  xml: string;
  /** SOP / file name: the engine process key is derived from it. */
  name: string;
  onClose: () => void;
  onMarks: (marks: InspectMarks | null) => void;
  /** Send a recommendation to the chat as a change proposal (applied only after confirmation). */
  onPropose: (userText: string, instruction: string) => void;
}

/**
 * Pantau SLA: real step durations (engine history or an event log from AlurKerja) against the deadlines
 * in the diagram. Late steps are outlined on the canvas; recommendations become change proposals.
 */
export const MonitorPanel: React.FC<Props> = ({ xml, name, onClose, onMarks, onPropose }) => {
  const [rows, setRows] = useState<EventRow[] | null>(null);
  const [source, setSource] = useState<Source | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [focus, setFocus] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [wiStep, setWiStep] = useState('');
  const [wiKind, setWiKind] = useState<WhatIfKind>('faster');
  const [wiPct, setWiPct] = useState(40);

  const report: MonitorReport | null = useMemo(() => (rows ? analyzeLog(rows, xml) : null), [rows, xml]);
  const whatIf = useMemo(
    () => (rows && wiStep ? simulateWhatIf(rows, xml, { kind: wiKind, step: wiStep, percent: wiPct / 100 }) : null),
    [rows, xml, wiStep, wiKind, wiPct]
  );
  const presetWhatIf = (step: string | undefined, kind: WhatIfKind) => {
    if (!step) return;
    setWiStep(step);
    setWiKind(kind);
    window.setTimeout(() => document.getElementById('flowles-whatif')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
  };

  useEffect(() => {
    if (!report) return onMarks(null);
    const late = report.steps.filter((s) => s.elementId && s.slaMs && s.breachRate >= 0.25).map((s) => s.elementId!);
    const watch = report.recommendations.filter((r) => r.kind !== 'breach' && r.elementId && !late.includes(r.elementId)).map((r) => r.elementId!);
    onMarks({ errors: late, warnings: Array.from(new Set(watch)), focus });
  }, [report, focus, onMarks]);
  useEffect(() => () => onMarks(null), [onMarks]);

  const fromEngine = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/monitor', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name }) });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Gagal membaca riwayat engine.');
      if (!json.rows.length) throw new Error(`Belum ada riwayat pelaksanaan untuk proses ${json.processKey} di engine.`);
      setRows(json.rows);
      setSource({ kind: 'engine', label: `${json.engine} · ${json.processKey}` });
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const fromFile = async (file: File) => {
    setError('');
    const parsed = parseEventLogCsv(await file.text());
    if (parsed.error) return setError(parsed.error);
    setRows(parsed.rows);
    setSource({ kind: 'csv', label: file.name });
  };

  const fromSimulation = () => {
    setError('');
    setRows(simulatedLog(xml));
    setSource({ kind: 'simulated', label: 'Data simulasi, bukan data nyata' });
  };

  const downloadTemplate = () => {
    const url = URL.createObjectURL(new Blob([logTemplateCsv(xml)], { type: 'text/csv' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `templat-log-${name.replace(/[^\w-]+/g, '_').slice(0, 40) || 'sop'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const btn = 'inline-flex items-center gap-1.5 text-[11px] px-2.5 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-600 text-neutral-800 dark:text-neutral-100 hover:bg-neutral-50 dark:hover:bg-neutral-800 disabled:opacity-50';
  const pct = (n: number) => `${Math.round(n * 100)}%`;

  return (
    <aside className="fixed z-40 right-3 top-[58px] bottom-12 w-[min(440px,calc(100vw-24px))] flex flex-col rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-2xl status-enter" aria-label="Pantau SLA">
      <div className="px-4 py-3 border-b border-neutral-100 dark:border-neutral-800 flex items-center gap-3">
        <Activity size={16} className="text-neutral-700 dark:text-neutral-200" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-neutral-900 dark:text-white">Pantau SLA</p>
          <p className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate">{source ? source.label : 'Waktu nyata tiap langkah dibanding batas waktu di SOP'}</p>
        </div>
        <button onClick={onClose} aria-label="Tutup" className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-800 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800">
          <X size={16} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-4 text-xs">
        <div className="space-y-2">
          <div className="flex flex-wrap gap-1.5">
            <button onClick={fromEngine} disabled={loading} className={btn} title="Riwayat pelaksanaan proses ini di engine Camunda 7 / AlurKerja">
              {loading ? <Loader2 size={12} className="animate-spin" /> : <Server size={12} />} Dari engine
            </button>
            <button onClick={() => fileRef.current?.click()} className={btn} title="Log CSV: kolom kasus, langkah, mulai, selesai">
              <Upload size={12} /> Unggah log CSV
            </button>
            <button onClick={fromSimulation} className={btn} title="Untuk demo dan pelatihan: data buatan, bukan data nyata">
              <FlaskConical size={12} /> Data simulasi
            </button>
            <button onClick={downloadTemplate} className={btn} title="Templat CSV dengan nama langkah diagram ini">
              <Download size={12} /> Templat CSV
            </button>
          </div>
          <input
            ref={fileRef}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) fromFile(f);
              e.target.value = '';
            }}
          />
          <p className="text-[10px] text-neutral-500">Log dibaca di browser ini dan tidak dikirim ke AI.</p>
          {source?.kind === 'simulated' && (
            <p className="rounded-lg bg-amber-50 dark:bg-amber-950/30 px-2.5 py-1.5 text-[11px] text-amber-800 dark:text-amber-200">
              Data simulasi untuk demo: angka di bawah bukan hasil pelaksanaan nyata.
            </p>
          )}
          {error && (
            <p className="flex items-start gap-1.5 text-[11px] text-rose-700 dark:text-rose-300">
              <AlertTriangle size={12} className="mt-px shrink-0" /> {error}
            </p>
          )}
        </div>

        {!report && !error && (
          <p className="text-[11px] text-neutral-500 leading-relaxed">
            Setelah SOP berjalan di AlurKerja, ambil riwayatnya dari engine atau unggah log ekspornya. Flowles menghitung waktu nyata tiap langkah, membandingkannya dengan batas waktu dari
            peraturan, menandai langkah yang terlambat di diagram, dan mengusulkan perbaikan SOP.
          </p>
        )}

        {report && (
          <>
            <div className="grid grid-cols-3 gap-1.5">
              {[
                [String(report.cases), `kasus (${report.completedCases} selesai)`],
                [formatDuration(report.avgCycleMs), 'rata-rata waktu proses'],
                [report.cases ? pct(report.casesWithBreach / report.cases) : '0%', 'kasus terlambat'],
              ].map(([n, label]) => (
                <div key={label} className="rounded-lg bg-neutral-50 dark:bg-neutral-800/60 px-2.5 py-2">
                  <p className="text-sm font-semibold tabular-nums text-neutral-900 dark:text-white">{n}</p>
                  <p className="text-[10px] text-neutral-500">{label}</p>
                </div>
              ))}
            </div>

            <div className="space-y-1.5">
              <p className="font-medium text-neutral-900 dark:text-white">Per langkah</p>
              {report.steps.map((s) => {
                const late = Boolean(s.slaMs && s.breachRate >= 0.25);
                const scale = Math.max(s.p90Ms, s.slaMs || 0, 1);
                return (
                  <button
                    key={s.elementId || s.name}
                    onClick={() => s.elementId && setFocus(s.elementId)}
                    className={`w-full text-left rounded-lg border px-2.5 py-2 space-y-1 ${focus && focus === s.elementId ? 'border-neutral-900 dark:border-white' : 'border-neutral-200 dark:border-neutral-700'}`}
                    title={s.elementId ? 'Tunjukkan di diagram' : 'Langkah di log yang tidak ada di diagram'}
                  >
                    <span className="flex items-center gap-2">
                      <span className="flex-1 truncate text-neutral-900 dark:text-neutral-100">{s.name}</span>
                      <span className={`tabular-nums text-[11px] ${late ? 'text-rose-600 font-medium' : 'text-neutral-500'}`}>
                        {s.slaMs ? `${pct(s.breachRate)} terlambat` : 'tanpa SLA'}
                      </span>
                    </span>
                    <span className="relative block h-1.5 rounded-full bg-neutral-100 dark:bg-neutral-800">
                      <span className={`absolute left-0 top-0 h-1.5 rounded-full ${late ? 'bg-rose-500' : 'bg-emerald-500'}`} style={{ width: `${Math.min(100, (s.avgMs / scale) * 100)}%` }} />
                      {s.slaMs && <span className="absolute top-[-3px] h-3 w-0.5 bg-neutral-900 dark:bg-white" style={{ left: `${Math.min(100, (s.slaMs / scale) * 100)}%` }} title={`Batas ${s.slaText}`} />}
                    </span>
                    <span className="block text-[10px] text-neutral-500 tabular-nums">
                      rata-rata {formatDuration(s.avgMs)} · 90% ≤ {formatDuration(s.p90Ms)}
                      {s.slaText ? ` · batas ${s.slaText}` : ''} · {s.cases} kasus
                      {s.reworkRate >= 0.1 ? ` · diulang ${pct(s.reworkRate)}` : ''}
                      {s.overdueOpen ? ` · ${s.overdueOpen} masih terbuka lewat batas` : ''}
                    </span>
                  </button>
                );
              })}
              {report.unmatched.length > 0 && (
                <p className="text-[10px] text-neutral-500">Tidak cocok dengan langkah diagram: {report.unmatched.slice(0, 4).join(', ')}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <p className="font-medium text-neutral-900 dark:text-white flex items-center gap-1.5">
                <Lightbulb size={13} /> Usulan perbaikan SOP
              </p>
              {report.recommendations.length === 0 && <p className="text-[11px] text-neutral-500">Semua langkah berjalan dalam batas waktu. Tidak ada usulan.</p>}
              {report.recommendations.map((r, i) => (
                <div key={i} className="rounded-lg bg-neutral-50 dark:bg-neutral-800/60 px-2.5 py-2 space-y-1.5">
                  <p className="text-[11px] text-neutral-800 dark:text-neutral-100">{r.message}</p>
                  <div className="flex gap-1.5">
                    <button onClick={() => onPropose(`Perbaiki SOP berdasarkan data pelaksanaan: ${r.message}`, r.instruction)} className="text-[10px] px-2 py-1 rounded-md bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 font-medium">
                      Usulkan ke diagram
                    </button>
                    {r.elementId && (
                      <button onClick={() => setFocus(r.elementId!)} className="text-[10px] px-2 py-1 rounded-md border border-neutral-300 dark:border-neutral-600 text-neutral-800 dark:text-neutral-100">
                        Tunjukkan
                      </button>
                    )}
                    {r.elementId && r.kind !== 'noSla' && (
                      <button
                        onClick={() => presetWhatIf(r.elementId, r.kind === 'breach' ? 'capAtSla' : r.kind === 'rework' ? 'noRework' : 'faster')}
                        className="text-[10px] px-2 py-1 rounded-md border border-neutral-300 dark:border-neutral-600 text-neutral-800 dark:text-neutral-100"
                      >
                        Simulasikan
                      </button>
                    )}
                  </div>
                </div>
              ))}
              <p className="text-[10px] text-neutral-400">Usulan dihitung dari data, tanpa AI. Diagram baru berubah setelah Anda konfirmasi di chat.</p>
            </div>

            <div id="flowles-whatif" className="space-y-2 rounded-xl border border-neutral-200 dark:border-neutral-800 p-3">
              <p className="font-medium text-neutral-900 dark:text-white flex items-center gap-1.5">
                <Shuffle size={13} /> Simulasi what-if
              </p>
              <p className="text-[11px] text-neutral-500">Perkirakan dampak perubahan sebelum SOP diubah, dari kasus yang benar-benar terjadi.</p>
              <div className="grid grid-cols-2 gap-1.5">
                <select value={wiStep} onChange={(e) => setWiStep(e.target.value)} className="col-span-2 h-8 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-2 text-[11px]">
                  <option value="">Pilih langkah…</option>
                  {report.steps
                    .filter((s) => s.elementId)
                    .map((s) => (
                      <option key={s.elementId} value={s.elementId}>
                        {s.name}
                      </option>
                    ))}
                </select>
                <select value={wiKind} onChange={(e) => setWiKind(e.target.value as WhatIfKind)} className="h-8 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-2 text-[11px]">
                  <option value="faster">Lebih cepat (delegasi)</option>
                  <option value="capAtSla">Selalu dalam batas waktu</option>
                  <option value="noRework">Tanpa revisi berulang</option>
                  <option value="remove">Digabung / dihapus</option>
                </select>
                {wiKind === 'faster' ? (
                  <label className="flex items-center gap-1.5 text-[11px] text-neutral-600 dark:text-neutral-300">
                    <input type="range" min={10} max={80} step={10} value={wiPct} onChange={(e) => setWiPct(Number(e.target.value))} className="flex-1" aria-label="Persen lebih cepat" />
                    <span className="tabular-nums w-8">{wiPct}%</span>
                  </label>
                ) : (
                  <span />
                )}
              </div>
              {whatIf && (
                <div className="space-y-1.5">
                  <div className="grid grid-cols-3 gap-1.5">
                    {[
                      ['Rata-rata waktu proses', formatDuration(whatIf.before.avgCycleMs), formatDuration(whatIf.after.avgCycleMs)],
                      ['90% kasus selesai dalam', formatDuration(whatIf.before.p90CycleMs), formatDuration(whatIf.after.p90CycleMs)],
                      ['Kasus terlambat', pct(whatIf.before.lateShare), pct(whatIf.after.lateShare)],
                    ].map(([label, before, after]) => (
                      <div key={label} className="rounded-lg bg-neutral-50 dark:bg-neutral-800/60 px-2 py-1.5">
                        <p className="text-[10px] text-neutral-500">{label}</p>
                        <p className="text-[11px] tabular-nums">
                          <span className="text-neutral-400 line-through">{before}</span> <span className="font-semibold text-neutral-900 dark:text-white">{after}</span>
                        </p>
                      </div>
                    ))}
                  </div>
                  <p className="text-[10px] text-neutral-500">
                    Bila {whatIf.description}: rata-rata {formatDuration(whatIf.after.avgCycleMs)} (rentang 90%: {formatDuration(whatIf.afterRange[0])} sampai {formatDuration(whatIf.afterRange[1])}), dari {whatIf.cases}{' '}
                    kasus yang diputar ulang.
                  </p>
                  <button
                    onClick={() =>
                      onPropose(
                        `Ubah SOP berdasarkan simulasi what-if: ${whatIf.description}. Perkiraan rata-rata waktu proses ${formatDuration(whatIf.before.avgCycleMs)} menjadi ${formatDuration(whatIf.after.avgCycleMs)}.`,
                        `Simulasi dari data pelaksanaan menunjukkan bila ${whatIf.description}, rata-rata waktu proses turun dari ${formatDuration(whatIf.before.avgCycleMs)} menjadi ${formatDuration(whatIf.after.avgCycleMs)} dan kasus terlambat dari ${pct(whatIf.before.lateShare)} menjadi ${pct(whatIf.after.lateShare)}. Ubah diagram agar perubahan itu terjadi (langkah id ${wiStep}): ${
                          wiKind === 'faster'
                            ? 'tambahkan delegasi ke pejabat pelaksana harian bila pelaksana berhalangan'
                            : wiKind === 'capAtSla'
                              ? 'tambahkan timer batas waktu non-interrupting dengan eskalasi ke atasan pelaksana'
                              : wiKind === 'noRework'
                                ? 'tambahkan daftar periksa kelengkapan di form pengajuan agar revisi tidak perlu'
                                : 'gabungkan langkah itu dengan langkah sebelumnya oleh jabatan yang sama, atau hapus bila tidak diwajibkan peraturan'
                        }. Jangan ubah langkah lain.`
                      )
                    }
                    className="text-[10px] px-2 py-1 rounded-md bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 font-medium"
                  >
                    Usulkan perubahan ini
                  </button>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </aside>
  );
};
