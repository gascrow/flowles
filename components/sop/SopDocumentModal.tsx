'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { X, Printer, ImagePlus, Trash2, FileText, Loader2, Sparkles, AlertTriangle, Info, CheckCircle2 } from 'lucide-react';
import type { SOPProcessExtraction } from '@/lib/types/process';
import { buildSopRows, renderSopHtml, EMPTY_IDENTITY, SopIdentity, SopRow, SopTemplate } from '@/lib/sop/document';
import { applyAutofill, checkSopDocument, AutofillResult } from '@/lib/sop/autofill';
import { useSelectedReferences } from '@/lib/references/selection';
import { modelLabel } from '@/lib/ai/models';

interface SopDocumentModalProps {
  isOpen: boolean;
  onClose: () => void;
  process: SOPProcessExtraction | null;
  /** Current diagram as SVG (from the canvas), for the diagram page. */
  getDiagramSvg: () => Promise<string | undefined>;
  /** SOP text (Docs panel), used by the AI autofill and the cross-check. */
  narrative: string;
  /** Template to start with (from the user's organisation type). */
  defaultTemplate?: SopTemplate;
}

/** Institution-level fields are remembered in this browser, so the next SOP starts pre-filled. */
const STORAGE_KEY = 'flowles.sopIdentity';
const REMEMBERED: Array<keyof SopIdentity> = [
  'instansi',
  'unitKerja',
  'logoDataUrl',
  'disahkanJabatan',
  'disahkanNama',
  'disahkanNip',
  'dasarHukum',
  'peralatan',
  'pencatatan',
  'disiapkanOleh',
];
const MAX_LOGO_BYTES = 1024 * 1024;

function loadRemembered(): Partial<SopIdentity> {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
  } catch {
    return {};
  }
}

function saveRemembered(identity: SopIdentity) {
  try {
    const keep: Partial<SopIdentity> = {};
    for (const k of REMEMBERED) (keep as any)[k] = identity[k];
    localStorage.setItem(STORAGE_KEY, JSON.stringify(keep));
  } catch {
    // storage full or blocked: the document still works, it just is not remembered
  }
}

const today = () =>
  new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });

type Tab = 'identitas' | 'langkah' | 'pendukung' | 'periksa';

