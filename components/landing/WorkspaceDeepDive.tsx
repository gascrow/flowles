'use client';

import React from 'react';
import { Check, HardDrive, Power, Download, ShieldCheck } from 'lucide-react';

/**
 * Siap diadopsi: four cards in a bento grid (on-premise models, personal data masking, ecosystem,
 * measured results). Numbers come from the benchmark reports in the repository.
 */

const Card: React.FC<{ title: string; text: string; className?: string; children: React.ReactNode }> = ({ title, text, className = '', children }) => (
  <div className={`relative flex flex-col overflow-hidden rounded-3xl border border-neutral-200 bg-white ${className}`}>
    <div className="relative z-10 p-7 sm:p-8">
      <h3 className="text-xl font-semibold tracking-tight text-neutral-950 sm:text-2xl">{title}</h3>
      <p className="mt-2 max-w-xl text-sm leading-relaxed text-neutral-500 sm:text-base">{text}</p>
    </div>
    <div
      className="relative flex-1"
      style={{
        backgroundImage: 'linear-gradient(to right, rgba(0,0,0,0.045) 1px, transparent 1px), linear-gradient(to bottom, rgba(0,0,0,0.045) 1px, transparent 1px)',
        backgroundSize: '56px 56px',
      }}
    >
      {children}
    </div>
  </div>
);

const Pill: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <span className="inline-flex shrink-0 items-center rounded-2xl border border-neutral-200 bg-white px-5 py-3 text-base font-semibold text-neutral-900 shadow-sm sm:text-lg">{children}</span>
);

