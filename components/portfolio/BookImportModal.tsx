'use client';

import React, { useEffect, useRef, useState } from 'react';
import { X, BookOpen, Upload, Loader2, CheckCircle2, AlertTriangle, ExternalLink } from 'lucide-react';
import { splitSopBook, type BookSection } from '@/lib/sop/splitBook';
import { updateDiagram } from '@/lib/api/diagrams';
import { generateBpmnXml } from '@/lib/bpmn/xmlGenerator';
import { useWorkspace } from '@/components/dashboard/WorkspaceContext';

type Row = BookSection & { on: boolean; state?: 'busy' | 'ok' | string; id?: string; elements?: number };

/**
 * Impor buku SOP: one document with many procedures becomes many diagrams. The document is split into
 * its procedures (PermenPAN-RB headers or procedure headings), the user checks the list and the titles,
 * then each procedure goes through the normal generation pipeline (privacy check, extraction with
 * self-repair, quality check) one after another and is saved as its own file.
 */
export const BookImportModal: React.FC<{ onClose: () => void; onDone: () => void }> = ({ onClose, onDone }) => {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [fileName, setFileName] = useState('');
  const [reading, setReading] = useState(false);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const { addProcess } = useWorkspace();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !running && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, running]);

  const read = async (file: File) => {
    setError('');
    setReading(true);
    setFileName(file.name);
    try {
      // Plain text is read here (nothing leaves the browser until a procedure is generated, and generation
      // runs the privacy check). PDF and DOCX need the server's extraction and OCR.
      let content: string;
      if (/\.(txt|md)$/i.test(file.name)) {
        content = await file.text();
      } else {
        const form = new FormData();
        form.append('file', file);
        const res = await fetch('/api/upload-sop', { method: 'POST', body: form });
        const json = await res.json().catch(() => ({}));
        if (!res.ok || typeof json.content !== 'string') throw new Error(json.error || `Gagal membaca ${file.name}.`);
        content = json.content;
      }
      const sections = splitSopBook(content);
      setRows(sections.map((s) => ({ ...s, on: true })));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membaca dokumen.');
    } finally {
      setReading(false);
    }
  };

  const generateAll = async () => {
    if (!rows) return;
    setRunning(true);
    const controller = new AbortController();
    abortRef.current = controller;
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      if (!row.on || row.state === 'ok') continue;
      if (controller.signal.aborted) break;
      setRows((rs) => rs!.map((r, j) => (j === i ? { ...r, state: 'busy' } : r)));
      try {
        const res = await fetch('/api/generate-bpmn', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ narrative: row.text }),
          signal: controller.signal,
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json.processData) throw new Error(json.error || `Gagal (${res.status}).`);
        const process = { ...json.processData, processName: json.processData.processName || row.title };
        const created = await addProcess({
          title: row.title,
          description: row.text.slice(0, 140).replace(/\s+/g, ' '),
          content: row.text,
          elementsCount: process.elements.length,
          status: 'draft',
          isStarred: false,
          category: 'Buku SOP',
        } as any);
        if (!created) throw new Error('Gagal menyimpan file.');
        await updateDiagram(created.id, { process, xml: generateBpmnXml(process, { isSwimlane: true }), elementsCount: process.elements.length });
        setRows((rs) => rs!.map((r, j) => (j === i ? { ...r, state: 'ok', id: created.id, elements: process.elements.length } : r)));
      } catch (err) {
        const msg = (err as Error)?.name === 'AbortError' ? 'Dihentikan.' : err instanceof Error ? err.message : 'Gagal.';
        setRows((rs) => rs!.map((r, j) => (j === i ? { ...r, state: msg } : r)));
      }
    }
    setRunning(false);
    onDone();
  };

  const chosen = (rows || []).filter((r) => r.on);
  const done = (rows || []).filter((r) => r.state === 'ok').length;

  return (
    <div className="fixed inset-0 z-[60] bg-black/40 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => !running && onClose()}>
      <div className="w-full max-w-2xl max-h-[calc(100vh-32px)] flex flex-col rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-2xl" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Impor buku SOP">
        <div className="px-5 py-3.5 border-b border-neutral-100 dark:border-neutral-800 flex items-center gap-2">
          <BookOpen size={16} />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-neutral-900 dark:text-white">Impor buku SOP</p>
            <p className="text-[11px] text-neutral-500 truncate">{fileName || 'Satu dokumen berisi banyak prosedur menjadi banyak diagram'}</p>
          </div>
          {!running && (
            <button onClick={onClose} aria-label="Tutup" className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-800 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800">
              <X size={16} />
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
          {!rows && (
            <div className="space-y-3">
              <p className="text-neutral-600 dark:text-neutral-300 leading-relaxed">
                Unggah buku SOP (PDF, DOCX, atau TXT). Flowles memecahnya per prosedur, dari kepala tabel PermenPAN-RB (&ldquo;Nama SOP&rdquo;) atau judul seperti &ldquo;SOP
                Pengajuan Cuti&rdquo; dan &ldquo;Prosedur 3: Pengadaan Barang&rdquo;. Periksa daftarnya, lalu setiap prosedur dibuat menjadi diagram sendiri lewat pipeline biasa
                (pemeriksaan privasi, ekstraksi, perbaikan mandiri, pemeriksaan kualitas).
              </p>
              <button onClick={() => fileRef.current?.click()} disabled={reading} className="h-9 px-3.5 rounded-lg bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50">
                {reading ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />} {reading ? 'Membaca dokumen…' : 'Pilih dokumen'}
              </button>
              <input
                ref={fileRef}
                type="file"
                accept=".pdf,.docx,.txt,.md"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) read(f);
                  e.target.value = '';
                }}
              />
            </div>
          )}
          {error && (
            <p className="flex items-start gap-1.5 text-rose-700 dark:text-rose-300">
              <AlertTriangle size={13} className="mt-px shrink-0" /> {error}
            </p>
          )}

          {rows && (
            <>
              <p className="text-neutral-600 dark:text-neutral-300">
                {rows.length === 1 ? 'Tidak ditemukan pembagian prosedur: dokumen ini dibaca sebagai satu SOP.' : `Ditemukan ${rows.length} prosedur.`} Ubah judul atau hapus centang yang tidak
                perlu. Pembuatan berjalan satu per satu ({chosen.length} diagram, sekitar 30–90 detik per prosedur tergantung model).
              </p>
              <ul className="space-y-1.5">
                {rows.map((r, i) => (
                  <li key={i} className="rounded-lg border border-neutral-200 dark:border-neutral-800 px-3 py-2 flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={r.on}
                      disabled={running || r.state === 'ok'}
                      onChange={(e) => setRows((rs) => rs!.map((x, j) => (j === i ? { ...x, on: e.target.checked } : x)))}
                      aria-label={`Buat diagram ${r.title}`}
                    />
                    <input
                      value={r.title}
                      disabled={running || r.state === 'ok'}
                      onChange={(e) => setRows((rs) => rs!.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))}
                      className="flex-1 min-w-0 bg-transparent text-xs font-medium text-neutral-900 dark:text-white outline-none border-b border-transparent focus:border-neutral-300"
                    />
                    <span className="text-[10px] text-neutral-400 tabular-nums shrink-0">{r.words} kata</span>
                    <span className="w-40 shrink-0 text-right text-[11px]">
                      {r.state === 'busy' && (
                        <span className="inline-flex items-center gap-1 text-neutral-500">
                          <Loader2 size={11} className="animate-spin" /> membuat
                        </span>
                      )}
                      {r.state === 'ok' && (
                        <a href={`/tools?id=${encodeURIComponent(r.id!)}`} className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 underline underline-offset-2">
                          <CheckCircle2 size={11} /> {r.elements} elemen <ExternalLink size={9} />
                        </a>
                      )}
                      {r.state && r.state !== 'busy' && r.state !== 'ok' && (
                        <span className="text-rose-600 truncate inline-block max-w-full" title={r.state}>
                          {r.state}
                        </span>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>

        {rows && (
          <div className="px-5 py-3 border-t border-neutral-100 dark:border-neutral-800 flex items-center gap-2">
            <span className="flex-1 text-[11px] text-neutral-500">{done ? `${done} diagram tersimpan di kategori "Buku SOP".` : ''}</span>
            {running ? (
              <button onClick={() => abortRef.current?.abort()} className="text-[11px] px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-600">
                Hentikan
              </button>
            ) : (
              <button
                onClick={generateAll}
                disabled={!chosen.some((r) => r.state !== 'ok')}
                className="text-[11px] px-3 py-1.5 rounded-lg bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 font-medium disabled:opacity-40"
              >
                Buat {chosen.filter((r) => r.state !== 'ok').length} diagram
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
