'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Cloud, Server, Loader2, CheckCircle2, AlertCircle, Plug, Save, ArrowUp, ArrowDown, X, RefreshCw, Link2 } from 'lucide-react';
import { AdminTopbar } from '@/components/admin/AdminTopbar';
import { LocalModelsPanel } from '@/components/admin/LocalModelsPanel';

interface Connections {
  cloud: { enabled: boolean; provider: string; baseUrl: string; keySet: boolean; keyMasked: string | null };
  onprem: { enabled: boolean; url: string };
  models: Array<{ id: string; source: 'cloud' | 'onprem' }>;
  choice: { modelId: string; fallbackModels: string[]; fromAdmin: boolean; allowLocalModels: boolean };
  service: { source: 'file' | 'env' | 'none'; expiresAt: number };
}

type TestResult = { ok: boolean; ms: number; reply?: string; error?: string };

const card = 'rounded-[20px] border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-5 sm:p-6 shadow-xs';
const input =
  'w-full rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3 py-2 text-sm text-neutral-900 dark:text-neutral-100 outline-none focus:border-neutral-500';
const label = 'block text-xs font-medium text-neutral-600 dark:text-neutral-300 mb-1.5';
const primaryBtn =
  'h-9 px-4 rounded-full bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-neutral-800 dark:hover:bg-neutral-100 disabled:opacity-50';
const ghostBtn =
  'h-9 px-3 rounded-full border border-neutral-200 dark:border-neutral-700 text-xs font-medium inline-flex items-center gap-1.5 text-neutral-800 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 disabled:opacity-50';

