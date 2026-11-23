'use client';

import { useEffect, useState } from 'react';

/** Reference documents chosen for the chat and the generator. Stored per browser, like the Discover reference. */
const KEY = 'flowles.referenceDocIds';
const EVENT = 'flowles:referenceDocs';
export const MAX_SELECTED_REFERENCES = 5;

function read(): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(raw) ? raw.filter((x) => typeof x === 'string').slice(0, MAX_SELECTED_REFERENCES) : [];
  } catch {
    return [];
  }
}

export function useSelectedReferences(): { selected: string[]; setSelected: (ids: string[]) => void; toggle: (id: string) => void } {
  const [selected, setState] = useState<string[]>([]);
  useEffect(() => {
    setState(read());
    const onChange = (e: Event) => setState((e as CustomEvent<string[]>).detail);
    window.addEventListener(EVENT, onChange);
    return () => window.removeEventListener(EVENT, onChange);
  }, []);
  const setSelected = (ids: string[]) => {
    const next = Array.from(new Set(ids)).slice(0, MAX_SELECTED_REFERENCES);
    setState(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      // blocked storage: the choice lasts for this page view
    }
    window.dispatchEvent(new CustomEvent(EVENT, { detail: next }));
  };
  return {
    selected,
    setSelected,
    toggle: (id) => setSelected(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]),
  };
}
