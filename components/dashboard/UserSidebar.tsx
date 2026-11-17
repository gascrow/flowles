'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Clock,
  FileText,
  Compass,
  Trash2,
  Workflow,
  Search,
  Bell,
  ChevronDown,
  Plus,
  Check,
  Users,
  LogOut,
  Sun,
  Moon,
  X,
  ExternalLink,
} from 'lucide-react';
import { useWorkspace, NavTab, Team } from './WorkspaceContext';
import { useUserNav } from './UserNavContext';
import { useTheme } from '@/lib/theme/ThemeContext';

export const UserSidebar: React.FC = () => {
  const router = useRouter();
  const { isMobileSidebarOpen, closeMobileSidebar } = useUserNav();
  const {
    teams,
    activeTeam,
    setActiveTeam,
    createTeam,
    activeTab,
    setActiveTab,
    searchQuery,
    setSearchQuery,
    processes,
  } = useWorkspace();
  const { theme, toggleTheme } = useTheme();

  const [isTeamMenuOpen, setIsTeamMenuOpen] = useState(false);
  const [isNewTeamModalOpen, setIsNewTeamModalOpen] = useState(false);
  const [newTeamName, setNewTeamName] = useState('');

  // Count active items vs trash items
  const trashCount = processes.filter((p) => p.isDeleted).length;
  const draftCount = processes.filter((p) => !p.isDeleted && p.status === 'draft').length;

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    router.push('/login');
    router.refresh();
  };

  const handleCreateTeam = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTeamName.trim()) return;
    createTeam(newTeamName.trim());
    setNewTeamName('');
    setIsNewTeamModalOpen(false);
  };

  const navItems = [
    {
      id: 'recents' as NavTab,
      label: 'Recents',
      icon: Clock,
      count: null,
    },
    {
      id: 'drafts' as NavTab,
      label: 'Drafts',
      icon: FileText,
      count: draftCount > 0 ? draftCount : null,
    },
    {
      id: 'resources' as NavTab,
      label: 'Resources',
      icon: Compass,
      count: null,
    },
    {
      id: 'trash' as NavTab,
      label: 'Trash',
      icon: Trash2,
      count: trashCount > 0 ? trashCount : null,
    },
  ];

  const sidebarContent = (
    <div className="flex flex-col justify-between h-full w-full py-4 px-3 select-none bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 border-r border-neutral-200 dark:border-neutral-800">
      {/* Top: Team Switcher & Notification Header (Figma Aligned) */}
      <div className="w-full space-y-3">
        {/* Workspace / Team Header matching Figma: No Logo, direct team selector + Bell */}
        <div className="relative">
          <div className="flex items-center justify-between gap-1.5 px-1 py-1">
            {/* Team Dropdown Button */}
            <button
              onClick={() => setIsTeamMenuOpen(!isTeamMenuOpen)}
              className="flex-1 flex items-center justify-between p-1.5 rounded-xl hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors text-left min-w-0 group"
              title="Ganti Tim / Ruang Kerja"
            >
              <div className="flex items-center space-x-2.5 min-w-0">
                {/* Team Initial Avatar (Figma style) */}
                <div className="w-6 h-6 rounded-md bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 font-bold text-xs flex items-center justify-center shrink-0 shadow-2xs">
                  {activeTeam.initial}
                </div>
                <span className="text-xs font-semibold text-neutral-900 dark:text-neutral-100 truncate max-w-[130px]">
                  {activeTeam.name}
                </span>
                <ChevronDown
                  size={14}
                  className={`text-neutral-400 group-hover:text-neutral-700 dark:group-hover:text-neutral-200 shrink-0 transition-transform ${
                    isTeamMenuOpen ? 'rotate-180' : ''
                  }`}
                />
              </div>

              {/* Plan Badge (Figma style: "Free") */}
              <span className="text-[10px] font-medium px-2 py-0.5 rounded-md bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400 border border-neutral-200/60 dark:border-neutral-700/60 shrink-0">
                {activeTeam.plan}
              </span>
            </button>

            {/* Notification Bell Button (Figma style) */}
            <button
              className="w-8 h-8 rounded-xl flex items-center justify-center text-neutral-500 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800 transition shrink-0 relative"
              title="Notifikasi"
            >
              <Bell size={16} />
              <span className="absolute top-2 right-2 w-1.5 h-1.5 rounded-full bg-blue-600 ring-2 ring-white dark:ring-neutral-900" />
            </button>

            {/* Mobile close button */}
            <button
              onClick={closeMobileSidebar}
              className="md:hidden p-1.5 rounded-lg text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800"
              title="Tutup Menu"
            >
              <X size={18} />
            </button>
          </div>

          {/* Team Switcher Menu Popover */}
          {isTeamMenuOpen && (
            <div
              className="absolute left-1 top-full mt-1.5 w-64 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 shadow-xl p-2 z-50 text-xs animate-in fade-in zoom-in-95"
              onMouseLeave={() => setIsTeamMenuOpen(false)}
            >
              <div className="px-2.5 py-1.5 pb-2 text-[10px] font-bold uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
                Pilih Tim / Ruang Kerja
              </div>

              <div className="space-y-0.5">
                {teams.map((t) => (
                  <button
                    key={t.id}
                    onClick={() => {
                      setActiveTeam(t);
                      setIsTeamMenuOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-left transition-colors ${
                      t.id === activeTeam.id
                        ? 'bg-neutral-100 dark:bg-neutral-800 text-neutral-900 dark:text-white font-medium'
                        : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-50 dark:hover:bg-neutral-800/60'
                    }`}
                  >
                    <div className="flex items-center space-x-2.5 min-w-0">
                      <div className="w-5 h-5 rounded-md bg-neutral-900 dark:bg-neutral-200 text-white dark:text-neutral-900 text-[10px] font-bold flex items-center justify-center shrink-0">
                        {t.initial}
                      </div>
                      <span className="truncate">{t.name}</span>
                    </div>
                    {t.id === activeTeam.id && (
                      <Check size={14} className="text-neutral-900 dark:text-white shrink-0 ml-1" />
                    )}
                  </button>
                ))}
              </div>

              <div className="pt-2 mt-2 border-t border-neutral-100 dark:border-neutral-800 space-y-0.5">
                <button
                  onClick={() => {
                    setIsTeamMenuOpen(false);
                    setIsNewTeamModalOpen(true);
                  }}
                  className="w-full flex items-center space-x-2 px-2.5 py-1.5 rounded-lg text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition"
                >
                  <Plus size={14} />
                  <span>Tambah Tim Baru</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Search input field (Figma Aligned) */}
        <div className="px-1">
          <div className="relative w-full">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search"
              className="w-full h-8 pl-8 pr-3 rounded-lg border border-neutral-200/80 dark:border-neutral-800 bg-neutral-50/80 dark:bg-neutral-800/50 text-neutral-900 dark:text-white text-xs outline-none focus:border-neutral-400 dark:focus:border-neutral-600 transition-colors"
            />
            <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-neutral-400" />
          </div>
        </div>

        {/* Sidebar Navigation Items (Figma: Recents, Drafts, Resources, Trash) */}
        <nav className="space-y-0.5 pt-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isTabActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setActiveTab(item.id);
                  closeMobileSidebar();
                }}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition-all ${
                  isTabActive
                    ? 'bg-neutral-100 dark:bg-neutral-800 text-neutral-900 dark:text-white font-semibold'
                    : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-50 dark:hover:bg-neutral-800/50 hover:text-neutral-900 dark:hover:text-white'
                }`}
              >
                <div className="flex items-center space-x-3">
                  <Icon
                    size={16}
                    className={isTabActive ? 'text-neutral-900 dark:text-white' : 'text-neutral-400'}
                  />
                  <span>{item.label}</span>
                </div>
                {item.count !== null && (
                  <span
                    className={`text-[10px] px-1.5 py-0.2 rounded-full font-semibold ${
                      item.id === 'trash'
                        ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
                        : 'bg-neutral-200/70 dark:bg-neutral-700 text-neutral-700 dark:text-neutral-300'
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Section */}
      <div className="space-y-2 pt-3 border-t border-neutral-100 dark:border-neutral-800">
        {/* Workspace BPMN Button */}
        <Link
          href="/tools"
          className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition"
        >
          <div className="flex items-center space-x-2.5">
            <Workflow size={15} />
            <span>Buka Editor BPMN</span>
          </div>
          <ExternalLink size={12} className="text-neutral-400" />
        </Link>

        {/* Theme Switcher and Logout Buttons */}
        <div className="flex items-center justify-between pt-1 px-1">
          <button
            onClick={toggleTheme}
            className="flex items-center space-x-2 text-xs text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white transition"
            title="Ganti Tema"
          >
            {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
            <span>{theme === 'dark' ? 'Mode Terang' : 'Mode Gelap'}</span>
          </button>

          <button
            onClick={handleLogout}
            className="p-1.5 text-neutral-400 hover:text-rose-600 transition"
            title="Keluar (Logout)"
          >
            <LogOut size={16} />
          </button>
        </div>
      </div>

      {/* Modal Tambah Tim Baru */}
      {isNewTeamModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-2xl p-6 w-full max-w-sm shadow-2xl space-y-4 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Users size={18} className="text-neutral-900 dark:text-white" />
                <h3 className="text-sm font-bold text-neutral-900 dark:text-white">
                  Buat Tim Baru
                </h3>
              </div>
              <button
                onClick={() => setIsNewTeamModalOpen(false)}
                className="text-neutral-400 hover:text-neutral-600 dark:hover:text-white"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleCreateTeam} className="space-y-3">
              <div>
                <label className="text-xs text-neutral-500 dark:text-neutral-400 block mb-1">
                  Nama Tim / Workspace
                </label>
                <input
                  type="text"
                  required
                  value={newTeamName}
                  onChange={(e) => setNewTeamName(e.target.value)}
                  placeholder="Contoh: Tim Finance & GA"
                  className="w-full h-9 px-3 text-xs rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 outline-none focus:border-neutral-400 text-neutral-900 dark:text-white"
                />
              </div>

              <div className="flex justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsNewTeamModalOpen(false)}
                  className="px-3.5 py-1.5 rounded-lg text-xs font-medium text-neutral-600 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-neutral-800"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 hover:bg-neutral-800"
                >
                  Buat Tim
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex flex-col w-60 lg:w-64 h-full shrink-0 z-30">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {isMobileSidebarOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-xs transition-opacity"
            onClick={closeMobileSidebar}
          />
          <div className="relative flex-1 flex flex-col max-w-xs w-full bg-white dark:bg-neutral-900 shadow-2xl z-10 animate-in slide-in-from-left duration-200">
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
};
