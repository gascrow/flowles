'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { UserDashboardView } from '@/components/dashboard/UserDashboardView';
import { DemoOnboardingModal } from '@/components/demo/DemoOnboardingModal';
import { useWorkspace } from '@/components/dashboard/WorkspaceContext';

export default function DemoPage() {
  const [showSurvey, setShowSurvey] = useState(true);
  const { updateCurrentUser } = useWorkspace();

  const handleComplete = (data: {
    email: string;
    firstName: string;
    lastName: string;
    foundFrom: string;
  }) => {
    setShowSurvey(false);
    if (data.firstName) {
      updateCurrentUser({
        name: `${data.firstName} ${data.lastName || ''}`.trim(),
        email: data.email || 'demo@flowles.com',
      });
    }
  };

  return (
    <div className="relative flex-1 flex flex-col h-full min-w-0 overflow-hidden">
      {/* 1. Modal Pop-up Pemetaan User di Halaman Demo */}
      <DemoOnboardingModal
        isOpen={showSurvey}
        onClose={() => setShowSurvey(false)}
        onComplete={handleComplete}
      />

      {/* 2. Banner Informasi Mode Demo Ringan di Header */}
      <div className="bg-neutral-950 text-white text-xs px-4 py-2.5 flex items-center justify-between border-b border-neutral-800 shrink-0 z-0">
        <div className="flex items-center gap-2">
          <span className="px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-400 font-bold border border-blue-500/30 text-[10px] uppercase tracking-wider">
            Mode Demo (Hanya Lihat)
          </span>
          <span className="text-neutral-300 hidden sm:inline">
            Anda sedang melihat antarmuka Dashboard Flowles. Arahkan kursor ke fitur untuk melihat fungsi & penjelasan interaktifnya.
          </span>
        </div>

        <div className="flex items-center gap-3 text-xs">
          <Link
            href="/register"
            className="px-3.5 py-1 rounded-full bg-white text-neutral-950 font-semibold hover:bg-neutral-100 transition-colors shadow-xs"
          >
            Daftar Akun Gratis
          </Link>
          <Link
            href="/login"
            className="text-neutral-300 hover:text-white transition-colors"
          >
            Masuk
          </Link>
        </div>
      </div>

      {/* 3. Tampilan User Dashboard Flowles yang PERSIS SAMA */}
      <div className="flex-1 min-h-0 overflow-hidden flex flex-col">
        <UserDashboardView />
      </div>
    </div>
  );
}
