'use client';

import React from 'react';
import { Sparkles, CheckCircle2, Workflow } from 'lucide-react';

export const WorkspaceDeepDive: React.FC = () => {
  return (
    <section className="py-24 sm:py-32 relative z-10 bg-white overflow-hidden">
      {/* Background Anime / Manga Style Line Art Profile on Left (Matching Figma slice_3) */}
      <div className="absolute left-0 top-1/2 -translate-y-1/2 w-72 sm:w-96 h-96 opacity-[0.14] pointer-events-none select-none -translate-x-12">
        <svg viewBox="0 0 300 400" className="w-full h-full text-neutral-900" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          {/* Manga character profile line art */}
          <path d="M 50 180 C 70 120, 120 70, 200 60 C 230 65, 260 90, 240 130 C 220 160, 250 180, 260 210 C 265 240, 240 270, 210 290 C 180 300, 150 340, 110 370" />
          <path d="M 120 80 C 130 110, 150 140, 180 150" />
          <path d="M 180 160 C 200 170, 220 180, 240 200" />
          <path d="M 215 190 Q 225 185 235 195" />
          <path d="M 230 220 Q 225 235 210 240" />
          <path d="M 190 260 Q 210 265 200 275" />
        </svg>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto">
          <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-neutral-950">
            Cepat Dimodelkan. Tetap dalam Kendali.
          </h2>
          <p className="mt-4 text-base sm:text-lg text-neutral-600">
            Kombinasi fleksibilitas AI dan kepatuhan penuh terhadap standar BPMN 2.0 resmi OMG.
          </p>
        </div>

        {/* Large Workspace Mockup with Interactive Callouts */}
        <div className="mt-16 relative rounded-3xl border border-neutral-200 bg-neutral-50/70 p-4 sm:p-8 shadow-xl">
          {/* Top Window Bar */}
          <div className="flex items-center justify-between pb-4 mb-6 border-b border-neutral-200 bg-white p-3 rounded-2xl shadow-xs">
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-neutral-300" />
              <span className="w-3 h-3 rounded-full bg-neutral-300" />
              <span className="w-3 h-3 rounded-full bg-neutral-300" />
              <span className="ml-3 text-xs font-mono text-neutral-400">
                Flowles Workspace — Split Mode
              </span>
            </div>
            <div className="flex items-center gap-2 text-xs font-semibold text-neutral-700">
              <span className="px-2.5 py-1 rounded-full bg-neutral-100 border border-neutral-200">
                Standar OMG BPMN 2.0
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            {/* Left Mockup View: Canvas */}
            <div className="lg:col-span-8 rounded-2xl bg-white border border-neutral-200 p-6 shadow-sm min-h-[320px] flex flex-col justify-between relative overflow-hidden">
              {/* Callout 1 (Top Left Annotation) */}
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-neutral-900 text-white text-xs font-semibold shadow-md w-fit">
                <Workflow className="w-3.5 h-3.5 text-white" />
                <span>Full Kontrol Kanvas BPMN</span>
              </div>

              {/* Graphic Flow Nodes */}
              <div className="my-8 flex items-center justify-center gap-3 overflow-x-auto py-4">
                <div className="w-9 h-9 rounded-full border-2 border-neutral-950 bg-neutral-100 flex items-center justify-center shrink-0">
                  <div className="w-2.5 h-2.5 rounded-full bg-neutral-950" />
                </div>
                <div className="w-8 h-0.5 bg-neutral-300 shrink-0" />
                <div className="px-3 py-2 rounded-xl border border-neutral-300 bg-neutral-50 text-xs font-semibold text-neutral-900 shrink-0 shadow-xs">
                  Review SOP
                </div>
                <div className="w-8 h-0.5 bg-neutral-300 shrink-0" />
                <div className="w-8 h-8 rotate-45 border-2 border-neutral-950 bg-neutral-50 flex items-center justify-center shrink-0">
                  <span className="-rotate-45 text-[10px] font-bold text-neutral-950">×</span>
                </div>
                <div className="w-8 h-0.5 bg-neutral-300 shrink-0" />
                <div className="px-3 py-2 rounded-xl border border-neutral-300 bg-neutral-50 text-xs font-semibold text-neutral-900 shrink-0 shadow-xs">
                  Eksekusi Alur
                </div>
                <div className="w-8 h-0.5 bg-neutral-300 shrink-0" />
                <div className="w-9 h-9 rounded-full border-4 border-neutral-950 bg-neutral-100 flex items-center justify-center shrink-0">
                  <div className="w-2 h-2 rounded-full bg-neutral-950" />
                </div>
              </div>

              <div className="flex items-center justify-between text-xs text-neutral-500 border-t border-neutral-100 pt-3">
                <span>Zoom Level: 100% | Mode: Auto-Layout</span>
                <span className="text-neutral-900 font-semibold">BPMN 2.0 Compliant</span>
              </div>
            </div>

            {/* Right Mockup View: AI Panel Callout */}
            <div className="lg:col-span-4 space-y-4">
              {/* Callout 2 */}
              <div className="p-4 rounded-2xl bg-white border border-neutral-200 shadow-sm space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold text-neutral-900">
                  <Sparkles className="w-4 h-4 text-neutral-900" />
                  <span>AI Panel Percakapan</span>
                </div>
                <p className="text-xs text-neutral-600 leading-relaxed">
                  Bimbingan AI kontekstual untuk menyunting naskah atau menambah aturan proses secara interaktif.
                </p>
              </div>

              {/* Callout 3 */}
              <div className="p-4 rounded-2xl bg-white border border-neutral-200 shadow-sm space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold text-neutral-900">
                  <CheckCircle2 className="w-4 h-4 text-neutral-900" />
                  <span>Validasi Skema & XML Standar</span>
                </div>
                <p className="text-xs text-neutral-600 leading-relaxed">
                  XML BPMN 2.0 kompatibel dengan Camunda, Signavio, dan visualizer industri lainnya.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
