'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { AdminTopbar } from '@/components/admin/AdminTopbar';
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  Key,
  RefreshCw,
  Save,
  Shield,
} from 'lucide-react';

interface ProtectedRecordForm {
  processInstanceId: string;
  fieldId: string;
  plainValue: string;
}

interface SubmitResult {
  field_id: string;
  blind_index_hmac: string;
  encrypted: boolean;
}

export default function ProtectedRecordsPage() {
  const [form, setForm] = useState<ProtectedRecordForm>({
    processInstanceId: '',
    fieldId: '',
    plainValue: '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<SubmitResult | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setResult(null);
    setLoading(true);
    try {
      const res = await fetch('/api/v1/admin/protected-records', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          process_instance_id: form.processInstanceId,
          field_id: form.fieldId,
          plain_value: form.plainValue,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      if (!res.ok) {
        setError(typeof json.error === 'string' ? json.error : `Gagal menyimpan (${res.status})`);
        return;
      }
      setResult({
        field_id: String(json.field_id || ''),
        blind_index_hmac: String(json.blind_index_hmac || ''),
        encrypted: Boolean(json.encrypted),
      });
    } catch {
      setError('Gagal terhubung ke backend server.');
    } finally {
      setLoading(false);
    }
  };

  const copyBlindIndex = () => {
    if (!result) return;
    navigator.clipboard.writeText(result.blind_index_hmac);
  };

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden bg-[#fafbfc] dark:bg-neutral-950 transition-colors">
      <AdminTopbar currentPage="Protected Records" />

      <main className="flex-1 overflow-y-auto p-5 sm:p-8 lg:p-10 space-y-6 sm:space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-neutral-900 dark:text-white tracking-tight">
              Penyimpanan Data Terlindungi (Anti-DBA)
            </h1>
            <p className="text-xs sm:text-sm text-neutral-500 dark:text-neutral-400 mt-1 max-w-2xl">
              Nilai PII (contoh NIK) dienkripsi AES-256-GCM dan diberi HMAC-SHA256 blind index sebelum masuk
              database. Plaintext tidak pernah dikembalikan ke browser.
            </p>
          </div>
          <Link
            href="/admin/settings"
            className="inline-flex items-center space-x-2 px-4 sm:px-5 py-2.5 rounded-full bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-xs sm:text-sm font-medium hover:bg-neutral-800 dark:hover:bg-neutral-100 transition shadow-xs"
          >
            <Shield size={14} />
            <span>Kembali ke Pengaturan AI</span>
          </Link>
        </div>

        {error && (
          <div className="rounded-[24px] border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 p-4 sm:p-5 text-xs sm:text-sm text-rose-700 dark:text-rose-300 flex items-start space-x-3 shadow-xs">
            <AlertCircle size={17} className="shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          className="rounded-[24px] border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-6 sm:p-7 shadow-xs space-y-5"
        >
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
            <div>
              <label className="block text-xs sm:text-sm font-semibold text-neutral-900 dark:text-white mb-1.5 flex items-center space-x-1.5">
                <Key size={15} className="text-neutral-500 dark:text-neutral-400" />
                <span>Process Instance ID</span>
              </label>
              <input
                type="text"
                required
                value={form.processInstanceId}
                onChange={(e) => setForm({ ...form, processInstanceId: e.target.value })}
                placeholder="contoh: proc_001"
                className="w-full h-10 sm:h-11 px-3.5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white text-xs sm:text-sm outline-none focus:border-neutral-400 dark:focus:border-neutral-600 transition"
              />
            </div>
            <div>
              <label className="block text-xs sm:text-sm font-semibold text-neutral-900 dark:text-white mb-1.5 flex items-center space-x-1.5">
                <Key size={15} className="text-neutral-500 dark:text-neutral-400" />
                <span>Field ID</span>
              </label>
              <input
                type="text"
                required
                value={form.fieldId}
                onChange={(e) => setForm({ ...form, fieldId: e.target.value })}
                placeholder="nik"
                className="w-full h-10 sm:h-11 px-3.5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white text-xs sm:text-sm outline-none focus:border-neutral-400 dark:focus:border-neutral-600 transition"
              />
            </div>
            <div>
              <label className="block text-xs sm:text-sm font-semibold text-neutral-900 dark:text-white mb-1.5 flex items-center space-x-1.5">
                <Shield size={15} className="text-neutral-500 dark:text-neutral-400" />
                <span>Nilai PII (disamarkan)</span>
              </label>
              <input
                type="password"
                required
                value={form.plainValue}
                onChange={(e) => setForm({ ...form, plainValue: e.target.value })}
                placeholder="1234567890123456"
                className="w-full h-10 sm:h-11 px-3.5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white text-xs sm:text-sm outline-none focus:border-neutral-400 dark:focus:border-neutral-600 transition"
              />
              <p className="text-[10px] text-neutral-500 dark:text-neutral-400 mt-1">
                Masukan disamarkan saat diketik dan tidak pernah ditampilkan kembali.
              </p>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full sm:w-auto px-6 py-2.5 rounded-full bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-xs sm:text-sm font-medium hover:bg-neutral-800 dark:hover:bg-neutral-100 flex items-center justify-center space-x-2 transition shadow-xs disabled:opacity-50"
          >
            {loading ? (
              <>
                <RefreshCw size={14} className="animate-spin" />
                <span>Menyimpan...</span>
              </>
            ) : (
              <>
                <Save size={14} />
                <span>Simpan Terenkripsi</span>
              </>
            )}
          </button>
        </form>

        {result && (
          <div className="rounded-[24px] border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/40 p-6 sm:p-7 shadow-xs space-y-3">
            <div className="flex items-center space-x-3">
              <CheckCircle2 size={18} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
              <div>
                <h3 className="text-sm sm:text-base font-semibold text-emerald-800 dark:text-emerald-300">
                  Tersimpan Terenkripsi
                </h3>
                <p className="text-[11px] text-emerald-700 dark:text-emerald-300">
                  Data PII telah dienkripsi AES-256-GCM dan tidak tersimpan sebagai plaintext.
                </p>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-emerald-200/50">
              <div className="bg-emerald-50/50 dark:bg-emerald-900/10 p-3 rounded-xl">
                <span className="text-[10px] text-emerald-700 dark:text-emerald-300 block mb-1 uppercase tracking-wider">Field ID</span>
                <span className="text-xs sm:text-sm font-mono text-neutral-900 dark:text-neutral-100 break-all">{result.field_id}</span>
              </div>
              <div className="bg-emerald-50/50 dark:bg-emerald-900/10 p-3 rounded-xl">
                <span className="text-[10px] text-emerald-700 dark:text-emerald-300 block mb-1 uppercase tracking-wider">Blind Index HMAC</span>
                <span className="text-xs sm:text-sm font-mono text-neutral-900 dark:text-neutral-100 break-all">{result.blind_index_hmac}</span>
              </div>
            </div>
            <div className="flex items-center space-x-2 pt-3 border-t border-emerald-200/50">
              <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                Enkripsi:{' '}
                {result.encrypted ? (
                  <span className="bg-emerald-100 dark:bg-emerald-900/30 text-emerald-800 dark:text-emerald-300 px-2 py-0.5 rounded text-[10px]">
                    AES-256-GCM Aktif
                  </span>
                ) : (
                  <span className="text-neutral-500">Tidak Aktif</span>
                )}
              </span>
              <button
                onClick={copyBlindIndex}
                disabled={!result.blind_index_hmac}
                className="ml-auto px-3 py-1.5 rounded-xl border border-neutral-200 dark:border-neutral-700 text-xs font-medium text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition disabled:opacity-50"
              >
                <Copy size={13} className="mr-1.5" />
                Salin Blind Index
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
