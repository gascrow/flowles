'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Clock,
  FileText,
  Compass,
  Trash2,
  Search,
  Bell,
  ChevronDown,
  ChevronRight,
  Plus,
  Check,
  Users,
  LogOut,
  Sun,
  Moon,
  X,
  LayoutTemplate,
  SlidersHorizontal,
} from 'lucide-react';
import { useWorkspace, NavTab } from './WorkspaceContext';
import { useUserNav } from './UserNavContext';
import { useTheme } from '@/lib/theme/ThemeContext';
import { useToast } from '@/components/ui/Toast';

const ROLE_LABEL: Record<string, string> = {
  admin: 'Administrator',
  user: 'Aktif',
  pending: 'Menunggu Persetujuan',
};

export const UserSidebar: React.FC = () => {
  const router = useRouter();
  const toast = useToast();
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
    currentUser,
  } = useWorkspace();
  const { theme, setTheme } = useTheme();

  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isThemeSubOpen, setIsThemeSubOpen] = useState(false);
  const [isTeamMenuOpen, setIsTeamMenuOpen] = useState(false);
  const [isNewTeamModalOpen, setIsNewTeamModalOpen] = useState(false);
  const [newTeamName, setNewTeamName] = useState('');

  const trashCount = processes.filter((p) => p.isDeleted).length;
  const draftCount = processes.filter((p) => !p.isDeleted && p.status === 'draft').length;

  const userName = currentUser?.name || 'User';
  const userInitial = userName.charAt(0).toUpperCase();

  const handleLogout = async () => {
    try {
      const res = await fetch('/api/auth/logout', { method: 'POST' });
      if (!res.ok) throw new Error();
      router.push('/login');
      router.refresh();
    } catch {
      toast.error('Gagal keluar', 'Silakan coba lagi.');
    }
  };

  const handleCreateTeam = (e: React.FormEvent) => {
    e.preventDefault();
    const created = createTeam(newTeamName);
    if (created) {
      toast.success('Tim berhasil dibuat', `"${created.name}" kini menjadi tim aktif.`);
      setNewTeamName('');
      setIsNewTeamModalOpen(false);
    } else {
      toast.error('Gagal membuat tim', 'Nama tim tidak boleh kosong.');
    }
  };

  const navItems: { id: NavTab; label: string; icon: React.ElementType; count: number | null }[] = [
    { id: 'recents', label: 'Recents', icon: Clock, count: null },
    { id: 'drafts', label: 'Drafts', icon: FileText, count: draftCount || null },
    { id: 'resources', label: 'Resources', icon: Compass, count: null },
    { id: 'trash', label: 'Trash', icon: Trash2, count: trashCount || null },
  ];

  const Avatar = ({ size = 'w-6 h-6 text-[11px]' }: { size?: string }) =>
    currentUser?.profile_image_url && !currentUser.profile_image_url.startsWith('/user.png') ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={currentUser.profile_image_url}
        alt={userName}
        className={`${size} rounded-full object-cover shrink-0`}
      />
    ) : (
      <div
        className={`${size} rounded-full bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 font-bold flex items-center justify-center shrink-0`}
      >
        {userInitial}
      </div>
    );

  const sidebarContent = (
    <div className="flex flex-col h-full w-full py-3 px-3 select-none bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 border-r border-neutral-200 dark:border-neutral-800">
      <div className="w-full space-y-2">
        {/* 1. Profile button + Bell */}
        <div className="relative">
          <div className="flex items-center gap-1">
            <button
              onClick={() => {
                setIsProfileOpen(!isProfileOpen);
                setIsTeamMenuOpen(false);
              }}
              className="flex-1 flex items-center gap-2 p-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors min-w-0"
              title="Akun"
            >
              <Avatar />
              <span className="text-xs font-semibold truncate">{userName}</span>
              <ChevronDown
                size={14}
                className={`text-neutral-400 shrink-0 transition-transform ${isProfileOpen ? 'rotate-180' : ''}`}
              />
            </button>

            <button
              onClick={() => toast.info('Tidak ada notifikasi baru')}
              className="w-8 h-8 rounded-lg flex items-center justify-center text-neutral-500 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800 transition shrink-0"
              title="Notifikasi"
            >
              <Bell size={16} />
            </button>

            <button
              onClick={closeMobileSidebar}
              className="md:hidden p-1.5 rounded-lg text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800"
              title="Tutup Menu"
            >
              <X size={18} />
            </button>
          </div>

          {/* Profile dropdown (status akun) */}
          {isProfileOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setIsProfileOpen(false)} />
              <div className="absolute left-0 top-full mt-1.5 w-64 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 shadow-xl z-50 text-xs animate-in fade-in zoom-in-95">
                {/* Account header */}
                <div className="flex flex-col items-center text-center px-4 pt-5 pb-4 border-b border-neutral-100 dark:border-neutral-800">
                  <Avatar size="w-14 h-14 text-lg" />
                  <p className="mt-2.5 text-sm font-semibold text-neutral-900 dark:text-white truncate max-w-full">
                    {userName}
                  </p>
                  <p className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate max-w-full">
                    {currentUser?.email || '-'}
                  </p>
                  <span className="mt-2 inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-medium bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-900/60">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                    {ROLE_LABEL[currentUser?.role || 'user'] || currentUser?.role}
                  </span>
                </div>

                {/* Theme + Settings */}
                <div className="p-1.5 border-b border-neutral-100 dark:border-neutral-800">
                  <div className="relative">
                    <button
                      onClick={() => setIsThemeSubOpen(!isThemeSubOpen)}
                      className="w-full flex items-center justify-between px-3 py-2 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-200"
                    >
                      <span className="flex items-center gap-2.5">
                        <LayoutTemplate size={15} />
                        Change theme
                      </span>
                      <ChevronRight
                        size={14}
                        className={`text-neutral-400 transition-transform ${isThemeSubOpen ? 'rotate-90' : ''}`}
                      />
                    </button>
                    {isThemeSubOpen && (
                      <div className="pl-8 pr-1 py-1 space-y-0.5">
                        {(['light', 'dark'] as const).map((t) => (
                          <button
                            key={t}
                            onClick={() => {
                              setTheme(t);
                              toast.success(t === 'dark' ? 'Mode gelap aktif' : 'Mode terang aktif');
                            }}
                            className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-600 dark:text-neutral-300"
                          >
                            <span className="flex items-center gap-2">
                              {t === 'dark' ? <Moon size={13} /> : <Sun size={13} />}
                              {t === 'dark' ? 'Gelap' : 'Terang'}
                            </span>
                            {theme === t && <Check size={13} />}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  <button
                    onClick={() => toast.info('Pengaturan akun', 'Fitur ini segera hadir.')}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-200"
                  >
                    <SlidersHorizontal size={15} />
                    Settings
                  </button>
                </div>

                {/* Logout */}
                <div className="p-1.5">
                  <button
                    onClick={handleLogout}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                  >
                    <LogOut size={15} />
                    Log out
                  </button>
                </div>
              </div>
            </>
          )}
        </div>

        {/* 3. Search */}
        <div className="relative px-0.5 pt-1">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search"
            className="w-full h-8 pl-8 pr-3 rounded-lg border border-neutral-200/80 dark:border-neutral-800 bg-neutral-50/80 dark:bg-neutral-800/50 text-neutral-900 dark:text-white text-xs outline-none focus:border-neutral-400 dark:focus:border-neutral-600 transition-colors"
          />
          <Search size={13} className="absolute left-3 top-1/2 translate-y-[-30%] text-neutral-400" />
        </div>

        {/* 2. Team switcher (di bawah profil) */}
        <div className="relative">
          <button
            onClick={() => {
              setIsTeamMenuOpen(!isTeamMenuOpen);
              setIsProfileOpen(false);
            }}
            className="w-full flex items-center gap-2 p-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors min-w-0"
            title="Ganti tim"
          >
            <div
              className={`w-5 h-5 rounded-full ${activeTeam?.color || 'bg-amber-400'} text-neutral-900 text-[10px] font-bold flex items-center justify-center shrink-0`}
            >
              {activeTeam?.initial || '·'}
            </div>
            <span className="flex-1 text-left text-xs font-semibold truncate">
              {activeTeam?.name || 'Memuat tim...'}
            </span>
            <ChevronDown
              size={14}
              className={`text-neutral-400 shrink-0 transition-transform ${isTeamMenuOpen ? 'rotate-180' : ''}`}
            />
          </button>

          {isTeamMenuOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setIsTeamMenuOpen(false)} />
              <div className="absolute left-0 top-full mt-1.5 w-72 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 shadow-xl p-1.5 z-50 text-xs animate-in fade-in zoom-in-95">
                {teams.map((t) => (
                  <button
                    key={t.id}
                    onClick={() => {
                      setActiveTeam(t);
                      setIsTeamMenuOpen(false);
                      if (t.id !== activeTeam?.id) toast.success('Tim diganti', `Sekarang di "${t.name}".`);
                    }}
                    className="w-full flex items-center gap-2.5 px-2 py-2 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 text-left"
                  >
                    <span className="w-4 shrink-0 text-neutral-900 dark:text-white">
                      {t.id === activeTeam?.id && <Check size={14} />}
                    </span>
                    <div
                      className={`w-5 h-5 rounded-full ${t.color} text-neutral-900 text-[10px] font-bold flex items-center justify-center shrink-0`}
                    >
                      {t.initial}
                    </div>
                    <span className="flex-1 truncate text-neutral-800 dark:text-neutral-200">{t.name}</span>
                    <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-md bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400 shrink-0">
                      {t.plan}
                    </span>
                  </button>
                ))}
                <div className="mt-1.5 pt-1.5 border-t border-neutral-100 dark:border-neutral-800">
                  <button
                    onClick={() => {
                      setIsTeamMenuOpen(false);
                      setIsNewTeamModalOpen(true);
                    }}
                    className="w-full flex items-center gap-2.5 px-2 py-2 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-200"
                  >
                    <span className="w-4 shrink-0" />
                    <Plus size={15} />
                    Create new
                  </button>
                </div>
              </div>
            </>
          )}
        </div>

        {/* 4. Navigation */}
        <nav className="space-y-0.5 pt-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setActiveTab(item.id);
                  closeMobileSidebar();
                }}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-all ${
                  active
                    ? 'bg-neutral-100 dark:bg-neutral-800 text-neutral-900 dark:text-white font-semibold'
                    : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-50 dark:hover:bg-neutral-800/50 hover:text-neutral-900 dark:hover:text-white'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon size={16} className={active ? 'text-neutral-900 dark:text-white' : 'text-neutral-400'} />
                  {item.label}
                </span>
                {item.count !== null && (
                  <span
                    className={`text-[10px] px-1.5 rounded-full font-semibold ${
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

      {/* Create team modal */}
      {isNewTeamModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-2xl p-6 w-full max-w-sm shadow-2xl space-y-4 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users size={18} />
                <h3 className="text-sm font-bold">Buat Tim Baru</h3>
              </div>
              <button onClick={() => setIsNewTeamModalOpen(false)} className="text-neutral-400 hover:text-neutral-700 dark:hover:text-white">
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleCreateTeam} className="space-y-3">
              <div>
                <label className="text-xs text-neutral-500 dark:text-neutral-400 block mb-1">Nama tim</label>
                <input
                  type="text"
                  autoFocus
                  value={newTeamName}
                  onChange={(e) => setNewTeamName(e.target.value)}
                  placeholder="Contoh: Tim Finance & GA"
                  className="w-full h-9 px-3 text-xs rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 outline-none focus:border-neutral-400 text-neutral-900 dark:text-white"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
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
      <aside className="hidden md:flex flex-col w-60 lg:w-64 h-full shrink-0 z-30">{sidebarContent}</aside>
      {isMobileSidebarOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div className="fixed inset-0 bg-black/40 backdrop-blur-xs" onClick={closeMobileSidebar} />
          <div className="relative flex-1 flex flex-col max-w-xs w-full bg-white dark:bg-neutral-900 shadow-2xl z-10 animate-in slide-in-from-left duration-200">
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
};
