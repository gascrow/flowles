'use client';

import React, { useEffect, useRef, useState } from 'react';
import Image from 'next/image';

interface CurvedFlowLineProps {
  pngSrc?: string;
}

export const CurvedFlowLine: React.FC<CurvedFlowLineProps> = ({
  pngSrc = '/image/person-flow.png',
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const pathRef = useRef<SVGPathElement>(null);
  const [sliderPos, setSliderPos] = useState<{
    x: number;
    y: number;
    angle: number;
    visible: boolean;
  }>({
    x: 0,
    y: 0,
    angle: 0,
    visible: false,
  });

  // SVG internal coordinate space: 1000 x 3200
  const SVG_WIDTH = 1000;
  const SVG_HEIGHT = 3200;

  // Smooth bezier curve weaving gracefully down the page
  const pathData = `
  M 8 343 C 907 374 61 538 360 606 S 1152 684 1165.888 832.6 C 1174.527 965.06 756.99 988.096 690 1017 C 470 1068 278 1412 598 1588 C 946 1793 1628 1754 1574 2053
  `;

  useEffect(() => {
    const updatePosition = () => {
      if (!pathRef.current || !containerRef.current) return;

      const container = containerRef.current;
      const rect = container.getBoundingClientRect();
      const containerHeight = container.offsetHeight;
      const containerWidth = container.offsetWidth;

      if (containerHeight === 0 || containerWidth === 0) return;

      // Calculate scroll progress relative to this container
      // As the user scrolls from top of container to bottom
      const windowHeight = window.innerHeight;
      const scrolled = window.scrollY;
      const maxScroll = Math.max(
        document.documentElement.scrollHeight - windowHeight,
        1
      );

      // Normalized progress (0 to 1)
      const progress = Math.min(Math.max(scrolled / maxScroll, 0), 1);

      const path = pathRef.current;
      const totalLength = path.getTotalLength();
      if (!totalLength) return;

      const currentLength = progress * totalLength;
      const point = path.getPointAtLength(currentLength);

      // Measure a tiny step forward to calculate the tangent angle for natural gliding tilt
      const nextLength = Math.min(currentLength + 3, totalLength);
      const nextPoint = path.getPointAtLength(nextLength);

      const dx = (nextPoint.x - point.x) * (containerWidth / SVG_WIDTH);
      const dy = (nextPoint.y - point.y) * (containerHeight / SVG_HEIGHT);
      const angle = (Math.atan2(dy, dx) * 180) / Math.PI;

      // Convert SVG coordinate space to rendered container pixel space
      const scaleX = containerWidth / SVG_WIDTH;
      const scaleY = containerHeight / SVG_HEIGHT;

      const renderX = point.x * scaleX;
      const renderY = point.y * scaleY;

      setSliderPos({
        x: renderX,
        y: renderY,
        angle: angle,
        visible: true,
      });
    };

    window.addEventListener('scroll', updatePosition, { passive: true });
    window.addEventListener('resize', updatePosition);
    // Initial call
    updatePosition();

    // Secondary call after render layout settles
    const timer = setTimeout(updatePosition, 100);

    return () => {
      window.removeEventListener('scroll', updatePosition);
      window.removeEventListener('resize', updatePosition);
      clearTimeout(timer);
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="absolute inset-0 w-full h-full pointer-events-none overflow-hidden z-20"
      aria-hidden="true"
    >
      {/* Curved Black Flow Line */}
      <svg
        viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
        preserveAspectRatio="none"
        className="w-full h-full absolute inset-0 opacity-80"
      >
        <defs>
          <linearGradient id="flowLineGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0a0a0a" stopOpacity="0.1" />
            <stop offset="10%" stopColor="#0a0a0a" stopOpacity="0.85" />
            <stop offset="90%" stopColor="#0a0a0a" stopOpacity="0.85" />
            <stop offset="100%" stopColor="#0a0a0a" stopOpacity="0.2" />
          </linearGradient>
          {/* Subtle glow filter */}
          <filter id="lineShadow" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="2" stdDeviation="3" floodColor="#000000" floodOpacity="0.12" />
          </filter>
        </defs>

        {/* Faint guide track */}
        <path
          d={pathData}
          fill="none"
          stroke="#000000"
          strokeWidth="6"
          strokeOpacity="0.05"
          strokeLinecap="round"
        />

        {/* Main Solid Black Curved Flow Line */}
        <path
          ref={pathRef}
          d={pathData}
          fill="none"
          stroke="url(#flowLineGrad)"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
          filter="url(#lineShadow)"
        />
      </svg>

      {/* Animated Gliding PNG on top of the black curve */}
      {sliderPos.visible && (
        <div
          className="absolute transition-transform duration-75 will-change-transform"
          style={{
            transform: `translate3d(${sliderPos.x}px, ${sliderPos.y}px, 0) translate(-50%, -50%) rotate(${sliderPos.angle}deg)`,
            left: 0,
            top: 0,
          }}
        >
          {/* Glider Container: Smooth hover/tilt effect and crisp shadow */}
          <div className="relative group">
            {/* Small glowing puck or indicator backing */}
            <div className="absolute -inset-1.5 bg-black/10 rounded-full blur-sm" />
            
            <div className="relative flex items-center justify-center p-2 rounded-2xl bg-white border border-neutral-200/90 shadow-xl backdrop-blur-md">
              <Image
                src={pngSrc}
                alt="Flow Animation Asset"
                width={42}
                height={42}
                className="w-8 h-8 sm:w-10 sm:h-10 object-contain drop-shadow-sm select-none pointer-events-none"
                priority
              />
              {/* Pulsing indicator pip on the glider */}
              <span className="absolute -top-1 -right-1 flex h-3 w-3">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-neutral-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-3 w-3 bg-neutral-900 border-2 border-white" />
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
