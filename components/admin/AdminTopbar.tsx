'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Bell, Sun, Moon, LogOut, Wrench, Shield, ChevronDown, Menu as MenuIcon } from 'lucide-react';
import { AuthUser } from '@/lib/auth/session';
import { useTheme } from '@/lib/theme/ThemeContext';
import { useAdminNav } from './AdminNavContext';

interface AdminTopbarProps {
  currentPage?: string;
}

export const AdminTopbar: React.FC<AdminTopbarProps> = ({ currentPage = 'Admin' }) => {
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const { toggleMobileSidebar } = useAdminNav();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);

  useEffect(() => {
    fetch('/api/auth/me')
      .then(async (res) => {
        if (res.ok) {
          const data = await res.json();
          setUser(data.user);
        }
      })
      .catch(() => {});
  }, []);

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    try {
      localStorage.removeItem('flowles_token');
    } catch {
      // ignore
    }
    router.push('/login');
    router.refresh();
  };

  return (
    <header className="h-16 border-b border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 flex items-center justify-between px-4 sm:px-8 select-none z-20 transition-colors">
      {/* Left: Mobile hamburger + Breadcrumbs */}
      <div className="flex items-center space-x-3">
        <button
          onClick={toggleMobileSidebar}
          className="md:hidden p-2 rounded-xl text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
          title="Buka Menu"
        >
          <MenuIcon size={20} />
        </button>

        <div className="flex items-center space-x-1.5 text-sm sm:text-base">
          <span className="text-neutral-400 dark:text-neutral-500 font-medium">Dashboard</span>
          <span className="text-neutral-300 dark:text-neutral-600">/</span>
          <span className="text-black dark:text-white font-semibold tracking-tight">{currentPage}</span>
        </div>
      </div>

      {/* Right: Actions */}
      <div className="flex items-center space-x-2.5 sm:space-x-3.5">
        {/* Notification Button */}
        <button
          type="button"
          className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 flex items-center justify-center text-neutral-700 dark:text-neutral-300 transition-colors"
          title="Notifikasi"
        >
          <Bell size={17} />
        </button>

        {/* Theme Toggle Button */}
        <button
          type="button"
          onClick={toggleTheme}
          className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 flex items-center justify-center text-neutral-700 dark:text-neutral-300 transition-colors"
          title={theme === 'dark' ? 'Ganti ke Mode Terang' : 'Ganti ke Mode Gelap'}
        >
          {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
        </button>

        {/* Profile Avatar & Dropdown */}
        <div className="relative">
          <button
            onClick={() => setIsProfileMenuOpen(!isProfileMenuOpen)}
            className="flex items-center space-x-2.5 p-1 rounded-full hover:ring-2 hover:ring-neutral-200 dark:hover:ring-neutral-700 transition-all"
            title="Menu Akun"
          >
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 flex items-center justify-center font-bold text-xs shadow-xs">
              {user?.name ? user.name.slice(0, 2).toUpperCase() : 'AD'}
            </div>
            <div className="hidden sm:flex flex-col text-left pr-1">
              <span className="text-xs font-semibold text-neutral-900 dark:text-white leading-tight">
                {user?.name || 'Administrator'}
              </span>
              <span className="text-[10px] font-medium text-neutral-400 dark:text-neutral-500 uppercase tracking-wider">
                {user?.role || 'admin'}
              </span>
            </div>
            <ChevronDown size={14} className="text-neutral-400 hidden sm:block" />
          </button>

          {isProfileMenuOpen && (
            <div
              className="absolute right-0 top-full mt-2 w-56 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-2xl py-2 z-50 text-sm animate-in fade-in zoom-in-95"
              onMouseLeave={() => setIsProfileMenuOpen(false)}
            >
              <div className="px-4 py-2 border-b border-neutral-100 dark:border-neutral-800">
                <p className="font-semibold text-neutral-900 dark:text-white truncate">{user?.name || 'Administrator'}</p>
                <p className="text-[11px] text-neutral-400 dark:text-neutral-500 truncate">{user?.email || 'admin@flowles.local'}</p>
              </div>

              <Link
                href="/tools"
                className="flex items-center space-x-2.5 px-4 py-2.5 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-200 transition-colors"
                onClick={() => setIsProfileMenuOpen(false)}
              >
                <Wrench size={15} className="text-neutral-500" />
                <span>User Tools</span>
              </Link>

              <Link
                href="/admin/settings"
                className="flex items-center space-x-2.5 px-4 py-2.5 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-200 transition-colors"
                onClick={() => setIsProfileMenuOpen(false)}
              >
                <Shield size={15} className="text-neutral-500" />
                <span>Pengaturan Sistem</span>
              </Link>

              <div className=" dark:border-neutral-800" />

              <button
                onClick={handleLogout}
                className="w-full flex items-center rounded-xl space-x-2.5 px-4 mx-2 py-2.5 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-rose-600 dark:text-rose-400 text-left transition-colors font-medium"
              >
                <LogOut size={15} />
                <span>Keluar</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
