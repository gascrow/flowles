'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { WorkspaceMock } from './demo/WorkspaceMock';

/**
 * Pre-footer CTA: a built-in rendition of User Tools that grows from a tilted, smaller card to full size
 * as it scrolls into view (scroll-driven, no autoplay). Only its top half shows: the bottom edge sits flush
 * on the footer, as if the window continues behind it. Reduced motion shows it at full size.
 */
export const CtaSection: React.FC = () => {
  const frame = useRef<HTMLDivElement>(null);
  const [p, setP] = useState(1);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let raf = 0;
    const update = () => {
      raf = 0;
      const el = frame.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight;
      // 0 when the image's top enters at the bottom of the screen, 1 when its centre reaches the middle.
      const progress = (vh - r.top) / (vh * 0.5 + r.height * 0.5);
      setP(Math.max(0, Math.min(1, progress)));
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  const scale = 0.78 + 0.22 * p;
  const tilt = (1 - p) * 18;

  return (
    <section className="relative z-10 overflow-hidden bg-white pt-24 sm:pt-32">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-4xl text-center">
          <h2 className="text-3xl font-extrabold leading-tight tracking-tight text-neutral-950 sm:text-4xl lg:text-5xl">Bawa SOP Anda menjadi proses yang berjalan.</h2>
          <p className="mx-auto mt-4 max-w-xl text-base text-neutral-600 sm:text-lg">Mulai dari satu SOP. Lihat diagramnya, uji di engine, dan periksa kepatuhannya dalam satu sesi.</p>
          <div className="mt-8 flex justify-center">
            <Link
              href="/demo"
              className="inline-flex items-center gap-2 rounded-full bg-neutral-950 px-8 py-3.5 text-base font-semibold text-white shadow-lg transition-all hover:-translate-y-0.5 hover:bg-neutral-800 hover:shadow-xl active:translate-y-0"
            >
              Coba <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>

        <div className="mt-14 sm:mt-20" style={{ perspective: '1600px' }}>
          <div
            ref={frame}
            className="mx-auto h-[260px] overflow-hidden rounded-t-2xl rounded-b-none border border-b-0 border-neutral-200 bg-white shadow-[0_-12px_50px_-12px_rgba(0,0,0,0.25)] sm:h-[340px] sm:rounded-t-3xl lg:h-[380px]"
            style={{
              transform: `rotateX(${tilt}deg) scale(${scale})`,
              transformOrigin: 'center bottom',
              transition: 'transform 80ms linear',
              willChange: 'transform',
            }}
          >
            <div aria-label="Tampilan User Tools Flowles: naskah SOP, diagram BPMN, dan asisten Flowles AI" role="img">
              <WorkspaceMock />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
