'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { GHOST_BTN, PRIMARY_BTN } from '@/components/ui/toolbar';
import { Scale, Plus, Trash2, Loader2, FileText, ShieldCheck } from 'lucide-react';
import type { OrgRule } from '@/lib/validation/compliance';
import { useToast } from '@/components/ui/Toast';
import { confirmAction } from '@/components/ui/ConfirmDialog';
import { InfoTip } from '@/components/ui/InfoTip';
import { Select } from '@/components/ui/Select';

const input =
  'w-full h-9 rounded-full border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3 text-sm text-neutral-900 dark:text-neutral-100 outline-none focus:border-neutral-500';
const label = 'block text-xs font-medium text-neutral-600 dark:text-neutral-300 mb-1.5';

const KIND_LABEL: Record<OrgRule['kind'], string> = {
  requiredApprover: 'Wajib disetujui jabatan tertentu',
  minApprovals: 'Minimal jumlah jabatan penyetuju',
  separateTasks: 'Dua jenis tugas harus jabatan berbeda',
};

/** The checks every SOP gets without any setup, with their legal basis. */
const BUILT_IN = [
  ['Pemisahan tugas: pengaju dan penyetuju jabatan berbeda', 'PP 60/2008 (SPIP) Pasal 18'],
  ['Tidak ada lapis persetujuan ganda oleh jabatan yang sama', 'PP 60/2008 (SPIP) Pasal 18'],
  ['Tidak ada jalur yang selesai tanpa persetujuan', 'PP 60/2008 (SPIP) Pasal 18'],
  ['Setiap persetujuan bisa menolak', 'PP 60/2008 (SPIP) Pasal 18'],
  ['Setiap persetujuan punya batas waktu', 'UU 25/2009 Pelayanan Publik Pasal 21'],
] as const;

