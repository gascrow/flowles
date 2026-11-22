'use client';

import React, { useCallback, useEffect, useId, useRef } from 'react';

/**
 * Logo Flowles Animasi:
 * - Urutan menulis: f → l → o → w → l → e → s
 * - Kotak pop bounce
 * - Kilau halus (shine) mengalir terus-menerus
 * - Klik untuk putar ulang animasi (replay on click)
 * - Mode Terang (Light Mode): Kotak hitam (#0a0a0a), huruf 'f' putih (#ffffff), teks hitam (#0a0a0a).
 * - Mode Gelap (Dark Mode): Kotak putih (#ffffff), huruf 'f' hitam (#0a0a0a), teks putih (#ffffff).
 */

const P = {
  f1: 'M91.5005 11.6539C91.5005 11.6539 72.7065 8.98341 59.9237 25.8878C44.9095 45.7428 49.1292 81.7129 40.3358 94.9336C31.5425 108.154 12.5005 102.131 12.5005 102.131',
  f2: 'M11.5005 56.6383C30.4631 55.2989 76.4577 58.3909 95.5005 56.6383',
  l1a: 'M95.5005 56.6383C96.6571 47.7185 106.387 30.918 112.5 34.4999C118.614 38.0818 117.048 54.6551 95.5005 56.6383',
  l1b: 'M95.5005 56.6383C94.4176 64.9897 87.2823 84.2437 95.5005 96.4999C106.232 112.504 132 102.5 144 65.4999',
  w1: 'M171 33.0063C171 33.0063 218.479 24.0686 227.99 44.8675C236.13 62.671 215.517 81.2704 227.99 97.0487C242.794 115.777 259.664 93.8102 268.994 70.475',
  w2: 'M268.994 70.475C268.994 63.0168 255.483 31.9747 271.839 31.9747C279.138 31.9746 276.514 51.6692 268.994 70.475',
  w3: 'M268.994 70.475C268.994 97.0487 295.125 148.67 319.5 35.0064',
  w4: 'M319.5 34.4999C338.463 33.1605 325.458 58.3909 344.5 56.6383',
  l2a: 'M344.5 56.6383C345.657 47.7185 355.387 30.918 361.5 34.4999C367.614 38.0818 366.048 54.6551 344.5 56.6383',
  l2b: 'M344.5 56.6383C343.418 64.9897 336.282 84.2437 344.5 96.4999C355.232 112.504 381 102.5 393 65.4999',
  oFill:
    'M192.591 27.053C211.085 39.3539 216.844 67.5823 205.452 90.1032C194.061 112.624 169.833 120.909 151.339 108.608C132.844 96.3073 127.086 68.0788 138.478 45.5579C149.869 23.0369 174.096 14.7521 192.591 27.053ZM179.573 52.8356C173.486 48.7871 165.158 51.6415 160.597 60.6597C156.035 69.6778 157.272 80.2702 163.359 84.3188C169.446 88.3673 178.078 84.3385 182.639 75.3203C187.201 66.3022 185.66 56.8842 179.573 52.8356Z',
  eFill:
    'M413.611 95.7511C440.336 95.7511 494.773 42.1738 502.171 45.1299C509.569 48.086 444.529 104.47 415.183 108.148C394.482 110.743 374.249 93.561 379.278 69.1388C383.978 46.2043 399.063 25.5013 420.379 25.5013C440.165 25.5013 442.526 39.014 437.716 62.6924C432.906 86.3707 397.533 67.2793 397.533 67.2793C393.27 92.0733 398.976 95.7511 413.611 95.7511ZM420.379 42.5472C411.068 35.8333 402.78 41.4934 398.407 62.6924C398.407 62.6924 426.419 70.9107 427.248 58.0435C427.683 51.2882 425.419 46.1813 420.379 42.5472Z',
  sFill:
    'M471.471 40.3777C468.41 55.874 508.419 65.3382 503.172 91C500.767 102.653 480 108.148 468 111C466.414 111.377 465.327 111.552 464.443 111.463C460.011 111.017 463.117 102.188 467.31 100.683C477.907 96.8794 490.671 90.1065 491.5 86C495.108 68.3962 451.139 69.1388 455.621 46.8242C458.025 35.4189 469.394 25.5013 483.933 25.5013C492.568 25.5013 496.126 25.2891 500.548 30.3361C503.871 34.1283 503.635 41.8352 503.348 45.196C503.273 46.0806 502.434 46.6613 501.567 46.4698C500.006 46.1251 499.391 42.5141 499.366 40.9159C499.298 36.3505 492.36 30.0882 485.463 30.0882C476.609 30.0882 472.455 36.0388 471.471 40.3777Z',
  oReveal: 'M145 68A27 37 0 1 0 199 68A27 37 0 1 0 145 68A27 37 0 0 0 172 31',
  eReveal: 'M397 66C410 69 428 66 434 56C438 44 436 33 420 31C402 30 390 48 388.5 66C386 90 398 103 415 102C445 100 485 70 503 43',
  sReveal: 'M500 42C498 33 488 31 483 31C470 31 462 40 462 48C462 66 495 66 497.5 84C497 98 478 102 466 106',
  ic1: 'M120 48.1272C120 48.1272 103.823 45.9211 92.82 59.8856C79.8963 76.2875 83.5285 106.002 75.9595 116.923C68.3906 127.845 52 122.869 52 122.869',
  ic2: 'M53 83C128 83 122.945 76.3739 125 125.5',
};

