'use client';

import React, { useEffect, useRef, useState } from 'react';
import Image from 'next/image';

interface CurvedFlowRibbonProps {
  pngSrc?: string;
}

export const CurvedFlowRibbon: React.FC<CurvedFlowRibbonProps> = ({
  pngSrc = '/image/person-flow.png',
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const pathRef = useRef<SVGPathElement>(null);
  const [sliderPos, setSliderPos] = useState<{
    x: number;
    y: number;
    facingLeft: boolean;
    visible: boolean;
  }>({
    x: 0,
    y: 0,
    facingLeft: false,
    visible: false,
  });

  const SVG_WIDTH = 1200;
  const SVG_HEIGHT = 4200;

  // Exact winding flow path matching the Figma screenshot:
  // Starts top left, sweeps around hero demo, curves out to the right side,
  // weaves back to the left through feature rows, down to the team section
  const ribbonCenterPath = `
 m-43 269c493 52-177 298 325 340s853 63 888 225c7 100-35 115-402 165-225 32-412 242-157 438 256 194 1030 166 911 356-243 410 94 500-758 123C2756 1978 2792 2100 796 2569 2873 3053 1196 2348 71 3026
  `;

  useEffect(() => {
    const updatePosition = () => {
      if (!pathRef.current || !containerRef.current) return;

      const container = containerRef.current;
      const containerHeight = container.offsetHeight;
      const containerWidth = container.offsetWidth;

      if (containerHeight === 0 || containerWidth === 0) return;

      const windowHeight = window.innerHeight;
      const scrolled = window.scrollY;
      const maxScroll = Math.max(
        document.documentElement.scrollHeight - windowHeight,
        1
      );

      const progress = Math.min(Math.max(scrolled / maxScroll, 0), 1);

      const path = pathRef.current;
      const totalLength = path.getTotalLength();
      if (!totalLength) return;

      const currentLength = progress * totalLength;
      const point = path.getPointAtLength(currentLength);

      const nextLength = Math.min(currentLength + 4, totalLength);
      const nextPoint = path.getPointAtLength(nextLength);

      const dx = (nextPoint.x - point.x) * (containerWidth / SVG_WIDTH);

      let newFacingLeft: boolean | undefined = undefined;
      if (dx < -0.15) {
        newFacingLeft = true;
      } else if (dx > 0.15) {
        newFacingLeft = false;
      }

      const scaleX = containerWidth / SVG_WIDTH;
      const scaleY = containerHeight / SVG_HEIGHT;

      setSliderPos((prev) => ({
        x: point.x * scaleX,
        y: point.y * scaleY,
        facingLeft: newFacingLeft !== undefined ? newFacingLeft : prev.facingLeft,
        visible: true,
      }));
    };

    window.addEventListener('scroll', updatePosition, { passive: true });
    window.addEventListener('resize', updatePosition);
    updatePosition();

    const t1 = setTimeout(updatePosition, 100);
    const t2 = setTimeout(updatePosition, 500);

    return () => {
      window.removeEventListener('scroll', updatePosition);
      window.removeEventListener('resize', updatePosition);
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="absolute inset-0 w-full h-full pointer-events-none overflow-hidden z-0"
      aria-hidden="true"
    >
      <svg
        viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
        preserveAspectRatio="none"
        className="w-full h-full absolute inset-0"
      >
        {/* Thick black flowing ribbon matching Figma design */}
        <path
          d={ribbonCenterPath}
          fill="none"
          stroke="#000000"
          strokeWidth="74"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="opacity-95"
        />

        {/* Inner track highlight for depth */}
        <path
          d={ribbonCenterPath}
          fill="none"
          stroke="#262626"
          strokeWidth="24"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="opacity-60"
        />

        {/* Center fine guide line for calculating point */}
        <path
          ref={pathRef}
          d={ribbonCenterPath}
          fill="none"
          stroke="#ffffff"
          strokeWidth="2"
          strokeDasharray="8 12"
          strokeOpacity="0.4"
        />
      </svg>

      {/* Animated Gliding Mascot (person-flow.png) */}
      {sliderPos.visible && (
        <div
          className="absolute z-20 will-change-transform pointer-events-none select-none"
          style={{
            transform: `translate3d(${sliderPos.x}px, ${sliderPos.y}px, 0) translate(-50%, -75%)`,
            left: 0,
            top: 0,
          }}
        >
          {/* Mulus flip horizontal saja sesuai hadapnya, badan tetap tegak tanpa flip vertikal */}
          <div
            className="transition-transform duration-300 ease-out will-change-transform flex items-center justify-center"
            style={{
              transform: `scaleX(${sliderPos.facingLeft ? -1 : 1})`,
            }}
          >
            <Image
              src={pngSrc}
              alt="Person Flow Mascot"
              width={200}
              height={200}
              className="w-30 h-30 sm:w-40 sm:h-40 object-contain drop-shadow-2xl select-none pointer-events-none"
              priority
            />
          </div>
        </div>
      )}
    </div>
  );
};
