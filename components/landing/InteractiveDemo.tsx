'use client';

import React, { useRef, useState } from 'react';
import { FileUp, Workflow, GitBranch, Activity } from 'lucide-react';
import { DiagramScene, EngineScene, MonitorScene, UploadScene } from './demo/scenes-hero';

/**
 * Hero demo: four tabs follow one SOP from upload to monitoring. Nothing plays on its own; the visitor
 * clicks the product controls in each tab and the UI responds, and can move to the next tab from there.
 */
const TABS = [
  { title: 'Unggah SOP', sub: 'PDF, Word, atau teks', icon: FileUp, Scene: UploadScene },
  { title: 'Diagram & jejak', sub: 'Setiap elemen bersumber', icon: Workflow, Scene: DiagramScene },
  { title: 'Uji di engine', sub: 'Semua jalur dijalankan', icon: GitBranch, Scene: EngineScene },
  { title: 'Pantau & what-if', sub: 'SLA nyata dan dampak', icon: Activity, Scene: MonitorScene },
];

/** Cursor drawn by the demo: a black arrow with a chip naming the current tab, as in product tours. */
const TourCursor = React.forwardRef<HTMLDivElement, { label: string }>(({ label }, ref) => (
  <div ref={ref} aria-hidden className="pointer-events-none absolute left-0 top-0 z-50 hidden opacity-0 transition-opacity duration-150 [@media(pointer:fine)]:block" style={{ willChange: 'transform' }}>
    <svg width="50" height="50" viewBox="0 0 24 24" className="drop-shadow-md">
      <path d="M4 2.5 L20 11 L12.6 12.9 L9 20.5 Z" fill="#0a0a0a" stroke="#fff" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
    <span className="absolute left-8 top-8 whitespace-nowrap rounded-full bg-neutral-950 px-3 py-1 text-md font-semibold text-white shadow-lg ring-2 ring-white">{label}</span>
  </div>
));
TourCursor.displayName = 'TourCursor';

export const InteractiveDemo: React.FC = () => {
  const [active, setActive] = useState(0);
  const { Scene } = TABS[active];
  const boxRef = useRef<HTMLDivElement>(null);
  const cursorRef = useRef<HTMLDivElement>(null);

  const move = (e: React.MouseEvent) => {
    const box = boxRef.current, c = cursorRef.current;
    if (!box || !c) return;
    const r = box.getBoundingClientRect();
    c.style.transform = `translate(${e.clientX - r.left - 4}px, ${e.clientY - r.top - 3}px)`;
    c.style.opacity = '1';
  };
  const leave = () => {
    if (cursorRef.current) cursorRef.current.style.opacity = '0';
  };

  return (
    <div
      ref={boxRef}
      onMouseMove={move}
      onMouseLeave={leave}
      className="relative mx-auto w-full rounded-3xl border border-neutral-200 bg-white p-3 shadow-2xl sm:p-4 [@media(pointer:fine)]:cursor-none [@media(pointer:fine)]:[&_*]:cursor-none"
    >
      <TourCursor ref={cursorRef} label={TABS[active].title} />
      <div role="tablist" aria-label="Demo Flowles" className="grid grid-cols-2 gap-1 sm:grid-cols-4">
        {TABS.map((t, i) => {
          const Icon = t.icon;
          const on = i === active;
          return (
            <button
              key={t.title}
              role="tab"
              aria-selected={on}
              onClick={() => setActive(i)}
              className={`relative flex flex-col items-center gap-1.5 rounded-2xl px-2 pb-3 pt-3 text-center transition-colors ${on ? 'bg-neutral-100' : 'hover:bg-neutral-50'}`}
            >
              <span className={`flex h-8 w-8 items-center justify-center rounded-xl transition-colors ${on ? 'bg-neutral-950 text-white' : 'bg-neutral-100 text-neutral-700'}`}>
                <Icon className="h-4 w-4" />
              </span>
              <span className={`text-xs font-semibold sm:text-sm ${on ? 'text-neutral-950' : 'text-neutral-600'}`}>{t.title}</span>
              <span className="hidden text-[11px] text-neutral-400 md:block">{t.sub}</span>
              <span className={`absolute bottom-0 left-1/2 h-0.5 -translate-x-1/2 rounded-full bg-neutral-950 transition-all duration-300 ${on ? 'w-16' : 'w-0'}`} />
            </button>
          );
        })}
      </div>
      <div className="mt-3">
        <Scene key={active} onNext={active < TABS.length - 1 ? () => setActive(active + 1) : undefined} />
      </div>
    </div>
  );
};
