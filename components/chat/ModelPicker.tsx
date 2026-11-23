'use client';

import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, Check } from 'lucide-react';
import type { ModelOption } from '@/lib/ai/models';
import { useChatModel } from '@/lib/ai/modelSelection';

/**
 * Model choice next to "add context": "Otomatis" (the admin's order with backups) or one of the
 * models the admin allows, grouped as Cloud and Lokal (Ollama). The server only accepts allowed ids.
 */
export const ModelPicker: React.FC<{ disabled?: boolean }> = ({ disabled }) => {
  const { model, setModel } = useChatModel();
  const [models, setModels] = useState<ModelOption[]>([]);
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch('/api/models', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : { models: [] }))
      .then((d) => setModels(Array.isArray(d.models) ? d.models : []))
      .catch(() => setModels([]));
  }, []);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => boxRef.current && !boxRef.current.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (!models.length) return null;
  const current = models.find((m) => m.id === model);
  // A saved choice the admin no longer allows falls back to automatic.
  const label = current ? current.label : 'Otomatis';
  const groups: Array<[string, ModelOption[]]> = [
    ['Cloud', models.filter((m) => m.source === 'cloud')],
    ['Lokal', models.filter((m) => m.source === 'onprem')],
  ];

  const item = (id: string, text: string, hint?: string, enabled = true) => (
    <button
      key={id || 'auto'}
      type="button"
      disabled={!enabled}
      onClick={() => {
        setModel(id);
        setOpen(false);
      }}
      className="w-full text-left px-2.5 py-1.5 rounded-md flex items-center gap-2 hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-40 disabled:hover:bg-transparent"
    >
      <span className="w-3.5 shrink-0">{(current ? current.id === id : id === '') && <Check size={13} />}</span>
      <span className="min-w-0">
        <span className="block text-[11px] text-neutral-900 dark:text-white truncate">{text}</span>
        {hint && <span className="block text-[10px] text-neutral-500">{hint}</span>}
      </span>
    </button>
  );

  return (
    <div className="relative" ref={boxRef}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        disabled={disabled}
        aria-expanded={open}
        title="Pilih model AI"
        className="h-8 px-2 rounded-md text-[11px] text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-700 inline-flex items-center gap-1 max-w-[150px] disabled:opacity-50"
      >
        <span className="truncate">{label}</span>
        <ChevronDown size={12} className="shrink-0" />
      </button>
      {open && (
        <div className="absolute bottom-full left-0 mb-2 w-60 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-lg p-1.5 z-50">
          {item('', 'Otomatis', 'Urutan dari admin, pindah ke cadangan bila kuota habis')}
          {groups.map(([name, list]) =>
            list.length ? (
              <div key={name}>
                <p className="px-2.5 pt-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-neutral-400">{name}</p>
                {list.map((m) => item(m.id, m.label, m.available ? undefined : 'Tidak tersedia saat ini', m.available))}
              </div>
            ) : null
          )}
        </div>
      )}
    </div>
  );
};
