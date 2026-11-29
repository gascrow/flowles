'use client';

import React, { useEffect, useState } from 'react';
import { Scale, Plus, Trash2, Save, Loader2, CheckCircle2, AlertCircle, Sparkles } from 'lucide-react';
import { AdminTopbar } from '@/components/admin/AdminTopbar';
import { EXAMPLE_RULES, type OrgRule } from '@/lib/validation/compliance';

const card = 'rounded-[20px] border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-5 sm:p-6 shadow-xs';
const input =
  'w-full rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3 py-2 text-sm text-neutral-900 dark:text-neutral-100 outline-none focus:border-neutral-500';
const label = 'block text-xs font-medium text-neutral-600 dark:text-neutral-300 mb-1.5';
const primaryBtn =
  'h-9 px-4 rounded-full bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-neutral-800 dark:hover:bg-neutral-100 disabled:opacity-50';
const ghostBtn =
  'h-9 px-3 rounded-full border border-neutral-200 dark:border-neutral-700 text-xs font-medium inline-flex items-center gap-1.5 text-neutral-800 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 disabled:opacity-50';

const KIND_LABEL: Record<OrgRule['kind'], string> = {
  requiredApprover: 'Wajib disetujui jabatan tertentu',
  minApprovals: 'Minimal jumlah jabatan penyetuju',
  separateTasks: 'Dua jenis tugas harus jabatan berbeda',
};

const newId = () => `r${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/**
 * Aturan Kepatuhan: the organisation's own control rules, checked on every SOP next to the built-in
 * SPIP principles (separation of functions, no path without approval, every approval can reject and
 * has a deadline). Users see the result in the Kepatuhan panel of the canvas.
 */
export default function CompliancePage() {
  const [rules, setRules] = useState<OrgRule[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [flash, setFlash] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    fetch('/api/compliance-rules', { cache: 'no-store' })
      .then((r) => r.json())
      .then((j) => setRules(Array.isArray(j.rules) ? j.rules : []))
      .finally(() => setLoading(false));
  }, []);

  const update = (id: string, patch: Partial<OrgRule>) => setRules((rs) => rs.map((r) => (r.id === id ? { ...r, ...patch } : r)));

  const save = async () => {
    setSaving(true);
    setFlash(null);
    try {
      const res = await fetch('/api/compliance-rules', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ rules }) });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Gagal menyimpan.');
      setRules(json.rules);
      setFlash({ ok: true, text: `${json.rules.length} aturan disimpan. Berlaku untuk pemeriksaan kepatuhan berikutnya di semua SOP.` });
    } catch (err: any) {
      setFlash({ ok: false, text: err.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col h-full w-full overflow-hidden bg-[#fafbfc] dark:bg-neutral-950 transition-colors">
      <AdminTopbar currentPage="Aturan Kepatuhan" />
      <main className="flex-1 overflow-y-auto p-5 sm:p-6 lg:p-10 space-y-6 w-full max-w-5xl">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-neutral-900 dark:text-white tracking-tight">Aturan Kepatuhan</h1>
            <p className="text-xs sm:text-sm text-neutral-500 dark:text-neutral-400 mt-1 max-w-3xl">
              Setiap SOP selalu diperiksa terhadap prinsip pengendalian intern (SPIP): pemisahan tugas, tidak ada jalur tanpa persetujuan, persetujuan bisa menolak, dan setiap
              persetujuan punya batas waktu. Tambahkan aturan organisasi Anda sendiri di sini.
            </p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => setRules((rs) => [...rs, ...EXAMPLE_RULES.filter((e) => !rs.some((r) => r.name === e.name)).map((e) => ({ ...e, id: newId() }))])}
              className={ghostBtn}
            >
              <Sparkles size={13} /> Tambah contoh
            </button>
            <button
              onClick={() => setRules((rs) => [...rs, { id: newId(), name: '', when: '', kind: 'requiredApprover', approver: '', severity: 'error' }])}
              className={ghostBtn}
            >
              <Plus size={13} /> Aturan baru
            </button>
            <button onClick={save} disabled={saving || loading} className={primaryBtn}>
              {saving ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />} Simpan
            </button>
          </div>
        </div>

        {flash && (
          <div
            className={`rounded-2xl border p-3.5 text-sm flex items-start gap-2 ${
              flash.ok
                ? 'border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300'
                : 'border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300'
            }`}
          >
            {flash.ok ? <CheckCircle2 size={16} className="mt-0.5" /> : <AlertCircle size={16} className="mt-0.5" />}
            <span>{flash.text}</span>
          </div>
        )}

        {!loading && rules.length === 0 && (
          <div className={`${card} text-sm text-neutral-500 dark:text-neutral-400 flex items-center gap-3`}>
            <Scale size={18} /> Belum ada aturan organisasi. Prinsip SPIP bawaan tetap diperiksa. Klik &ldquo;Tambah contoh&rdquo; untuk memulai.
          </div>
        )}

        {rules.map((r) => (
          <section key={r.id} className={`${card} space-y-3`}>
            <div className="flex items-start gap-3">
              <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className={label}>Nama aturan</label>
                  <input className={input} value={r.name} onChange={(e) => update(r.id, { name: e.target.value })} placeholder="Pengadaan disetujui minimal 2 jabatan" />
                </div>
                <div>
                  <label className={label}>Jenis</label>
                  <select className={input} value={r.kind} onChange={(e) => update(r.id, { kind: e.target.value as OrgRule['kind'] })}>
                    {Object.entries(KIND_LABEL).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <button onClick={() => setRules((rs) => rs.filter((x) => x.id !== r.id))} aria-label={`Hapus aturan ${r.name}`} className="mt-6 p-2 rounded-lg text-neutral-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40">
                <Trash2 size={14} />
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className={label}>Berlaku untuk SOP yang menyebut (pisahkan dengan koma; kosong = semua SOP)</label>
                <input className={input} value={r.when} onChange={(e) => update(r.id, { when: e.target.value })} placeholder="pengadaan, pembelian" />
              </div>
              {r.kind === 'requiredApprover' && (
                <div>
                  <label className={label}>Jabatan yang wajib menyetujui</label>
                  <input className={input} value={r.approver || ''} onChange={(e) => update(r.id, { approver: e.target.value })} placeholder="Kepala Bagian Keuangan" />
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
                    <input className={input} value={r.tasksA || ''} onChange={(e) => update(r.id, { tasksA: e.target.value })} placeholder="membayar, mencairkan" />
                  </div>
                  <div>
                    <label className={label}>Tugas B (kata kunci nama langkah)</label>
                    <input className={input} value={r.tasksB || ''} onChange={(e) => update(r.id, { tasksB: e.target.value })} placeholder="menyetujui, mengesahkan" />
                  </div>
                </>
              )}
              <div>
                <label className={label}>Dasar aturan (opsional)</label>
                <input className={input} value={r.basis || ''} onChange={(e) => update(r.id, { basis: e.target.value })} placeholder="Perbup 10/2024 Pasal 7" />
              </div>
              <div>
                <label className={label}>Tingkat</label>
                <select className={input} value={r.severity} onChange={(e) => update(r.id, { severity: e.target.value as OrgRule['severity'] })}>
                  <option value="error">Pelanggaran (wajib diperbaiki)</option>
                  <option value="warning">Peringatan</option>
                </select>
              </div>
            </div>
          </section>
        ))}
      </main>
    </div>
  );
}
