'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Cloud, Server } from 'lucide-react';
import type { UsageSummary } from '@/lib/server/aiUsage';

type Metric = 'tokens' | 'calls';

const CLOUD = 'bg-[#2a78d6] dark:bg-[#3987e5]';
const LOCAL = 'bg-[#eb6834] dark:bg-[#d95926]';
const fmt = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1).replace('.', ',')} jt` : n >= 1e4 ? `${Math.round(n / 1e3)} rb` : n.toLocaleString('id-ID'));
const secs = (ms: number) => (ms ? `${(ms / 1000).toFixed(1).replace('.', ',')} dtk` : '-');
const dayLabel = (date: string) => new Date(`${date}T00:00:00`).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });

/**
 * Admin dashboard: AI usage of cloud and on-premise models, recorded for every model call Flowles makes
 * (tokens, calls, response time, failures). Stacked bars per day, cloud and local, with hover details.
 */
export function AiUsagePanel() {
  const [days, setDays] = useState(14);
  const [metric, setMetric] = useState<Metric>('tokens');
  const [data, setData] = useState<UsageSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [hover, setHover] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/usage?days=${days}`, { cache: 'no-store' });
      if (res.ok) setData(await res.json());
    } finally {
      setLoading(false);
    }
  }, [days]);

  useEffect(() => {
    load();
  }, [load]);

  const value = (d: UsageSummary['days'][number], src: 'cloud' | 'local') =>
    metric === 'tokens' ? (src === 'cloud' ? d.cloudTokens : d.localTokens) : src === 'cloud' ? d.cloudCalls : d.localCalls;
  const max = Math.max(1, ...(data?.days || []).map((d) => value(d, 'cloud') + value(d, 'local')));
  const t = data?.totals;
  const empty = !t || t.calls === 0;
  const maxModel = Math.max(1, ...(data?.models || []).map((m) => (metric === 'tokens' ? m.tokens : m.calls)));
  const tick = Math.max(1, Math.ceil((data?.days.length || 1) / 7));

  const seg =
    'h-7 px-2.5 text-[11px] font-medium rounded-full transition-colors aria-pressed:bg-neutral-900 aria-pressed:text-white dark:aria-pressed:bg-white dark:aria-pressed:text-neutral-900 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800';

  return (
    <section className="rounded-[20px] border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-5 sm:p-6 shadow-xs space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex-1 min-w-[200px]">
          <h2 className="font-semibold text-neutral-900 dark:text-white">Pemakaian AI</h2>
          <p className="text-xs text-neutral-500 dark:text-neutral-400">Setiap panggilan model oleh Flowles, cloud dan lokal. Naskah SOP tidak ikut dicatat.</p>
        </div>
        <div className="flex items-center gap-1 rounded-full border border-neutral-200 dark:border-neutral-700 p-0.5">
          {(['tokens', 'calls'] as Metric[]).map((m) => (
            <button key={m} aria-pressed={metric === m} onClick={() => setMetric(m)} className={seg}>
              {m === 'tokens' ? 'Token' : 'Panggilan'}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1 rounded-full border border-neutral-200 dark:border-neutral-700 p-0.5">
          {[7, 14, 30].map((d) => (
            <button key={d} aria-pressed={days === d} onClick={() => setDays(d)} className={seg}>
              {d} hari
            </button>
          ))}
        </div>
        <button onClick={load} disabled={loading} className="p-2 rounded-full text-neutral-500 hover:text-neutral-900 dark:hover:text-white" aria-label="Perbarui pemakaian AI">
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-2">
        {[
          ['Total token', t ? fmt(t.tokens) : '-', `${t?.calls ?? 0} panggilan`],
          ['Token cloud', t ? fmt(t.cloudTokens) : '-', 'Gemini / OpenAI'],
          ['Token lokal', t ? fmt(t.localTokens) : '-', 'Ollama on-premise'],
          ['Rata-rata respons', t ? secs(t.avgMs) : '-', 'panggilan berhasil'],
          ['Gagal / pindah cadangan', t ? `${Math.round(t.failedShare * 100)}%` : '-', `${t?.failed ?? 0} panggilan`],
        ].map(([title, v, sub]) => (
          <div key={title} className="rounded-xl bg-neutral-50 dark:bg-neutral-800/60 px-3 py-2.5">
            <p className="text-[11px] text-neutral-500 dark:text-neutral-400">{title}</p>
            <p className="text-lg font-semibold tabular-nums text-neutral-900 dark:text-white">{v}</p>
            <p className="text-[10px] text-neutral-500 dark:text-neutral-400">{sub}</p>
          </div>
        ))}
      </div>

      {empty ? (
        <p className="text-xs text-neutral-500 dark:text-neutral-400 py-6 text-center">
          Belum ada panggilan model di periode ini. Buat diagram di User Tools atau klik Tes model di Koneksi AI.
        </p>
      ) : (
        <>
          <div>
            <div className="flex items-center gap-4 mb-2 text-[11px] text-neutral-600 dark:text-neutral-300">
              <span className="inline-flex items-center gap-1.5">
                <span className={`w-2.5 h-2.5 rounded-sm ${CLOUD}`} /> Cloud
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className={`w-2.5 h-2.5 rounded-sm ${LOCAL}`} /> Lokal
              </span>
              <span className="flex-1" />
              <span className="text-neutral-500">{metric === 'tokens' ? 'token per hari' : 'panggilan per hari'}</span>
            </div>
            <div className="relative">
              <div className="absolute inset-x-0 top-0 border-t border-dashed border-neutral-200 dark:border-neutral-800" />
              <span className="absolute -top-2 right-0 text-[10px] text-neutral-400 bg-white dark:bg-neutral-900 pl-1">{fmt(max)}</span>
              <div className="h-44 flex items-end gap-[3px] border-b border-neutral-200 dark:border-neutral-800" onMouseLeave={() => setHover(null)}>
                {data!.days.map((d, i) => {
                  const c = value(d, 'cloud');
                  const l = value(d, 'local');
                  return (
                    <div key={d.date} className="relative flex-1 h-full flex flex-col justify-end cursor-default" onMouseEnter={() => setHover(i)}>
                      {hover === i && <div className="absolute inset-0 rounded-md bg-neutral-100 dark:bg-neutral-800/70" />}
                      <div className="relative flex flex-col justify-end gap-[2px] mx-auto w-full max-w-[28px]">
                        {l > 0 && <div className={`${LOCAL} rounded-t-[4px] ${c > 0 ? '' : 'rounded-b-none'}`} style={{ height: `${(l / max) * 168}px`, minHeight: 2 }} />}
                        {c > 0 && <div className={`${CLOUD} ${l > 0 ? '' : 'rounded-t-[4px]'}`} style={{ height: `${(c / max) * 168}px`, minHeight: 2 }} />}
                      </div>
                      {hover === i && (
                        <div
                          className={`absolute bottom-full mb-2 z-10 w-44 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 shadow-lg p-2 text-[11px] ${
                            i > data!.days.length / 2 ? 'right-0' : 'left-0'
                          }`}
                        >
                          <p className="font-medium text-neutral-900 dark:text-white mb-1">{dayLabel(d.date)}</p>
                          <p className="flex items-center gap-1.5 text-neutral-700 dark:text-neutral-200">
                            <span className={`w-2 h-2 rounded-sm ${CLOUD}`} /> Cloud <span className="flex-1" />
                            <span className="tabular-nums">{fmt(d.cloudTokens)} token · {d.cloudCalls}x</span>
                          </p>
                          <p className="flex items-center gap-1.5 text-neutral-700 dark:text-neutral-200">
                            <span className={`w-2 h-2 rounded-sm ${LOCAL}`} /> Lokal <span className="flex-1" />
                            <span className="tabular-nums">{fmt(d.localTokens)} token · {d.localCalls}x</span>
                          </p>
                          {d.failed > 0 && <p className="text-neutral-500 mt-0.5">{d.failed} panggilan gagal</p>}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
              <div className="flex gap-[3px] mt-1">
                {data!.days.map((d, i) => (
                  <span key={d.date} className="flex-1 text-center text-[10px] text-neutral-400 truncate">
                    {i % tick === 0 || i === data!.days.length - 1 ? dayLabel(d.date) : ''}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-[2fr_1fr] gap-5">
            <div>
              <p className="text-xs font-medium text-neutral-600 dark:text-neutral-300 mb-2">Per model</p>
              <table className="w-full text-[11px]">
                <thead>
                  <tr className="text-left text-neutral-500 dark:text-neutral-400">
                    <th className="font-normal pb-1.5">Model</th>
                    <th className="font-normal pb-1.5 w-[34%]">{metric === 'tokens' ? 'Token' : 'Panggilan'}</th>
                    <th className="font-normal pb-1.5 text-right">Respons</th>
                    <th className="font-normal pb-1.5 text-right">Gagal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
                  {data!.models.map((m) => {
                    const v = metric === 'tokens' ? m.tokens : m.calls;
                    return (
                      <tr key={m.model} className="text-neutral-800 dark:text-neutral-200">
                        <td className="py-1.5 pr-2">
                          <span className="inline-flex items-center gap-1.5">
                            {m.source === 'onprem' ? <Server size={11} className="text-neutral-400" /> : <Cloud size={11} className="text-neutral-400" />}
                            <span className="font-mono truncate max-w-[180px]">{m.model.replace(/^models\//, '')}</span>
                          </span>
                        </td>
                        <td className="py-1.5 pr-2">
                          <span className="flex items-center gap-2">
                            <span className={`h-2 rounded-r-[4px] ${m.source === 'onprem' ? LOCAL : CLOUD}`} style={{ width: `${Math.max(2, (v / maxModel) * 100)}%` }} />
                            <span className="tabular-nums shrink-0">{fmt(v)}</span>
                          </span>
                        </td>
                        <td className="py-1.5 text-right tabular-nums">{secs(m.avgMs)}</td>
                        <td className="py-1.5 text-right tabular-nums">{m.failed}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div>
              <p className="text-xs font-medium text-neutral-600 dark:text-neutral-300 mb-2">Per fitur</p>
              <ul className="space-y-1.5">
                {data!.features.map((f) => (
                  <li key={f.feature} className="flex items-center gap-2 text-[11px] text-neutral-800 dark:text-neutral-200">
                    <span className="flex-1 truncate">{f.feature}</span>
                    <span className="tabular-nums text-neutral-500">{f.calls}x</span>
                    <span className="tabular-nums w-14 text-right">{fmt(f.tokens)}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