const newId = () => `r${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/**
 * Pustaka Referensi > Aturan: the user's own compliance rules, checked on their SOPs next to the
 * built-in SPIP principles. Each rule cites a document of the library (and its article), so a rule
 * always has a real source; the result shows in the Kepatuhan panel of the editor.
 */
export const ComplianceRulesTab: React.FC<{ documents: Array<{ id: string; title: string }>; actionsTarget?: HTMLElement | null }> = ({ documents, actionsTarget }) => {
  const toast = useToast();
  const [rules, setRules] = useState<OrgRule[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    fetch('/api/compliance-rules', { cache: 'no-store' })
      .then((r) => r.json())
      .then((j) => setRules(Array.isArray(j.rules) ? j.rules : []))
      .catch(() => undefined)
      .finally(() => setLoading(false));
  }, []);

  const update = (id: string, patch: Partial<OrgRule>) => {
    setRules((rs) => rs.map((r) => (r.id === id ? { ...r, ...patch } : r)));
    setDirty(true);
  };

  const add = () => {
    setRules((rs) => [...rs, { id: newId(), name: '', when: '', kind: 'requiredApprover', approver: '', severity: 'error' }]);
    setDirty(true);
  };

  const remove = async (r: OrgRule) => {
    if (r.name && !(await confirmAction({ title: `Hapus aturan "${r.name}"?`, message: 'Aturan dihapus setelah Anda menekan Simpan.', confirmLabel: 'Hapus', danger: true }))) return;
    setRules((rs) => rs.filter((x) => x.id !== r.id));
    setDirty(true);
  };

  const save = async () => {
    setSaving(true);
    try {
      const res = await fetch('/api/compliance-rules', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ rules }) });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Gagal menyimpan.');
      setRules(json.rules);
      setDirty(false);
      toast.success('Aturan disimpan', `${json.rules.length} aturan berlaku pada pemeriksaan kepatuhan SOP Anda.`);
    } catch (err) {
      toast.error('Aturan belum tersimpan', err instanceof Error ? err.message : 'Terjadi kesalahan.');
    } finally {
      setSaving(false);
    }
  };

  const actions = (
    <>
          <button
            onClick={add}
            disabled={!documents.length}
            title={documents.length ? undefined : 'Unggah dokumen peraturan dulu di tab Dokumen'}
            className={GHOST_BTN}
          >
            <Plus size={14} /> Aturan baru
          </button>
          <button
            onClick={save}
            disabled={saving || !dirty}
            className={PRIMARY_BTN}
          >
            {saving && <Loader2 size={14} className="animate-spin" />} Simpan
          </button>
    </>
  );

  return (
    <div className="space-y-5">
      {actionsTarget ? createPortal(actions, actionsTarget) : <div className="flex justify-end gap-2">{actions}</div>}
      <div>
        <p className="text-sm text-neutral-600 dark:text-neutral-300 flex items-center gap-1.5">
          Aturan tambahan untuk SOP Anda
          <InfoTip label="Tentang aturan kepatuhan">
            Aturan yang diperiksa otomatis di panel <b>Kepatuhan</b> pada editor, tanpa AI. Lima prinsip bawaan selalu berlaku. Tambahkan aturan sendiri bila
            peraturan atau kebijakan organisasi Anda mewajibkan sesuatu, misalnya pengadaan harus disetujui dua jabatan. Setiap aturan wajib memilih dokumen
            sumber dari tab Dokumen, sehingga dasarnya jelas.
          </InfoTip>
        </p>
      </div>

      {/* Built-in checks */}
      <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-4 space-y-2">
        <p className="text-sm font-semibold text-neutral-900 dark:text-white flex items-center gap-1.5">
          <ShieldCheck size={14} className="text-emerald-600" /> Prinsip bawaan (selalu diperiksa)
        </p>
        <ul className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-1">
          {BUILT_IN.map(([rule, basis]) => (
            <li key={rule} className="text-xs text-neutral-700 dark:text-neutral-300 flex items-baseline gap-2">
              <span className="w-1 h-1 rounded-full bg-neutral-400 shrink-0 translate-y-[-2px]" />
              <span className="flex-1">{rule}</span>
              <span className="text-neutral-400 shrink-0">{basis}</span>
            </li>
          ))}
        </ul>
      </div>

      {loading && <p className="text-sm text-neutral-500">Memuat aturan…</p>}
      {!loading && !documents.length && (
        <div className="rounded-xl border border-dashed border-neutral-300 dark:border-neutral-700 py-8 px-4 text-center text-sm text-neutral-500 space-y-1">
          <FileText size={18} className="mx-auto text-neutral-400" />
          <p>Belum ada dokumen di Pustaka. Unggah peraturan atau kebijakan di tab Dokumen, lalu buat aturan yang merujuk ke dokumen itu.</p>
        </div>
      )}
      {!loading && documents.length > 0 && rules.length === 0 && (
        <div className="rounded-xl border border-dashed border-neutral-300 dark:border-neutral-700 py-8 px-4 text-center text-sm text-neutral-500 space-y-1">
          <Scale size={18} className="mx-auto text-neutral-400" />
          <p>Belum ada aturan tambahan. Prinsip bawaan di atas tetap diperiksa.</p>
        </div>
      )}

      {rules.map((r) => {
        const sourceMissing = !r.referenceId || !documents.some((d) => d.id === r.referenceId);
        return (
          <section key={r.id} className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-4 space-y-3">
            <div className="flex items-start gap-3">
              <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className={label}>Nama aturan</label>
                  <input className={input} value={r.name} onChange={(e) => update(r.id, { name: e.target.value })} placeholder="Nama aturan" />
                </div>
                <div>
                  <label className={label}>Jenis</label>
                  <Select
                    className="w-full"
                    ariaLabel="Jenis aturan"
                    value={r.kind}
                    onChange={(v) => update(r.id, { kind: v })}
                    options={(Object.keys(KIND_LABEL) as OrgRule['kind'][]).map((k) => ({ value: k, label: KIND_LABEL[k] }))}
                  />
                </div>
              </div>
              <button onClick={() => remove(r)} aria-label={`Hapus aturan ${r.name}`} className="mt-6 h-9 w-9 rounded-full inline-flex items-center justify-center text-neutral-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40">
                <Trash2 size={14} />
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className={label}>Dokumen sumber (wajib)</label>
                <Select
                  className="w-full"
                  ariaLabel="Dokumen sumber"
                  placeholder="Pilih dokumen dari Pustaka…"
                  invalid={sourceMissing}
                  value={r.referenceId || ''}
                  onChange={(v) => update(r.id, { referenceId: v })}
                  options={documents.map((d) => ({ value: d.id, label: d.title }))}
                />
              </div>
              <div>
                <label className={label}>Pasal atau bagian</label>
                <input className={input} value={r.article || ''} onChange={(e) => update(r.id, { article: e.target.value })} placeholder="mis. Pasal 7 ayat (2)" />
              </div>
              <div>
                <label className={label}>Berlaku untuk SOP yang menyebut (koma; kosong = semua SOP)</label>
                <input className={input} value={r.when} onChange={(e) => update(r.id, { when: e.target.value })} placeholder="Kata kunci SOP" />
              </div>
              {r.kind === 'requiredApprover' && (
                <div>
                  <label className={label}>Jabatan yang wajib menyetujui</label>
                  <input className={input} value={r.approver || ''} onChange={(e) => update(r.id, { approver: e.target.value })} placeholder="Nama jabatan penyetuju" />
                </div>
              )}
              {r.kind === 'minApprovals' && (
                <div>
                  <label className={label}>Minimal jabatan penyetuju berbeda</label>
                  <input className={input} type="number" min={1} max={10} value={r.min || ''} onChange={(e) => update(r.id, { min: Number(e.target.value) })} />
                </div>
              )}
              {r.kind === 'separateTasks' && (
                <>
                  <div>
                    <label className={label}>Tugas A (kata kunci nama langkah)</label>
                    <input className={input} value={r.tasksA || ''} onChange={(e) => update(r.id, { tasksA: e.target.value })} placeholder="Kata kerja langkah pertama" />
                  </div>
                  <div>
                    <label className={label}>Tugas B (kata kunci nama langkah)</label>
                    <input className={input} value={r.tasksB || ''} onChange={(e) => update(r.id, { tasksB: e.target.value })} placeholder="Kata kerja langkah kedua" />
                  </div>
                </>
              )}
              <div>
                <label className={label}>Tingkat</label>
                <Select
                  className="w-full"
                  ariaLabel="Tingkat"
                  value={r.severity}
                  onChange={(v) => update(r.id, { severity: v })}
                  options={[
                    { value: 'error', label: 'Pelanggaran (wajib diperbaiki)' },
                    { value: 'warning', label: 'Peringatan' },
                  ]}
                />
              </div>
            </div>
          </section>
        );
      })}
    </div>
  );
};
