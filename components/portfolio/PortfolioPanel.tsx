'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Network, AlertTriangle, Users, Copy, Download, Printer, ExternalLink, RefreshCw, BookOpen } from 'lucide-react';
import { BookImportModal } from '@/components/portfolio/BookImportModal';
import { getDiagram, listDiagrams } from '@/lib/api/diagrams';
import { analyzePortfolio, roleGuideMarkdown, slaText, type SopInput } from '@/lib/portfolio/portfolio';
import { formatMinutes } from '@/lib/validation/approvals';
import { ProgressGlide, ShimmerText } from '@/components/ui/AiWorking';

const MAX_SOPS = 80;

/** Load every SOP of the user (title + process model), a few at a time. */
async function loadSops(onProgress: (n: number, total: number) => void): Promise<SopInput[]> {
  const list = (await listDiagrams()).filter((r) => !r.deleted_at && !r.is_archived && r.has_diagram !== false).slice(0, MAX_SOPS);
  const out: SopInput[] = [];
  for (let i = 0; i < list.length; i += 4) {
    const batch = await Promise.all(list.slice(i, i + 4).map((r) => getDiagram(r.id).catch(() => null)));
    for (const d of batch) if (d?.process?.elements?.length) out.push({ id: d.id, title: d.title, process: d.process });
    onProgress(Math.min(list.length, i + 4), list.length);
  }
  return out;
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

  const load = () => {
    setSops(null);
    setError('');
    loadSops((n, t) => setProgress([n, t]))
      .then(setSops)
      .catch((err) => setError(err instanceof Error ? err.message : 'Gagal memuat SOP.'));
  };
  useEffect(load, []);

  const portfolio = useMemo(() => (sops ? analyzePortfolio(sops) : null), [sops]);
  const guide = useMemo(() => (portfolio && actor ? roleGuideMarkdown(actor, portfolio.steps) : ''), [portfolio, actor]);
  const maxApprovals = Math.max(1, ...(portfolio?.workload || []).map((w) => w.steps));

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
      className="h-8 px-3 rounded-full text-xs font-medium aria-pressed:bg-neutral-900 aria-pressed:text-white dark:aria-pressed:bg-white dark:aria-pressed:text-neutral-900 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800"
    >
      {label}
    </button>
  );

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex-1 min-w-[240px]">
          <h2 className="text-base font-semibold text-neutral-900 dark:text-white flex items-center gap-2">
            <Network size={16} /> Peta SOP
          </h2>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1 max-w-2xl leading-relaxed">
            Semua SOP Anda dilihat sekaligus: batas waktu yang bertentangan antar-SOP, beban tiap jabatan, langkah serupa yang berulang, dan panduan per jabatan. Dihitung dari
            diagram, tanpa AI.
          </p>
        </div>
        <div className="flex items-center gap-1 rounded-full border border-neutral-200 dark:border-neutral-700 p-0.5">
          {tabBtn('overview', 'Ringkasan')}
          {tabBtn('guide', 'Panduan jabatan')}
        </div>
        <button onClick={() => setImporting(true)} className="h-8 px-3 rounded-full border border-neutral-200 dark:border-neutral-700 text-xs font-medium inline-flex items-center gap-1.5 text-neutral-800 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800" title="Satu dokumen berisi banyak prosedur menjadi banyak diagram">
          <BookOpen size={13} /> Impor buku SOP
        </button>
        <button onClick={load} aria-label="Muat ulang peta SOP" className="p-2 rounded-full text-neutral-500 hover:text-neutral-900 dark:hover:text-white">
          <RefreshCw size={14} />
        </button>
      </div>

      {error && <p className="text-xs text-rose-600">{error}</p>}
      {!sops && !error && (
        <div className="space-y-2 max-w-md">
          <ShimmerText className="text-xs font-medium">{`Membaca SOP Anda (${progress[0]}/${progress[1] || '…'})`}</ShimmerText>
          <ProgressGlide />
        </div>
      )}

      {portfolio && tab === 'overview' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {[
              [portfolio.sops, 'SOP'],
              [portfolio.actors, 'jabatan'],
              [portfolio.conflicts.length, 'konflik batas waktu'],
              [portfolio.similar.length, 'langkah serupa di beberapa SOP'],
            ].map(([n, label]) => (
              <div key={label as string} className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 px-3 py-2.5">
                <p className="text-lg font-semibold tabular-nums text-neutral-900 dark:text-white">{n}</p>
                <p className="text-[11px] text-neutral-500">{label}</p>
              </div>
            ))}
          </div>

          <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-4 space-y-2">
            <p className="text-xs font-semibold text-neutral-900 dark:text-white flex items-center gap-1.5">
              <AlertTriangle size={13} className="text-amber-600" /> Konflik batas waktu antar-SOP
            </p>
            {portfolio.conflicts.length === 0 && <p className="text-[11px] text-neutral-500">Tidak ada: langkah yang sama oleh jabatan yang sama punya batas waktu yang sama di semua SOP.</p>}
            {portfolio.conflicts.map((c, i) => (
              <div key={i} className="rounded-lg bg-amber-50/60 dark:bg-amber-950/20 px-3 py-2 space-y-1">
                <p className="text-[11px] text-neutral-900 dark:text-neutral-100">
                  <b>{c.actor}</b> · &ldquo;{c.step}&rdquo; diberi batas waktu berbeda:
                </p>
                {c.entries.map((e, j) => (
                  <p key={j} className="text-[11px] text-neutral-700 dark:text-neutral-300 flex items-center gap-1.5">
                    <span className="tabular-nums font-medium w-24 shrink-0">{slaText(e.sla)}</span>
                    <a href={`/tools?id=${encodeURIComponent(e.sopId)}`} className="underline underline-offset-2 truncate">
                      {e.sop}
                    </a>
                    <span className="text-neutral-400 truncate">({e.step})</span>
                  </p>
                ))}
              </div>
            ))}
          </div>

          <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-4 space-y-2">
            <p className="text-xs font-semibold text-neutral-900 dark:text-white flex items-center gap-1.5">
              <Users size={13} /> Beban jabatan
            </p>
            <table className="w-full text-[11px]">
              <thead>
                <tr className="text-left text-neutral-500">
                  <th className="font-normal pb-1.5">Jabatan</th>
                  <th className="font-normal pb-1.5 w-[34%]">Langkah</th>
                  <th className="font-normal pb-1.5 text-right">SOP</th>
                  <th className="font-normal pb-1.5 text-right">Persetujuan</th>
                  <th className="font-normal pb-1.5 text-right">Total batas waktu</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
                {portfolio.workload.slice(0, 15).map((w) => (
                  <tr key={w.actor} className="text-neutral-800 dark:text-neutral-200">
                    <td className="py-1.5 pr-2">
                      <button onClick={() => { setActor(w.actor); setTab('guide'); }} className="underline underline-offset-2 text-left" title="Lihat panduan jabatan">
                        {w.actor}
                      </button>
                    </td>
                    <td className="py-1.5 pr-2">
                      <span className="flex items-center gap-2">
                        <span className="h-2 rounded-r bg-neutral-800 dark:bg-neutral-200" style={{ width: `${Math.max(4, (w.steps / maxApprovals) * 100)}%` }} />
                        <span className="tabular-nums">{w.steps}</span>
                      </span>
                    </td>
                    <td className="py-1.5 text-right tabular-nums">{w.sops}</td>
                    <td className="py-1.5 text-right tabular-nums">{w.approvals}</td>
                    <td className="py-1.5 text-right tabular-nums">
                      {w.deadlineMinutes ? formatMinutes(w.deadlineMinutes) : '-'}
                      {w.withoutSla ? <span className="text-neutral-400"> (+{w.withoutSla} tanpa batas)</span> : ''}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-4 space-y-2">
            <p className="text-xs font-semibold text-neutral-900 dark:text-white flex items-center gap-1.5">
              <Copy size={13} /> Langkah serupa di beberapa SOP
            </p>
            <p className="text-[11px] text-neutral-500">Kandidat sub-proses bersama: cukup dirancang dan diubah di satu tempat.</p>
            {portfolio.similar.length === 0 && <p className="text-[11px] text-neutral-500">Tidak ada langkah yang berulang.</p>}
            {portfolio.similar.slice(0, 10).map((g, i) => (
              <p key={i} className="text-[11px] text-neutral-700 dark:text-neutral-300">
                <b>{g.actor}</b> · &ldquo;{g.step}&rdquo; di {g.sops.length} SOP: {Array.from(new Set(g.sops.map((s) => s.sop))).join(', ')}
              </p>
            ))}
          </div>
        </div>
      )}

      {portfolio && tab === 'guide' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <select value={actor} onChange={(e) => setActor(e.target.value)} className="h-9 min-w-[240px] rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 px-2 text-xs">
              <option value="">Pilih jabatan…</option>
              {portfolio.workload.map((w) => (
                <option key={w.actor} value={w.actor}>
                  {w.actor} ({w.steps} langkah)
                </option>
              ))}
            </select>
            {guide && (
              <>
                <button onClick={download} className="h-9 px-3 rounded-lg border border-neutral-200 dark:border-neutral-700 text-xs inline-flex items-center gap-1.5">
                  <Download size={13} /> Unduh .md
                </button>
                <button onClick={print} className="h-9 px-3 rounded-lg border border-neutral-200 dark:border-neutral-700 text-xs inline-flex items-center gap-1.5">
                  <Printer size={13} /> Cetak / PDF
                </button>
              </>
            )}
          </div>
          {guide ? (
            <article
              className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-5 text-xs leading-relaxed text-neutral-800 dark:text-neutral-200 [&_h1]:text-base [&_h1]:font-semibold [&_h2]:text-sm [&_h2]:font-semibold [&_h2]:mt-4 [&_h2]:pb-1 [&_h2]:border-b [&_h2]:border-neutral-200 dark:[&_h2]:border-neutral-800 [&_.step]:mt-2 [&_.sub]:ml-5 [&_.sub]:text-neutral-600 dark:[&_.sub]:text-neutral-400"
              dangerouslySetInnerHTML={{ __html: markdownToHtml(guide) }}
            />
          ) : (
            <p className="text-xs text-neutral-500">Pilih jabatan untuk melihat semua langkahnya di semua SOP: batas waktu, isian, dari siapa diterima, dan ke siapa diteruskan.</p>
          )}
          {actor && (
            <p className="text-[11px] text-neutral-500 flex flex-wrap gap-2">
              Buka SOP:{' '}
              {Array.from(new Map(portfolio.steps.filter((s) => s.actor === actor).map((s) => [s.sopId, s.sop])).entries()).map(([id, title]) => (
                <a key={id} href={`/tools?id=${encodeURIComponent(id)}`} className="inline-flex items-center gap-0.5 underline underline-offset-2">
                  {title} <ExternalLink size={9} />
                </a>
              ))}
            </p>
          )}
        </div>
      )}
      {importing && <BookImportModal onClose={() => setImporting(false)} onDone={load} />}
    </section>
  );
};
