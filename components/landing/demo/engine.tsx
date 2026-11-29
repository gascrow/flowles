'use client';

import React, { useEffect, useRef, useState } from 'react';

/**
 * Tiny engine for scripted product demos: a labelled cursor moves to elements marked with
 * `data-demo="name"` inside the stage, clicks them (ripple), and the scene updates its own state
 * between steps. Scripts loop while the stage is visible and stop when it scrolls away. With
 * prefers-reduced-motion the cursor is hidden and the scene jumps to its final state.
 */

export type DemoStep =
  | { move: string; ms?: number; dx?: number; dy?: number }
  | { click: true }
  | { wait: number }
  | { run: () => void };

export interface CursorState {
  x: number;
  y: number;
  visible: boolean;
  clicking: boolean;
  ms: number;
}

const sleep = (ms: number, alive: () => boolean) =>
  new Promise<void>((resolve) => {
    const t = setTimeout(resolve, ms);
    if (!alive()) clearTimeout(t);
  });

export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const m = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(m.matches);
    const on = () => setReduced(m.matches);
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, []);
  return reduced;
}

/**
 * Run `script()` in a loop while the stage is on screen. `onReduced` sets the final state instead.
 * `onDone` is called after each full pass (the hero demo uses it to move to the next tab).
 */
export function useDemoScript(
  stage: React.RefObject<HTMLElement | null>,
  script: () => DemoStep[],
  opts: { onReduced?: () => void; onDone?: () => void; loop?: boolean; key?: unknown } = {}
): CursorState {
  const [cursor, setCursor] = useState<CursorState>({ x: 40, y: 40, visible: false, clicking: false, ms: 0 });
  const reduced = useReducedMotion();
  const [onScreen, setOnScreen] = useState(false);
  const scriptRef = useRef(script);
  scriptRef.current = script;
  const optsRef = useRef(opts);
  optsRef.current = opts;

  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setOnScreen(e.isIntersecting), { threshold: 0.35 });
    io.observe(el);
    return () => io.disconnect();
  }, [stage]);

  useEffect(() => {
    if (reduced) {
      optsRef.current.onReduced?.();
      setCursor((c) => ({ ...c, visible: false }));
      return;
    }
    if (!onScreen) return;
    let alive = true;
    const isAlive = () => alive;
    const pos = { x: 40, y: 40 };
    (async () => {
      do {
        for (const step of scriptRef.current()) {
          if (!alive) return;
          if ('wait' in step) await sleep(step.wait, isAlive);
          else if ('run' in step) step.run();
          else if ('click' in step) {
            setCursor((c) => ({ ...c, clicking: true }));
            await sleep(220, isAlive);
            setCursor((c) => ({ ...c, clicking: false }));
            await sleep(120, isAlive);
          } else if ('move' in step) {
            const root = stage.current;
            const target = root?.querySelector<HTMLElement>(`[data-demo="${step.move}"]`);
            if (!root || !target) continue;
            const r = root.getBoundingClientRect();
            const t = target.getBoundingClientRect();
            pos.x = t.left - r.left + t.width / 2 + (step.dx || 0);
            pos.y = t.top - r.top + t.height / 2 + (step.dy || 0);
            const ms = step.ms ?? 700;
            setCursor({ x: pos.x, y: pos.y, visible: true, clicking: false, ms });
            await sleep(ms + 60, isAlive);
          }
        }
        if (!alive) return;
        optsRef.current.onDone?.();
      } while (alive && optsRef.current.loop !== false);
    })();
    return () => {
      alive = false;
    };
  }, [onScreen, reduced, stage, opts.key]);

  return cursor;
}

/** The labelled demo cursor (arrow + name chip), with a ripple on click. `size="lg"` for feature rows. */
export const DemoCursor: React.FC<{ state: CursorState; label: string; size?: 'md' | 'lg' }> = ({ state, label, size = 'md' }) => {
  const lg = size === 'lg';
  const k = lg ? 1.7 : 1;
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute left-0 top-0 z-30"
      style={{
        transform: `translate(${state.x - 3 * k}px, ${state.y - 3 * k}px)`,
        transition: `transform ${state.ms}ms cubic-bezier(.22,.8,.3,1), opacity 300ms`,
        opacity: state.visible ? 1 : 0,
      }}
    >
      <span
        className="absolute rounded-full border-2 border-neutral-950"
        style={{
          left: -18 * k,
          top: -18 * k,
          width: 40 * k,
          height: 40 * k,
          opacity: state.clicking ? 0.5 : 0,
          transform: `scale(${state.clicking ? 1.25 : 0.3})`,
          transition: 'all 260ms ease-out',
        }}
      />
      <svg
        width={22 * k}
        height={24 * k}
        viewBox="0 0 22 24"
        className="relative drop-shadow-lg"
        style={{ transform: state.clicking ? 'scale(0.84)' : 'scale(1)', transition: 'transform 140ms' }}
      >
        <path d="M2 2 L19 10.5 L11.2 12.6 L7.6 20.5 Z" fill="#0a0a0a" stroke="#ffffff" strokeWidth={lg ? 1.3 : 1.6} strokeLinejoin="round" />
      </svg>
      <span
        className={`absolute whitespace-nowrap rounded-full bg-neutral-950 font-semibold text-white shadow-lg ${lg ? 'px-3.5 py-1.5 text-sm' : 'px-2.5 py-1 text-[11px]'}`}
        style={{ left: 20 * k, top: 20 * k }}
      >
        {label}
      </span>
    </div>
  );
};

/** The visitor's own pointer over a demo becomes a dark arrow too, so the demo reads as the product. */
export const DEMO_POINTER =
  "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='40' height='44' viewBox='0 0 22 24'><path d='M2 2 L19 10.5 L11.2 12.6 L7.6 20.5 Z' fill='%23171717' stroke='white' stroke-width='1.4' stroke-linejoin='round'/></svg>\") 4 4, auto";

/** Browser-like frame around a scene. */
export const DemoFrame: React.FC<{ title: string; badge?: string; children: React.ReactNode; className?: string; stageRef?: React.Ref<HTMLDivElement> }> = ({
  title,
  badge,
  children,
  className = '',
  stageRef,
}) => (
  <div className={`relative overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-xl [&_*]:[cursor:inherit] ${className}`} style={{ cursor: DEMO_POINTER }}>
    <div className="flex items-center gap-2 border-b border-neutral-100 bg-neutral-50/80 px-4 py-2.5">
      <span className="h-2.5 w-2.5 rounded-full bg-neutral-300" />
      <span className="h-2.5 w-2.5 rounded-full bg-neutral-300" />
      <span className="h-2.5 w-2.5 rounded-full bg-neutral-300" />
      <span className="ml-2 truncate font-mono text-[11px] text-neutral-400">{title}</span>
      {badge && <span className="ml-auto rounded-full border border-neutral-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-neutral-700">{badge}</span>}
    </div>
    <div ref={stageRef} className="relative">
      {children}
    </div>
  </div>
);
