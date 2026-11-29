import React from 'react';
import { Clock, ShieldCheck, Play, Rocket, Scale, Activity, FileText, MousePointer2, ArrowRight, Circle, Square, Diamond, Undo2, Redo2, Copy, History, Plus, Paperclip, ArrowUp, Moon, Save, Minus, Maximize2 } from 'lucide-react';
import { FlowlesLogo } from '@/components/layout/FlowlesLogo';

/**
 * A static, monochrome rendition of the User Tools workspace (SOP source, BPMN canvas, Flowles AI chat),
 * built from markup instead of a screenshot so it stays sharp and on-brand at any size.
 */

const Bpmn: React.FC = () => (
  <svg viewBox="0 0 440 210" className="h-auto w-full" aria-hidden>
    <g fill="none" stroke="#a3a3a3" strokeWidth="1">
      <rect x="0.5" y="0.5" width="439" height="209" rx="2" />
      <line x1="22" y1="0.5" x2="22" y2="209.5" />
      <line x1="0.5" y1="52" x2="439.5" y2="52" />
      <line x1="0.5" y1="105" x2="439.5" y2="105" />
      <line x1="0.5" y1="157" x2="439.5" y2="157" />
    </g>
    <g fontSize="7" fill="#737373" fontFamily="inherit">
      {['Pegawai', 'Subbag Umum', 'Kepala Bagian', 'Sistem'].map((n, i) => (
        <text key={n} x="13" y={26 + i * 52.5} transform={`rotate(-90 13 ${26 + i * 52.5})`} textAnchor="middle">
          {n}
        </text>
      ))}
    </g>
    <g stroke="#0a0a0a" strokeWidth="1.2" fill="#fff">
      <circle cx="42" cy="26" r="7" />
      <rect x="64" y="14" width="62" height="24" rx="5" />
      <rect x="150" y="66" width="62" height="24" rx="5" />
      <path d="M244 78 l10 -10 l10 10 l-10 10 z" />
      <rect x="290" y="118" width="62" height="24" rx="5" />
      <rect x="290" y="14" width="62" height="24" rx="5" />
      <rect x="370" y="170" width="44" height="24" rx="5" />
      <circle cx="428" cy="182" r="7" strokeWidth="2.4" />
    </g>
    <g stroke="#0a0a0a" strokeWidth="1" fill="none">
      <path d="M49 26 H64" />
      <path d="M126 26 H138 V78 H150" />
      <path d="M212 78 H244" />
      <path d="M254 68 V26 H290" />
      <path d="M254 88 V130 H290" />
      <path d="M352 130 H392 V170" />
      <path d="M414 182 H421" />
    </g>
    <g fontSize="6.5" fill="#262626" textAnchor="middle" fontFamily="inherit">
      <text x="95" y="28">Ajukan cuti</text>
      <text x="181" y="80">Periksa sisa cuti</text>
      <text x="321" y="132">Setujui</text>
      <text x="321" y="28">Perbaiki</text>
      <text x="392" y="184">Catat</text>
    </g>
  </svg>
);

const Tool: React.FC<{ children: React.ReactNode; on?: boolean }> = ({ children, on }) => (
  <span className={`flex h-7 w-7 items-center justify-center rounded-lg ${on ? 'bg-neutral-950 text-white' : 'text-neutral-600'}`}>{children}</span>
);