const STROKES_A = [P.f1, P.f2, P.l1a, P.l1b];
const STROKES_B = [P.w1, P.w2, P.w3, P.w4, P.l2a, P.l2b];
const ALL_STROKES = [...STROKES_A, ...STROKES_B];
const SHINE_PATH = [...ALL_STROKES, P.eReveal, P.sReveal].join(' ');

const CSS = `
.flowles-logo {
  --logo-ink: #0a0a0a;
  --logo-sq: #0a0a0a;
  --logo-ic: #ffffff;
  --logo-shine: #9a9a9a;
  display: block;
}
html.dark .flowles-logo,
.dark .flowles-logo {
  --logo-ink: #ffffff;
  --logo-sq: #ffffff;
  --logo-ic: #0a0a0a;
  --logo-shine: #a3a3a3;
}
.flowles-logo .st {
  fill: none;
  stroke: var(--ink, var(--logo-ink));
  stroke-width: 23;
  stroke-linecap: round;
  stroke-linejoin: round;
  transition: stroke 0.2s ease;
}
.flowles-logo .fl0 {
  fill: var(--ink, var(--logo-ink));
  transition: fill 0.2s ease;
}
.flowles-logo .fl {
  fill: var(--ink, var(--logo-ink));
  stroke: var(--ink, var(--logo-ink));
  stroke-width: 10;
  stroke-linecap: round;
  stroke-linejoin: round;
  transition: fill 0.2s ease, stroke 0.2s ease;
}
.flowles-logo .rv {
  fill: none;
  stroke: #fff;
  stroke-width: 42;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.flowles-logo .wst {
  fill: none;
  stroke: #fff;
  stroke-width: 23;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.flowles-logo .wfl0 { fill: #fff; }
.flowles-logo .wfl { fill: #fff; stroke: #fff; stroke-width: 10; }
.flowles-logo .sq {
  fill: var(--sq, var(--logo-sq));
  transform-box: fill-box;
  transform-origin: center;
  transition: fill 0.2s ease;
}
.flowles-logo .ic {
  fill: none;
  stroke: var(--ic, var(--logo-ic));
  stroke-width: 21;
  stroke-linecap: round;
  stroke-linejoin: round;
  transition: stroke 0.2s ease;
}
.flowles-logo .shine {
  fill: none;
  stroke: var(--shine, var(--logo-shine));
  stroke-width: 8;
  stroke-linecap: round;
  stroke-linejoin: round;
  stroke-dasharray: 55 945;
  opacity: 0;
  pointer-events: none;
}
`;

