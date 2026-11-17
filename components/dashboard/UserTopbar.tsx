'use client';

import React from 'react';
import Link from 'next/link';
import {
  Menu as MenuIcon,
  Plus,
  Sun,
  Moon,
  Workflow,
  Sparkles,
} from 'lucide-react';
import { useWorkspace } from './WorkspaceContext';
import { useUserNav } from './UserNavContext';
import { useTheme } from '@/lib/theme/ThemeContext';

export const UserTopbar: React.FC = () => {
  const { activeTeam, activeTab } = useWorkspace();
  const { toggleMobileSidebar } = useUserNav();
  const { theme, toggleTheme } = useTheme();

  const tabLabels: Record<string, string> = {
    recents: 'Recents',
    drafts: 'Drafts',
    resources: 'Resources & Templates',
    trash: 'Trash (Tempat Sampah)',
  };

  return (
    <header className="h-14 border-b border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 flex items-center justify-between px-4 sm:px-6 select-none z-20 transition-colors">
      {/* Left: Mobile Menu + Direct Workspace Name Header (Figma Aligned) */}
      <div className="flex items-center space-x-3">
        <button
          onClick={toggleMobileSidebar}
          className="md:hidden p-1.5 rounded-lg text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition"
          title="Buka Menu"
        >
          <MenuIcon size={18} />
        </button>

        {/* Direct Workspace Name instead of Logo (Figma Aligned) */}
        <div className="flex items-center space-x-2 text-xs sm:text-sm">
          <span className="font-semibold text-neutral-900 dark:text-white">
            {activeTeam.name}
          </span>
          <span className="text-neutral-300 dark:text-neutral-700">/</span>
          <span className="text-neutral-500 dark:text-neutral-400 capitalize font-medium">
            {tabLabels[activeTab] || 'Recents'}
          </span>
        </div>
      </div>

      {/* Right: Actions (NO User Profile button here per request) */}
      <div className="flex items-center space-x-2">
        {/* Quick Launch BPMN Editor Button */}
        <Link
          href="/tools"
          className="inline-flex items-center space-x-1.5 px-3.5 py-1.5 rounded-lg bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-xs font-semibold hover:bg-neutral-800 dark:hover:bg-neutral-100 transition shadow-2xs"
          title="Buat File / Buka Editor"
        >
          <Plus size={14} />
          <span>Buat File</span>
        </Link>

        {/* Theme Toggle (Sun / Moon) */}
        <button
          onClick={toggleTheme}
          className="w-8 h-8 rounded-lg flex items-center justify-center text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition border border-transparent hover:border-neutral-200 dark:hover:border-neutral-700"
          title={theme === 'dark' ? 'Ganti ke Mode Terang' : 'Ganti ke Mode Gelap'}
        >
          {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
        </button>
      </div>
    </header>
  );
};
