'use client';

import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowRight, FileText, GitBranch, Loader2, ShieldCheck, Sparkles, X } from 'lucide-react';

const STEPS = [
  { icon: FileText, label: 'Narasi SOP' },
  { icon: GitBranch, label: 'Diagram BPMN' },
  { icon: ShieldCheck, label: 'Cek kualitas' },
] as const;

const MAX = 4000;

/**
 * "Buat dengan AI": describe a process in plain words and Flowles turns it into a BPMN diagram. A large,
 * calm dialog in the app's monochrome theme with small motions: a slowly turning border light, a
 * breathing icon, presets that rise in one after another, and a sheen across the Generate button.
 * All motion stops under prefers-reduced-motion.
 */
export const AiCreateDialog: React.FC<{
  initialPrompt: string;
  presets: Array<{ id: string; title: string; prompt: string }>;
  onClose: () => void;
  onSubmit: (prompt: string) => Promise<void>;
}> = ({ initialPrompt, presets, onClose, onSubmit }) => {
  const [prompt, setPrompt] = useState(initialPrompt);
  const [busy, setBusy] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const areaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    areaRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !busy && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy, onClose]);

  const submit = async () => {
    if (!prompt.trim() || busy) return;
    setBusy(true);
    try {
      await onSubmit(prompt.trim());
    } finally {
      setBusy(false);
    }
  };

  const words = prompt.trim() ? prompt.trim().split(/\s+/).length : 0;
  const ready = prompt.trim().length > 0;

  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-black/50 backdrop-blur-md ai-fade-in" onClick={() => !busy && onClose()}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="ai-create-title"
        className="ai-border relative w-full max-w-2xl rounded-[28px] p-px ai-pop-in"
      >
        <div className="relative rounded-[27px] bg-white dark:bg-neutral-950 overflow-hidden">
          {/* Soft light behind the header */}
          <div aria-hidden className="ai-glow pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[520px] h-[220px] rounded-full" />

          <div className="relative px-7 pt-7 pb-5 flex items-start gap-4">
            <span className="ai-orb relative w-12 h-12 rounded-2xl bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 flex items-center justify-center shrink-0">
              <Sparkles size={22} className="ai-sparkle" />
            </span>
            <div className="flex-1 min-w-0">
              <h3 id="ai-create-title" className="text-xl font-semibold tracking-tight text-neutral-900 dark:text-white">
                Buat diagram dengan AI
              </h3>
              <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">Ceritakan prosesnya dengan kata-kata biasa. Flowles menyusunnya menjadi diagram BPMN yang siap dijalankan.</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              disabled={busy}
              aria-label="Tutup"
              className="h-9 w-9 rounded-full inline-flex items-center justify-center text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
            >
              <X size={17} />
            </button>
          </div>

          {/* How it works */}
          <div className="relative px-7 pb-5">
            <ol className="flex items-center gap-2">
              {STEPS.map(({ icon: Icon, label }, i) => (
                <li key={label} className="flex items-center gap-2 flex-1 min-w-0" style={{ animationDelay: `${120 + i * 90}ms` }}>
                  <span className="ai-rise flex items-center gap-2 min-w-0 rounded-full border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 px-3 py-1.5" style={{ animationDelay: `${120 + i * 90}ms` }}>
                    <Icon size={14} className="text-neutral-500 shrink-0" />
                    <span className="text-xs font-medium text-neutral-700 dark:text-neutral-300 truncate">{label}</span>
                  </span>
                  {i < STEPS.length - 1 && <span aria-hidden className="ai-flow flex-1 h-px min-w-4" />}
                </li>
              ))}
            </ol>
          </div>

          <div className="relative px-7">
            <div className="group rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-neutral-900/70 focus-within:border-neutral-400 dark:focus-within:border-neutral-600 focus-within:bg-white dark:focus-within:bg-neutral-900 transition-colors">
              <textarea
                ref={areaRef}
                rows={6}
                maxLength={MAX}
                value={prompt}
                onChange={(e) => {
                  setPrompt(e.target.value);
                  setPicked(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                    e.preventDefault();
                    void submit();
                  }
                }}
                disabled={busy}
                placeholder="Contoh: Pegawai mengajukan cuti lewat formulir. Atasan langsung memeriksa dan menyetujui paling lama 2 hari. Bila disetujui, bagian kepegawaian mencatat dan memberi tahu pegawai…"
                className="w-full resize-none bg-transparent px-4 pt-4 pb-2 text-[15px] leading-relaxed text-neutral-900 dark:text-white placeholder:text-neutral-400 outline-none"
              />
              <div className="flex items-center justify-between px-4 pb-3 text-[11px] text-neutral-400">
                <span>{words ? `${words} kata` : 'Semakin rinci (siapa, apa, kapan, jika), semakin tepat diagramnya'}</span>
                <span className="hidden sm:inline">
                  <kbd className="px-1.5 py-0.5 rounded-md border border-neutral-200 dark:border-neutral-700 font-sans">Ctrl</kbd> +{' '}
                  <kbd className="px-1.5 py-0.5 rounded-md border border-neutral-200 dark:border-neutral-700 font-sans">Enter</kbd> untuk membuat
                </span>
              </div>
            </div>
          </div>

          {presets.length > 0 && (
            <div className="relative px-7 pt-4">
              <p className="text-xs font-medium text-neutral-500 mb-2">Atau mulai dari contoh</p>
              <div className="flex flex-wrap gap-2">
                {presets.map((p, i) => (
                  <button
                    key={p.id}
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setPrompt(p.prompt);
                      setPicked(p.id);
                      areaRef.current?.focus();
                    }}
                    aria-pressed={picked === p.id}
                    style={{ animationDelay: `${260 + i * 50}ms` }}
                    className="ai-rise h-8 px-3.5 rounded-full border text-xs font-medium transition-all duration-200 hover:-translate-y-0.5 border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300 hover:border-neutral-400 dark:hover:border-neutral-600 aria-pressed:bg-neutral-900 aria-pressed:text-white aria-pressed:border-neutral-900 dark:aria-pressed:bg-white dark:aria-pressed:text-neutral-900"
                  >
                    {p.title}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="relative px-7 py-6 flex items-center justify-between gap-3">
            <p className="text-[11px] text-neutral-400 max-w-xs">Data pribadi di naskah disamarkan dulu sebelum dikirim ke model AI.</p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                disabled={busy}
                className="h-10 px-5 rounded-full text-sm font-medium text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={!ready || busy}
                className={`ai-cta group relative h-10 px-6 rounded-full text-sm font-semibold inline-flex items-center gap-2 overflow-hidden transition-all duration-200 ${
                  ready ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 hover:shadow-lg hover:shadow-neutral-900/20 active:scale-[0.97]' : 'bg-neutral-200 dark:bg-neutral-800 text-neutral-400'
                }`}
              >
                {busy ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} className="transition-transform duration-300 group-hover:rotate-12 group-hover:scale-110" />}
                <span>{busy ? 'Menyiapkan…' : 'Generate'}</span>
                {!busy && <ArrowRight size={15} className="transition-transform duration-200 group-hover:translate-x-0.5" />}
              </button>
            </div>
          </div>
        </div>
      </form>
    </div>,
    document.body
  );
};
