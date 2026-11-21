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
  const mainRibbonRef = useRef<SVGPathElement>(null);
  const innerTrackRef = useRef<SVGPathElement>(null);
  const dashGuideRef = useRef<SVGPathElement>(null);

  const [isSupportedViewport, setIsSupportedViewport] = useState<boolean>(false);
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
  const SVG_HEIGHT = 4500;

  // Kurva bezier berkesinambungan penuh dari Hero (Y:320) meliuk lembut sepanjang halaman hingga mendekati Footer (Y:4500)
  const ribbonCenterPath = `
   M 8 343 C 907 374 61 538 360 606 S 1152 684 1165.888 832.6 C 1174.527 965.06 756.99 988.096 690 1017 C 470 1068 278 1412 598 1588 C 946 1793 1628 1754 1574 2053
  `;

  // Hilangkan curvedflow jika layar kurang dari 1024 x 934
  useEffect(() => {
    const checkViewport = () => {
      const eligible = window.innerWidth >= 1024 && window.innerHeight >= 934;
      setIsSupportedViewport(eligible);
    };

    checkViewport();
    window.addEventListener('resize', checkViewport);
    return () => window.removeEventListener('resize', checkViewport);
  }, []);

  useEffect(() => {
    if (!isSupportedViewport) return;

    const updatePosition = () => {
      if (!pathRef.current || !containerRef.current) return;

      const container = containerRef.current;
      const containerHeight = container.offsetHeight;
      const containerWidth = container.offsetWidth;

      if (containerHeight === 0 || containerWidth === 0) return;

      const windowHeight = window.innerHeight;
      const scrolled = window.scrollY;

      const path = pathRef.current;
      const totalLength = path.getTotalLength();
      if (!totalLength) return;

      const scaleX = containerWidth / SVG_WIDTH;
      const scaleY = containerHeight / SVG_HEIGHT;

      // Posisi target Y di tengah layar kaca viewport pengguna
      const targetDocY = scrolled + windowHeight * 0.5;
      const targetSvgY = targetDocY / scaleY;

      // Awal kurva berada di Y = 320.
      // Saat pertama kali dimuat di atas (scroll = 0 dan targetSvgY <= 320), kurva belum muncul sama sekali.
      let currentLength = 0;

      if (targetSvgY > 320) {
        // Binary search presisi tinggi untuk menemukan titik kurva yang Y-nya persis di tengah layar viewport
        let low = 0;
        let high = totalLength;
        for (let i = 0; i < 14; i++) {
          const mid = (low + high) / 2;
          const pt = path.getPointAtLength(mid);
          if (pt.y < targetSvgY) {
            low = mid;
          } else {
            high = mid;
          }
        }
        currentLength = Math.min((low + high) / 2, totalLength);
      }

      // Dynamic path drawing: garis hanya terbuat secara otomatis seiring dengan scroll
      const remainingDashOffset = Math.max(0, totalLength - currentLength);

      if (mainRibbonRef.current) {
        mainRibbonRef.current.style.strokeDasharray = `${totalLength} ${totalLength}`;
        mainRibbonRef.current.style.strokeDashoffset = `${remainingDashOffset}`;
      }
      if (innerTrackRef.current) {
        innerTrackRef.current.style.strokeDasharray = `${totalLength} ${totalLength}`;
        innerTrackRef.current.style.strokeDashoffset = `${remainingDashOffset}`;
      }
      if (dashGuideRef.current) {
        dashGuideRef.current.style.strokeDasharray = `${totalLength} ${totalLength}`;
        dashGuideRef.current.style.strokeDashoffset = `${remainingDashOffset}`;
      }

      // Update posisi maskot person-flow: selalu pas di tengah layar dan di ujung garis yang terbuat
      if (currentLength > 10) {
        const point = path.getPointAtLength(currentLength);
        const nextLength = Math.min(currentLength + 6, totalLength);
        const nextPoint = path.getPointAtLength(nextLength);

        const dx = (nextPoint.x - point.x) * scaleX;

        let newFacingLeft: boolean | undefined = undefined;
        if (dx < -0.15) {
          newFacingLeft = true;
        } else if (dx > 0.15) {
          newFacingLeft = false;
        }

        setSliderPos((prev) => ({
          x: point.x * scaleX,
          y: point.y * scaleY, // selalu tepat di tengah layar saat discroll
          facingLeft: newFacingLeft !== undefined ? newFacingLeft : prev.facingLeft,
          visible: true,
        }));
      } else {
        setSliderPos((prev) => ({
          ...prev,
          visible: false,
        }));
      }
    };

    window.addEventListener('scroll', updatePosition, { passive: true });
    window.addEventListener('resize', updatePosition);
    updatePosition();

    const t1 = setTimeout(updatePosition, 100);
    const t2 = setTimeout(updatePosition, 400);

    return () => {
      window.removeEventListener('scroll', updatePosition);
      window.removeEventListener('resize', updatePosition);
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [isSupportedViewport]);

  // Jika dimensi kurang dari 1024x934, hilangkan/jangan render curvedflow
  if (!isSupportedViewport) {
    return null;
  }

  return (
    <>
      <style>{`
        @media (max-width: 1023px), (max-height: 933px) {
          .curved-flow-ribbon-container {
            display: none !important;
          }
        }
      `}</style>
      <div
        ref={containerRef}
        className="curved-flow-ribbon-container absolute inset-0 w-full h-full pointer-events-none overflow-hidden z-0"
        aria-hidden="true"
      >
        <svg
          viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
          preserveAspectRatio="none"
          className="w-full h-full absolute inset-0"
        >
          {/* Path acuan tersembunyi untuk kalkulasi getPointAtLength */}
          <path
            ref={pathRef}
            d={ribbonCenterPath}
            fill="none"
            stroke="none"
          />

          {/* 1. Pita Hitam Utama Tebal (Dynamic Scroll-Drawn) */}
          <path
            ref={mainRibbonRef}
            d={ribbonCenterPath}
            fill="none"
            stroke="#000000"
            strokeWidth="74"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="opacity-95 will-change-[stroke-dashoffset]"
          />

          {/* 2. Track Highlight Dalam untuk Kedalaman Dimensi (Dynamic Scroll-Drawn) */}
          <path
            ref={innerTrackRef}
            d={ribbonCenterPath}
            fill="none"
            stroke="#262626"
            strokeWidth="24"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="opacity-60 will-change-[stroke-dashoffset]"
          />

          {/* 3. Garis Penuntun Tengah Berkilau (Dynamic Scroll-Drawn) */}
          <path
            ref={dashGuideRef}
            d={ribbonCenterPath}
            fill="none"
            stroke="#ffffff"
            strokeWidth="2"
            strokeOpacity="0.4"
            className="will-change-[stroke-dashoffset]"
          />
        </svg>

        {/* Animated Gliding Mascot (person-flow.png) - Selalu di tengah layar saat discroll */}
        {sliderPos.visible && (
          <div
            className="absolute z-20 will-change-transform pointer-events-none select-none transition-opacity duration-300"
            style={{
              transform: `translate3d(${sliderPos.x}px, ${sliderPos.y}px, 0) translate(-50%, -75%)`,
              left: 0,
              top: 0,
            }}
          >
            {/* Mulus flip horizontal saja sesuai arah liukan kurva */}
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
                className="w-32 h-32 sm:w-40 sm:h-40 object-contain drop-shadow-2xl select-none pointer-events-none"
                priority
              />
            </div>
          </div>
        )}
      </div>
    </>
  );
};
