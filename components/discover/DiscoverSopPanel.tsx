'use client';

import React, { useMemo, useState } from 'react';
import { Search, BookOpen, Sparkles, Check, Landmark, Building2, X } from 'lucide-react';
import { searchReferenceSops, ReferenceSop } from '@/lib/discover/library';
import { useReferenceSop } from '@/lib/discover/selection';
import { useOrgType, OrgType } from '@/lib/persona';
import { DemoInteractiveTooltip } from '@/components/demo/DemoInteractiveTooltip';

interface Props {
  /** Create a file from the SOP text and open it in the editor. */
  onStartFrom: (sop: ReferenceSop) => void;
}

/**
 * Discover SOP: search the reference library by keyword, start from an example, or make it the
 * reference the AI follows (structure, decisions and job titles) when translating your own SOP.
 */
export const DiscoverSopPanel: React.FC<Props> = ({ onStartFrom }) => {
  const { orgType } = useOrgType();
  const { reference, setReference } = useReferenceSop();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | OrgType>('all');
  const [openId, setOpenId] = useState<string | null>(null);

  const hits = useMemo(() => {
    const all = searchReferenceSops(query, orgType);
    return filter === 'all' ? all : all.filter((h) => h.sop.orgType === filter);
  }, [query, orgType, filter]);

  const chip = (id: 'all' | OrgType, text: string) => (
    <button
      onClick={() => setFilter(id)}
      aria-pressed={filter === id}
      className={`px-3 py-1 rounded-full text-[11px] font-medium border transition-colors ${
        filter === id
          ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 border-transparent'
          : 'border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800'
      }`}
    >
      {text}
    </button>
  );

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-base font-semibold text-neutral-900 dark:text-white flex items-center gap-2">
          <BookOpen size={16} /> Discover SOP
        </h2>
        <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1 max-w-2xl">
          Cari contoh SOP berdasarkan kata kunci. Mulai dari contoh, atau jadikan referensi agar AI mengikuti struktur,
          pola keputusan, dan nama jabatan SOP sejenis saat menerjemahkan SOP Anda.
        </p>
      </div>

      {reference && (
        <div className="rounded-xl border border-blue-200 dark:border-blue-900 bg-blue-50 dark:bg-blue-950/40 px-3 py-2 text-xs text-blue-900 dark:text-blue-100 flex items-center justify-between gap-2">
          <span>
            Referensi aktif untuk pembuatan diagram berikutnya: <b>{reference.title}</b>
          </span>
          <button onClick={() => setReference(null)} className="inline-flex items-center gap-1 font-medium hover:underline">
            <X size={12} /> Lepas
          </button>
        </div>
      )}

      <div className="flex flex-col sm:flex-row gap-2 sm:items-center">
        <label className="relative flex-1">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari: perizinan, pengaduan, cuti, pengadaan, reimburse..."
            className="w-full h-9 pl-9 pr-3 text-xs rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 outline-none focus:border-neutral-400"
            aria-label="Cari SOP referensi"
          />
        </label>
        <div className="flex gap-1.5">
          {chip('all', 'Semua')}
          {chip('pemerintah', 'Pemerintah')}
          {chip('perusahaan', 'Perusahaan')}
        </div>
      </div>

      {hits.length === 0 ? (
        <p className="text-xs text-neutral-500 dark:text-neutral-400 py-6 text-center">
          Tidak ada SOP yang cocok dengan &quot;{query}&quot;. Coba kata kunci lain, atau buat diagram dari SOP Anda sendiri.
        </p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {hits.map(({ sop }) => {
            const active = reference?.id === sop.id;
            const expanded = openId === sop.id;
            return (
              <article
                key={sop.id}
                className={`rounded-xl bg-white dark:bg-neutral-900 border p-4 flex flex-col gap-2 ${
                  active ? 'border-blue-400 dark:border-blue-700' : 'border-neutral-200 dark:border-neutral-800'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-xs font-semibold text-neutral-900 dark:text-white">{sop.title}</p>
                  <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 inline-flex items-center gap-1 shrink-0">
                    {sop.orgType === 'pemerintah' ? <Landmark size={10} /> : <Building2 size={10} />}
                    {sop.sector}
                  </span>
                </div>
                <p className="text-[11px] text-neutral-600 dark:text-neutral-300 leading-relaxed">{sop.summary}</p>
                <div className="flex flex-wrap gap-1">
                  {sop.actors.map((a) => (
                    <span key={a} className="text-[10px] px-1.5 py-0.5 rounded bg-neutral-50 dark:bg-neutral-800 text-neutral-500 dark:text-neutral-400">
                      {a}
                    </span>
                  ))}
                </div>
                {expanded && (
                  <pre className="text-[10.5px] whitespace-pre-wrap font-sans bg-neutral-50 dark:bg-neutral-800/60 rounded-lg p-2.5 text-neutral-700 dark:text-neutral-300 max-h-56 overflow-y-auto">
                    {sop.text}
                  </pre>
                )}
                <div className="flex flex-wrap items-center gap-2 pt-1 mt-auto">
                  <DemoInteractiveTooltip
                    title={`SOP: ${sop.title}`}
                    description="Gunakan naskah SOP standar ini sebagai acuan titik awal pembuatan diagram BPMN baru."
                    position="top"
                  >
                    <button
                      onClick={() => onStartFrom(sop)}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1.5 rounded-lg bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 hover:bg-neutral-800 dark:hover:bg-neutral-100"
                    >
                      <Sparkles size={11} /> Pakai sebagai titik awal
                    </button>
                  </DemoInteractiveTooltip>
                  <button
                    onClick={() => setReference(active ? null : sop.id)}
                    aria-pressed={active}
                    className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1.5 rounded-lg border ${
                      active
                        ? 'border-blue-400 text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/40'
                        : 'border-neutral-200 dark:border-neutral-700 text-neutral-800 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800'
                    }`}
                  >
                    {active ? <Check size={11} /> : <BookOpen size={11} />} {active ? 'Referensi aktif' : 'Jadikan referensi'}
                  </button>
                  <button onClick={() => setOpenId(expanded ? null : sop.id)} className="text-[11px] text-neutral-500 hover:underline ml-auto">
                    {expanded ? 'Tutup' : 'Lihat SOP'}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
      <p className="text-[10px] text-neutral-400">Semua SOP di pustaka ini adalah contoh fiktif untuk Flowles.</p>
    </section>
  );
};
