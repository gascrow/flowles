'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  LayoutGrid,
  Archive,
  Trash2,
  FolderPlus,
  Folder as FolderIcon,
  ChevronDown,
  Plus,
  Check,
  Users,
  LogOut,
  X,
  Sparkles,
  Palette,
  Database,
  Settings as SettingsIcon,
  FileUp,
  FilePlus2,
  Library,
  Network,
} from 'lucide-react';
import { useWorkspace, SidebarView } from './WorkspaceContext';
import { useUserNav } from './UserNavContext';
import { useFileActions } from './FileActions';
import { useToast } from '@/components/ui/Toast';
import { FlowlesMark } from '@/components/layout/FlowlesLogo';
import { DemoInteractiveTooltip } from '@/components/demo/DemoInteractiveTooltip';

const ROLE_LABEL: Record<string, string> = {
  admin: 'Administrator',
  user: 'Aktif',
  pending: 'Menunggu Persetujuan',
};

export const UserAvatar: React.FC<{ name?: string; image?: string; size?: string }> = ({
  name = 'User',
  image,
  size = 'w-6 h-6 text-xs',
}) =>
  image && !image.startsWith('/user.png') ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={image} alt={name} className={`${size} rounded-full object-cover shrink-0`} />
  ) : (
    <div
      className={`${size} rounded-full bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 font-bold flex items-center justify-center shrink-0`}
    >
      {name.charAt(0).toUpperCase()}
    </div>
  );

