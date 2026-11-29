'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Users, Copy, Download, Printer, ExternalLink, RefreshCw, BookOpen, Search } from 'lucide-react';
import { BookImportModal } from '@/components/portfolio/BookImportModal';
import { getDiagram } from '@/lib/api/diagrams';
import { useWorkspace } from '@/components/dashboard/WorkspaceContext';
import { analyzePortfolio, roleGuideMarkdown, slaText, type SimilarGroup, type SopInput } from '@/lib/portfolio/portfolio';
import { SopListDialog } from '@/components/portfolio/SopListDialog';
import { formatMinutes } from '@/lib/validation/approvals';
import { ProgressGlide, ShimmerText } from '@/components/ui/AiWorking';
import { Card, HandoffMatrix, ServiceTimeChart, SopFlow, WorkloadChart } from '@/components/portfolio/PortfolioCharts';
import { InfoTip } from '@/components/ui/InfoTip';
import { Select } from '@/components/ui/Select';
import { ICON_BTN, PRIMARY_BTN, SEGMENT, SEGMENT_BTN, TOOLBAR, TOOLBAR_RIGHT } from '@/components/ui/toolbar';
import { ConflictItem } from '@/components/portfolio/ConflictItem';

/** A section heading of the overview; its explanation sits behind the info icon. */
const SectionTitle: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-500 flex items-center gap-1.5">
    {title}
    <InfoTip label={`Tentang ${title}`}>{children}</InfoTip>
  </h3>
);

const MAX_SOPS = 80;

/** Loads the process model of these files, a few at a time; models already loaded are reused. */
async function loadSops(ids: string[], cache: Map<string, SopInput | null>, onProgress: (n: number, total: number) => void): Promise<SopInput[]> {
  const missing = ids.filter((id) => !cache.has(id));
  let done = ids.length - missing.length;
  onProgress(done, ids.length);
  for (let i = 0; i < missing.length; i += 4) {
    const batch = await Promise.all(missing.slice(i, i + 4).map((id) => getDiagram(id).catch(() => null)));
    batch.forEach((d, k) => cache.set(missing[i + k], d?.process?.elements?.length ? { id: d.id, title: d.title, process: d.process } : null));
    done += batch.length;
    onProgress(done, ids.length);
  }
  return ids.map((id) => cache.get(id)).filter((x): x is SopInput => !!x);
}

/** Simple HTML for printing a Markdown guide (headings, numbered steps, bullets, bold). */
function markdownToHtml(md: string): string {
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const inline = (s: string) => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/_(.+?)_/g, '<i>$1</i>');
  return md
    .split('\n')
    .map((l) => {
      if (l.startsWith('# ')) return `<h1>${inline(l.slice(2))}</h1>`;
      if (l.startsWith('## ')) return `<h2>${inline(l.slice(3))}</h2>`;
      if (/^\d+\. /.test(l)) return `<p class="step">${inline(l)}</p>`;
      if (l.trim().startsWith('- ')) return `<p class="sub">${inline(l.trim().slice(2))}</p>`;
      return l.trim() ? `<p>${inline(l)}</p>` : '';
    })
    .join('\n');
}

/**
 * Peta SOP (dashboard): all SOPs at once. Deadline conflicts between SOPs, workload per position,
 * similar steps repeated across SOPs, and a printable guide per position.
 */
