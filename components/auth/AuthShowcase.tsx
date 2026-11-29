'use client';

import React, { useRef } from 'react';
import { GitBranch, ShieldCheck, Lock } from 'lucide-react';
import { HeroRobot } from '@/components/landing/HeroRobot';

/** Why Flowles, in three lines: what the robot card on the login and register pages explains. */
const BENEFITS = [
  { icon: GitBranch, title: 'Teruji di engine', text: 'Setiap jalur keputusan dijalankan di Camunda 7 sebelum dipakai.' },
  { icon: ShieldCheck, title: 'Patuh pengendalian intern', text: 'Pemisahan tugas dan batas waktu diperiksa otomatis.' },
  { icon: Lock, title: 'Aman di server sendiri', text: 'Data pribadi disamarkan, model AI bisa berjalan lokal.' },
];

/**
 * The right-hand card of the auth pages: the hero grid with the Spline robot (it follows the cursor inside
 * the card) and a short case for Flowles. Shown from the lg breakpoint, like the panel it replaces.
 */
export const AuthShowcase: React.FC = () => {
  const card = useRef<HTMLDivElement>(null);
  return (
    <div
      ref={card}
      className="relative flex h-[min(640px,86vh)] w-full max-w-[698px] flex-col overflow-hidden rounded-[30px] border border-neutral-200 bg-white shadow-2xl dark:border-neutral-800 dark:bg-neutral-900"
    >
      {/* Grid, fading out towards the copy */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 text-neutral-950 opacity-[0.07] dark:text-white dark:opacity-[0.09]"
        style={{
          backgroundImage: 'linear-gradient(to right, currentColor 1px, transparent 1px), linear-gradient(to bottom, currentColor 1px, transparent 1px)',
          backgroundSize: '72px 72px',
          backgroundPosition: '-1px -1px',
          maskImage: 'linear-gradient(to bottom, black 55%, transparent 95%)',
          WebkitMaskImage: 'linear-gradient(to bottom, black 55%, transparent 95%)',
        }}
      />

      <HeroRobot area={card} zoom={1.6} anchorX={0.5} anchorY={0.54} className="absolute inset-x-0 top-0 h-[50%] overflow-hidden" />

      <div className="relative mt-auto p-8 xl:p-10">
        <h2 className="text-2xl font-semibold leading-snug tracking-tight text-neutral-950 dark:text-white xl:text-3xl">
          Dari SOP menjadi proses yang{' '}
          <span className="whitespace-nowrap rounded-lg bg-neutral-950 px-2 text-white dark:bg-white dark:text-neutral-950">berjalan</span>
        </h2>
        <ul className="mt-6 grid gap-3">
          {BENEFITS.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex items-start gap-3 rounded-2xl border border-neutral-200 bg-white/80 p-3.5 backdrop-blur-sm dark:border-neutral-800 dark:bg-neutral-900/80">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-neutral-950 text-white dark:bg-white dark:text-neutral-950">
                <Icon className="h-4 w-4" />
              </span>
              <span>
                <span className="block text-sm font-semibold text-neutral-950 dark:text-white">{title}</span>
                <span className="block text-xs leading-relaxed text-neutral-500 dark:text-neutral-400">{text}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};
