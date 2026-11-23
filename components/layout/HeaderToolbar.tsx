'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ViewMode } from '@/lib/types/process';
import { FlowlesLogo } from './FlowlesLogo';
import {
  Download,
  Eye,
  FileText,
  Play,
  ShieldCheck,
  Layers,
  PanelRightClose,
  PanelRightOpen,
  Save as SaveIcon,
  Check,
  Shield,
  LogOut,
  ChevronDown,
  User,
  Sun,
  Moon,
  LayoutGrid,
} from 'lucide-react';
import { AuthUser } from '@/lib/auth/session';
import { loadCurrentUser } from '@/lib/auth/clientSession';
import { useTheme } from '@/lib/theme/ThemeContext';
import { WorkspaceSettingsMenu } from '@/components/workspace/WorkspaceSettingsMenu';

interface HeaderToolbarProps {
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  fileName: string;
  onFileNameChange: (name: string) => void;
  onExportBpmn: () => void;
  onExportSvg?: () => void;
  /** Open the PermenPAN-RB SOP document editor (PDF). */
  onOpenSopDocument?: () => void;
  onToggleChat: () => void;
  isChatOpen: boolean;
  hasDiagram: boolean;
  onOpenSimulationModal?: () => void;
  onOpenValidationModal?: () => void;
  isSwimlane: boolean;
  onToggleSwimlane: () => void;
  /** Return false when saving failed so the button shows an error instead of "Saved". */
  onSave?: () => void | boolean | Promise<boolean>;
  /**
   * none: nothing to save yet; saved: everything is stored (generated diagrams and chat save
   * automatically); dirty: manual edits (canvas, title, SOP text) that Simpan will store.
   */
  saveState?: 'none' | 'saved' | 'dirty';
}

