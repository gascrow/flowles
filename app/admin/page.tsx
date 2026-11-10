'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Users,
  Shield,
  UserCheck,
  Cpu,
  ArrowRight,
  CheckCircle2,
  RefreshCw,
  Wrench,
  Settings as SettingsIcon,
  Clock,
} from 'lucide-react';
import { AdminTopbar } from '@/components/admin/AdminTopbar';
import { StatCard } from '@/components/admin/StatCard';

interface DashboardStats {
  totalUsers: number;
  adminCount: number;
  userCount: number;
  pendingCount: number;
  aiConfigured: boolean;
  aiModelId: string | null;
  aiSource: string;
}

export default function AdminDashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [pendingUsers, setPendingUsers] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);

  const fetchDashboardData = async () => {
    try {
      const res = await fetch('/api/admin/stats');
      if (res.ok) {
        const data = await res.json();
        setStats(data.stats);
      }

      const usersRes = await fetch('/api/admin/users?query=');
      if (usersRes.ok) {
        const usersData = await usersRes.json();
        const allUsers = Array.isArray(usersData?.users) ? usersData.users : [];
        setPendingUsers(allUsers.filter((u: any) => u.role === 'pending'));
      }
    } catch {
      // ignore
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const handleApproveUser = async (userId: string) => {
    setActionLoadingId(userId);
    try {
      const res = await fetch(`/api/admin/users/${userId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: 'user' }),
      });
      if (res.ok) {
        await fetchDashboardData();
      }
    } catch {
      // ignore
    } finally {
      setActionLoadingId(null);
    }
  };

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden bg-[#fafbfc] dark:bg-neutral-950 transition-colors">
      <AdminTopbar currentPage="Admin" />

      <main className="flex-1 overflow-y-auto p-5 sm:p-8 lg:p-10 space-y-6 sm:space-y-8">
        {/* Figma Heading: Hello, Admin */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl sm:text-4xl font-normal text-neutral-900 dark:text-white tracking-tight">
              Hello, <span className="font-bold italic">Admin</span>
            </h1>
            <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-1">
              Pusat kendali Flowles. Kelola akses pengguna dan konfigurasi model AI.
            </p>
          </div>

          <div className="flex items-center space-x-2.5">
            <button
              onClick={fetchDashboardData}
              disabled={isLoading}
              className="p-2.5 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 text-neutral-600 dark:text-neutral-300 hover:text-black dark:hover:text-white hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-colors"
              title="Perbarui Data"
            >
              <RefreshCw size={15} className={isLoading ? 'animate-spin' : ''} />
            </button>
            <Link
              href="/tools"
              className="inline-flex items-center space-x-2 px-4 sm:px-5 py-2.5 rounded-full bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-xs sm:text-sm font-medium hover:bg-neutral-800 dark:hover:bg-neutral-100 transition shadow-xs"
            >
              <Wrench size={14} />
              <span>User Tools</span>
            </Link>
          </div>
        </div>

        {/* 4 White Stat Cards (Pure white, matching Figma, no black) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
          <StatCard
            title="Total Pengguna"
            value={stats ? stats.totalUsers : '-'}
            subtitle="Akun terdaftar di database"
            icon={Users}
          />
          <StatCard
            title="Administrator"
            value={stats ? stats.adminCount : '-'}
            subtitle="Akses penuh manajemen"
            icon={Shield}
            badge="Admin"
            badgeColor="neutral"
          />
          <StatCard
            title="User Aktif"
            value={stats ? stats.userCount : '-'}
            subtitle="Dapat membuat diagram BPMN"
            icon={UserCheck}
            badge="Aktif"
            badgeColor="emerald"
          />
          <StatCard
            title="Status AI Model"
            value={stats?.aiConfigured ? 'Ready' : 'Not Set'}
            subtitle={stats?.aiModelId ? `Model: ${stats.aiModelId}` : 'Konfigurasikan di Settings'}
            icon={Cpu}
            badge={stats?.aiConfigured ? 'Terkoneksi' : 'Belum Konfig'}
            badgeColor={stats?.aiConfigured ? 'emerald' : 'amber'}
          />
        </div>

        {/* Pending Approvals Notice Banner - Clean & Tasteful */}
        {pendingUsers.length > 0 && (
          <div className="rounded-[24px] border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-5 sm:p-6 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <div className="flex items-center space-x-3">
                <div className="w-8 h-8 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border border-amber-200/80 dark:border-amber-900/50 flex items-center justify-center">
                  <Clock size={16} />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-semibold text-neutral-900 dark:text-white">
                    Menunggu Persetujuan Akun ({pendingUsers.length})
                  </h3>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    Pengguna berikut mendaftar dan memerlukan persetujuan admin.
                  </p>
                </div>
              </div>
              <Link
                href="/admin/users"
                className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 hover:text-black dark:hover:text-white inline-flex items-center space-x-1"
              >
                <span>Kelola di User Management</span>
                <ArrowRight size={13} />
              </Link>
            </div>

            <div className="divide-y divide-neutral-100 dark:divide-neutral-800 border border-neutral-100 dark:border-neutral-800 rounded-xl overflow-hidden">
              {pendingUsers.slice(0, 3).map((user: any) => (
                <div
                  key={user.id}
                  className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-neutral-50/50 dark:bg-neutral-900/50"
                >
                  <div>
                    <h4 className="text-xs sm:text-sm font-semibold text-neutral-900 dark:text-white">{user.name}</h4>
                    <p className="text-[11px] text-neutral-500 dark:text-neutral-400">{user.email}</p>
                  </div>
                  <div className="flex items-center space-x-2">
                    <button
                      onClick={() => handleApproveUser(user.id)}
                      disabled={actionLoadingId === user.id}
                      className="px-3.5 py-1.5 rounded-full bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 hover:bg-neutral-800 dark:hover:bg-neutral-100 text-xs font-medium flex items-center space-x-1.5 transition disabled:opacity-50"
                    >
                      {actionLoadingId === user.id ? (
                        <RefreshCw size={11} className="animate-spin" />
                      ) : (
                        <CheckCircle2 size={12} />
                      )}
                      <span>Setujui Akun</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Quick Management Shortcuts */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6">
          {/* Card: User Management Shortcut */}
          <div className="rounded-[24px] border border-neutral-200 dark:border-neutral-800 p-6 sm:p-7 bg-white dark:bg-neutral-900 hover:border-neutral-300 dark:hover:border-neutral-700 transition-all shadow-xs flex flex-col justify-between">
            <div>
              <div className="w-10 h-10 rounded-xl bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center text-neutral-800 dark:text-neutral-200 mb-4">
                <Users size={19} />
              </div>
              <h3 className="text-lg font-semibold text-neutral-900 dark:text-white mb-1">Manajemen Pengguna</h3>
              <p className="text-xs sm:text-sm text-neutral-500 dark:text-neutral-400 leading-relaxed mb-6">
                Tambah pengguna baru, ubah peran (Admin / User), dan kelola status aktivasi akun pengguna.
              </p>
            </div>
            <Link
              href="/admin/users"
              className="inline-flex items-center space-x-2 text-xs sm:text-sm font-semibold text-neutral-900 dark:text-white hover:underline"
            >
              <span>Buka User Management</span>
              <ArrowRight size={15} />
            </Link>
          </div>

          {/* Card: AI Settings Shortcut */}
          <div className="rounded-[24px] border border-neutral-200 dark:border-neutral-800 p-6 sm:p-7 bg-white dark:bg-neutral-900 hover:border-neutral-300 dark:hover:border-neutral-700 transition-all shadow-xs flex flex-col justify-between">
            <div>
              <div className="w-10 h-10 rounded-xl bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center text-neutral-800 dark:text-neutral-200 mb-4">
                <SettingsIcon size={19} />
              </div>
              <h3 className="text-lg font-semibold text-neutral-900 dark:text-white mb-1">Pengaturan Model AI</h3>
              <p className="text-xs sm:text-sm text-neutral-500 dark:text-neutral-400 leading-relaxed mb-6">
                Hubungkan API token backend dan pilih model bahasa (OpenAI, Ollama, Gemini) untuk generator BPMN.
              </p>
            </div>
            <Link
              href="/admin/settings"
              className="inline-flex items-center space-x-2 text-xs sm:text-sm font-semibold text-neutral-900 dark:text-white hover:underline"
            >
              <span>Buka Pengaturan AI</span>
              <ArrowRight size={15} />
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
