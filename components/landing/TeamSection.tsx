'use client';

import React from 'react';
import Image from 'next/image';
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
      {/* Background Grid Team SVG di paling atas section */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-[1440px] pointer-events-none select-none -z-10 flex justify-center opacity-40">
        <Image
          src="/image/grid-team.svg"
          alt="Team Grid Background"
          width={3000}
          height={1000}
          className="w-full h-auto object-contain object-top"
          priority
        />
      </div>
      <div className="max-w-7xl mx-auto relative z-10 px-4 sm:px-6 lg:px-8 pt-20">
        {/* Top Decorative Line & Centered Title */}
        <div className="text-center max-w-2xl mx-auto flex flex-col items-center">
          <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-neutral-950">
            Kenal Tim Flowles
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
