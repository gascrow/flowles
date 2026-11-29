'use client';

import React, { useRef } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { InteractiveDemo } from './InteractiveDemo';
import { RotatingHighlight } from './Highlight';
import { HeroRobot } from './HeroRobot';
import { FocusCursor } from './FocusCursor';

export const HeroSection: React.FC = () => {
  const gridBox = useRef<HTMLDivElement>(null);
  return (
    <section className="relative pt-12 pb-20 md:pt-16 md:pb-28 overflow-hidden bg-transparent z-10 ">
      {/* Background Hero Grid SVG (Paling Belakang Section Hero) */}
      <div className="absolute top-5 sm:top-5 left-1/2 -translate-x-1/2 w-full max-w-7xl px-4 sm:px-6 lg:px-8 pointer-events-none select-none -z-10 flex justify-center">
        <div ref={gridBox} className="relative w-full">
          <Image
            src="/image/grid-hero.svg"
            alt="Hero Grid Background"
            width={1153}
            height={1000}
            className="h-auto w-full opacity-40"
            priority
          />
          {/* Spline robot on the right of the grid; it follows the cursor while it is inside the grid. */}
          <HeroRobot area={gridBox} zoom={1.2} anchorX={0.75} anchorY={1} className="absolute inset-y-px right-px w-[46%] overflow-hidden rounded-r-[50px]" />
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Hero Title & Subtitle Matching Figma Slice_0 */}
        <div className="text-center max-w-3xl mx-auto py-8 sm:py-12 lg:ml-6 lg:mr-auto lg:max-w-[57%] lg:text-left">
          <h1 className="text-4xl sm:text-5xl xl:text-6xl font-extrabold tracking-tight text-neutral-950 leading-[1.12]">
            Dari SOP menjadi<br />
            proses yang <RotatingHighlight words={['berjalan', 'valid', 'teruji', 'patuh', 'terpantau']} />.
          </h1>
          <p className="mt-5 text-base sm:text-lg text-neutral-600 max-w-xl mx-auto leading-relaxed lg:mx-0">
            Flowles mengubah SOP berbahasa Indonesia menjadi BPMN 2.0 yang teruji di engine, patuh pengendalian intern, dan terpantau setelah berjalan, siap untuk AlurKerja.
          </p>

          {/* Centered Pill Button: Coba */}
          <div className="mt-8 flex flex-wrap justify-center gap-3 lg:justify-start">
            <Link
              href="/demo"
              className="inline-flex items-center justify-center px-10 py-4 rounded-full text-sm font-semibold text-white bg-neutral-950 hover:bg-neutral-800 shadow-md hover:shadow-lg transition-all duration-150 hover:-translate-y-0.5 active:translate-y-0"
            >
              Coba Sekarang
            </Link>
            <a
              href="#demo"
              className="inline-flex items-center justify-center rounded-full border border-neutral-300 bg-white px-8 py-4 text-sm font-semibold text-neutral-900 transition-all duration-150 hover:-translate-y-0.5 hover:border-neutral-400"
            >
              Lihat cara kerja
            </a>
          </div>
        </div>

        <FocusCursor area={gridBox} />

        {/* 4-Tab Interactive Demo Container (Hero Showcase) */}
        <div id="demo" className="mt-10 sm:mt-14">
          <InteractiveDemo />
        </div>
      </div>
    </section>
  );
};
