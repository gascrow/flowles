'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Code2, Palette, ShieldCheck, Sparkles, Terminal, Cpu, Scissors } from 'lucide-react';

export const TeamSection: React.FC = () => {
  const sectionRef = useRef<HTMLElement>(null);
  const [cutProgress, setCutProgress] = useState(0); // 0 (paling kanan) -> 1 (paling kiri)
  const [isSnipping, setIsSnipping] = useState(false);
  const lastScrollY = useRef(0);

  const teamMembers = [
    {
      name: 'Aidil Saputra Kirsan',
      role: 'Lead Architect & AI Engineer',
      icon: Cpu,
    },
    {
      name: 'Sallie Trixie ',
      role: 'Frontend & BPMN Specialist',
      icon: Code2,
    },
    {
      name: 'Dyno Fadillah Ramadhani',
      role: 'Backend Integration Lead',
      icon: Terminal,
    },
    {
      name: 'Muhammad Bagas Setiawan',
      role: 'UI/UX & Product Designer',
      icon: Palette,
    },
    {
      name: 'Putu Ngurah Semara',
      role: 'Process & Workflow Analyst',
      icon: Sparkles,
    },
    {
      name: 'Jonathan Cristopher Jetro',
      role: 'QA & Security Engineer',
      icon: ShieldCheck,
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
            className={`transition-transform duration-150 filter drop-shadow-md flex items-center justify-center ${
              isSnipping ? 'scale-110 -rotate-[15deg]' : 'scale-100 rotate-0'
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
                className={`transition-transform duration-100 origin-[18px_16px] ${
                  isSnipping ? 'rotate-[-8deg]' : 'rotate-0'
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
                className={`transition-transform duration-100 origin-[18px_16px] ${
                  isSnipping ? 'rotate-[8deg]' : 'rotate-0'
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
            Para inovator di balik mesin konversi SOP ke BPMN 2.0 tercepat dan terandal.
          </p>
        </div>

        {/* 6 Team Member Cards in 2x3 Grid matching Figma screenshot */}
        <div className="mt-16 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
          {teamMembers.map((member, idx) => {
            const Icon = member.icon;
            return (
              <div
                key={idx}
                className="group relative rounded-3xl overflow-hidden border border-neutral-200 bg-white shadow-sm hover:shadow-xl transition-all duration-300 flex items-stretch min-h-[300px]"
              >
                {/* Left Half: Solid Black Section with White Text */}
                <div className="w-1/2 bg-neutral-950 text-white p-5 flex flex-col justify-between">
                  <div className="w-8 h-8 rounded-xl bg-neutral-900 border border-neutral-800 flex items-center justify-center text-white">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold tracking-tight text-white group-hover:text-white transition-colors">
                      {member.name}
                    </h3>
                    <p className="text-xs text-neutral-400 font-medium leading-tight mt-1">
                      {member.role}
                    </p>
                  </div>
                </div>

                {/* Right Half: Stylized Vector Illustration / Avatar */}
                <div className="w-1/2 bg-neutral-50 p-4 flex items-center justify-center relative overflow-hidden">
                  {/* Vector Line Art Avatar */}
                  <svg
                    viewBox="0 0 100 100"
                    className="w-20 h-20 text-neutral-800 transition-transform duration-300 group-hover:scale-105"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    {/* Head & hair */}
                    <path d="M 35 30 Q 50 15 65 30 Q 70 45 65 55 Q 50 65 35 55 Z" fill="#ffffff" />
                    {/* Eyes & smile */}
                    <circle cx="43" cy="38" r="2.5" fill="currentColor" stroke="none" />
                    <circle cx="57" cy="38" r="2.5" fill="currentColor" stroke="none" />
                    <path d="M 45 48 Q 50 53 55 48" />
                    {/* Glasses */}
                    <circle cx="43" cy="38" r="6" />
                    <circle cx="57" cy="38" r="6" />
                    <line x1="49" y1="38" x2="51" y2="38" />
                    {/* Shoulders & body with collar */}
                    <path d="M 20 85 Q 25 65 40 62 L 50 72 L 60 62 Q 75 65 80 85" fill="#f8fafc" />
                    {/* Laptop / work asset */}
                    <path d="M 30 85 L 70 85 L 65 78 L 35 78 Z" fill="#0f172a" stroke="none" />
                  </svg>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
