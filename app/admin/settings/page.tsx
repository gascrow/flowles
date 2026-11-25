'use client';

import React, { useState, useEffect } from 'react';
import {
  Cpu,
  Key,
  Save,
  CheckCircle2,
  AlertCircle,
  Loader2,
  RefreshCw,
  Server,
} from 'lucide-react';
import { AdminTopbar } from '@/components/admin/AdminTopbar';

export default function AdminSettingsPage() {
  const [apiToken, setApiToken] = useState('');
  const [modelId, setModelId] = useState('');
  const [models, setModels] = useState<string[]>([]);
  const [configured, setConfigured] = useState(false);
  const [source, setSource] = useState<'env' | 'file' | 'none'>('none');
  const [currentModel, setCurrentModel] = useState<string | null>(null);
  const [baseUrl, setBaseUrl] = useState<string>('');

  const [isLoadingStatus, setIsLoadingStatus] = useState(true);
  const [isLoadingModels, setIsLoadingModels] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const loadStatus = async () => {
    setIsLoadingStatus(true);
    try {
      const res = await fetch('/api/admin/flowless-config');
      if (res.ok) {
        const data = await res.json();
        setConfigured(Boolean(data.configured));
        setSource(data.source || 'none');
        setCurrentModel(data.modelId || null);
        setBaseUrl(data.baseUrl || '');
        if (data.modelId && !modelId) {
          setModelId(data.modelId);
        }
      }
    } catch {
      // ignore
    } finally {
      setIsLoadingStatus(false);
    }
  };

  const loadModels = async () => {
    setIsLoadingModels(true);
    try {
      const res = await fetch('/api/admin/flowless-models');
      const data = await res.json().catch(() => ({}));
      if (res.ok && Array.isArray(data.models)) {
        setModels(data.models);
      } else {
        setFeedback({
          type: 'error',
          text: data.error || 'Gagal memuat daftar model. Pastikan token API valid.',
        });
      }
    } catch {
      setFeedback({ type: 'error', text: 'Tidak dapat mengambil model dari backend.' });
    } finally {
      setIsLoadingModels(false);
    }
  };

  useEffect(() => {
    loadStatus();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!apiToken.trim() || !modelId.trim()) {
      setFeedback({ type: 'error', text: 'Token API dan Model ID wajib diisi.' });
      return;
    }

    setIsSaving(true);
    setFeedback(null);

    try {
      const res = await fetch('/api/admin/flowless-config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apiToken, modelId }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({ type: 'error', text: data.error || 'Gagal menyimpan konfigurasi.' });
      } else {
        setFeedback({
          type: 'success',
          text: 'Konfigurasi model AI berhasil disimpan dan diverifikasi dengan backend Flowles!',
        });
        setConfigured(true);
        setCurrentModel(modelId);
      }
    } catch {
      setFeedback({ type: 'error', text: 'Gagal terhubung ke backend server.' });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col h-full w-full overflow-hidden bg-[#fafbfc] dark:bg-neutral-950 transition-colors">
      <AdminTopbar currentPage="Settings" />

      <main className="flex-1 overflow-y-auto p-5 sm:p-6 lg:p-10 space-y-6 sm:space-y-8 w-full max-w-4xl">
        {/* Page Title */}
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-neutral-900 dark:text-white tracking-tight">
            Pengaturan Sistem & Model AI
          </h1>
          <p className="text-xs sm:text-sm text-neutral-500 dark:text-neutral-400 mt-1">
            Konfigurasikan integrasi LLM backend Flowles untuk mengekstrak SOP naratif ke BPMN 2.0.
          </p>
        </div>

        {/* Feedback Alert */}
        {feedback && (
          <div
            className={`p-3.5 sm:p-4 rounded-2xl text-xs sm:text-sm flex items-start space-x-3 border ${
              feedback.type === 'success'
                ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900/60 text-emerald-800 dark:text-emerald-300'
                : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300'
            }`}
          >
            {feedback.type === 'success' ? (
              <CheckCircle2 size={17} className="shrink-0 mt-0.5" />
            ) : (
              <AlertCircle size={17} className="shrink-0 mt-0.5" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        {/* Current Active Status Card */}
        <div className="rounded-[24px] border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-4 sm:p-6 space-y-4 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center space-x-3">
              <div className="w-9 h-9 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-neutral-900 dark:text-white flex items-center justify-center shrink-0">
                <Server size={17} />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm sm:text-base font-semibold text-neutral-900 dark:text-white">Status Integrasi AI</h3>
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate">Backend routing multi-key OpenAI compatible</p>
              </div>
            </div>

            <span
              className={`self-start sm:self-auto text-[11px] font-medium px-2.5 py-0.5 rounded-full border shrink-0 ${
                configured
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border-emerald-200/80 dark:border-emerald-900/60'
                  : 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border-amber-200/80 dark:border-amber-900/60'
              }`}
            >
              {configured ? 'Terkonfigurasi' : 'Belum Konfigurasi'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-1 text-xs">
            <div className="bg-neutral-50 dark:bg-neutral-800/60 p-3 sm:p-3.5 rounded-xl border border-neutral-100 dark:border-neutral-800 min-w-0">
              <span className="text-neutral-400 dark:text-neutral-500 block mb-1">Model Aktif:</span>
              <span className="font-semibold text-neutral-800 dark:text-neutral-200 truncate block">
                {currentModel || 'Belum dipilih'}
              </span>
            </div>
            <div className="bg-neutral-50 dark:bg-neutral-800/60 p-3 sm:p-3.5 rounded-xl border border-neutral-100 dark:border-neutral-800 min-w-0">
              <span className="text-neutral-400 dark:text-neutral-500 block mb-1">Sumber Konfigurasi:</span>
              <span className="font-semibold text-neutral-800 dark:text-neutral-200 uppercase block truncate">{source}</span>
            </div>
            <div className="bg-neutral-50 dark:bg-neutral-800/60 p-3 sm:p-3.5 rounded-xl border border-neutral-100 dark:border-neutral-800 sm:col-span-2 lg:col-span-1 min-w-0">
              <span className="text-neutral-400 dark:text-neutral-500 block mb-1">Backend Base URL:</span>
              <span className="font-semibold text-neutral-800 dark:text-neutral-200 font-mono truncate block break-all">
                {baseUrl || '-'}
              </span>
            </div>
          </div>
        </div>

        {/* Configuration Form */}
        <div className="rounded-[24px] border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-4 sm:p-6 lg:p-7 shadow-xs">
          {source === 'env' && (
            <div className="mb-4 rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/40 p-3 text-xs text-amber-900 dark:text-amber-100 leading-relaxed">
              Token backend sedang dibaca dari berkas <span className="font-mono">.env</span> (FLOWLESS_API_TOKEN) dan
              didahulukan atas isian di sini. Untuk memilih model utama dan cadangan, gunakan halaman{' '}
              <a href="/admin/ai" className="underline font-medium">Koneksi AI</a>; pilihan di sana didahulukan atas
              FLOWLESS_MODEL_ID.
            </div>
          )}
          <form onSubmit={handleSave} className="space-y-4 sm:space-y-5">
            <div>
              <label className="block text-xs sm:text-sm font-semibold text-neutral-900 dark:text-white mb-1.5 flex items-center space-x-2">
                <Key size={15} />
                <span>FLOWLESS API Bearer Token</span>
              </label>
              <input
                type="password"
                required
                value={apiToken}
                onChange={(e) => setApiToken(e.target.value)}
                placeholder="Masukkan token bearer akun pengguna Flowles"
                className="w-full h-10 sm:h-11 px-3.5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white text-xs sm:text-sm outline-none focus:border-neutral-400 dark:focus:border-neutral-600 font-mono transition"
              />
              <p className="text-[11px] text-neutral-400 dark:text-neutral-500 mt-1 leading-relaxed">
                Token pengguna yang dihasilkan oleh backend Flowles.
              </p>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs sm:text-sm font-semibold text-neutral-900 dark:text-white flex items-center space-x-2">
                  <Cpu size={15} />
                  <span>Model ID</span>
                </label>
                {configured && (
                  <button
                    type="button"
                    onClick={loadModels}
                    disabled={isLoadingModels}
                    className="text-xs text-neutral-600 dark:text-neutral-400 hover:underline flex items-center space-x-1"
                  >
                    <RefreshCw size={11} className={isLoadingModels ? 'animate-spin' : ''} />
                    <span>Muat Ulang Model</span>
                  </button>
                )}
              </div>

              {models.length > 0 ? (
                <select
                  value={modelId}
                  onChange={(e) => setModelId(e.target.value)}
                  className="w-full h-10 sm:h-11 px-3.5 rounded-xl border border-neutral-200 dark:border-neutral-800 text-xs sm:text-sm outline-none focus:border-neutral-400 dark:focus:border-neutral-600 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white transition cursor-pointer"
                >
                  <option value="">Pilih model dari daftar backend...</option>
                  {models.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  required
                  value={modelId}
                  onChange={(e) => setModelId(e.target.value)}
                  placeholder="Contoh: gpt-4o, llama3, gemini-1.5-pro"
                  className="w-full h-10 sm:h-11 px-3.5 rounded-xl border border-neutral-200 dark:border-neutral-800 text-xs sm:text-sm outline-none focus:border-neutral-400 dark:focus:border-neutral-600 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white transition"
                />
              )}
              <p className="text-[11px] text-neutral-400 dark:text-neutral-500 mt-1 leading-relaxed">
                ID model yang telah terdaftar pada backend server Flowles.
              </p>
            </div>

            <div className="pt-2 flex items-center justify-end">
              <button
                type="submit"
                disabled={isSaving}
                className="w-full sm:w-auto px-6 py-2.5 rounded-full bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-xs sm:text-sm font-medium hover:bg-neutral-800 dark:hover:bg-neutral-100 flex items-center justify-center space-x-2 transition shadow-xs disabled:opacity-50"
              >
                {isSaving ? (
                  <>
                    <Loader2 size={14} className="animate-spin" />
                    <span>Menyimpan...</span>
                  </>
                ) : (
                  <>
                    <Save size={14} />
                    <span>Simpan Pengaturan</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
}
