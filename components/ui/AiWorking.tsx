'use client';

import React, { useEffect, useState } from 'react';

/** Seconds since `since` (or since mount), updated every second. */
export function useElapsed(active: boolean): number {
  const [start, setStart] = useState(() => Date.now());
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const t0 = Date.now();
    setStart(t0);
    setNow(t0);
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [active]);
  return Math.max(0, Math.floor((now - start) / 1000));
}

/** Text with a light sweeping across it (the "working" look of AI assistants). */
export const ShimmerText: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className = '' }) => (
  <span className={`shimmer-text ${className}`}>{children}</span>
);

/** Thin indeterminate progress line. */
export const ProgressGlide: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div className={`progress-glide h-[2px] rounded-full bg-neutral-200 dark:bg-neutral-700 text-neutral-900 dark:text-white ${className}`} role="progressbar" aria-busy="true" />
);

/**
 * "AI is working" row: breathing dots, the current step as shimmering text (it fades in when the step
 * changes), elapsed seconds, and a gliding progress line. The step text comes from the real pipeline log.
 */
export const AiWorking: React.FC<{ label: string; detail?: string; className?: string }> = ({ label, detail, className = '' }) => {
  const seconds = useElapsed(true);
  return (
    <div className={`space-y-2 ${className}`} role="status" aria-live="polite">
      <div className="flex items-center gap-2 text-xs">
        <span className="dot-wave inline-flex items-center gap-[3px] text-neutral-500 dark:text-neutral-400" aria-hidden>
          <span />
          <span />
          <span />
        </span>
        <span key={label} className="status-enter min-w-0 truncate">
          <ShimmerText className="font-medium">{label}</ShimmerText>
        </span>
        <span className="ml-auto shrink-0 tabular-nums text-[10px] text-neutral-400">{seconds} dtk</span>
      </div>
      {detail && <p className="text-[10.5px] text-neutral-500 dark:text-neutral-400 truncate">{detail}</p>}
      <ProgressGlide />
    </div>
  );
};
