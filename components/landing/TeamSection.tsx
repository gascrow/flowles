'use client';

import React from 'react';
import { Code2, Palette, ShieldCheck, Sparkles, Terminal, Cpu } from 'lucide-react';

export const TeamSection: React.FC = () => {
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

  return (
    <section id="team" className="py-24 sm:py-32 relative z-10 bg-white overflow-hidden">
      {/* Background Grid Team SVG Patah Editable (Memenuhi 100% Layar dari Ujung Kiri ke Kanan Tanpa Margin) */}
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
            <pattern
              id="team-broken-grid"
              width="140"
              height="180"
              patternUnits="userSpaceOnUse"
            >
              {/* Garis vertikal dengan style garis patah arsitektural */}
              <line
                x1="0"
                y1="0"
                x2="0"
                y2="180"
                stroke="url(#grid-vertical-fade)"
                strokeWidth="1.2"
                strokeDasharray="6 4"
              />
              {/* Garis horizontal patah */}
              <line
                x1="0"
                y1="0"
                x2="140"
                y2="0"
                stroke="#000000"
                strokeOpacity="0.18"
                strokeWidth="1"
                strokeDasharray="8 6"
              />
              {/* Titik potong arsitektur (cross hair / plus patah) */}
              <path
                d="M -4 0 L 4 0 M 0 -4 L 0 4"
                stroke="#000000"
                strokeOpacity="0.35"
                strokeWidth="1.5"
              />
            </pattern>
          </defs>

          {/* Lapisan background pattern patah yang mengisi 100% lebar viewport */}
          <rect width="100%" height="100%" fill="url(#team-broken-grid)" />

          {/* Garis-garis aksen horizontal utama yang membentang tanpa batas dari tepi 0 ke 100% */}
          <line
            x1="0"
            y1="90"
            x2="100%"
            y2="90"
            stroke="#000000"
            strokeOpacity="0.22"
            strokeWidth="1.2"
            strokeDasharray="10 6"
          />
          <line
            x1="0"
            y1="270"
            x2="100%"
            y2="270"
            stroke="#000000"
            strokeOpacity="0.18"
            strokeWidth="1"
            strokeDasharray="12 8"
          />
          <line
            x1="0"
            y1="450"
            x2="100%"
            y2="450"
            stroke="#000000"
            strokeOpacity="0.12"
            strokeWidth="1"
            strokeDasharray="6 6"
          />
        </svg>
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
