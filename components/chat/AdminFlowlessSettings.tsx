'use client';

import React, { useEffect, useState } from 'react';
import { Check, Key, RefreshCw, X } from 'lucide-react';

type ConfigSource = 'env' | 'file' | 'none';

interface StatusPayload {
  configured: boolean;
  modelId: string | null;
  source: ConfigSource;
}

interface AdminFlowlessSettingsProps {
  open: boolean;
  onClose: () => void;
  onConfiguredChange: (configured: boolean) => void;
}

export const AdminFlowlessSettings: React.FC<AdminFlowlessSettingsProps> = ({
  open,
  onClose,
  onConfiguredChange,
}) => {
  const [apiToken, setApiToken] = useState('');
  const [modelId, setModelId] = useState('');
  const [models, setModels] = useState<string[]>([]);
  const [status, setStatus] = useState<StatusPayload | null>(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedOk, setSavedOk] = useState(false);
  const [loadingModels, setLoadingModels] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError('');
    setSavedOk(false);
    setApiToken('');
    fetch('/api/admin/flowless-config')
      .then(async (res) => {
        const json = (await res.json()) as StatusPayload;
        setStatus(json);
        onConfiguredChange(Boolean(json.configured));
        if (json.modelId) setModelId(json.modelId);
      })
      .catch(() => setError('Gagal memuat status konfigurasi'));
  }, [open, onConfiguredChange]);

  if (!open) return null;

  const loadModels = () => {
    setLoadingModels(true);
    setError('');
    fetch('/api/admin/flowless-models')
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) {
          setError(typeof json.error === 'string' ? json.error : 'Gagal daftar model');
          return;
        }
        setModels(Array.isArray(json.models) ? json.models : []);
      })
      .catch(() => setError('Gagal daftar model'))
      .finally(() => setLoadingModels(false));
  };

  const handleSave = () => {
    setSaving(true);
    setError('');
    setSavedOk(false);
    fetch('/api/admin/flowless-config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ apiToken, modelId }),
    })
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) {
          setError(typeof json.error === 'string' ? json.error : 'Gagal simpan');
          return;
        }
        setStatus(json as StatusPayload);
        onConfiguredChange(Boolean(json.configured));
        setApiToken('');
        setSavedOk(true);
        setTimeout(() => setSavedOk(false), 1500);
      })
      .catch(() => setError('Gagal simpan'))
      .finally(() => setSaving(false));
  };

  const envLocked = status?.source === 'env';

  return (
    <div className="p-4 bg-slate-50 border-b border-slate-200 text-xs space-y-3 animate-in fade-in slide-in-from-top-1">
      <div className="flex items-center justify-between">
        <div className="font-bold text-slate-800 flex items-center space-x-1.5">
          <Key size={13} className="text-blue-600" />
          <span>FLOWLESS Admin (server-side)</span>
        </div>
        <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-700">
          <X size={14} />
        </button>
      </div>

      <p className="text-[11px] text-slate-500 leading-relaxed">
        Token admin diverifikasi lewat backend <code>GET /openai/config</code>, lalu disimpan di
        server (<code>.data/flowless-runtime.json</code>). Tidak disimpan di browser. Root{' '}
        <code>.env</code> mengalahkan file jika diisi.
      </p>

      {status && (
        <div className="text-[10px] text-slate-600 bg-white border border-slate-200 rounded-lg px-2 py-1.5">
          Status:{' '}
          <span className="font-semibold">
            {status.configured ? `configured (${status.source})` : 'NLU fallback'}
          </span>
          {status.modelId ? ` · model ${status.modelId}` : ''}
        </div>
      )}

      {envLocked && (
        <p className="text-[11px] text-amber-700">
          FLOWLESS_* dari <code>.env</code> aktif. Ubah/hapus env lalu restart Next agar UI
          file dipakai.
        </p>
      )}

      <div className="space-y-1.5">
        <label className="text-[10px] font-bold text-slate-400 uppercase">
          Backend admin API token
        </label>
        <input
          type="password"
          value={apiToken}
          onChange={(e) => setApiToken(e.target.value)}
          placeholder="Bearer dari signup/signin admin"
          disabled={envLocked}
          className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-slate-800 font-mono text-xs outline-none focus:border-blue-500 disabled:opacity-50"
        />
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <label className="text-[10px] font-bold text-slate-400 uppercase">Model ID</label>
          <button
            type="button"
            onClick={loadModels}
            disabled={loadingModels || envLocked}
            className="text-[10px] text-blue-600 hover:underline flex items-center space-x-1 disabled:opacity-40"
          >
            <RefreshCw size={10} className={loadingModels ? 'animate-spin' : ''} />
            <span>Refresh models</span>
          </button>
        </div>
        {models.length > 0 ? (
          <select
            value={modelId}
            onChange={(e) => setModelId(e.target.value)}
            disabled={envLocked}
            className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-slate-800 text-xs outline-none focus:border-blue-500 disabled:opacity-50"
          >
            <option value="">Pilih model…</option>
            {models.map((id) => (
              <option key={id} value={id}>
                {id}
              </option>
            ))}
          </select>
        ) : (
          <input
            type="text"
            value={modelId}
            onChange={(e) => setModelId(e.target.value)}
            placeholder="id model dari /openai/models"
            disabled={envLocked}
            className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-slate-800 font-mono text-xs outline-none focus:border-blue-500 disabled:opacity-50"
          />
        )}
      </div>

      {error && <div className="text-red-600 text-[11px]">{error}</div>}

      <div className="flex justify-end pt-1">
        <button
          type="button"
          onClick={handleSave}
          disabled={envLocked || saving || !apiToken.trim() || !modelId.trim()}
          className="px-3 py-1 bg-black hover:bg-gray-800 text-white rounded-lg font-semibold flex items-center space-x-1 disabled:opacity-40"
        >
          {savedOk ? <Check size={12} className="text-emerald-400" /> : null}
          <span>{savedOk ? 'Tersimpan' : saving ? 'Menyimpan…' : 'Simpan'}</span>
        </button>
      </div>
    </div>
  );
};