export const SopDocumentModal: React.FC<SopDocumentModalProps> = ({
  isOpen,
  onClose,
  process,
  getDiagramSvg,
  narrative,
  defaultTemplate = 'permenpan',
}) => {
  const [template, setTemplate] = useState<SopTemplate>(defaultTemplate);
  const [aiLoading, setAiLoading] = useState(false);
  const { selected: selectedReferences } = useSelectedReferences();
  const [aiMessage, setAiMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [aiNotes, setAiNotes] = useState<string[]>([]);
  const [identity, setIdentity] = useState<SopIdentity>(EMPTY_IDENTITY);
  const [rows, setRows] = useState<SopRow[]>([]);
  const [svg, setSvg] = useState<string | undefined>();
  const [tab, setTab] = useState<Tab>('identitas');
  const [logoError, setLogoError] = useState('');
  const [loadingSvg, setLoadingSvg] = useState(false);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const [previewZoom, setPreviewZoom] = useState(1);

  // Fit the widest page (A4 landscape ≈ 1123 px) into the preview panel. Screen only; print is unaffected.
  useEffect(() => {
    const el = previewRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(([entry]) => {
      setPreviewZoom(Math.min(1, Math.max(0.3, (entry.contentRect.width - 32) / 1123)));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [isOpen]);

  // Fresh document each time the editor opens: rows from the current diagram, identity remembered.
  useEffect(() => {
    if (!isOpen || !process) return;
    setIdentity({
      ...EMPTY_IDENTITY,
      ...loadRemembered(),
      namaSop: process.processName || '',
      tanggalPembuatan: today(),
      tanggalEfektif: today(),
    });
    setRows(buildSopRows(process));
    setTab('identitas');
    setTemplate(defaultTemplate);
    setAiMessage(null);
    setAiNotes([]);
    setLoadingSvg(true);
    getDiagramSvg()
      .then(setSvg)
      .catch(() => setSvg(undefined))
      .finally(() => setLoadingSvg(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) saveRemembered(identity);
  }, [identity, isOpen]);

  const html = useMemo(() => renderSopHtml(identity, rows, svg, template), [identity, rows, svg, template]);
  const checks = useMemo(
    () => (process ? checkSopDocument(identity, rows, process, narrative, template) : []),
    [identity, rows, process, narrative, template]
  );
  const previewHtml = useMemo(
    () => html.replace('</head>', `<style>@media screen { body { zoom: ${previewZoom.toFixed(3)}; padding: 12px 0; } }</style></head>`),
    [html, previewZoom]
  );

  if (!isOpen || !process) return null;

  const set = (k: keyof SopIdentity) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setIdentity((prev) => ({ ...prev, [k]: e.target.value }));

  const setRow = (i: number, k: keyof Pick<SopRow, 'kelengkapan' | 'waktu' | 'output' | 'keterangan'>, v: string) =>
    setRows((prev) => prev.map((r, idx) => (idx === i ? { ...r, [k]: v } : r)));

  const handleLogo = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!/^image\/(png|jpe?g|svg\+xml|webp)$/.test(file.type)) {
      setLogoError('Gunakan gambar PNG, JPG, SVG, atau WEBP.');
      return;
    }
    if (file.size > MAX_LOGO_BYTES) {
      setLogoError('Ukuran logo maksimal 1 MB.');
      return;
    }
    setLogoError('');
    const reader = new FileReader();
    reader.onload = () => setIdentity((prev) => ({ ...prev, logoDataUrl: String(reader.result) }));
    reader.readAsDataURL(file);
  };

  /** Ask the AI to fill empty fields from the SOP text; user edits are never overwritten. */
  const handleAutofill = async () => {
    setAiLoading(true);
    setAiMessage(null);
    try {
      const res = await fetch('/api/sop-document/autofill', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ narrative, rows, template, referenceIds: selectedReferences }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Isi otomatis gagal.');
      const result = json as AutofillResult & { engine: string };
      const applied = applyAutofill(identity, rows, result);
      setIdentity(applied.identity);
      setRows(applied.rows);
      const notes = [
        ...result.notes,
        ...(result.libraryReferences || []).map((r) => `Dasar hukum "${r}" diambil dari Pustaka Referensi (judul dari dokumen yang Anda unggah).`),
        ...result.droppedReferences.map((r) => `Rujukan "${r}" diusulkan AI tetapi tidak disebut di naskah SOP maupun Pustaka Referensi, jadi tidak dimasukkan.`),
      ];
      setAiNotes(notes);
      setAiMessage({
        ok: true,
        text: `AI (${modelLabel(result.engine)}) mengisi ${applied.filled} kolom yang masih kosong${notes.length ? ` dan memberi ${notes.length} catatan` : ''}. Periksa hasilnya sebelum diunduh.`,
      });
      if (notes.length) setTab('periksa');
    } catch (err: any) {
      setAiMessage({ ok: false, text: err?.message || 'Isi otomatis gagal.' });
    } finally {
      setAiLoading(false);
    }
  };

  const handlePrint = () => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    win.focus();
    win.print();
  };

  const input =
    'w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 px-2.5 py-1.5 text-xs text-neutral-900 dark:text-neutral-100 outline-none focus:border-neutral-500';
  const label = 'block text-[11px] font-medium text-neutral-600 dark:text-neutral-300 mb-1';
  const field = (k: keyof SopIdentity, text: string, placeholder = '') => (
    <div>
      <label className={label}>{text}</label>
      <input className={input} value={(identity[k] as string) || ''} onChange={set(k)} placeholder={placeholder} />
    </div>
  );
  const area = (k: keyof SopIdentity, text: string, placeholder = '') => (
    <div>
      <label className={label}>{text}</label>
      <textarea className={`${input} min-h-[64px] resize-y`} value={(identity[k] as string) || ''} onChange={set(k)} placeholder={placeholder} />
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4">
      <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-2xl shadow-2xl w-full max-w-7xl h-[94vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-4 sm:px-5 py-3 border-b border-neutral-100 dark:border-neutral-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <FileText size={18} className="text-blue-600 dark:text-blue-400 flex-shrink-0" />
            <div className="min-w-0">
              <p className="font-bold text-sm text-neutral-900 dark:text-white truncate">Dokumen SOP</p>
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate">
                Pilih template, isi otomatis dengan AI, periksa, lalu unduh sebagai PDF.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <div className="hidden sm:flex rounded-lg border border-neutral-200 dark:border-neutral-700 p-0.5 text-[11px] font-medium" role="group" aria-label="Template dokumen">
              {(
                [
                  ['permenpan', 'SOP AP (PermenPAN-RB)'],
                  ['global', 'Format Umum (ISO 9001)'],
                ] as Array<[SopTemplate, string]>
              ).map(([id, text]) => (
                <button
                  key={id}
                  onClick={() => setTemplate(id)}
                  aria-pressed={template === id}
                  className={`px-2.5 py-1.5 rounded-md transition-colors ${
                    template === id
                      ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-900'
                      : 'text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                  }`}
                >
                  {text}
                </button>
              ))}
            </div>
            <button
              onClick={handleAutofill}
              disabled={aiLoading || !narrative.trim()}
              className="h-9 px-3 rounded-lg border border-blue-300 dark:border-blue-800 text-blue-700 dark:text-blue-300 text-xs font-semibold flex items-center gap-1.5 hover:bg-blue-50 dark:hover:bg-blue-950/40 disabled:opacity-50"
              title={narrative.trim() ? 'AI mengisi kolom yang masih kosong dari naskah SOP' : 'Naskah SOP di panel Docs masih kosong'}
            >
              {aiLoading ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
              <span>{aiLoading ? 'AI mengisi...' : 'Isi otomatis (AI)'}</span>
            </button>
            <button
              onClick={handlePrint}
              className="h-9 px-3.5 rounded-lg bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-xs font-semibold flex items-center gap-1.5 hover:bg-neutral-800 dark:hover:bg-neutral-100"
              title="Buka dialog cetak, lalu pilih 'Simpan sebagai PDF'"
            >
              <Printer size={14} />
              <span>Unduh PDF</span>
            </button>
            <button
              onClick={onClose}
              aria-label="Tutup"
              className="p-2 rounded-lg text-neutral-400 hover:text-neutral-700 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {aiMessage && (
          <div
            className={`px-4 sm:px-5 py-2 text-[11px] border-b ${
              aiMessage.ok
                ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-100 border-emerald-100 dark:border-emerald-900'
                : 'bg-rose-50 dark:bg-rose-950/40 text-rose-900 dark:text-rose-100 border-rose-100 dark:border-rose-900'
            }`}
          >
            {aiMessage.text}
          </div>
        )}

        <div className="flex-1 min-h-0 flex flex-col lg:flex-row">
          {/* Editor */}
          <div className="lg:w-[400px] lg:flex-shrink-0 border-b lg:border-b-0 lg:border-r border-neutral-100 dark:border-neutral-800 flex flex-col min-h-0 max-h-[45vh] lg:max-h-none">
            <div className="flex border-b border-neutral-100 dark:border-neutral-800 text-xs">
              {(
                [
                  ['identitas', 'Identitas'],
                  ['langkah', `Langkah (${rows.length})`],
                  ['pendukung', template === 'global' ? 'Isi Dokumen' : 'Pendukung'],
                  ['periksa', `Periksa (${checks.length + aiNotes.length})`],
                ] as Array<[Tab, string]>
              ).map(([id, text]) => (
                <button
                  key={id}
                  onClick={() => setTab(id)}
                  className={`flex-1 py-2.5 font-medium border-b-2 transition-colors ${
                    tab === id
                      ? 'border-neutral-900 dark:border-white text-neutral-900 dark:text-white'
                      : 'border-transparent text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200'
                  }`}
                >
                  {text}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {tab === 'identitas' && (
                <>
                  <div>
                    <label className={label}>Logo instansi</label>
                    <div className="flex items-center gap-3">
                      <div className="w-14 h-14 rounded-lg border border-dashed border-neutral-300 dark:border-neutral-700 flex items-center justify-center overflow-hidden bg-neutral-50 dark:bg-neutral-800">
                        {identity.logoDataUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={identity.logoDataUrl} alt="Logo" className="max-w-full max-h-full object-contain" />
                        ) : (
                          <ImagePlus size={18} className="text-neutral-400" />
                        )}
                      </div>
                      <label className="h-8 px-3 rounded-lg border border-neutral-200 dark:border-neutral-700 text-xs font-medium flex items-center gap-1.5 cursor-pointer hover:bg-neutral-50 dark:hover:bg-neutral-800 text-neutral-800 dark:text-neutral-200">
                        <ImagePlus size={13} />
                        <span>{identity.logoDataUrl ? 'Ganti' : 'Unggah'}</span>
                        <input type="file" accept="image/png,image/jpeg,image/svg+xml,image/webp" className="hidden" onChange={handleLogo} />
                      </label>
                      {identity.logoDataUrl && (
                        <button
                          onClick={() => setIdentity((p) => ({ ...p, logoDataUrl: undefined }))}
                          className="h-8 px-2 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                          aria-label="Hapus logo"
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </div>
                    {logoError && <p className="text-[11px] text-rose-600 mt-1">{logoError}</p>}
                  </div>
                  {field('instansi', template === 'global' ? 'Nama organisasi' : 'Nama instansi', 'Pemerintah Kabupaten ... / PT ...')}
                  {field('unitKerja', 'Unit kerja', 'Dinas Penanaman Modal dan PTSP')}
                  {field('namaSop', 'Nama SOP')}
                  {field('nomorSop', template === 'global' ? 'Nomor dokumen' : 'Nomor SOP', template === 'global' ? 'SOP-FIN-001' : '800/123/DPMPTSP/2026')}
                  {template === 'global' && field('versi', 'Revisi / versi', '1.0')}
                  <div className="grid grid-cols-3 gap-2">
                    {field('tanggalPembuatan', 'Tgl. pembuatan')}
                    {field('tanggalRevisi', 'Tgl. revisi', '-')}
                    {field('tanggalEfektif', 'Tgl. efektif')}
                  </div>
                  {template === 'global' && field('disiapkanOleh', 'Disiapkan oleh', 'Nama dan jabatan penyusun')}
                  <p className="text-[11px] font-semibold text-neutral-700 dark:text-neutral-200 pt-1">
                    {template === 'global' ? 'Disetujui oleh' : 'Disahkan oleh'}
                  </p>
                  {field('disahkanJabatan', 'Jabatan', template === 'global' ? 'Direktur Operasional' : 'Kepala Dinas')}
                  {field('disahkanNama', 'Nama')}
                  {template === 'permenpan' && field('disahkanNip', 'NIP')}
                  <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                    Data instansi, logo, dan pengesah diingat di browser ini untuk SOP berikutnya.
                  </p>
                </>
              )}

              {tab === 'langkah' && (
                <>
                  <p className="text-[11px] text-neutral-500 dark:text-neutral-400 leading-relaxed">
                    Langkah dan pelaksana diambil dari diagram. Lengkapi mutu baku (kelengkapan, waktu, output) untuk
                    setiap langkah. Untuk mengubah langkahnya, ubah diagram lalu buka editor ini lagi.
                  </p>
                  {rows.map((r, i) => (
                    <div key={r.elementId} className="rounded-xl border border-neutral-200 dark:border-neutral-800 p-2.5 space-y-2">
                      <p className="text-xs font-semibold text-neutral-900 dark:text-white">
                        {r.no}. {r.kegiatan}
                        <span className="ml-1.5 font-normal text-neutral-500">· {r.pelaksana || '-'}</span>
                      </p>
                      <div className="grid grid-cols-3 gap-2">
                        <input className={input} placeholder="Kelengkapan" value={r.kelengkapan} onChange={(e) => setRow(i, 'kelengkapan', e.target.value)} />
                        <input className={input} placeholder="Waktu" value={r.waktu} onChange={(e) => setRow(i, 'waktu', e.target.value)} />
                        <input className={input} placeholder="Output" value={r.output} onChange={(e) => setRow(i, 'output', e.target.value)} />
                      </div>
                      <input className={input} placeholder="Keterangan" value={r.keterangan} onChange={(e) => setRow(i, 'keterangan', e.target.value)} />
                    </div>
                  ))}
                </>
              )}

              {tab === 'pendukung' && template === 'permenpan' && (
                <>
                  {area('dasarHukum', 'Dasar hukum (satu per baris)', 'Peraturan Pemerintah Nomor 5 Tahun 2021 ...')}
                  {area('kualifikasiPelaksana', 'Kualifikasi pelaksana')}
                  {area('keterkaitan', 'Keterkaitan dengan SOP lain')}
                  {area('peralatan', 'Peralatan / perlengkapan', 'Komputer\nAplikasi perizinan')}
                  {area('peringatan', 'Peringatan', 'Apabila SOP ini tidak dilaksanakan, ...')}
                  {area('pencatatan', 'Pencatatan dan pendataan', 'Buku register permohonan')}
                </>
              )}

              {tab === 'pendukung' && template === 'global' && (
                <>
                  {area('tujuan', 'Tujuan')}
                  {area('ruangLingkup', 'Ruang lingkup')}
                  {area('definisi', 'Definisi (satu istilah per baris)', 'PO: Purchase Order, dokumen pemesanan ke vendor')}
                  {area('pencatatan', 'Catatan dan rekaman')}
                  {area('referensi', 'Referensi (satu per baris)', 'ISO 9001:2015 klausul 8.4')}
                  {area('dasarHukum', 'Regulasi terkait (opsional)')}
                </>
              )}

              {tab === 'periksa' && (
                <>
                  <p className="text-[11px] text-neutral-500 dark:text-neutral-400 leading-relaxed">
                    Pemeriksaan otomatis terhadap diagram dan naskah SOP. Catatan AI muncul setelah menekan
                    &quot;Isi otomatis (AI)&quot;.
                  </p>
                  {checks.length === 0 && aiNotes.length === 0 && (
                    <div className="rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 p-3 text-xs text-emerald-900 dark:text-emerald-100 flex items-center gap-2">
                      <CheckCircle2 size={14} /> Tidak ada temuan. Dokumen siap diunduh.
                    </div>
                  )}
                  {checks.map((c, i) => (
                    <div
                      key={`c${i}`}
                      className={`rounded-xl border p-2.5 text-xs flex items-start gap-2 ${
                        c.severity === 'warning'
                          ? 'border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-100'
                          : 'border-sky-200 dark:border-sky-900 bg-sky-50 dark:bg-sky-950/30 text-sky-900 dark:text-sky-100'
                      }`}
                    >
                      {c.severity === 'warning' ? <AlertTriangle size={13} className="mt-0.5 flex-shrink-0" /> : <Info size={13} className="mt-0.5 flex-shrink-0" />}
                      <span className="leading-relaxed">{c.message}</span>
                    </div>
                  ))}
                  {aiNotes.length > 0 && (
                    <p className="text-[11px] font-semibold text-neutral-700 dark:text-neutral-200 pt-1">Catatan AI</p>
                  )}
                  {aiNotes.map((n, i) => (
                    <div key={`n${i}`} className="rounded-xl border border-blue-200 dark:border-blue-900 bg-blue-50 dark:bg-blue-950/30 p-2.5 text-xs text-blue-900 dark:text-blue-100 flex items-start gap-2">
                      <Sparkles size={13} className="mt-0.5 flex-shrink-0" />
                      <span className="leading-relaxed">{n}</span>
                    </div>
                  ))}
                </>
              )}
            </div>
          </div>

          {/* Preview (exactly what is printed) */}
          <div ref={previewRef} className="flex-1 min-h-0 bg-neutral-200 dark:bg-neutral-950 relative">
            {loadingSvg && (
              <div className="absolute top-2 right-3 z-10 text-[11px] text-neutral-600 dark:text-neutral-300 flex items-center gap-1">
                <Loader2 size={12} className="animate-spin" /> Menyiapkan diagram...
              </div>
            )}
            <iframe ref={iframeRef} title="Pratinjau dokumen SOP" srcDoc={previewHtml} className="w-full h-full border-0" />
          </div>
        </div>
      </div>
    </div>
  );
};
