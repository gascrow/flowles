'use client';

import React, { useState } from 'react';
import {
  Key,
  Save,
  AlertCircle,
  CheckCircle2,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import { upstreamError } from '@/lib/auth/upstreamError';

interface ApiKeyCardProps {
  provider: 'openai' | 'gemini';
  label: string;
  placeholder: string;
  currentModel: string | null;
  onModelChange: (modelId: string) => void;
  isModalOpen: boolean;
  onModalToggle: (open: boolean) => void;
  onApiKeyChange?: (apiKey: string) => void;
}

export function ApiKeyCard({
  provider,
  label,
  placeholder,
  currentModel,
  onModelChange: _onModelChange,
  isModalOpen: _isModalOpen,
  onModalToggle,
  onApiKeyChange,
}: ApiKeyCardProps) {
  const [apiKey, setApiKey] = useState('');
  const [maskedKey, setMaskedKey] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleSaveKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!apiKey.trim()) {
      setFeedback({ type: 'error', text: 'API key wajib diisi.' });
      return;
    }
    setIsSaving(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/credentials', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ provider_name: provider, raw_api_key: apiKey }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({
          type: 'error',
          text: upstreamError(data, 'Gagal menyimpan API key.'),
        });
        return;
      }
      onApiKeyChange?.(apiKey);
      setMaskedKey(data.masked_key_preview || `${apiKey.slice(0, 8)}...${apiKey.slice(-4)}`);
      setFeedback({ type: 'success', text: `API key ${provider.toUpperCase()} tersimpan.` });
    } catch {
      setFeedback({ type: 'error', text: 'Tidak dapat terhubung ke backend server.' });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="rounded-[24px] border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-5 sm:p-6 shadow-xs">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center space-x-3">
          <div className="w-8 h-8 rounded-xl bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center text-neutral-700 dark:text-neutral-300">
            <Key size={15} />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-semibold text-neutral-900 dark:text-white">{label}</h3>
            <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
              Masukkan API key {provider.toUpperCase()} untuk mengaktifkan fitur AI.
            </p>
          </div>
        </div>
        {maskedKey ? (
          <span className="text-[11px] font-mono text-neutral-600 dark:text-neutral-400 bg-neutral-50 dark:bg-neutral-800/50 px-2 py-1 rounded-md border border-neutral-200 dark:border-neutral-800">
            {maskedKey}
          </span>
        ) : null}
      </div>

      <form onSubmit={handleSaveKey} className="space-y-3">
        <input
          type="password"
          required
          value={apiKey}
          onChange={(e) => setApiKey(e.target.value)}
          placeholder={placeholder}
          className="w-full h-10 sm:h-11 px-3.5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white text-xs sm:text-sm outline-none focus:border-neutral-400 dark:focus:border-neutral-600 font-mono transition"
        />
        <button
          type="submit"
          disabled={isSaving || !apiKey.trim()}
          className="w-full sm:w-auto px-6 py-2.5 rounded-full bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-xs sm:text-sm font-medium hover:bg-neutral-800 dark:hover:bg-neutral-100 flex items-center justify-center space-x-2 transition shadow-xs disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isSaving ? (
            <>
              <Loader2 size={14} className="animate-spin" />
              <span>Menyimpan...</span>
            </>
          ) : (
            <>
              <Save size={14} />
              <span>Simpan Kunci</span>
            </>
          )}
        </button>
      </form>

      {feedback && (
        <div className={`p-3 rounded-xl text-xs sm:text-sm flex items-center space-x-2 ${
          feedback.type === 'success'
            ? 'bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60 text-emerald-800 dark:text-emerald-300'
            : 'bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300'
        }`}>
          {feedback.type === 'success' ? <CheckCircle2 size={14} /> : <AlertCircle size={14} />}
          <span>{feedback.text}</span>
        </div>
      )}

      {maskedKey && (
        <div className="mt-4 flex items-center justify-between">
          <span className="text-[11px] font-medium text-neutral-900 dark:text-white">Model terpilih:</span>
          <span className="text-[11px] font-mono text-neutral-600 dark:text-neutral-400 bg-neutral-50 dark:bg-neutral-800/50 px-2 py-1 rounded-md border border-neutral-200 dark:border-neutral-800">
            {currentModel || 'Belum dipilih'}
          </span>
          <button
            onClick={() => onModalToggle(true)}
            disabled={!maskedKey}
            className="px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium text-neutral-600 dark:text-neutral-400 hover:text-black dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800 bg-neutral-50 dark:bg-neutral-800/50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center space-x-2"
          >
            <RefreshCw size={13} />
            <span>Pilih Model</span>
          </button>
        </div>
      )}
    </div>
  );
}