export const WorkspaceMock: React.FC = () => (
  <div className="w-full bg-white text-left text-neutral-900">
    {/* Top bar */}
    <div className="flex items-center gap-3 border-b border-neutral-200 px-4 py-3 sm:px-6">
      <FlowlesLogo className="h-6 w-auto shrink-0" />
      <span className="hidden truncate text-sm text-neutral-700 sm:block">SOP Pengajuan Cuti Pegawai</span>
      <div className="mx-auto flex rounded-full border border-neutral-200 p-1 text-xs">
        <span className="px-3 py-1 text-neutral-600">Sumber</span>
        <span className="rounded-full bg-neutral-950 px-3 py-1 font-semibold text-white">Keduanya</span>
        <span className="px-3 py-1 text-neutral-600">Kanvas</span>
      </div>
      <div className="hidden items-center gap-2 sm:flex">
        <span className="flex h-8 w-8 items-center justify-center rounded-full border border-neutral-200"><Save className="h-3.5 w-3.5" /></span>
        <span className="flex h-8 w-8 items-center justify-center rounded-full border border-neutral-200"><Moon className="h-3.5 w-3.5" /></span>
        <span className="h-8 w-8 rounded-full bg-neutral-950" />
      </div>
    </div>

    <div className="grid grid-cols-1 md:grid-cols-[1fr_1.15fr] lg:grid-cols-[0.95fr_1.15fr_1fr]">
      {/* Source panel */}
      <div className="hidden border-r border-neutral-200 p-5 md:block">
        <div className="inline-flex rounded-full bg-neutral-100 p-1 text-xs">
          <span className="px-3 py-1 text-neutral-500">Edit</span>
          <span className="rounded-full bg-white px-3 py-1 font-semibold shadow-sm">Telusur</span>
          <span className="px-3 py-1 text-neutral-500">Sumber</span>
        </div>
        <h3 className="mt-5 text-2xl font-bold leading-tight tracking-tight">SOP Pengajuan Cuti Pegawai</h3>
        <div className="mt-4 rounded-2xl border border-neutral-200 p-4">
          <p className="flex items-center gap-1.5 text-xs font-semibold"><Clock className="h-3.5 w-3.5" /> Persetujuan &amp; SLA</p>
          <div className="mt-3 grid grid-cols-3 gap-2">
            {[
              ['2', 'lapis persetujuan'],
              ['1', 'persetujuan tanpa SLA'],
              ['≥ 1 hari', 'waktu maksimum'],
            ].map(([v, l]) => (
              <div key={l} className="rounded-xl bg-neutral-50 p-2.5">
                <p className="text-sm font-bold">{v}</p>
                <p className="mt-0.5 text-[10px] leading-tight text-neutral-500">{l}</p>
              </div>
            ))}
          </div>
          <div className="mt-3 flex items-center gap-1.5 text-[10px]">
            <span className="rounded-md border border-neutral-200 px-2 py-1">Kepala Subbagian Umum</span>
            <ArrowRight className="h-3 w-3 text-neutral-400" />
            <span className="rounded-md border border-neutral-950 px-2 py-1 font-semibold">Kepala Bagian</span>
          </div>
          <p className="mt-3 text-[11px] leading-relaxed text-neutral-500">
            Persetujuan tanpa batas waktu bisa menunggu tanpa kepastian. Tetapkan SLA: Flowles menambahkan timer pengingat bila batas waktu terlewati.
          </p>
        </div>
      </div>

      {/* Canvas */}
      <div className="relative bg-neutral-50/60 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-0.5 rounded-xl border border-neutral-200 bg-white p-1 shadow-sm">
            <Tool on><FileText className="h-3.5 w-3.5" /></Tool>
            <Tool><Play className="h-3.5 w-3.5" /></Tool>
            <Tool><Rocket className="h-3.5 w-3.5" /></Tool>
            <Tool><Scale className="h-3.5 w-3.5" /></Tool>
            <Tool><Activity className="h-3.5 w-3.5" /></Tool>
            <Tool><ShieldCheck className="h-3.5 w-3.5" /></Tool>
            <span className="px-1.5 text-[11px] font-bold">100</span>
          </div>
          <div className="flex items-center gap-1 rounded-xl border border-neutral-200 bg-white px-2 py-1 text-[11px] shadow-sm">
            <Minus className="h-3 w-3" /> <span className="px-1">64%</span> <Plus className="h-3 w-3" /> <Maximize2 className="ml-1 h-3 w-3" />
          </div>
        </div>
        <div className="mt-3 flex gap-3">
          <div className="flex flex-col items-center gap-1 rounded-xl border border-neutral-200 bg-white p-1 shadow-sm">
            <Tool on><MousePointer2 className="h-3.5 w-3.5" /></Tool>
            <Tool><ArrowRight className="h-3.5 w-3.5" /></Tool>
            <Tool><Circle className="h-3.5 w-3.5" /></Tool>
            <Tool><Square className="h-3.5 w-3.5" /></Tool>
            <Tool><Diamond className="h-3.5 w-3.5" /></Tool>
            <Tool><Undo2 className="h-3.5 w-3.5" /></Tool>
            <Tool><Redo2 className="h-3.5 w-3.5" /></Tool>
          </div>
          <div className="flex flex-1 items-center rounded-xl border border-dashed border-neutral-200 bg-white p-3">
            <Bpmn />
          </div>
        </div>
      </div>

      {/* Flowles AI */}
      <div className="hidden border-l border-neutral-200 p-5 lg:block">
        <div className="flex items-center justify-between">
          <p className="text-lg font-bold">Flowles AI</p>
          <div className="flex gap-1.5 text-neutral-600">
            {[Copy, History, Plus].map((I, i) => (
              <span key={i} className="flex h-8 w-8 items-center justify-center rounded-full border border-neutral-200"><I className="h-3.5 w-3.5" /></span>
            ))}
          </div>
        </div>
        <p className="mt-4 text-[12px] leading-relaxed text-neutral-700">
          Alur &ldquo;SOP Pengajuan Cuti Pegawai&rdquo; menjadi diagram BPMN 2.0 (9 elemen, 9 alur). Skor kualitas 100/100. Cakupan SOP: 5/5 kalimat tergambar.
        </p>
        <span className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 px-2 py-1 text-[11px]">
          <ShieldCheck className="h-3 w-3" /> <b>BPMN 2.0 siap</b> <span className="text-neutral-500">9 elemen · 9 alur</span>
        </span>
        <p className="ml-auto mt-4 w-fit rounded-2xl bg-neutral-100 px-3 py-2 text-[12px]">Berapa lapis persetujuan di proses ini?</p>
        <p className="mt-4 text-[12px] leading-relaxed text-neutral-700">
          Satu lapis: persetujuan cuti oleh Kepala Bagian. Kepala Subbagian Umum hanya memeriksa sisa cuti.
        </p>
        <div className="mt-5 rounded-2xl border border-neutral-200 p-3">
          <p className="text-[12px] text-neutral-400">Tanyakan, atau tempel naskah SOP…</p>
          <div className="mt-6 flex items-center justify-between text-neutral-500">
            <Paperclip className="h-3.5 w-3.5" />
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-neutral-950 text-white"><ArrowUp className="h-3.5 w-3.5" /></span>
          </div>
        </div>
      </div>
    </div>
  </div>
);
