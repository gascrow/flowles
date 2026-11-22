'use client';

import React, { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { Scissors } from 'lucide-react';

export const TeamSection: React.FC = () => {
  const sectionRef = useRef<HTMLElement>(null);
  const [cutProgress, setCutProgress] = useState(0); // 0 (paling kanan) -> 1 (paling kiri)
  const [isSnipping, setIsSnipping] = useState(false);
  const lastScrollY = useRef(0);

  const teamMembers = [
    {
      name: 'Aidil saputra Kirsan',
      role: 'Ketua Tim / Riset & Regulasi',
      image: '/image/team-aidil.png',
      ribbonPath: 'M 0 180 C 40 180 80 120 120 80 C 150 50 170 60 180 70',
    },
    {
      name: 'Sallie Trixie Z. M.',
      role: 'Business & Downstreaming',
      image: '/image/team-eky.png',
      ribbonPath: 'M 0 70 C 40 110 80 190 130 190 C 160 190 175 200 180 210',
    },
    {
      name: 'Dyno Fadillah Ramadhani',
      role: 'AI Specialist',
      image: '/image/team-dyno.png',
      ribbonPath: 'M 0 170 C 50 170 100 120 130 90 C 150 70 160 100 160 150 L 160 260',
    },
    {
      name: 'Muhammad Bagas Setiawan',
      role: 'Frontend & UI/UX Specialist',
      image: '/image/team-bagas.png',
      ribbonPath: 'M 0 140 C 40 140 70 210 120 210 C 150 210 170 180 180 170',
    },
    {
      name: 'Jonathan Cristopher Jetro',
      role: 'User Validation & Testing',
      image: '/image/team-jetro.png',
      ribbonPath: 'M 0 180 C 50 180 100 130 140 80 C 160 55 175 45 180 40',
    },
    {
      name: 'Putu Ngurah Semara',
      role: 'Backend & BPMN Integration',
      image: '/image/team-putu.png',
      ribbonPath: 'M 0 50 C 60 50 110 50 140 80 C 160 110 155 170 155 260',
    },
  ];

  // Efek scroll-driven cutting animation: gunting berjalan linear lurus dari kanan ke kiri
  useEffect(() => {
    let snipTimer: NodeJS.Timeout;

    const handleScroll = () => {
      if (!sectionRef.current) return;
      const rect = sectionRef.current.getBoundingClientRect();
      const windowHeight = window.innerHeight;

      // Mulai menggunting saat section masuk 85% dari bawah layar
      // dan selesai saat judul section berada di sepertiga atas layar
      const start = windowHeight * 0.85;
      const end = windowHeight * 0.15;
      const totalDist = start - end;
      const currentDist = start - rect.top;

      const progress = Math.min(Math.max(currentDist / totalDist, 0), 1);
      setCutProgress(progress);

      // Memicu efek gerakan menggunting (snip) saat discroll
      if (Math.abs(window.scrollY - lastScrollY.current) > 1.5) {
        setIsSnipping(true);
        clearTimeout(snipTimer);
        snipTimer = setTimeout(() => setIsSnipping(false), 180);
      }
      lastScrollY.current = window.scrollY;
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', handleScroll);
    handleScroll();

    return () => {
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', handleScroll);
      clearTimeout(snipTimer);
    };
  }, []);

  // Posisi X gunting berjalan dari kanan (100%) ke kiri (0%)
  const cutPercent = (1 - cutProgress) * 100;

  return (
    <section ref={sectionRef} id="team" className="py-24 sm:py-32 relative z-10 bg-white overflow-hidden">
      {/* Background Grid Team SVG Patah & Efek Gunting Horizontal Scroll-Driven */}
      <div className="absolute inset-x-0 top-0 w-full h-[650px] pointer-events-none select-none -z-10 overflow-hidden">
        <svg
          className="w-full h-full"
          xmlns="http://www.w3.org/2000/svg"
          preserveAspectRatio="none"
        >
          <defs>
            {/* Linear Gradient untuk garis-garis kisi vertikal (fade out ke bawah) */}
            <linearGradient id="grid-vertical-fade" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#000000" stopOpacity="0.28" />
              <stop offset="60%" stopColor="#000000" stopOpacity="0.08" />
              <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
            </linearGradient>

            {/* Pattern Grid Patah untuk mengisi seluruh lebar layar secara fleksibel */}

          </defs>

          {/* Lapisan background pattern patah yang mengisi 100% lebar viewport */}


          {/* 1. BAGIAN GARIS BELUM DIGUNTING (Sebelah kiri gunting: 0% -> cutPercent%): Garis pudar putus-putus */}
          <line
            x1="0"
            y1="90"
            x2={`${cutPercent}%`}
            y2="90"
            stroke="#9ca3af"
            strokeOpacity="0.5"
            strokeWidth="1.5"
            strokeDasharray="8 6"
          />

          {/* 2. BAGIAN GARIS SUDAH DIGUNTING (Sebelah kanan gunting: cutPercent% -> 100%):
                 KONTRAS MENJADI HITAM PEKAT DENGAN BEKAS SOBEKAN KERTAS */}
          {cutPercent < 100 && (
            <>
              {/* Garis hitam utama kontras pekat */}
              <line
                x1={`${cutPercent}%`}
                y1="90"
                x2="100%"
                y2="90"
                stroke="#000000"
                strokeWidth="3.2"
                strokeLinecap="round"
                className="opacity-100"
              />

              {/* Bekas sobekan atas terbelah (torn slit upper edge) */}
              <line
                x1={`${cutPercent}%`}
                y1="88"
                x2="100%"
                y2="88"
                stroke="#000000"
                strokeWidth="1.2"
                strokeOpacity="0.85"
                strokeDasharray="16 4"
              />

              {/* Bekas sobekan bawah terbelah (torn slit lower edge) */}
              <line
                x1={`${cutPercent}%`}
                y1="92"
                x2="100%"
                y2="92"
                stroke="#000000"
                strokeWidth="1.2"
                strokeOpacity="0.85"
                strokeDasharray="12 5"
              />
            </>
          )}
        </svg>

        {/* 3. IKON GUNTING DINAMIS: Berjalan dari Kanan ke Kiri Linear Lurus Seiring Scroll */}
        <div
          className="absolute top-[90px] -translate-y-1/2 -translate-x-1/2 z-20 pointer-events-none transition-all duration-75 ease-out flex items-center justify-center"
          style={{
            left: `${cutPercent}%`,
          }}
        >
          {/* Efek Snip / Menggunting halus saat digerakkan */}
          <div
            className={`transition-transform duration-150 filter drop-shadow-md flex items-center justify-center ${isSnipping ? 'scale-110 -rotate-[15deg]' : 'scale-100 rotate-0'
              }`}
          >
            {/* Gunting kustom presisi tinggi menghadap ke KIRI lurus */}
            <svg
              viewBox="0 0 32 32"
              className="w-8 h-8 text-neutral-950 overflow-visible"
              fill="none"
              stroke="currentColor"
            >
              {/* Bilah Atas */}
              <g
                className={`transition-transform duration-100 origin-[18px_16px] ${isSnipping ? 'rotate-[-8deg]' : 'rotate-0'
                  }`}
              >
                <path
                  d="M 18 16 L 2 13 L 18 16 Z"
                  fill="#0a0a0a"
                  stroke="#000000"
                  strokeWidth="1.2"
                />
                <circle
                  cx="25"
                  cy="10"
                  r="4.5"
                  stroke="#000000"
                  strokeWidth="2.4"
                  fill="none"
                />
                <path
                  d="M 18 16 L 22 12"
                  stroke="#000000"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
              </g>

              {/* Bilah Bawah */}
              <g
                className={`transition-transform duration-100 origin-[18px_16px] ${isSnipping ? 'rotate-[8deg]' : 'rotate-0'
                  }`}
              >
                <path
                  d="M 18 16 L 2 19 L 18 16 Z"
                  fill="#171717"
                  stroke="#000000"
                  strokeWidth="1.2"
                />
                <circle
                  cx="25"
                  cy="22"
                  r="4.5"
                  stroke="#000000"
                  strokeWidth="2.4"
                  fill="none"
                />
                <path
                  d="M 18 16 L 22 20"
                  stroke="#000000"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
              </g>

              {/* Baut Pivot Gunting Emas/Putih */}
              <circle
                cx="18"
                cy="16"
                r="1.8"
                fill="#ffffff"
                stroke="#000000"
                strokeWidth="1.2"
              />
            </svg>
          </div>
        </div>
      </div>
      <div className="max-w-7xl mx-auto relative z-10 px-4 sm:px-6 lg:px-8 pt-20">
        {/* Top Decorative Line & Centered Title */}
        <div className="text-center max-w-2xl mx-auto flex flex-col items-center">
          <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-neutral-950">
            Dibalik Flowles
          </h2>
          <p className="mt-3 text-base text-neutral-600">
            Para inovator di balik mesin konversi SOP ke BPMN 2.0
          </p>
        </div>

        {/* 6 Team Member Cards in 2x3 Grid matching Figma screenshot */}
        <div className="mt-16 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
          {teamMembers.map((member, idx) => (
            <div
              key={idx}
              className="group relative rounded-3xl overflow-hidden border border-neutral-800 bg-black shadow-sm hover:shadow-xl transition-all duration-300 flex items-stretch h-[260px] sm:h-[280px]"
            >
              {/* Bagian Kiri: Full Hitam dengan Nama dan Role */}
              <div className="w-1/2 bg-black text-white p-5 sm:p-6 flex flex-col justify-end z-10">
                <h3 className="text-base sm:text-lg font-bold tracking-tight text-white leading-tight">
                  {member.name}
                </h3>
                <p className="mt-1.5 text-xs sm:text-sm text-neutral-400 font-normal leading-snug">
                  {member.role}
                </p>
              </div>

              {/* Bagian Kanan: Background Hitam dengan Stroke Dekorasi di Belakang & Foto di Depan */}
              <div className="w-1/2 relative bg-black flex items-end justify-center overflow-hidden">
                {/* Stroke Dekorasi Paling Belakang */}
                <svg
                  viewBox="0 0 180 260"
                  className="absolute inset-0 w-full h-full pointer-events-none select-none z-0"
                  preserveAspectRatio="none"
                >
                  <path
                    d={member.ribbonPath}
                    fill="none"
                    stroke="#ffffff"
                    strokeWidth="50"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>

                {/* Foto Anggota Tim di Depan (Grayscale, Aligned to Bottom, Tidak Terpotong) */}
                <div className="relative z-10 w-full h-[95%] flex items-end justify-center pointer-events-none">
                  <Image
                    src={member.image}
                    alt={member.name}
                    width={400}
                    height={500}
                    className="h-full w-auto max-w-full object-contain object-bottom filter grayscale contrast-110 drop-shadow-md transition-transform duration-300 group-hover:scale-105"
                    priority
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
