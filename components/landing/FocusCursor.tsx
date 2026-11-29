'use client';

import React, { useEffect, useRef, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';

/**
 * A camera-style focus cursor (corner brackets around a dot) that replaces the pointer while it is inside
 * `area`. It tightens over links and buttons so they still read as clickable. Fine pointers only.
 */
export const FocusCursor: React.FC<{ area: React.RefObject<HTMLElement | null> }> = ({ area }) => {
  const ref = useRef<HTMLDivElement>(null);
  // Rendered into <body>: page sections sit inside transformed wrappers, which would offset `fixed`.
  const host = useSyncExternalStore(
    () => () => {},
    () => document.body,
    () => null,
  );

  useEffect(() => {
    const el = area.current, c = ref.current;
    if (!el || !c || !window.matchMedia('(pointer: fine)').matches) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let x = 0, y = 0, cx = 0, cy = 0, raf = 0, inside = false;

    const tick = () => {
      // Ease towards the pointer for a soft "lens" feel.
      cx += (x - cx) * (reduced ? 1 : 0.28);
      cy += (y - cy) * (reduced ? 1 : 0.28);
      c.style.transform = `translate(${cx}px, ${cy}px)`;
      raf = Math.abs(x - cx) + Math.abs(y - cy) > 0.3 ? requestAnimationFrame(tick) : 0;
    };
    const move = (e: MouseEvent) => {
      const r = el.getBoundingClientRect();
      const now = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
      x = e.clientX;
      y = e.clientY;
      if (now !== inside) {
        inside = now;
        if (now) {
          cx = x;
          cy = y;
        }
        c.style.opacity = now ? '1' : '0';
        document.documentElement.classList.toggle('focus-cursor', now);
      }
      const hot = e.target instanceof Element && e.target.closest('a,button,[role="button"]');
      c.dataset.hot = hot ? '1' : '0';
      if (!raf) raf = requestAnimationFrame(tick);
    };
    const leave = () => {
      inside = false;
      c.style.opacity = '0';
      document.documentElement.classList.remove('focus-cursor');
    };
    window.addEventListener('mousemove', move, { passive: true });
    document.addEventListener('mouseleave', leave);
    return () => {
      window.removeEventListener('mousemove', move);
      document.removeEventListener('mouseleave', leave);
      document.documentElement.classList.remove('focus-cursor');
      if (raf) cancelAnimationFrame(raf);
    };
  }, [area, host]);

  if (!host) return null;
  return createPortal(
    <div ref={ref} aria-hidden data-hot="0" className="focus-lens pointer-events-none fixed left-0 top-0 z-[60] opacity-0 transition-opacity duration-200">
      <div className="focus-lens-box relative -translate-x-1/2 -translate-y-1/2">
        <span className="absolute left-0 top-0 h-3 w-3 border-l-2 border-t-2 border-neutral-950" />
        <span className="absolute right-0 top-0 h-3 w-3 border-r-2 border-t-2 border-neutral-950" />
        <span className="absolute bottom-0 left-0 h-3 w-3 border-b-2 border-l-2 border-neutral-950" />
        <span className="absolute bottom-0 right-0 h-3 w-3 border-b-2 border-r-2 border-neutral-950" />
        <span className="absolute left-1/2 top-1/2 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-neutral-950" />
      </div>
    </div>,
    host,
  );
};
