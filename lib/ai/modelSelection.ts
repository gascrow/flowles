'use client';

import { useEffect, useState } from 'react';

/** Model picked in the chat ('' = automatic: the admin's order with backups). Stored per browser. */
const KEY = 'flowles.chatModel';
const EVENT = 'flowles:chatModel';

export function useChatModel(): { model: string; setModel: (id: string) => void } {
  const [model, setState] = useState('');
  useEffect(() => {
    try {
      setState(localStorage.getItem(KEY) || '');
    } catch {
      // blocked storage
    }
    const onChange = (e: Event) => setState((e as CustomEvent<string>).detail);
    window.addEventListener(EVENT, onChange);
    return () => window.removeEventListener(EVENT, onChange);
  }, []);
  const setModel = (id: string) => {
    setState(id);
    try {
      if (id) localStorage.setItem(KEY, id);
      else localStorage.removeItem(KEY);
    } catch {
      // blocked storage: lasts for this page view
    }
    window.dispatchEvent(new CustomEvent(EVENT, { detail: id }));
  };
  return { model, setModel };
}