interface FlowlesLogoProps {
  className?: string;
  variant?: 'black' | 'white' | 'auto';
  ink?: string;
  shine?: string;
  sq?: string;
  ic?: string;
  replayOnClick?: boolean;
}

export const FlowlesLogo: React.FC<FlowlesLogoProps> = ({
  className = 'h-8 w-auto',
  variant = 'auto',
  ink,
  shine,
  sq,
  ic,
  replayOnClick = true,
}) => {
  const svgRef = useRef<SVGSVGElement>(null);
  const shineRef = useRef<SVGPathElement>(null);
  const sqRef = useRef<SVGRectElement>(null);

  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const id = (name: string) => `flw-${name}-${uid}`;

  // Tentukan warna berdasarkan variant jika diberikan
  let resolvedInk = ink;
  let resolvedSq = sq;
  let resolvedIc = ic;
  let resolvedShine = shine;

  if (variant === 'black') {
    resolvedInk = ink ?? '#0a0a0a';
    resolvedSq = sq ?? '#0a0a0a';
    resolvedIc = ic ?? '#ffffff';
    resolvedShine = shine ?? '#737373';
  } else if (variant === 'white') {
    resolvedInk = ink ?? '#ffffff';
    resolvedSq = sq ?? '#ffffff';
    resolvedIc = ic ?? '#0a0a0a';
    resolvedShine = shine ?? '#d4d4d4';
  }

  const play = useCallback(() => {
    const L = svgRef.current;
    const sh = shineRef.current;
    const sqEl = sqRef.current;
    if (!L) return;

    // Batalkan animasi aktif pada SVG ini
    L.getAnimations({ subtree: true }).forEach((a) => a.cancel());

    const all = Array.from(L.querySelectorAll<SVGPathElement>('.seg'));
    const st = all.filter((e) => e.classList.contains('st'));
    const rv = all.filter((e) => e.classList.contains('rv'));
    const icPaths = all.filter((e) => e.classList.contains('ic'));
    const order = [...icPaths, ...st.slice(0, 4), rv[0], ...st.slice(4), rv[1], rv[2]].filter(Boolean);

    const reduce = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) {
      order.forEach((p) => {
        p.style.strokeDasharray = 'none';
        p.style.strokeDashoffset = '0';
      });
      return;
    }

    // 1. Animasi muncul kotak icon (pop bounce)
    if (sqEl) {
      sqEl.animate(
        [
          { opacity: 0, transform: 'scale(0.82)' },
          { opacity: 1, transform: 'scale(1)' },
        ],
        {
          duration: 450,
          fill: 'both',
          easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
        }
      );
    }

    // 2. Animasi tulisan tangan mengalir (f → l → o → w → l → e → s)
    let t = 300;
    const V = 330;

    order.forEach((e) => {
      let n = 200;
      try {
        n = e.getTotalLength() || 200;
      } catch (_) {}

      e.style.strokeDasharray = `${n} ${n + 2}`;
      e.style.strokeDashoffset = `${n}`;

      const d = (n / V) * 1000;
      const anim = e.animate(
        [
          { strokeDashoffset: `${n}` },
          { strokeDashoffset: '0' },
        ],
        {
          duration: d,
          delay: t,
          fill: 'both',
          easing: 'ease-in-out',
        }
      );

      // Kunci stroke di posisi terlihat permanen setelah selesai
      anim.onfinish = () => {
        e.style.strokeDashoffset = '0';
      };

      t += d * 0.92;
    });

    // 3. Kilau mengalir terus menerus di sepanjang garis
    if (sh) {
      sh.animate(
        [{ opacity: 0 }, { opacity: 1 }],
        { duration: 600, delay: t, fill: 'both' }
      );
      sh.animate(
        [
          { strokeDashoffset: '0' },
          { strokeDashoffset: '-1000' },
        ],
        {
          duration: 4500,
          delay: t,
          iterations: Infinity,
          easing: 'linear',
        }
      );
    }
  }, []);

  useEffect(() => {
    play();
  }, [play]);

  const maskProps = { maskUnits: 'userSpaceOnUse' as const, x: 0, y: 0, width: 509, height: 131 };

  const dynamicStyle: Record<string, string | undefined> = {
    cursor: replayOnClick ? 'pointer' : undefined,
  };
  if (resolvedInk) dynamicStyle['--ink'] = resolvedInk;
  if (resolvedShine) dynamicStyle['--shine'] = resolvedShine;
  if (resolvedSq) dynamicStyle['--sq'] = resolvedSq;
  if (resolvedIc) dynamicStyle['--ic'] = resolvedIc;

  return (
    <>
      <style>{CSS}</style>
      <svg
        ref={svgRef}
        className={`flowles-logo shrink-0 ${className}`}
        viewBox="0 0 698 175"
        role="img"
        aria-label="Flowles"
        style={dynamicStyle as React.CSSProperties}
        onClick={replayOnClick ? play : undefined}
      >
        {replayOnClick && <title>Klik untuk putar ulang animasi</title>}
        <defs>
          <mask id={id('mo')} {...maskProps}>
            <g transform="rotate(27 172 68)">
              <path className="seg rv" d={P.oReveal} />
            </g>
          </mask>
          <mask id={id('me')} {...maskProps}>
            <path className="seg rv" d={P.eReveal} />
          </mask>
          <mask id={id('ms')} {...maskProps}>
            <path className="seg rv" d={P.sReveal} />
          </mask>
          <mask id={id('ink')} {...maskProps}>
            {ALL_STROKES.map((d, i) => (
              <path key={i} className="wst" d={d} />
            ))}
            <path className="wfl0" d={P.oFill} />
            <path className="wfl" d={P.eFill} />
            <path className="wfl" d={P.sFill} />
          </mask>
        </defs>

        {/* Ikon kotak logo:
            - Light: Kotak hitam, f putih
            - Dark: Kotak putih, f hitam */}
        <g id="icon">
          <rect ref={sqRef} className="sq" width={175} height={175} rx={42} />
          <path className="seg ic" d={P.ic1} />
          <path className="seg ic" d={P.ic2} />
        </g>

        {/* Wordmark tulisan tangan "flowles":
            - Light: Hitam
            - Dark: Putih */}
        <g transform="translate(188.5 29.2196)">
          {STROKES_A.map((d, i) => (
            <path key={`a${i}`} className="seg st" d={d} />
          ))}
          <g mask={`url(#${id('mo')})`}>
            <path className="fl0" d={P.oFill} />
          </g>
          {STROKES_B.map((d, i) => (
            <path key={`b${i}`} className="seg st" d={d} />
          ))}
          <g mask={`url(#${id('me')})`}>
            <path className="fl" d={P.eFill} />
          </g>
          <g mask={`url(#${id('ms')})`}>
            <path className="fl" d={P.sFill} />
          </g>
          <g mask={`url(#${id('ink')})`}>
            <path ref={shineRef} className="shine" d={SHINE_PATH} pathLength={1000} />
          </g>
        </g>
      </svg>
    </>
  );
};

/**
 * Logo utama (statis, tanpa animasi): kotak rounded berisi huruf "f".
 * - Light: kotak hitam, f putih
 * - Dark: kotak putih, f hitam
 */
export const FlowlesMark: React.FC<{ className?: string }> = ({ className = 'w-6 h-6' }) => (
  <svg viewBox="0 0 175 175" role="img" aria-label="Flowles" className={`shrink-0 ${className}`}>
    <rect width={175} height={175} rx={42} className="fill-neutral-900 dark:fill-white" />
    <g
      fill="none"
      strokeWidth={21}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="stroke-white dark:stroke-neutral-900"
    >
      <path d={P.ic1} />
      <path d={P.ic2} />
    </g>
  </svg>
);

export default FlowlesLogo;
