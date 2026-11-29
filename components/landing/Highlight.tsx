'use client';

import React, { useEffect, useState } from 'react';

/** Black block behind a key word in a heading. */
export const Highlight: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <span className="whitespace-nowrap rounded-lg bg-neutral-950 px-2 text-white [box-decoration-break:clone] [-webkit-box-decoration-break:clone]">{children}</span>
);

/** A highlighted word that cycles through `words`, sliding the next one in. */
export const RotatingHighlight: React.FC<{ words: string[]; interval?: number }> = ({ words, interval = 2200 }) => {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t = setInterval(() => setI((n) => (n + 1) % words.length), interval);
    return () => clearInterval(t);
  }, [words.length, interval]);
  return (
    <span className="relative inline-flex overflow-hidden rounded-lg bg-neutral-950 px-2 align-bottom text-white transition-[width] duration-300">
      <span key={i} className="hero-word-in inline-block">
        {words[i]}
      </span>
      <span className="sr-only">{words.join(', ')}</span>
    </span>
  );
};
