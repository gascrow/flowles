'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  X,
  CheckCircle2,
  AlertCircle,
  Loader2,
  RefreshCw,
} from 'lucide-react';

interface ModelSelectorModalProps {
  isOpen: boolean;
  onClose: () => void;
  provider: 'openai' | 'gemini';
  apiKey: string;
  onModelSelect: (modelId: string) => void;
}

export function ModelSelectorModal({
  isOpen,
  onClose,
  provider,
  apiKey,
  onModelSelect,
}: ModelSelectorModalProps) {
  const [models, setModels] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedModel, setSelectedModel] = useState<string>('');

  const fetchModels = useCallback(async (signal?: AbortSignal) => {
    if (!apiKey.trim()) {
      setError('API key wajib diisi terlebih dahulu.');
      return;
    }
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/models', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ provider_name: provider, raw_api_key: apiKey }),
        signal,
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setError(
          (typeof err.error === 'string' && err.error) ||
            (typeof err.detail === 'string' && err.detail) ||
            `Gagal memuat model dari ${provider}.`
        );
        return;
      }
      const data = await res.json();
      setModels(Array.isArray(data.models) ? data.models : []);
      if (data.models?.[0]) {
        setSelectedModel(data.models[0]);
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setError('Tidak dapat terhubung ke backend server.');
    } finally {
      setIsLoading(false);
    }
  }, [apiKey, provider]);

  useEffect(() => {
    if (!isOpen || !apiKey.trim()) return;
    const ac = new AbortController();
    void fetchModels(ac.signal);
    return () => ac.abort();
  }, [isOpen, apiKey, fetchModels]);

  return isOpen ? (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="fixed inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-2xl bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-xl p-6 sm:p-8 flex flex-col gap-4 max-h-[80vh] overflow-auto">
        <div className="flex items-center justify-between">
          <h2 className="text-lg sm:text-xl font-semibold text-neutral-900 dark:text-white">
            Pilih Model {provider ? provider.toUpperCase() : '—'}
          </h2>
          <button
            onClick={onClose}
            className="p-2 rounded-md text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
            title="Tutup"
          >
            <X size={18} />
          </button>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300 text-xs sm:text-sm flex items-center space-x-2">
            <AlertCircle size={14} />
            <span>{error}</span>
          </div>
        )}

        <div className="flex items-center space-x-2">
          <button
            onClick={() => fetchModels()}
            disabled={isLoading}
            className="px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-neutral-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center space-x-2"
          >
            <RefreshCw size={13} className={isLoading ? 'animate-spin' : ''} />
            <span>Muat Ulang Model</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto max-h-[40vh]">
          {isLoading && !models.length && (
            <div className="flex flex-col items-center justify-center py-10 text-neutral-400 dark:text-neutral-500 text-xs sm:text-sm">
              <Loader2 size={16} className="animate-spin mb-2" />
              <span>Memuat model...</span>
            </div>
          )}
          {!isLoading && models.length === 0 && !error && (
            <div className="flex flex-col items-center justify-center py-10 text-neutral-400 dark:text-neutral-500 text-xs sm:text-sm">
              <span>Tidak ada model ditemukan.</span>
            </div>
          )}
          {!isLoading && models.length > 0 && (
            <div className="space-y-1.5">
              {models.map((m) => (
                <button
                  key={m}
                  onClick={() => {
                    setSelectedModel(m);
                    onModelSelect(m);
                    onClose();
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg border text-sm font-medium transition-colors ${
                    selectedModel === m
                      ? 'bg-blue-50 dark:bg-blue-950/30 border-blue-200 dark:border-blue-900/60 text-blue-700 dark:text-blue-300'
                      : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800 border-neutral-200 dark:border-neutral-800'
                  }`}
                >
                  <span>{m}</span>
                  {selectedModel === m && <CheckCircle2 size={14} className="text-blue-600 dark:text-blue-400" />}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  ) : null;
}
