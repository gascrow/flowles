'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import type { Application } from '@splinetool/runtime';

/** Aspect of the frame the scene was authored at in Spline (1920x1080). */
const SCENE_ASPECT = 16 / 9;
/** Time the look-at needs to ease back to the viewer before rendering can stop. */
const SETTLE_MS = 2000;
/** Box height (px) at which `zoom` equals the runtime zoom; at zoom 1 the robot is about half the box height. */
const ZOOM_REF_PX = 560;

/** Loaded on the client only: the runtime needs WebGL and is a few hundred KB. */
const Spline = dynamic(() => import('@splinetool/react-spline'), { ssr: false });

/**
 * The Spline robot used in the hero grid and the auth cards.
 *
 * Performance: the scene is authored with a fixed 1920x1080 frame, which the runtime would render at that
 * size (3840x2160 on a retina screen) for a box a few hundred pixels wide. Instead the canvas is resized to
 * just cover its box, so it draws about a sixth of the pixels. It renders only while the robot is moving:
 * when the cursor is in `area`, or while it turns back (then it stops, since the robot has no idle motion),
 * and never while the box is off-screen or the tab is hidden. Desktop only: phones and tablets skip the
 * download entirely.
 *
 * Interaction: while the cursor is inside `area` the scene listens to window events, so the robot follows
 * it even over text, and its canvas never blocks clicks. Outside `area` it turns back to face the viewer.
 *
 * Size and placement: `zoom` scales the robot relative to the box height (at 1 the robot is about half as
 * tall as the box); `anchorX` / `anchorY` place its centre inside the box as a fraction of width and
 * height (0.5 = middle, higher = further right / lower). Keep the whole robot inside the box: anchors at
 * the very edge cut it in half and make the canvas larger than needed.
 */
export const HeroRobot: React.FC<{
  area: React.RefObject<HTMLElement | null>;
  className?: string;
  zoom?: number;
  anchorX?: number;
  anchorY?: number;
}> = ({ area, className = '', zoom = 1, anchorX = 0.7, anchorY = 1 }) => {
  const [enabled, setEnabled] = useState(false);
  const [ready, setReady] = useState(false);
  const app = useRef<Application | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);

  // Whether the scene should be rendering right now.
  const play = useRef({ onScreen: true, inside: false, settling: true });
  const settleTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const sync = useCallback(() => {
    const a = app.current, p = play.current;
    if (!a) return;
    const want = p.onScreen && document.visibilityState === 'visible' && (p.inside || p.settling);
    if (want && a.isStopped) a.play();
    else if (!want && !a.isStopped) a.stop();
  }, []);
  /** Lets the robot finish turning back, then stops rendering. */
  const settle = useCallback(() => {
    play.current.settling = true;
    sync();
    clearTimeout(settleTimer.current);
    settleTimer.current = setTimeout(() => {
      play.current.settling = false;
      sync();
    }, SETTLE_MS);
  }, [sync]);

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px) and (pointer: fine)');
    const sync = () => setEnabled(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  /**
   * Sizes the canvas so that, centred on the anchor, it still covers the whole box (otherwise an anchor near
   * an edge leaves the canvas edge inside the box and the robot gets cut there), and keeps the robot's size
   * relative to the box height on every screen width.
   */
  const fit = useCallback(() => {
    const a = app.current, el = box.current, st = stage.current;
    if (!a || !el || !st) return;
    const w = el.clientWidth, h = el.clientHeight;
    if (!w || !h) return;
    const needW = 2 * Math.max(anchorX, 1 - anchorX) * w;
    const needH = 2 * Math.max(anchorY, 1 - anchorY) * h;
    const W = Math.ceil(Math.max(needW, needH * SCENE_ASPECT));
    const H = Math.ceil(W / SCENE_ASPECT);
    st.style.width = `${W}px`;
    st.style.height = `${H}px`;
    st.style.left = `${anchorX * w - W / 2}px`;
    st.style.top = `${anchorY * h - H / 2}px`;
    a.setSize(W, H);
    const canvas = st.querySelector('canvas');
    if (canvas) {
      canvas.style.width = `${W}px`;
      canvas.style.height = `${H}px`;
    }
    // The robot's on-screen size depends only on the runtime zoom (not on the canvas size), so scale it
    // with the box height to keep the same proportions on every screen width.
    a.setZoom((zoom * h) / ZOOM_REF_PX);
  }, [anchorX, anchorY, zoom]);

  /** Points the robot back at the viewer: a move over the scene's centre, then stop listening. */
  const rest = useCallback(() => {
    const a = app.current, st = stage.current;
    if (!a || !st) return;
    const r = st.getBoundingClientRect();
    a.setGlobalEvents(true);
    window.dispatchEvent(new PointerEvent('pointermove', { clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, bubbles: true }));
    a.setGlobalEvents(false);
  }, []);

  // Follow the cursor only while it is inside `area`.
  useEffect(() => {
    if (!ready) return;
    let inside = false;
    // Capture phase: runs before Spline's own pointermove listener on window, so the first move outside
    // the area is already ignored.
    const move = (e: PointerEvent) => {
      // Skip the synthetic move `rest` dispatches to re-centre the robot.
      if (!e.isTrusted) return;
      const el = area.current;
      if (!el || !app.current) return;
      const r = el.getBoundingClientRect();
      const now = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
      if (now !== inside) {
        inside = now;
        play.current.inside = now;
        if (now) {
          sync();
          app.current.setGlobalEvents(true);
        } else {
          rest();
          settle();
        }
      }
    };
    window.addEventListener('pointermove', move, { capture: true, passive: true });
    return () => window.removeEventListener('pointermove', move, { capture: true });
  }, [ready, area, rest, sync, settle]);

  // Keep the canvas fitted, and render only while the box is on screen and the tab is visible.
  useEffect(() => {
    const el = box.current;
    if (!el || !ready) return;
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    const io = new IntersectionObserver(([entry]) => {
      play.current.onScreen = entry.isIntersecting;
      sync();
    });
    io.observe(el);
    document.addEventListener('visibilitychange', sync);
    return () => {
      ro.disconnect();
      io.disconnect();
      document.removeEventListener('visibilitychange', sync);
      clearTimeout(settleTimer.current);
    };
  }, [ready, fit, sync]);

  if (!enabled) return null;
  return (
    <div ref={box} aria-hidden className={`pointer-events-none transition-opacity duration-700 ${ready ? 'opacity-100' : 'opacity-0'} ${className}`}>
      <div ref={stage} className="absolute left-0 top-0 h-px w-px">
        <Spline
          scene="/spline/robot.splinecode"
          htmlContentMode="none"
          // Keep rendering while visible so the look-at can ease all the way back after events stop.
          renderOnDemand={false}
          onLoad={(a: Application) => {
            app.current = a;
            fit();
            rest();
            settle();
            setReady(true);
          }}
          className="h-full w-full"
        />
      </div>
    </div>
  );
};