function Toggle({ on, onChange, labelText }: { on: boolean; onChange: (v: boolean) => void; labelText: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={labelText}
      onClick={() => onChange(!on)}
      className={`relative w-10 h-6 rounded-full transition-colors ${on ? 'bg-emerald-500' : 'bg-neutral-300 dark:bg-neutral-700'}`}
    >
      <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-all ${on ? 'left-[18px]' : 'left-0.5'}`} />
    </button>
  );
}

export default function AiConnectionsPage() {
  const [data, setData] = useState<Connections | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [flash, setFlash] = useState<{ ok: boolean; text: string } | null>(null);

  // Cloud form
  const [cloudOn, setCloudOn] = useState(false);
  const [provider, setProvider] = useState('gemini');
  const [customUrl, setCustomUrl] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [savingCloud, setSavingCloud] = useState(false);
  // On-premise form
  const [onpremOn, setOnpremOn] = useState(false);
  const [onpremUrl, setOnpremUrl] = useState('http://localhost:11434');
  const [savingOnprem, setSavingOnprem] = useState(false);
  // Models
  const [mainModel, setMainModel] = useState('');
  const [fallbacks, setFallbacks] = useState<string[]>([]);
  const [savingModels, setSavingModels] = useState(false);
  const [allowLocal, setAllowLocal] = useState(true);
  const [connecting, setConnecting] = useState(false);
  const [tests, setTests] = useState<Record<string, TestResult | 'running'>>({});

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/ai-connections');
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Gagal memuat koneksi AI.');
      setData(json);
      setCloudOn(json.cloud.enabled);
      setProvider(json.cloud.provider === 'custom' && !json.cloud.baseUrl ? 'gemini' : json.cloud.provider);
      setCustomUrl(json.cloud.provider === 'custom' ? json.cloud.baseUrl : '');
      setOnpremOn(json.onprem.enabled);
      setOnpremUrl(json.onprem.url || 'http://localhost:11434');
      setMainModel(json.choice.modelId);
      setFallbacks(json.choice.fallbackModels);
      setAllowLocal(json.choice.allowLocalModels !== false);
      setError('');
    } catch (err: any) {
      setError(err?.message || 'Gagal memuat koneksi AI.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const post = async (url: string, body: unknown) => {
    const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json.error || 'Gagal menyimpan.');
    return json;
  };

  const saveCloud = async () => {
    setSavingCloud(true);
    setFlash(null);
    try {
      await post('/api/admin/ai-connections/cloud', { enabled: cloudOn, provider, baseUrl: customUrl, apiKey });
      setApiKey('');
      setFlash({ ok: true, text: 'Koneksi cloud disimpan. Daftar model diperbarui.' });
      await load();
    } catch (err: any) {
      setFlash({ ok: false, text: err.message });
    } finally {
      setSavingCloud(false);
    }
  };

  const saveOnprem = async () => {
    setSavingOnprem(true);
    setFlash(null);
    try {
      await post('/api/admin/ai-connections/onprem', { enabled: onpremOn, url: onpremUrl });
      setFlash({ ok: true, text: 'Koneksi on-premise disimpan. Daftar model diperbarui.' });
      await load();
    } catch (err: any) {
      setFlash({ ok: false, text: err.message });
    } finally {
      setSavingOnprem(false);
    }
  };

  const saveModels = async () => {
    setSavingModels(true);
    setFlash(null);
    try {
      await post('/api/admin/ai-connections/models', { modelId: mainModel, fallbackModels: fallbacks, allowLocalModels: allowLocal });
      setFlash({ ok: true, text: 'Model utama dan cadangan disimpan. Berlaku untuk permintaan berikutnya.' });
      await load();
    } catch (err: any) {
      setFlash({ ok: false, text: err.message });
    } finally {
      setSavingModels(false);
    }
  };

  const connectService = async () => {
    setConnecting(true);
    setFlash(null);
    try {
      const json = await post('/api/admin/ai-connections/service', {});
      setFlash({
        ok: true,
        text: json.longLived
          ? 'Layanan terhubung. Token dibuat dan disimpan di server, berlaku 1 tahun dan diperbarui otomatis.'
          : 'Layanan terhubung dengan sesi admin ini. Perbarui sebelum sesi berakhir.',
      });
      await load();
    } catch (err: any) {
      setFlash({ ok: false, text: err.message });
    } finally {
      setConnecting(false);
    }
  };

  const testModel = async (model: string) => {
    setTests((t) => ({ ...t, [model]: 'running' }));
    try {
      const res = await fetch('/api/admin/ai-connections/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model }),
      });
      const json = await res.json();
      setTests((t) => ({ ...t, [model]: res.ok ? json : { ok: false, ms: 0, error: json.error } }));
    } catch {
      setTests((t) => ({ ...t, [model]: { ok: false, ms: 0, error: 'Gagal menghubungi server.' } }));
    }
  };

  const models = data?.models || [];
  const cloudModels = models.filter((m) => m.source === 'cloud');
  const onpremModels = models.filter((m) => m.source === 'onprem');
  const sourceOf = (id: string) => models.find((m) => m.id === id)?.source;
  const short = (id: string) => id.replace(/^models\//, '');

  const moveFallback = (i: number, d: -1 | 1) =>
    setFallbacks((f) => {
      const next = [...f];
      const j = i + d;
      if (j < 0 || j >= next.length) return f;
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });

  const testBadge = (id: string) => {
    const t = tests[id];
    if (!t) return null;
    if (t === 'running') return <span className="text-[11px] text-neutral-500 inline-flex items-center gap-1"><Loader2 size={11} className="animate-spin" /> mengetes</span>;
    return t.ok ? (
      <span className="text-[11px] text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1"><CheckCircle2 size={11} /> menjawab dalam {(t.ms / 1000).toFixed(1)} dtk</span>
    ) : (
      <span className="text-[11px] text-rose-600 inline-flex items-center gap-1" title={t.error}><AlertCircle size={11} /> {t.error?.slice(0, 60)}</span>
    );
  };

  return (
    <div className="flex-1 flex flex-col h-full w-full overflow-hidden bg-[#fafbfc] dark:bg-neutral-950 transition-colors">
      <AdminTopbar currentPage="Koneksi AI" />
      <main className="flex-1 overflow-y-auto p-5 sm:p-6 lg:p-10 space-y-6 w-full max-w-6xl">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-neutral-900 dark:text-white tracking-tight">Koneksi AI</h1>
            <p className="text-xs sm:text-sm text-neutral-500 dark:text-neutral-400 mt-1">
              Hubungkan model cloud dan/atau on-premise, lalu pilih model utama dan cadangan. Pengguna tidak perlu mengatur
              apa pun.
            </p>
          </div>
          <button onClick={load} disabled={loading} className={ghostBtn}>
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} /> Muat ulang
          </button>
        </div>

        {error && (
          <div className="rounded-2xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 p-4 text-sm text-rose-700 dark:text-rose-300">{error}</div>
        )}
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

        {/* Service connection: the Flowles web server's own access to its backend */}
        {data && (
          <section className={`${card} flex flex-wrap items-center gap-4`}>
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${data.service.source === 'file' ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300' : 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300'}`}>
              <Link2 size={18} />
            </div>
            <div className="flex-1 min-w-[220px]">
              <h2 className="font-semibold text-neutral-900 dark:text-white">Layanan Flowles</h2>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                {data.service.source === 'file'
                  ? `Terhubung dari halaman ini. Token disimpan di server (tidak di .env, tidak pernah tampil)${data.service.expiresAt ? `, berlaku sampai ${new Date(data.service.expiresAt * 1000).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}` : ''}.`
                  : data.service.source === 'env'
                    ? `Masih memakai token dari file .env${data.service.expiresAt ? ` yang berakhir ${new Date(data.service.expiresAt * 1000).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}` : ''}. Klik Hubungkan layanan agar dikelola dari sini.`
                    : 'Belum terhubung: pengguna hanya mendapat parser lokal tanpa AI. Klik Hubungkan layanan.'}
              </p>
            </div>
            <button onClick={connectService} disabled={connecting} className={data.service.source === 'file' ? ghostBtn : primaryBtn}>
              {connecting ? <Loader2 size={13} className="animate-spin" /> : <Link2 size={13} />} {data.service.source === 'file' ? 'Hubungkan ulang' : 'Hubungkan layanan'}
            </button>
          </section>
        )}

        {/* Two connections side by side */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Cloud */}
          <section className={card}>
            <div className="flex items-start justify-between gap-3 mb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-sky-50 dark:bg-sky-950/50 flex items-center justify-center text-sky-700 dark:text-sky-300">
                  <Cloud size={19} />
                </div>
                <div>
                  <h2 className="font-semibold text-neutral-900 dark:text-white">Cloud</h2>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">Cepat dan akurat; butuh API key dan internet.</p>
                </div>
              </div>
              <Toggle on={cloudOn} onChange={setCloudOn} labelText="Aktifkan koneksi cloud" />
            </div>
            <div className="space-y-3">
              <div>
                <label className={label}>Penyedia</label>
                <select className={input} value={provider} onChange={(e) => setProvider(e.target.value)}>
                  <option value="gemini">Google Gemini</option>
                  <option value="openai">OpenAI</option>
                  <option value="custom">Lainnya (OpenAI-compatible)</option>
                </select>
              </div>
              {provider === 'custom' && (
                <div>
                  <label className={label}>Alamat API (https)</label>
                  <input className={input} value={customUrl} onChange={(e) => setCustomUrl(e.target.value)} placeholder="https://api.penyedia.com/v1" />
                </div>
              )}
              <div>
                <label className={label}>API key</label>
                <input
                  className={input}
                  type="password"
                  autoComplete="off"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder={data?.cloud.keySet ? `Tersimpan (${data.cloud.keyMasked}); kosongkan untuk tetap memakai` : 'Tempel API key dari penyedia'}
                />
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-1">
                  Disimpan di backend Flowles. Key tidak pernah dikirim kembali ke browser.
                </p>
              </div>
              <div className="flex items-center justify-between pt-1">
                <span className="text-[11px] text-neutral-500 dark:text-neutral-400">{cloudModels.length} model tersedia</span>
                <button onClick={saveCloud} disabled={savingCloud} className={primaryBtn}>
                  {savingCloud ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />} Simpan cloud
                </button>
              </div>
            </div>
          </section>

          {/* On-premise */}
          <section className={card}>
            <div className="flex items-start justify-between gap-3 mb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 flex items-center justify-center text-emerald-700 dark:text-emerald-300">
                  <Server size={19} />
                </div>
                <div>
                  <h2 className="font-semibold text-neutral-900 dark:text-white">On-premise</h2>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">Data SOP tidak keluar dari server instansi (Ollama).</p>
                </div>
              </div>
              <Toggle on={onpremOn} onChange={setOnpremOn} labelText="Aktifkan koneksi on-premise" />
            </div>
            <div className="space-y-3">
              <div>
                <label className={label}>Alamat server Ollama</label>
                <input className={input} value={onpremUrl} onChange={(e) => setOnpremUrl(e.target.value)} placeholder="http://localhost:11434" />
              </div>
              <LocalModelsPanel onChanged={load} />
              <div className="flex items-center justify-end pt-1">
                <button onClick={saveOnprem} disabled={savingOnprem} className={primaryBtn}>
                  {savingOnprem ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />} Simpan on-premise
                </button>
              </div>
            </div>
          </section>
        </div>

        {/* Model choice */}
        <section className={card}>
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-xl bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center text-neutral-800 dark:text-neutral-200">
              <Plug size={18} />
            </div>
            <div>
              <h2 className="font-semibold text-neutral-900 dark:text-white">Model yang dipakai Flowles</h2>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                Bila model utama kehabisan kuota atau gagal, Flowles otomatis mencoba model cadangan sesuai urutan.
                {data && !data.choice.fromAdmin && ' Saat ini memakai nilai awal dari .env.'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="space-y-2">
              <label className={label}>Model utama</label>
              <select className={input} value={mainModel} onChange={(e) => setMainModel(e.target.value)}>
                {mainModel && !sourceOf(mainModel) && <option value={mainModel}>{short(mainModel)} (tidak terdaftar)</option>}
                {cloudModels.length > 0 && (
                  <optgroup label="Cloud">
                    {cloudModels.map((m) => (
                      <option key={m.id} value={m.id}>{short(m.id)}</option>
                    ))}
                  </optgroup>
                )}
                {onpremModels.length > 0 && (
                  <optgroup label="On-premise">
                    {onpremModels.map((m) => (
                      <option key={m.id} value={m.id}>{m.id}</option>
                    ))}
                  </optgroup>
                )}
              </select>
              <div className="flex items-center gap-2">
                <button onClick={() => mainModel && testModel(mainModel)} disabled={!mainModel} className={ghostBtn}>
                  <Plug size={13} /> Tes model utama
                </button>
                {mainModel && testBadge(mainModel)}
              </div>
            </div>

            <div className="space-y-2">
              <label className={label}>Model cadangan (berurutan)</label>
              {fallbacks.length === 0 && <p className="text-[11px] text-neutral-500 dark:text-neutral-400">Belum ada model cadangan.</p>}
              {fallbacks.map((m, i) => (
                <div key={m} className="flex items-center gap-2 rounded-xl border border-neutral-200 dark:border-neutral-800 px-3 py-1.5">
                  <span className="text-[11px] text-neutral-400 w-4">{i + 1}.</span>
                  <span className="flex-1 text-xs font-mono text-neutral-800 dark:text-neutral-200 truncate">{short(m)}</span>
                  <span className="text-[10px] text-neutral-400">{sourceOf(m) === 'onprem' ? 'on-prem' : sourceOf(m) ? 'cloud' : '?'}</span>
                  {testBadge(m)}
                  <button onClick={() => testModel(m)} className="p-1 text-neutral-500 hover:text-neutral-900 dark:hover:text-white" title="Tes"><Plug size={12} /></button>
                  <button onClick={() => moveFallback(i, -1)} className="p-1 text-neutral-500 hover:text-neutral-900 dark:hover:text-white" aria-label="Naikkan"><ArrowUp size={12} /></button>
                  <button onClick={() => moveFallback(i, 1)} className="p-1 text-neutral-500 hover:text-neutral-900 dark:hover:text-white" aria-label="Turunkan"><ArrowDown size={12} /></button>
                  <button onClick={() => setFallbacks((f) => f.filter((x) => x !== m))} className="p-1 text-rose-500 hover:text-rose-700" aria-label="Hapus"><X size={12} /></button>
                </div>
              ))}
              {fallbacks.length < 5 && (
                <select
                  className={input}
                  value=""
                  onChange={(e) => e.target.value && setFallbacks((f) => [...f, e.target.value])}
                >
                  <option value="">+ Tambah model cadangan</option>
                  {models
                    .filter((m) => m.id !== mainModel && !fallbacks.includes(m.id))
                    .map((m) => (
                      <option key={m.id} value={m.id}>
                        {short(m.id)} ({m.source === 'onprem' ? 'on-premise' : 'cloud'})
                      </option>
                    ))}
                </select>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-4">
            <label className="flex items-center gap-2.5 text-xs text-neutral-700 dark:text-neutral-300">
              <Toggle on={allowLocal} onChange={setAllowLocal} labelText="Izinkan pengguna memilih model lokal" />
              <span>
                Izinkan pengguna memilih <span className="font-medium">model lokal</span> mana pun yang terpasang di server Ollama
                <span className="block text-[11px] text-neutral-500 dark:text-neutral-400">Model cloud tetap dibatasi pada model utama dan cadangan di atas.</span>
              </span>
            </label>
            <button onClick={saveModels} disabled={savingModels || !mainModel} className={primaryBtn}>
              {savingModels ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />} Simpan pilihan model
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}
