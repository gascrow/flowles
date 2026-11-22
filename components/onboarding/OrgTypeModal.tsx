'use client';

import React from 'react';
import { Landmark, Building2 } from 'lucide-react';
import { OrgType, useOrgType } from '@/lib/persona';

/**
 * First-use question: government agency or company? Shown once (until answered); can be changed
 * later in Settings > Profile.
 */
export const OrgTypeModal: React.FC = () => {
  const { orgType, ready, setOrgType } = useOrgType();
  if (!ready || orgType) return null;

  const option = (value: OrgType, Icon: typeof Landmark, title: string, points: string[]) => (
    <button
      onClick={() => setOrgType(value)}
      className="text-left rounded-2xl border border-neutral-200 dark:border-neutral-800 p-4 sm:p-5 hover:border-neutral-900 dark:hover:border-white hover:bg-neutral-50 dark:hover:bg-neutral-800/60 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500"
    >
      <div className="w-10 h-10 rounded-xl bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center text-neutral-800 dark:text-neutral-100 mb-3">
        <Icon size={20} />
      </div>
      <p className="font-semibold text-sm text-neutral-900 dark:text-white">{title}</p>
      <ul className="mt-2 space-y-1 text-xs text-neutral-600 dark:text-neutral-300 list-disc pl-4">
        {points.map((p) => (
          <li key={p}>{p}</li>
        ))}
      </ul>
    </button>
  );

  return (
    <div className="fixed inset-0 z-[60] bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-2xl rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 shadow-2xl p-5 sm:p-6">
        <h2 className="text-lg font-bold text-neutral-900 dark:text-white">Flowles dipakai untuk apa?</h2>
        <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
          Pilihan ini menyesuaikan contoh SOP, istilah yang dipakai AI, dan template dokumen. Bisa diubah kapan saja di
          Pengaturan &gt; Profile.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-5">
          {option('pemerintah', Landmark, 'Instansi Pemerintah', [
            'Pelaksana berupa jabatan (Staf, Kasi, Kabid, Kadis)',
            'Contoh SOP perizinan, pengaduan, bantuan sosial',
            'Dokumen SOP AP format PermenPAN-RB',
          ])}
          {option('perusahaan', Building2, 'Perusahaan / Organisasi', [
            'Pelaksana berupa peran atau divisi',
            'Contoh SOP pengadaan, cuti, onboarding',
            'Dokumen SOP format umum (gaya ISO 9001)',
          ])}
        </div>
      </div>
    </div>
  );
};
