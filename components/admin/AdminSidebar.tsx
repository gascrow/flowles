'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutGrid,
  Users,
  Settings,
  Menu,
  Wrench,
  LogOut,
  ChevronRight,
  ExternalLink,
  X,
} from 'lucide-react';
import { FlowlesLogo } from '@/components/layout/FlowlesLogo';
import { useAdminNav } from './AdminNavContext';

export const AdminSidebar: React.FC = () => {
  const pathname = usePathname();
  const router = useRouter();
  const { isMobileSidebarOpen, closeMobileSidebar } = useAdminNav();
  const [isMoreOpen, setIsMoreOpen] = useState(false);

  const navItems = [
    {
      label: 'Dashboard',
      href: '/admin',
      icon: LayoutGrid,
      active: pathname === '/admin',
    },
    {
      label: 'User Management',
      href: '/admin/users',
      icon: Users,
      active: pathname.startsWith('/admin/users'),
    },
    {
      label: 'Settings',
      href: '/admin/settings',
      icon: Settings,
      active: pathname.startsWith('/admin/settings'),
    },
  ];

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

  const navLinks = (
    <div className="flex flex-col justify-between h-full w-full py-6 px-5 select-none bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100">
      {/* Top: Logo, Close (mobile only), and Navigation Items */}
      <div className="w-full">
        <div className="px-1 mb-8 flex items-center justify-between">
          <Link href="/admin" onClick={closeMobileSidebar} className="inline-flex items-center shrink-0" title="Flowles Admin">
            <FlowlesLogo className="h-8 w-auto shrink-0" />
          </Link>
          <button
            onClick={closeMobileSidebar}
            className="md:hidden p-1.5 rounded-xl text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800 transition"
            title="Tutup Menu"
          >
            <X size={18} />
          </button>
        </div>

        {/* Navigation Items */}
        <nav className="space-y-1 w-full">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={closeMobileSidebar}
                className={`flex items-center space-x-3.5 px-3.5 py-3 rounded-2xl transition-all font-medium text-sm w-full ${
                  item.active
                    ? 'text-black dark:text-white font-semibold bg-neutral-100 dark:bg-neutral-800'
                    : 'text-neutral-500 dark:text-neutral-400 hover:text-black dark:hover:text-white hover:bg-neutral-50 dark:hover:bg-neutral-800/50'
                }`}
              >
                <Icon
                  size={19}
                  className={item.active ? 'text-black dark:text-white' : 'text-neutral-400 dark:text-neutral-500'}
                  strokeWidth={item.active ? 2.4 : 2}
                />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Bottom: More / Quick Menu */}
      <div className="relative pt-4 border-t border-neutral-100 dark:border-neutral-800 w-full">
        <button
          onClick={() => setIsMoreOpen(!isMoreOpen)}
          className="w-full flex items-center justify-between px-3.5 py-3 rounded-2xl text-black dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors font-medium text-sm"
        >
          <div className="flex items-center space-x-3.5">
            <Menu size={18} strokeWidth={2} />
            <span>More</span>
          </div>
          <ChevronRight
            size={16}
            className={`text-neutral-400 transition-transform ${isMoreOpen ? 'rotate-90' : ''}`}
          />
        </button>

        {isMoreOpen && (
          <div
            className="absolute bottom-full left-0 mb-2 w-full bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-2xl shadow-xl p-2 z-50 text-xs animate-in fade-in zoom-in-95"
            onMouseLeave={() => setIsMoreOpen(false)}
          >
            <Link
              href="/tools"
              className="flex items-center space-x-2.5 px-3 py-2.5 rounded-xl hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-800 dark:text-neutral-200 transition-colors"
              onClick={() => {
                setIsMoreOpen(false);
                closeMobileSidebar();
              }}
            >
              <Wrench size={15} className="text-neutral-600 dark:text-neutral-400" />
              <span className="font-medium">Buka User Tools</span>
              <ExternalLink size={12} className="text-neutral-400 ml-auto" />
            </Link>

            <button
              onClick={() => {
                setIsMoreOpen(false);
                closeMobileSidebar();
                handleLogout();
              }}
              className="w-full flex items-center space-x-2.5 px-3 py-2.5 rounded-xl hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600 dark:text-rose-400 transition-colors text-left font-medium"
            >
              <LogOut size={15} />
              <span>Keluar (Logout)</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Fixed Permanent Sidebar: EXACT w-64, never shrinks, border seamlessly attached */}
      <aside className="hidden md:flex w-64 min-w-[16rem] max-w-[16rem] h-screen border-r border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shrink-0 z-30">
        {navLinks}
      </aside>

      {/* Mobile Drawer Backdrop */}
      {isMobileSidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 backdrop-blur-xs md:hidden animate-in fade-in"
          onClick={closeMobileSidebar}
        />
      )}

      {/* Mobile Slide-in Drawer: EXACT SAME w-64 width, seamless */}
      <div
        className={`fixed inset-y-0 left-0 z-50 w-64 min-w-[16rem] max-w-[16rem] border-r border-neutral-200 dark:border-neutral-800 md:hidden transform transition-transform duration-200 ease-in-out shadow-xl ${
          isMobileSidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {navLinks}
      </div>
    </>
  );
};