export const PortfolioPanel: React.FC = () => {
  const [sops, setSops] = useState<SopInput[] | null>(null);
  const [progress, setProgress] = useState<[number, number]>([0, 0]);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<'overview' | 'guide'>('overview');
  const [actor, setActor] = useState('');
  const [importing, setImporting] = useState(false);
  // Which SOPs to read together: all of them, one folder (with its subfolders), or files without a folder.
  const [scope, setScope] = useState<string>('all');
  const [reloadKey, setReloadKey] = useState(0);
  const cache = useRef(new Map<string, SopInput | null>());
  const { processes, folders } = useWorkspace();

  const inScope = useMemo(() => {
    const live = processes.filter((p) => !p.isDeleted && !p.isArchived && (p.elementsCount ?? 0) > 0);
    if (scope === 'all') return live;
    if (scope === 'none') return live.filter((p) => !p.folderId);
    const ids = new Set([scope]);
    // The folder and its subfolders, at any depth.
    for (let grew = true; grew; ) {
      grew = false;
      for (const f of folders) if (f.parentId && ids.has(f.parentId) && !ids.has(f.id)) (ids.add(f.id), (grew = true));
    }
    return live.filter((p) => p.folderId && ids.has(p.folderId));
  }, [processes, folders, scope]);
  const scopeIds = inScope.slice(0, MAX_SOPS).map((p) => p.id).join(',');

  useEffect(() => {
    let cancelled = false;
    setSops(null);
    setError('');
    loadSops(scopeIds ? scopeIds.split(',') : [], cache.current, (n, t) => !cancelled && setProgress([n, t]))
      .then((list) => !cancelled && setSops(list))
      .catch((err) => !cancelled && setError(err instanceof Error ? err.message : 'Gagal memuat SOP.'));
    return () => {
      cancelled = true;
    };
  }, [scopeIds, reloadKey]);
  const load = () => {
    cache.current.clear();
    setReloadKey((k) => k + 1);
  };
  // After deadlines were harmonized: reread only the changed SOPs, a moment later so the result stays visible.
  const refreshSops = (ids: string[]) => {
    setTimeout(() => {
      ids.forEach((id) => cache.current.delete(id));
      setReloadKey((k) => k + 1);
    }, 2500);
  };
  const folderCount = (id: string) => processes.filter((p) => p.folderId === id && !p.isDeleted && !p.isArchived && (p.elementsCount ?? 0) > 0).length;

  const portfolio = useMemo(() => (sops ? analyzePortfolio(sops) : null), [sops]);
  const guide = useMemo(() => (portfolio && actor ? roleGuideMarkdown(actor, portfolio.steps) : ''), [portfolio, actor]);
  const [selectedSop, setSelectedSop] = useState<string | null>(null);
  const selectedSummary = portfolio ? portfolio.summaries.find((x) => x.sopId === selectedSop) || portfolio.summaries[0] || null : null;
  const timedSops = (portfolio?.summaries || []).filter((x) => x.totalMinutes > 0);
  const avgService = timedSops.length ? Math.round(timedSops.reduce((n, x) => n + x.totalMinutes, 0) / timedSops.length) : 0;
  const [showAllConflicts, setShowAllConflicts] = useState(false);
  const [actorQuery, setActorQuery] = useState('');
  const [actorFilter, setActorFilter] = useState<'all' | 'approvals' | 'nosla' | 'multi'>('all');
  const shownActors = (portfolio?.workload || [])
    .filter((w) => !actorQuery.trim() || w.actor.toLowerCase().includes(actorQuery.trim().toLowerCase()))
    .filter((w) => (actorFilter === 'approvals' ? w.approvals > 0 : actorFilter === 'nosla' ? w.withoutSla > 0 : actorFilter === 'multi' ? w.sops >= 2 : true))
    .sort((a, b) => b.steps - a.steps);
  const [showAllSimilar, setShowAllSimilar] = useState(false);
  const [similarOpen, setSimilarOpen] = useState<SimilarGroup | null>(null);
  const stats: Array<[React.ReactNode, string, string]> = portfolio
    ? [
        [portfolio.sops, 'SOP dinilai', 'Jumlah SOP berdiagram dalam pilihan di atas (semua, satu folder, atau tanpa folder).'],
        [portfolio.actors, 'jabatan', 'Jumlah jabatan berbeda yang mengerjakan langkah di SOP-SOP ini.'],
        [portfolio.conflicts.length, 'konflik batas waktu', 'Langkah sama oleh jabatan sama yang diberi batas waktu berbeda di SOP berbeda. Rinciannya di bagian Temuan.'],
        [avgService ? formatMinutes(avgService) : '-', 'rata-rata waktu layanan', 'Rata-rata jumlah batas waktu per SOP: perkiraan lama layanan bila setiap langkah memakai seluruh batas waktunya.'],
      ]
    : [];

  const download = () => {
    const url = URL.createObjectURL(new Blob([guide], { type: 'text/markdown' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `panduan-${actor.replace(/[^\w-]+/g, '_').toLowerCase()}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };
  const print = () => {
    const w = window.open('', '_blank');
    if (!w) return;
    w.document.write(
      `<!doctype html><html><head><meta charset="utf-8"><title>Panduan ${actor}</title><style>body{font-family:Arial,sans-serif;max-width:760px;margin:32px auto;color:#171717;line-height:1.5}h1{font-size:22px}h2{font-size:16px;margin-top:24px;border-bottom:1px solid #e5e5e5;padding-bottom:4px}.step{margin:10px 0 2px}.sub{margin:0 0 0 22px;font-size:13px;color:#404040}</style></head><body>${markdownToHtml(guide)}</body></html>`
    );
    w.document.close();
    w.focus();
    w.print();
  };

  const tabBtn = (id: typeof tab, label: string) => (
    <button
      onClick={() => setTab(id)}
      aria-pressed={tab === id}
      className={SEGMENT_BTN}
    >
      {label}
    </button>
  );

  return (
    <section className="space-y-5">
      {/* One toolbar: the view on the left, what is scored and the actions on the right. */}
      <div className={TOOLBAR}>
        <div className={SEGMENT}>
          {tabBtn('overview', 'Ringkasan')}
          {tabBtn('guide', 'Panduan jabatan')}
        </div>
        <div className={TOOLBAR_RIGHT}>
          <Select
            label="Nilai"
            ariaLabel="SOP yang dinilai"
            value={scope}
            onChange={setScope}
            className="max-w-[300px]"
            options={[
              { value: 'all', label: 'Semua SOP', hint: processes.filter((p) => !p.isDeleted && !p.isArchived && (p.elementsCount ?? 0) > 0).length },
              ...folders.map((f) => ({ value: f.id, label: `Folder: ${f.name}`, hint: folderCount(f.id) })),
              { value: 'none', label: 'Tanpa folder' },
            ]}
          />
          <button
            onClick={() => setImporting(true)}
            className={PRIMARY_BTN}
            title="Satu dokumen berisi banyak prosedur menjadi banyak diagram"
          >
            <BookOpen size={14} /> Impor buku SOP
          </button>
          <button onClick={load} aria-label="Muat ulang peta SOP" title="Muat ulang" className={ICON_BTN}>
            <RefreshCw size={14} />
          </button>
        </div>
      </div>

      {error && <p className="text-sm text-rose-600">{error}</p>}
      {sops && sops.length === 0 && (
        <p className="text-sm text-neutral-500">{scope === 'all' ? 'Belum ada SOP berdiagram.' : 'Folder ini belum berisi SOP berdiagram.'}</p>
      )}
      {inScope.length > MAX_SOPS && (
        <p className="text-xs text-neutral-500">Dinilai {MAX_SOPS} SOP terbaru dari {inScope.length}. Pilih satu folder untuk menilai SOP lainnya.</p>
      )}
      {!sops && !error && (
        <div className="space-y-2 max-w-md">
          <ShimmerText className="text-sm font-medium">{`Membaca SOP Anda (${progress[0]}/${progress[1] || '…'})`}</ShimmerText>
          <ProgressGlide />
        </div>
      )}

      {portfolio && tab === 'overview' && (
        <div className="viz space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {stats.map(([n, label, info]) => (
              <div key={label} className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 px-4 py-3">
                <p className="text-2xl font-semibold tabular-nums text-neutral-900 dark:text-white">{n}</p>
                <p className="text-xs text-neutral-500 flex items-center gap-1">
                  {label}
                  <InfoTip label={`Tentang ${label}`}>{info}</InfoTip>
                </p>
              </div>
            ))}
          </div>

          <div className="space-y-3">
            <SectionTitle title="Alur SOP">
              Kiri: daftar SOP diurutkan dari waktu layanan terlama. Kanan: alur SOP yang dipilih, per jabatan, beserta linimasa batas waktunya.
            </SectionTitle>
            <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] gap-4 items-start">
              <ServiceTimeChart summaries={portfolio.summaries} selected={selectedSummary?.sopId ?? null} onSelect={setSelectedSop} />
              <SopFlow summary={selectedSummary} />
            </div>
          </div>

          <div className="space-y-3">
            <SectionTitle title="Jabatan">Siapa paling banyak bekerja, dan bagaimana pekerjaan berpindah antar-jabatan di semua SOP yang dinilai.</SectionTitle>
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-start">
              <WorkloadChart
                workload={portfolio.workload}
                onPick={(a) => {
                  setActor(a);
                  setTab('guide');
                }}
              />
              <HandoffMatrix handoffs={portfolio.handoffs} />
            </div>
          </div>

          <div className="space-y-3">
            <SectionTitle title="Perbandingan antar-SOP">
              Hal yang hanya terlihat bila SOP dibandingkan satu sama lain. <b>Konflik batas waktu</b> perlu diperbaiki; <b>langkah yang berulang</b> hanya informasi, bukan
              kesalahan.
            </SectionTitle>
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-start">
              <Card
                title="Konflik batas waktu"
                icon={<AlertTriangle size={13} className="text-amber-600" />}
                hint={
                  <>
                    Satu jabatan mengerjakan langkah yang sama di beberapa SOP, tetapi batas waktunya tidak sama, misalnya &ldquo;Sempurnakan SPP&rdquo; 2 jam di
                    satu SOP dan 1 jam di SOP lain. Petugas jadi tidak tahu mana yang berlaku. Batas waktu yang dipakai kebanyakan SOP dijadikan acuan, dan yang
                    berbeda ditandai titik kuning. Tekan ikon <b>perbaiki</b> (kunci pas), pilih batas waktu yang benar, lalu <b>Samakan</b>: semua SOP yang berbeda langsung diubah dan perubahannya dicatat di teks SOP-nya. Klik sebuah baris untuk memeriksa langkah itu di diagramnya dulu.
                  </>
                }
                right={<span className="text-xs tabular-nums text-neutral-500">{portfolio.conflicts.length}</span>}
              >
                {portfolio.conflicts.length === 0 && <p className="text-xs text-neutral-500">Tidak ada konflik.</p>}
                <div className="space-y-2">
                  {portfolio.conflicts.slice(0, showAllConflicts ? undefined : 4).map((c) => (
                    <ConflictItem key={`${c.actor}|${c.step}`} conflict={c} onChanged={refreshSops} />
                  ))}
                </div>
                {portfolio.conflicts.length > 4 && (
                  <button onClick={() => setShowAllConflicts((v) => !v)} className="text-xs underline underline-offset-2 text-neutral-600 dark:text-neutral-300">
                    {showAllConflicts ? 'Tampilkan lebih sedikit' : `Lihat semua ${portfolio.conflicts.length} konflik`}
                  </button>
                )}
              </Card>
              <Card
                title="Langkah yang berulang"
                icon={<Copy size={13} />}
                hint={
                  <>
                    Jabatan yang sama mengerjakan langkah yang namanya mirip di beberapa SOP, misalnya PPK &ldquo;Teliti kelengkapan dokumen&rdquo; di tiga SOP
                    pembayaran. <b>Ini bukan kesalahan</b>: wajar bila beberapa prosedur memakai langkah yang sama. Gunanya untuk efisiensi: bila langkahnya memang
                    identik, bisa dibakukan menjadi satu sub-proses bersama, sehingga perubahannya cukup dilakukan sekali. Bila ternyata berbeda, abaikan saja.
                    Kemiripan dihitung dari nama langkah, jadi periksa dulu sebelum menyatukannya.
                  </>
                }
                right={<span className="text-xs tabular-nums text-neutral-500">{portfolio.similar.length}</span>}
              >
                {portfolio.similar.length === 0 && <p className="text-xs text-neutral-500">Tidak ada langkah yang berulang.</p>}
                <ul className="divide-y divide-neutral-100 dark:divide-neutral-800">
                  {portfolio.similar.slice(0, showAllSimilar ? undefined : 6).map((g, i) => {
                    const sopCount = new Set(g.sops.map((x) => x.sopId)).size;
                    const names = new Set(g.sops.map((x) => x.step.trim().toLowerCase())).size;
                    const slas = new Set(g.sops.map((x) => slaText(x.sla))).size;
                    return (
                      <li key={i}>
                        <button onClick={() => setSimilarOpen(g)} className="w-full text-left py-2 px-1 -mx-1 rounded-lg hover:bg-neutral-50 dark:hover:bg-neutral-800">
                          <span className="flex items-center gap-2">
                            <span className="flex-1 min-w-0 truncate text-sm text-neutral-800 dark:text-neutral-200">
                              <b>{g.actor}</b> · &ldquo;{g.step}&rdquo;
                            </span>
                            <span className="shrink-0 text-xs tabular-nums text-neutral-500">{sopCount} SOP</span>
                          </span>
                          <span className="mt-0.5 flex flex-wrap gap-x-3 text-[11px] text-neutral-500">
                            <span>{names === 1 ? 'Nama langkah sama' : `${names} variasi nama`}</span>
                            <span className="inline-flex items-center gap-1">
                              <span className={`w-1.5 h-1.5 rounded-full ${slas === 1 ? 'bg-emerald-500' : 'bg-amber-500'}`} />
                              {slas === 1 ? 'Batas waktu seragam' : 'Batas waktu berbeda'}
                            </span>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
                {portfolio.similar.length > 6 && (
                  <button onClick={() => setShowAllSimilar((v) => !v)} className="text-xs underline underline-offset-2 text-neutral-600 dark:text-neutral-300">
                    {showAllSimilar ? 'Tampilkan lebih sedikit' : `Lihat semua ${portfolio.similar.length}`}
                  </button>
                )}
              </Card>
            </div>
          </div>
        </div>
      )}

      {portfolio && tab === 'guide' && (
        <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] gap-5 items-start">
          {/* Positions as cards, with a search and filters. */}
          <div className="space-y-3 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <label className="relative flex-1 min-w-[180px]">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
                <input
                  value={actorQuery}
                  onChange={(e) => setActorQuery(e.target.value)}
                  placeholder="Cari jabatan"
                  aria-label="Cari jabatan"
                  className="w-full h-8 pl-9 pr-3 rounded-full border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-sm outline-none focus:border-neutral-400"
                />
              </label>
              {(
                [
                  ['all', 'Semua'],
                  ['approvals', 'Ada persetujuan'],
                  ['nosla', 'Ada tanpa batas waktu'],
                  ['multi', 'Di 2+ SOP'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  onClick={() => setActorFilter(id)}
                  aria-pressed={actorFilter === id}
                  className="h-8 px-3 rounded-full border border-neutral-200 dark:border-neutral-700 text-xs text-neutral-700 dark:text-neutral-300 aria-pressed:bg-neutral-900 aria-pressed:text-white aria-pressed:border-neutral-900 dark:aria-pressed:bg-white dark:aria-pressed:text-neutral-900"
                >
                  {label}
                </button>
              ))}
            </div>
            <p className="text-sm text-neutral-500">
              {shownActors.length} dari {portfolio.workload.length} jabatan
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 2xl:grid-cols-3 gap-2 max-h-[640px] overflow-y-auto pr-1">
              {shownActors.map((w) => {
                const on = actor === w.actor;
                return (
                  <button
                    key={w.actor}
                    onClick={() => setActor(w.actor)}
                    aria-pressed={on}
                    className={`text-left rounded-xl border px-3.5 py-3 transition-colors ${
                      on ? 'border-neutral-900 dark:border-white bg-neutral-50 dark:bg-neutral-800/60' : 'border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 hover:border-neutral-300 dark:hover:border-neutral-700'
                    }`}
                  >
                    <span className="block text-sm font-semibold text-neutral-900 dark:text-white line-clamp-2">{w.actor}</span>
                    <span className="mt-1 block text-xs text-neutral-500 tabular-nums">
                      {w.steps} langkah · {w.sops} SOP{w.deadlineMinutes ? ` · ${formatMinutes(w.deadlineMinutes)}` : ''}
                    </span>
                    {(w.approvals > 0 || w.withoutSla > 0) && (
                      <span className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-neutral-500">
                        {w.approvals > 0 && (
                          <span className="inline-flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-blue-500" /> {w.approvals} persetujuan
                          </span>
                        )}
                        {w.withoutSla > 0 && (
                          <span className="inline-flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-500" /> {w.withoutSla} tanpa batas waktu
                          </span>
                        )}
                      </span>
                    )}
                  </button>
                );
              })}
              {shownActors.length === 0 && <p className="text-base text-neutral-500 col-span-full py-6 text-center">Tidak ada jabatan yang cocok.</p>}
            </div>
          </div>

          {/* The guide of the chosen position. */}
          <div className="xl:sticky xl:top-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 min-w-0">
            {guide ? (
              <>
                <div className="flex flex-wrap items-center gap-2 px-5 py-3 border-b border-neutral-100 dark:border-neutral-800">
                  <p className="flex-1 min-w-0 text-base font-semibold text-neutral-900 dark:text-white truncate">Panduan: {actor}</p>
                  <button onClick={download} className="h-8 px-3.5 rounded-full border border-neutral-200 dark:border-neutral-700 text-sm font-medium inline-flex items-center gap-1.5 hover:bg-neutral-50 dark:hover:bg-neutral-800">
                    <Download size={13} /> Unduh .md
                  </button>
                  <button onClick={print} className="h-8 px-3.5 rounded-full bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-sm font-medium inline-flex items-center gap-1.5">
                    <Printer size={13} /> Cetak / PDF
                  </button>
                </div>
                <article
                  className="max-h-[560px] overflow-y-auto px-5 py-4 text-base leading-relaxed text-neutral-800 dark:text-neutral-200 [&_h1]:text-lg [&_h1]:font-semibold [&_h2]:text-base [&_h2]:font-semibold [&_h2]:mt-4 [&_h2]:pb-1 [&_h2]:border-b [&_h2]:border-neutral-200 dark:[&_h2]:border-neutral-800 [&_.step]:mt-2 [&_.sub]:ml-5 [&_.sub]:text-neutral-600 dark:[&_.sub]:text-neutral-400"
                  dangerouslySetInnerHTML={{ __html: markdownToHtml(guide) }}
                />
                <div className="px-5 py-3 border-t border-neutral-100 dark:border-neutral-800 flex flex-wrap gap-1.5">
                  {Array.from(new Map(portfolio.steps.filter((s) => s.actor === actor).map((s) => [s.sopId, s.sop])).entries()).map(([id, title]) => (
                    <a
                      key={id}
                      href={`/tools?id=${encodeURIComponent(id)}`}
                      target="_blank"
                      rel="noopener"
                      className="max-w-full inline-flex items-center gap-1 h-7 px-3 rounded-full border border-neutral-200 dark:border-neutral-700 text-xs text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800"
                    >
                      <span className="truncate">{title}</span> <ExternalLink size={10} className="shrink-0" />
                    </a>
                  ))}
                </div>
              </>
            ) : (
              <div className="px-6 py-14 text-center space-y-2">
                <Users size={20} className="mx-auto text-neutral-300" />
                <p className="text-base font-medium text-neutral-800 dark:text-neutral-200">Pilih jabatan</p>
                <p className="text-sm text-neutral-500 max-w-sm mx-auto">
                  Panduannya memuat semua langkah jabatan itu di semua SOP: batas waktu, isian, dari siapa diterima, dan ke siapa diteruskan. Bisa diunduh atau dicetak.
                </p>
              </div>
            )}
          </div>
        </div>
      )}
      {similarOpen && (
        <SopListDialog
          title={`${similarOpen.actor} · "${similarOpen.step}"`}
          subtitle={`Langkah serupa di ${new Set(similarOpen.sops.map((x) => x.sopId)).size} SOP`}
          summary={(() => {
            const names = new Set(similarOpen.sops.map((x) => x.step.trim().toLowerCase())).size;
            const slas = new Set(similarOpen.sops.map((x) => slaText(x.sla))).size;
            return (
              <>
                {names === 1 ? 'Nama langkahnya sama di semua SOP' : `Ada ${names} variasi nama langkah`} dan{' '}
                {slas === 1 ? 'batas waktunya seragam.' : 'batas waktunya berbeda (lihat juga Konflik batas waktu).'} Bila langkahnya memang identik, bakukan nama dan
                batas waktunya, atau jadikan satu sub-proses bersama. Bila berbeda, abaikan saja.
              </>
            );
          })()}
          rows={similarOpen.sops.map((x) => ({ sopId: x.sopId, sop: x.sop, elementId: x.elementId, detail: x.step, value: slaText(x.sla) }))}
          onClose={() => setSimilarOpen(null)}
        />
      )}
      {importing && <BookImportModal onClose={() => setImporting(false)} onDone={load} />}
    </section>
  );
};