export const WorkspaceDeepDive: React.FC = () => {
  return (
    <section id="adopsi" className="relative z-10 scroll-mt-24 bg-white py-24 sm:py-32 ">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <h2 className="mx-auto max-w-4xl text-center text-4xl font-extrabold leading-[1.1] tracking-tight text-neutral-950 sm:text-5xl">
          Terukur, aman, dan berjalan di server instansi sendiri
        </h2>

        <div className="mt-14 grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* 1. On-premise models */}
          <Card className="min-h-[460px] lg:col-span-7" title="Model AI lokal, diatur dari dashboard" text="Pilih model cloud atau Ollama di server sendiri. Admin mengunduh, memuat, dan memantau model tanpa terminal.">
            <div className="absolute bottom-0 left-7 right-0 top-6 rounded-tl-2xl border-l border-t border-neutral-200 bg-white p-5 shadow-xl sm:left-10">
              <div className="flex items-center gap-2 border-b border-neutral-100 pb-3 text-xs text-neutral-500">
                <span className="font-semibold text-neutral-900">Admin</span> / Koneksi AI
                <span className="ml-auto rounded-full border border-neutral-200 px-2 py-0.5 text-[10px] font-semibold text-neutral-700">on-premise</span>
              </div>
              <p className="mt-3 flex items-center gap-1.5 text-xs text-neutral-600">
                <Check className="h-3.5 w-3.5" /> Ollama berjalan di server instansi
              </p>
              {[
                ['qwen2.5:7b', '7.6B · Q4_K_M · 4,7 GB', true],
                ['qwen2.5:3b', '3.1B · Q4_K_M · 1,9 GB', false],
              ].map(([name, meta, loaded]) => (
                <div key={name as string} className="mt-3 flex items-center gap-2 rounded-xl border border-neutral-200 p-3">
                  <HardDrive className="h-4 w-4 text-neutral-400" />
                  <span className="font-mono text-xs text-neutral-900">{name}</span>
                  <span className="text-[10px] text-neutral-500">{meta}</span>
                  {loaded && <span className="rounded-full bg-neutral-950 px-1.5 py-0.5 text-[10px] text-white">di memori</span>}
                  <span className="flex-1" />
                  <span className="inline-flex items-center gap-1 rounded-lg border border-neutral-200 px-2 py-1 text-[10px] font-semibold text-neutral-800">
                    <Power className="h-3 w-3" /> {loaded ? 'Keluarkan' : 'Muat'}
                  </span>
                </div>
              ))}
              <div className="mt-3 rounded-xl border border-dashed border-neutral-300 p-3">
                <div className="flex justify-between text-[10px] text-neutral-500">
                  <span className="inline-flex items-center gap-1">
                    <Download className="h-3 w-3" /> mengunduh llama3.1:8b
                  </span>
                  <span>62%</span>
                </div>
                <div className="mt-1.5 h-1.5 rounded-full bg-neutral-100">
                  <div className="h-1.5 w-[62%] rounded-full bg-neutral-950" />
                </div>
              </div>
            </div>
          </Card>

          {/* 2. Personal data masking */}
          <Card className="min-h-[460px] lg:col-span-5" title="Data pribadi disamarkan sebelum ke AI" text="Nama, NIK, email, dan nomor telepon diganti di server. AI hanya melihat alias; jabatan tetap utuh.">
            <div className="flex h-full flex-col justify-center gap-4 px-7 pb-8 sm:px-8">
              <div className="rounded-2xl border border-neutral-200 bg-white p-5 text-sm leading-relaxed text-neutral-800 shadow-lg">
                <span className="mr-1 rounded bg-neutral-950 px-1.5 py-0.5 text-white">Orang 1</span>
                <span className="mr-1 text-xs text-neutral-400 line-through">Budi Santoso</span> dari{' '}
                <span className="mr-1 rounded bg-neutral-950 px-1.5 py-0.5 text-white">Perusahaan 1</span>
                <span className="text-xs text-neutral-400 line-through">PT Maju Jaya</span> mengirim email ke{' '}
                <span className="rounded bg-neutral-950 px-1.5 py-0.5 text-white">[EMAIL]</span>. <b>Kepala Bagian Umum</b> menyetujui permohonan.
              </div>
              <p className="inline-flex items-center gap-1.5 self-start rounded-full border border-neutral-200 bg-white px-3 py-1.5 text-xs font-medium text-neutral-700">
                <ShieldCheck className="h-3.5 w-3.5" /> Model NER lokal · OCR lokal · tanpa layanan luar
              </p>
            </div>
          </Card>

          {/* 3. Ecosystem */}
          <Card className="min-h-[420px] lg:col-span-5" title="Siap untuk ekosistem Anda" text="Keluaran BPMN 2.0 standar untuk AlurKerja dan Camunda 7, dengan model cloud maupun lokal.">
            <div className="flex h-full flex-col justify-center gap-4 overflow-hidden pb-8">
              <div className="-ml-6 flex gap-4">
                <Pill>AlurKerja</Pill>
                <Pill>Camunda 7</Pill>
                <Pill>Camunda Modeler</Pill>
              </div>
              <div className="ml-6 flex gap-4">
                <Pill>Ollama</Pill>
                <Pill>Google Gemini</Pill>
                <Pill>OpenAI</Pill>
              </div>
              <div className="-ml-2 flex gap-4">
                <Pill>bpmnlint</Pill>
                <Pill>PermenPAN-RB</Pill>
                <Pill>Tesseract OCR</Pill>
              </div>
            </div>
          </Card>

          {/* 4. Measured */}
          <Card className="min-h-[420px] lg:col-span-7" title="Hasil terukur, bukan klaim" text="Angka dari laporan benchmark di repositori, dibanding pipeline awal kami.">
            <div className="grid h-full grid-cols-2 content-center gap-3 px-7 pb-8 sm:px-8">
              {[
                ['62 → 0', 'galat engine', 'pada SOP uji'],
                ['98%', 'akurasi elemen', 'model cloud'],
                ['23 / 23', 'diagram berjalan', 'sampai selesai di Camunda 7.22'],
                ['57% → 100%', 'cakupan kalimat SOP', 'model lokal 3B'],
              ].map(([v, l, d]) => (
                <div key={l} className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
                  <p className="text-3xl font-extrabold tracking-tight text-neutral-950 sm:text-4xl">{v}</p>
                  <p className="mt-1 text-sm font-semibold text-neutral-900">{l}</p>
                  <p className="text-xs text-neutral-500">{d}</p>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </section>
  );
};
