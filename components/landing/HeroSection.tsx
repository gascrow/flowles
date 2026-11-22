'use client';

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { InteractiveDemo } from './InteractiveDemo';

export const HeroSection: React.FC = () => {
  return (
    <section className="relative pt-12 pb-20 md:pt-16 md:pb-28 overflow-hidden bg-transparent z-10 ">
      {/* Background Hero Grid SVG (Paling Belakang Section Hero) */}
      <div className="absolute top-5 sm:top-5 left-1/2 -translate-x-1/2 w-full max-w-[1800px] px-4 pointer-events-none select-none -z-10 flex justify-center opacity-40">
        <Image
          src="/image/grid-hero.svg"
          alt="Hero Grid Background"
          width={1153}
          height={424}
          className="w-full h-auto max-h-[440px] object-contain"
          priority
        />
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Hero Title & Subtitle Matching Figma Slice_0 */}
        <div className="text-center max-w-3xl mx-auto py-8 sm:py-12">
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-neutral-950 leading-[1.12]">
            Ubah SOP Jadi diagram<br />
            BPMN 2.0 dengan Flowles.
          </h1>
          <p className="mt-5 text-base sm:text-lg text-neutral-600 max-w-xl mx-auto leading-relaxed">
            Platform AI pintar yang mengubah teks SOP menjadi diagram visual BPMN 2.0 interaktif dan siap pakai.
          </p>

          {/* Centered Pill Button: Coba */}
          <div className="mt-8 flex justify-center">
            <Link
              href="/demo"
              className="inline-flex items-center justify-center px-10 py-4 rounded-full text-sm font-semibold text-white bg-neutral-950 hover:bg-neutral-800 shadow-md hover:shadow-lg transition-all duration-150 hover:-translate-y-0.5 active:translate-y-0"
            >
              Coba Sekarang
            </Link>
          </div>
        </div>

        {/* 4-Tab Interactive Demo Container (Hero Showcase) */}
        <div id="demo" className="mt-10 sm:mt-14">
          <InteractiveDemo />
        </div>
      </div>
    </section>
  );
};