export const HeaderToolbar: React.FC<HeaderToolbarProps> = ({
  viewMode,
  onViewModeChange,
  fileName,
  onFileNameChange,
  onExportBpmn,
  onExportSvg,
  onOpenSopDocument,
  onToggleChat,
  isChatOpen,
  hasDiagram,
  onOpenSimulationModal,
  onOpenValidationModal,
  isSwimlane,
  onToggleSwimlane,
  onSave,
  saveState = 'dirty',
}) => {
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [tempTitle, setTempTitle] = useState(fileName);
  const [isMoreMenuOpen, setIsMoreMenuOpen] = useState(false);
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);

  useEffect(() => {
    loadCurrentUser().then((u) => u && setUser(u));
  }, []);

  const handleTitleSubmit = () => {
    setIsEditingTitle(false);
    if (tempTitle.trim()) {
      onFileNameChange(tempTitle.trim());
    } else {
      setTempTitle(fileName);
    }
  };

  const handleSaveClick = async () => {
    if (isSaving) return;
    setIsSaving(true);
    const ok = onSave ? (await onSave()) !== false : true;
    setIsSaving(false);
    setSaveFailed(!ok);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  // Ctrl+S / Cmd+S saves manual changes (instead of the browser's "save page").
  const saveRef = React.useRef({ handleSaveClick, saveState });
  saveRef.current = { handleSaveClick, saveState };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== 's' || !(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey) return;
      e.preventDefault();
      if (saveRef.current.saveState === 'dirty') saveRef.current.handleSaveClick();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    router.push('/login');
    router.refresh();
  };

  return (
    <header className="h-[50px] border-b border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 px-3 sm:px-6 select-none relative z-50 transition-colors">
      {/* Left: Brand Logo + File Title + Options */}
      <div className="flex items-center gap-3 min-w-0">
        <Link href="/" title="Flowles" className="inline-flex items-center shrink-0">
          <FlowlesLogo className="h-6 w-auto shrink-0" />
        </Link>

        <div className="flex items-center gap-1 min-w-0">
          {isEditingTitle ? (
            <input
              type="text"
              value={tempTitle}
              autoFocus
              onChange={(e) => setTempTitle(e.target.value)}
              onBlur={handleTitleSubmit}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleTitleSubmit();
                if (e.key === 'Escape') {
                  setTempTitle(fileName);
                  setIsEditingTitle(false);
                }
              }}
              className="min-w-0 w-full max-w-[320px] text-base font-sm text-neutral-900 dark:text-white border border-neutral-300 dark:border-neutral-600 rounded-lg px-3 py-1 outline-none bg-neutral-50 dark:bg-neutral-800"
            />
          ) : (
            <h1
              onClick={() => setIsEditingTitle(true)}
              className="min-w-0 truncate whitespace-nowrap text-base font-sm text-neutral-900 dark:text-white cursor-pointer hover:bg-neutral-100 dark:hover:bg-neutral-800 px-2 py-1 rounded-lg transition-colors"
              title={`${fileName} (klik untuk mengubah nama)`}
            >
              {fileName}
            </h1>
          )}

          {/* More Menu Dropdown (•••) */}
          <div className="relative">
            <button
              onClick={() => setIsMoreMenuOpen(!isMoreMenuOpen)}
              className="w-8 h-8 rounded-full flex items-center justify-center text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors text-xs font-bold"
              title="Opsi Lanjutan Dokumen & Ekspor"
            >
              •••
            </button>

            {isMoreMenuOpen && (
              <>
                <div className="fixed inset-0 z-40 bg-transparent" onClick={() => setIsMoreMenuOpen(false)} />
                <div
                  className="absolute top-full left-0 mt-2 w-56 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-2xl shadow-2xl py-2 z-50 text-xs text-neutral-800 dark:text-neutral-200 animate-in fade-in zoom-in-95"
                >
                  <div className="px-3 py-1 text-[10px] uppercase font-bold text-neutral-400 dark:text-neutral-500">
                    Ekspor & Unduhan
                  </div>
                  <button
                    onClick={() => {
                      setIsMoreMenuOpen(false);
                      onExportBpmn();
                    }}
                    disabled={!hasDiagram}
                    className="w-full text-left px-3.5 py-2 hover:bg-neutral-100 dark:hover:bg-neutral-800 flex items-center space-x-2 disabled:opacity-40"
                  >
                    <Download size={14} className="text-neutral-500" />
                    <span>Unduh .bpmn (AlurKerja / Camunda 7)</span>
                  </button>
                  {onExportSvg && (
                    <button
                      onClick={() => {
                        setIsMoreMenuOpen(false);
                        onExportSvg();
                      }}
                      disabled={!hasDiagram}
                      className="w-full text-left px-3.5 py-2 hover:bg-neutral-100 dark:hover:bg-neutral-800 flex items-center space-x-2 disabled:opacity-40"
                    >
                      <Download size={14} className="text-neutral-500" />
                      <span>Unduh .svg (Gambar)</span>
                    </button>
                  )}
                  {onOpenSopDocument && (
                    <button
                      onClick={() => {
                        setIsMoreMenuOpen(false);
                        onOpenSopDocument();
                      }}
                      disabled={!hasDiagram}
                      className="w-full text-left px-3.5 py-2 hover:bg-neutral-100 dark:hover:bg-neutral-800 flex items-center space-x-2 disabled:opacity-40"
                    >
                      <FileText size={16} className="text-blue-600 dark:text-blue-400" />
                      <span>Dokumen SOP</span>
                    </button>
                  )}

                  <div className="border-t border-neutral-100 dark:border-neutral-800 my-1" />
                  <div className="px-3 py-1 text-[10px] uppercase font-bold text-neutral-400 dark:text-neutral-500">
                    Fitur Pemodelan
                  </div>

                  <button
                    onClick={() => {
                      setIsMoreMenuOpen(false);
                      onToggleSwimlane();
                    }}
                    className="w-full text-left px-3.5 py-2 hover:bg-neutral-100 dark:hover:bg-neutral-800 flex items-center space-x-2"
                  >
                    <Layers size={14} className="text-blue-600 dark:text-blue-400" />
                    <span>{isSwimlane ? 'Matikan Swimlane' : 'Aktifkan Multi-Lane Swimlane'}</span>
                  </button>

                  {onOpenSimulationModal && (
                    <button
                      onClick={() => {
                        setIsMoreMenuOpen(false);
                        onOpenSimulationModal();
                      }}
                      className="w-full text-left px-3.5 py-2 hover:bg-neutral-100 dark:hover:bg-neutral-800 flex items-center space-x-2"
                    >
                      <Play size={14} className="text-emerald-600 dark:text-emerald-400" />
                      <span>Simulasi Alur Proses</span>
                    </button>
                  )}

                  {onOpenValidationModal && (
                    <button
                      onClick={() => {
                        setIsMoreMenuOpen(false);
                        onOpenValidationModal();
                      }}
                      className="w-full text-left px-3.5 py-2 hover:bg-neutral-100 dark:hover:bg-neutral-800 flex items-center space-x-2"
                    >
                      <ShieldCheck size={14} className="text-blue-600 dark:text-blue-400" />
                      <span>Periksa Kualitas BPMN</span>
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Center: Segmented Switcher Docs | Split | Canvas (matching Figma) */}
      <div className="flex items-center">
        <div className="flex items-center bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 p-1 rounded-full shadow-2xs transition-colors">
          <button
            onClick={() => onViewModeChange('document')}
            className={`px-3 lg:px-5 py-1 text-sm rounded-full transition-all ${
              viewMode === 'document'
                ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 font-sm shadow-xs'
                : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 font-normal'
            }`}
          >
            Docs
          </button>
          <button
            onClick={() => onViewModeChange('both')}
            className={`px-3 lg:px-5 py-1 text-sm rounded-full transition-all ${
              viewMode === 'both'
                ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 font-sm shadow-xs'
                : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 font-normal'
            }`}
          >
            Split
          </button>
          <button
            onClick={() => onViewModeChange('canvas')}
            className={`px-3 lg:px-5 py-1 text-sm rounded-full transition-all ${
              viewMode === 'canvas'
                ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 font-sm shadow-xs'
                : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 font-normal'
            }`}
          >
            Canvas
          </button>
        </div>
      </div>

      {/* Right: Save Button, Theme Toggle, AI Button & User Avatar */}
      <div className="flex items-center gap-2 lg:gap-3 min-w-0 justify-end">
        {/* SOP document (PermenPAN-RB) as PDF */}
        {onOpenSopDocument && hasDiagram && (
          <button
            onClick={onOpenSopDocument}
            className="hidden md:inline-flex shrink-0 items-center gap-1.5 h-8 px-2.5 xl:px-3.5 rounded-[20px] border border-neutral-300 dark:border-neutral-700 text-xs font-medium text-neutral-900 dark:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
            title="Buat dokumen SOP format PermenPAN-RB dan unduh sebagai PDF"
          >
            <Eye size={16} />
            <span className='hidden xl:inline'>Preview</span>
          </button>
        )}

        {/* Save Button from Figma: outline pill border-[#acacac] rounded-[20px] */}
        <button
          onClick={handleSaveClick}
          className="shrink-0 disabled:opacity-40 disabled:cursor-not-allowed h-8 px-2.5 xl:px-5 rounded-[20px] border border-[#acacac] dark:border-neutral-700 hover:border-black dark:hover:border-white text-black dark:text-white text-xs sm:text-sm font-sm flex items-center space-x-1.5 sm:space-x-2 transition-colors"
          title={
            saveState === 'dirty'
              ? 'Ada perubahan manual (kanvas, judul, atau naskah SOP) yang belum disimpan. Klik untuk menyimpan.'
              : saveState === 'saved'
                ? 'Semua perubahan sudah tersimpan. Diagram buatan AI dan percakapan chat tersimpan otomatis.'
                : 'Belum ada diagram untuk disimpan.'
          }
          disabled={isSaving || saveState === 'none'}
        >
          {savedNotice && saveFailed ? (
            <span className="text-rose-600 dark:text-rose-400 font-semibold">Gagal menyimpan</span>
          ) : isSaving ? (
            <span className="hidden sm:inline">Menyimpan...</span>
          ) : savedNotice ? (
            <>
              <Check size={15} className="text-emerald-600 dark:text-emerald-400" />
              <span className="text-emerald-700 dark:text-emerald-400 font-semibold hidden xl:inline">Tersimpan</span>
            </>
          ) : saveState === 'saved' ? (
            <>
              <Check size={15} className="text-neutral-500 dark:text-neutral-400" />
              <span className="hidden xl:inline text-neutral-500 dark:text-neutral-400">Tersimpan</span>
            </>
          ) : (
            <>
              <SaveIcon size={15} />
              <span className="hidden xl:inline">Simpan</span>
              {saveState === 'dirty' && <span className="w-1.5 h-1.5 rounded-full bg-amber-500" aria-label="ada perubahan belum disimpan" />}
            </>
          )}
        </button>

        <WorkspaceSettingsMenu />

        {/* Theme Toggle Button */}
        <button
          type="button"
          onClick={toggleTheme}
          className="shrink-0 w-8 h-8 rounded-full bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 flex items-center justify-center text-neutral-700 dark:text-neutral-300 transition-colors"
          title={theme === 'dark' ? 'Ganti ke Mode Terang' : 'Ganti ke Mode Gelap'}
        >
          {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
        </button>

        {/* Close Button from Figma: black pill rounded-[20px] with Sparkle */}
        <button
          onClick={onToggleChat}
          className={`shrink-0 h-8 px-2.5 xl:px-4 rounded-[20px] text-sm font-sm flex items-center gap-1.5 transition-all ${
            isChatOpen
              ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 hover:bg-neutral-800 dark:hover:bg-neutral-100 shadow-xs'
              : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-800 dark:text-neutral-200 hover:bg-neutral-200 dark:hover:bg-neutral-700'
          }`}
          title={isChatOpen ? 'Sembunyikan panel Flowles AI' : 'Tampilkan panel Flowles AI'}
          aria-pressed={isChatOpen}
        >
          {isChatOpen ? <PanelRightClose size={15} /> : <PanelRightOpen size={15} />}
          <span className="hidden xl:inline">Flowles AI</span>
        </button>

        {/* User Profile Avatar with Role & Menu */}
        <div className="relative pl-1">
          <button
            onClick={() => setIsProfileMenuOpen(!isProfileMenuOpen)}
            className="w-8 h-8 rounded-full bg-blue-500 text-white flex items-center justify-center font-bold text-sm shadow-sm hover:ring-2 hover:ring-neutral-200 transition-all overflow-hidden"
            title="Menu Akun"
          >
            {user?.name ? user.name.slice(0, 2).toUpperCase() : <User size={18} />}
          </button>

          {isProfileMenuOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setIsProfileMenuOpen(false)} />
              <div
                className="absolute right-0 top-full mt-2 w-52 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-2xl shadow-xl py-2 z-50 text-xs animate-in fade-in zoom-in-95"
              >
                <div className="px-3.5 py-2 border-b border-neutral-100 dark:border-neutral-800">
                  <p className="font-bold text-neutral-900 dark:text-white truncate">{user?.name || 'Pengguna'}</p>
                  <p className="text-[11px] text-neutral-400 truncate">{user?.email}</p>
                </div>

                {user?.role === 'admin' ? (
                  <Link
                    href="/admin"
                    className="flex items-center space-x-2 px-3.5 py-2.5 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-neutral-800 dark:text-neutral-200 transition"
                    onClick={() => setIsProfileMenuOpen(false)}
                  >
                    <Shield size={14} className="text-neutral-900 dark:text-white" />
                    <span className="font-sm">Dashboard Admin</span>
                  </Link>
                ) : (
                  <Link
                    href="/dashboard"
                    className="flex items-center space-x-2 px-3.5 py-2.5 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-neutral-800 dark:text-neutral-200 transition"
                    onClick={() => setIsProfileMenuOpen(false)}
                  >
                    <LayoutGrid size={14} className="text-neutral-900 dark:text-white" />
                    <span className="font-sm">Dashboard User</span>
                  </Link>
                )}

                <button
                  onClick={handleLogout}
                  className="w-full flex items-center space-x-2 px-3.5 py-2.5 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600 dark:text-rose-400 text-left transition font-sm"
                >
                  <LogOut size={14} />
                  <span>Keluar (Logout)</span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
};