export const UserSidebar: React.FC = () => {
  const router = useRouter();
  const toast = useToast();
  const { isMobileSidebarOpen, closeMobileSidebar } = useUserNav();
  const { newBlankFile, importSop, openAiDialog } = useFileActions();
  const {
    teams,
    activeTeam,
    setActiveTeam,
    createTeam,
    activeView,
    setActiveView,
    processes,
    folders,
    createFolder,
    currentUser,
    openSettings,
    isDemo,
  } = useWorkspace();

  const [isTeamMenuOpen, setIsTeamMenuOpen] = useState(false);
  const [isNewMenuOpen, setIsNewMenuOpen] = useState(false);
  const [isNewTeamModalOpen, setIsNewTeamModalOpen] = useState(false);
  const [newTeamName, setNewTeamName] = useState('');

  const archiveCount = processes.filter((p) => p.isArchived && !p.isDeleted).length;
  const trashCount = processes.filter((p) => p.isDeleted).length;
  const userName = currentUser?.name || 'User';

  const go = (v: SidebarView) => {
    setActiveView(v);
    closeMobileSidebar();
  };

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
    if (isDemo) {
      toast.info('Mode Demo', 'Pembuatan tim kerja memerlukan akun terdaftar.');
      return;
    }
    const created = createTeam(newTeamName);
    if (created) {
      toast.success('Tim berhasil dibuat', `"${created.name}" kini menjadi tim aktif.`);
      setNewTeamName('');
      setIsNewTeamModalOpen(false);
    } else {
      toast.error('Gagal membuat tim', 'Nama tim tidak boleh kosong.');
    }
  };

  const handleCreateFolder = () => {
    if (isDemo) {
      toast.info('Mode Demo', 'Pembuatan folder tim memerlukan akun terdaftar.');
      return;
    }
    const f = createFolder();
    if (f) {
      toast.success('Folder dibuat', `"${f.name}" ditambahkan ke Folder Tim.`);
      go(`folder:${f.id}`);
    }
  };

  const NavButton = ({
    view,
    label,
    icon: Icon,
    count,
  }: {
    view: SidebarView;
    label: string;
    icon: React.ElementType;
    count?: number;
  }) => {
    const active = activeView === view;
    return (
      <button
        onClick={() => go(view)}
        className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-sm transition-colors border ${
          active
            ? 'bg-neutral-100 dark:bg-neutral-800 text-neutral-900 dark:text-white font-semibold border-neutral-200 dark:border-neutral-700'
            : 'border-transparent text-neutral-600 dark:text-neutral-400 hover:bg-neutral-50 dark:hover:bg-neutral-800/60 hover:text-neutral-900 dark:hover:text-white font-medium'
        }`}
      >
        <Icon size={15} className="shrink-0" />
        <span className="flex-1 text-left truncate">{label}</span>
        {!!count && <span className="text-[11px] text-neutral-400 tabular-nums">{count}</span>}
      </button>
    );
  };

  const sidebarContent = (
    <div className="flex flex-col h-full w-full py-4 px-3 select-none bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 border-r border-neutral-200 dark:border-neutral-800">
      {/* 1. Logo + team switcher */}
      <div className="relative">
        <div className="flex items-center gap-1">
          <button
            onClick={() => setIsTeamMenuOpen(!isTeamMenuOpen)}
            className="flex-1 flex items-center gap-2.5 px-1.5 py-1.5 rounded-full hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors min-w-0"
            title="Ganti tim & akun"
          >
            <FlowlesMark className="w-6 h-6" />
            <span className="text-base font-semibold truncate">{activeTeam?.name || 'Memuat tim...'}</span>
            <ChevronDown
              size={14}
              className={`text-neutral-400 shrink-0 transition-transform ${isTeamMenuOpen ? 'rotate-180' : ''}`}
            />
          </button>
          <button
            onClick={closeMobileSidebar}
            className="md:hidden p-1.5 rounded-full text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800"
            title="Tutup Menu"
          >
            <X size={18} />
          </button>
        </div>

        {isTeamMenuOpen && (
          <>
            <div className="fixed inset-0 z-40" onClick={() => setIsTeamMenuOpen(false)} />
            <div className="absolute left-0 top-full mt-1.5 w-72 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 shadow-xl z-50 text-sm animate-in fade-in zoom-in-95">
              {/* Account status */}
              <div className="flex items-center gap-3 px-3.5 py-3 border-b border-neutral-100 dark:border-neutral-800">
                <UserAvatar name={userName} image={currentUser?.profile_image_url} size="w-9 h-9 text-base" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold truncate">{userName}</p>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 truncate">{currentUser?.email || '-'}</p>
                </div>
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-900/60 shrink-0">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  {ROLE_LABEL[currentUser?.role || 'user'] || currentUser?.role}
                </span>
              </div>

              {/* Teams */}
              <div className="p-1.5 border-b border-neutral-100 dark:border-neutral-800">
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
                    <span className="w-4 shrink-0">{t.id === activeTeam?.id && <Check size={14} />}</span>
                    <div
                      className={`w-5 h-5 rounded-full ${t.color} text-neutral-900 text-[11px] font-bold flex items-center justify-center shrink-0`}
                    >
                      {t.initial}
                    </div>
                    <span className="flex-1 truncate text-neutral-800 dark:text-neutral-200">{t.name}</span>
                  </button>
                ))}
                <button
                  onClick={() => {
                    setIsTeamMenuOpen(false);
                    setIsNewTeamModalOpen(true);
                  }}
                  className="w-full flex items-center gap-2.5 px-2 py-2 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-300"
                >
                  <span className="w-4 shrink-0" />
                  <Plus size={15} />
                  Create new
                </button>
              </div>

              <div className="p-1.5">
                <button
                  onClick={() => {
                    setIsTeamMenuOpen(false);
                    openSettings('profile');
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-200"
                >
                  <SettingsIcon size={15} />
                  Settings
                </button>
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

      {/* 2. Main nav */}
      <nav className="mt-6 space-y-0.5">
        <NavButton view="all" label="Semua File" icon={LayoutGrid} />
        <NavButton view="archive" label="Arsip" icon={Archive} count={archiveCount} />
        <NavButton view="trash" label="Sampah" icon={Trash2} count={trashCount} />
      </nav>

      {/* 3. Team folders */}
      <div className="mt-6 flex-1 min-h-0 flex flex-col">
        <div className="flex items-center justify-between px-2.5 mb-1.5">
          <span className="text-[11px] font-semibold tracking-wider text-neutral-500 dark:text-neutral-400 uppercase">
            Folder Tim
          </span>
          <DemoInteractiveTooltip
            title="Folder Tim Terstruktur"
            description="Kelompokkan naskah SOP dan diagram berdasarkan divisi atau tim kerja."
            position="top"
          >
            <button
              onClick={handleCreateFolder}
              className="p-1 rounded-full text-neutral-500 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800"
              title="Buat folder"
            >
              <FolderPlus size={14} />
            </button>
          </DemoInteractiveTooltip>
        </div>
        <div className="overflow-y-auto space-y-0.5 pr-0.5">
          {folders.length === 0 ? (
            <p className="px-2.5 py-1 text-xs text-neutral-400">Belum ada folder.</p>
          ) : (
            folders.map((f) => {
              const active = activeView === `folder:${f.id}`;
              return (
                <button
                  key={f.id}
                  onClick={() => go(`folder:${f.id}`)}
                  className={`w-full flex items-center gap-2 pl-3.5 pr-2.5 py-1.5 rounded-lg text-sm transition-colors border ${
                    active
                      ? 'bg-neutral-100 dark:bg-neutral-800 text-neutral-900 dark:text-white font-semibold border-neutral-200 dark:border-neutral-700'
                      : 'border-transparent text-neutral-600 dark:text-neutral-400 hover:bg-neutral-50 dark:hover:bg-neutral-800/60 hover:text-neutral-900 dark:hover:text-white'
                  }`}
                >
                  <FolderIcon size={13} className="shrink-0" />
                  <span className="truncate text-left flex-1">{f.name}</span>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* 4. Bottom tools */}
      <nav className="mt-4 space-y-0.5">
        <NavButton view="presets" label="Discover SOP & Preset" icon={Sparkles} />
        <NavButton view="references" label="Pustaka Referensi" icon={Library} />
        <NavButton view="portfolio" label="Peta SOP" icon={Network} />
      </nav>

      {/* 5. New File (split button) */}
      <div className="relative mt-3">
        <div className="flex rounded-lg overflow-hidden bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 shadow-2xs">
          <DemoInteractiveTooltip
            title="Buat Diagram BPMN Baru"
            description="Buka editor visual BPMN 2.0 untuk mendesain proses bisnis standar dari nol."
            position="top"
            className="flex-1"
          >
            <button
              onClick={() => {
                closeMobileSidebar();
                newBlankFile();
              }}
              className="w-full flex items-center gap-2 px-3 py-2.5 text-sm font-semibold hover:bg-neutral-800 dark:hover:bg-neutral-100 transition"
            >
              <Plus size={14} />
              File Baru
            </button>
          </DemoInteractiveTooltip>
          <button
            onClick={() => setIsNewMenuOpen(!isNewMenuOpen)}
            className="px-2.5 border-l border-white/15 dark:border-neutral-900/15 hover:bg-neutral-800 dark:hover:bg-neutral-100 transition"
            title="Opsi lainnya"
          >
            <ChevronDown size={14} className={`transition-transform ${isNewMenuOpen ? 'rotate-180' : ''}`} />
          </button>
        </div>

        {isNewMenuOpen && (
          <>
            <div className="fixed inset-0 z-40" onClick={() => setIsNewMenuOpen(false)} />
            <div className="absolute left-0 right-0 bottom-full mb-1.5 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 shadow-xl p-1.5 z-50 text-sm animate-in fade-in zoom-in-95 space-y-0.5">
              {[
                {
                  label: 'Diagram kosong',
                  icon: FilePlus2,
                  action: newBlankFile,
                  tipTitle: 'Diagram BPMN Kosong',
                  tipDesc: 'Mulai mendesain proses dari kanvas interaktif bersih.',
                },
                {
                  label: 'Buat dengan AI',
                  icon: Sparkles,
                  action: () => openAiDialog(),
                  tipTitle: 'AI BPMN Generator',
                  tipDesc: 'Generate alur diagram otomatis cukup dengan instruksi teks atau narasi SOP.',
                },
                {
                  label: 'Impor Dokumen SOP',
                  icon: FileUp,
                  action: importSop,
                  tipTitle: 'Impor Dokumen SOP',
                  tipDesc: 'Ekstrak berkas PDF, Word (.docx), atau naskah SOP menjadi diagram BPMN otomatis.',
                },
              ].map(({ label, icon: Icon, action, tipTitle, tipDesc }) => (
                <DemoInteractiveTooltip
                  key={label}
                  title={tipTitle}
                  description={tipDesc}
                  position="right"
                  className="w-full"
                >
                  <button
                    onClick={() => {
                      setIsNewMenuOpen(false);
                      closeMobileSidebar();
                      action();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-200 text-left"
                  >
                    <Icon size={15} />
                    {label}
                  </button>
                </DemoInteractiveTooltip>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Create team modal */}
      {isNewTeamModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-2xl p-6 w-full max-w-sm shadow-2xl space-y-4 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users size={18} />
                <h3 className="text-base font-bold">Buat Tim Baru</h3>
              </div>
              <button onClick={() => setIsNewTeamModalOpen(false)} className="text-neutral-400 hover:text-neutral-700 dark:hover:text-white">
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleCreateTeam} className="space-y-3">
              <div>
                <label className="text-sm text-neutral-500 dark:text-neutral-400 block mb-1">Nama tim</label>
                <input
                  type="text"
                  autoFocus
                  value={newTeamName}
                  onChange={(e) => setNewTeamName(e.target.value)}
                  placeholder="Contoh: Tim Finance & GA"
                  className="w-full h-9 px-3 text-sm rounded-full border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 outline-none focus:border-neutral-400 text-neutral-900 dark:text-white"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsNewTeamModalOpen(false)}
                  className="px-3.5 py-1.5 rounded-full text-sm font-medium text-neutral-600 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-neutral-800"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-full text-sm font-semibold bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 hover:bg-neutral-800"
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
