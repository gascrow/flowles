'use client';

import React, { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown } from 'lucide-react';

export interface SelectOption<T extends string = string> {
  value: T;
  label: React.ReactNode;
  /** Small text on the right of the option, e.g. a count. */
  hint?: React.ReactNode;
}

/**
 * Flowles dropdown in place of the native <select>: a rounded-full trigger and a floating list in the
 * app's surfaces. Keyboard: Enter/Space/ArrowDown open it, arrows move, Enter picks, Escape closes.
 * The list is rendered on <body> so a scrolling panel never clips it.
 */
export function Select<T extends string>({
  value,
  options,
  onChange,
  placeholder = 'Pilih…',
  label,
  ariaLabel,
  disabled,
  className = '',
  size = 'md',
  invalid,
}: {
  value: T | '' | undefined;
  options: SelectOption<T>[];
  onChange: (value: T) => void;
  placeholder?: string;
  /** Muted prefix inside the trigger, e.g. "Nilai". */
  label?: string;
  ariaLabel?: string;
  disabled?: boolean;
  className?: string;
  size?: 'sm' | 'md';
  invalid?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [pos, setPos] = useState<{ left: number; top: number; width: number; up: boolean } | null>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const id = useId();
  const current = options.find((o) => o.value === value);

  const place = () => {
    const r = btnRef.current?.getBoundingClientRect();
    if (!r) return;
    const below = window.innerHeight - r.bottom;
    const up = below < 260 && r.top > below;
    setPos({ left: r.left, top: up ? r.top - 6 : r.bottom + 6, width: Math.max(r.width, 280), up });
  };

  useLayoutEffect(() => {
    if (open) place();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!btnRef.current?.contains(t) && !listRef.current?.contains(t)) setOpen(false);
    };
    const onMove = () => place();
    window.addEventListener('mousedown', onDown);
    window.addEventListener('resize', onMove);
    window.addEventListener('scroll', onMove, true);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('resize', onMove);
      window.removeEventListener('scroll', onMove, true);
    };
  }, [open]);

  useEffect(() => {
    if (open) listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [open, active]);

  const pick = (v: T) => {
    onChange(v);
    setOpen(false);
    btnRef.current?.focus();
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (disabled) return;
    if (!open && (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown')) {
      e.preventDefault();
      setActive(Math.max(0, options.findIndex((o) => o.value === value)));
      setOpen(true);
      return;
    }
    if (!open) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((a) => Math.min(options.length - 1, a + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => Math.max(0, a - 1));
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (options[active]) pick(options[active].value);
    }
  };

  const h = size === 'sm' ? 'h-8 text-xs' : 'h-9 text-sm';
  return (
    <>
      <button
        ref={btnRef}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        aria-label={ariaLabel}
        onClick={() => {
          setActive(Math.max(0, options.findIndex((o) => o.value === value)));
          setOpen((o) => !o);
        }}
        onKeyDown={onKey}
        className={`${h} min-w-0 pl-3.5 pr-2.5 rounded-full border bg-white dark:bg-neutral-900 inline-flex items-center gap-2 text-left transition-colors disabled:opacity-50 ${
          invalid ? 'border-amber-400' : open ? 'border-neutral-400 dark:border-neutral-500' : 'border-neutral-200 dark:border-neutral-700 hover:border-neutral-300 dark:hover:border-neutral-600'
        } ${className}`}
      >
        {label && <span className="text-neutral-500 shrink-0">{label}</span>}
        <span className={`flex-1 min-w-0 truncate ${current ? 'font-medium text-neutral-900 dark:text-white' : 'text-neutral-400'}`}>{current ? current.label : placeholder}</span>
        <ChevronDown size={14} className={`shrink-0 text-neutral-400 transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
      </button>
      {open &&
        pos &&
        createPortal(
          <ul
            ref={listRef}
            id={id}
            role="listbox"
            className={`fixed z-[130] max-h-72 overflow-y-auto rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 shadow-xl p-1.5 animate-in fade-in zoom-in-95 ${
              pos.up ? '-translate-y-full origin-bottom' : 'origin-top'
            }`}
            style={{ left: Math.min(pos.left, window.innerWidth - pos.width - 8), top: pos.top, width: pos.width, maxWidth: 'calc(100vw - 16px)' }}
          >
            {options.map((o, i) => {
              const selected = o.value === value;
              return (
                <li
                  key={o.value}
                  role="option"
                  aria-selected={selected}
                  data-index={i}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => pick(o.value)}
                  className={`flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm cursor-pointer ${i === active ? 'bg-neutral-100 dark:bg-neutral-800' : ''}`}
                >
                  <span className={`flex-1 min-w-0 truncate ${selected ? 'font-semibold text-neutral-900 dark:text-white' : 'text-neutral-700 dark:text-neutral-200'}`}>{o.label}</span>
                  {o.hint && <span className="shrink-0 text-xs text-neutral-400 tabular-nums">{o.hint}</span>}
                  <Check size={14} className={`shrink-0 ${selected ? 'text-neutral-900 dark:text-white' : 'opacity-0'}`} />
                </li>
              );
            })}
          </ul>,
          document.body
        )}
    </>
  );
}
