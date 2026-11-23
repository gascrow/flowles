'use client';

import { useEffect, useState } from 'react';
import { findReferenceSop, ReferenceSop } from './library';

/** The reference SOP the AI should follow on the next generation. Stored per browser. */
const KEY = 'flowles.referenceSopId';
const EVENT = 'flowles:referenceSop';

function read(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function setReferenceSopId(id: string | null) {
  try {
    if (id) localStorage.setItem(KEY, id);
    else localStorage.removeItem(KEY);
  } catch {
    // blocked storage: the choice lasts for this page view
  }
  window.dispatchEvent(new CustomEvent(EVENT, { detail: id }));
}

export function useReferenceSop(): { reference: ReferenceSop | null; setReference: (id: string | null) => void } {
  const [id, setId] = useState<string | null>(null);
  useEffect(() => {
    setId(read());
    const onChange = (e: Event) => setId((e as CustomEvent<string | null>).detail);
    window.addEventListener(EVENT, onChange);
    return () => window.removeEventListener(EVENT, onChange);
  }, []);
  return {
    reference: findReferenceSop(id || undefined) || null,
    setReference: (next) => {
      setId(next);
      setReferenceSopId(next);
    },
  };
}
