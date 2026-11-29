'use client';

import { confirmAction } from '@/components/ui/ConfirmDialog';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Menu as MenuIcon,
  Search,
  Send,
  MoreHorizontal,
  Shapes,
  Sparkles,
  FileUp,
  Wand2,
  Folder as FolderIcon,
  FolderPlus,
  Archive,
  ArchiveRestore,
  Trash2,
  RotateCcw,
  Pencil,
  FolderInput,
  ExternalLink,
  ArrowDownWideNarrow,
  ArrowUpWideNarrow,
  Palette,
  Database,
  HelpCircle,
  Plus,
  Copy,
  X,
} from 'lucide-react';
import {
  useWorkspace,
  ProcessItem,
  Folder,
  FilesTab,
  formatRelativeTime,
} from '@/components/dashboard/WorkspaceContext';
import { useUserNav } from '@/components/dashboard/UserNavContext';
import { useFileActions, useBuiltinPresets } from '@/components/dashboard/FileActions';
import { DiscoverSopPanel } from '@/components/discover/DiscoverSopPanel';
import { ReferenceLibraryPanel } from '@/components/references/ReferenceLibraryPanel';
import { PortfolioPanel } from '@/components/portfolio/PortfolioPanel';
import { BookImportProgress } from '@/components/portfolio/BookImportProgress';
import { UserAvatar } from '@/components/dashboard/UserSidebar';
import { useToast } from '@/components/ui/Toast';
import { InfoTip } from '@/components/ui/InfoTip';
import { DemoInteractiveTooltip } from '@/components/demo/DemoInteractiveTooltip';

const FILE_TABS: { id: FilesTab; label: string }[] = [
  { id: 'all', label: 'Semua' },
  { id: 'recents', label: 'Terbaru' },
  { id: 'folders', label: 'Folder' },
  { id: 'unsorted', label: 'Tanpa folder' },
];

type SortKey = 'title' | 'createdAt' | 'updatedAt';

function recencyGroup(ts: number): string {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  if (ts >= startOfToday) return 'Today';
  const days = (Date.now() - ts) / 86400000;
  if (days <= 7) return 'This Week';
  if (days <= 31) return 'Last Month';
  return 'Earlier';
}

export function UserDashboardView() {
  const toast = useToast();
  const { toggleMobileSidebar } = useUserNav();
  const { newBlankFile, importSop, openAiDialog, openFile, createFromText } = useFileActions();
  const builtinPresets = useBuiltinPresets();
  const {
    currentUser,
    activeTeam,
    activeView,
    setActiveView,
    filesTab,
    setFilesTab,
    searchQuery,
    setSearchQuery,
    processes,
    folders,
    renameFolder,
    deleteFolder,
    createFolder,
    duplicateFolder,
    moveFolder,
    updateProcess,
    duplicateProcess,
    archiveProcess,
    unarchiveProcess,
    softDeleteProcess,
    restoreProcess,
    permanentDeleteProcess,
    emptyTrash,
    presets,
    addPreset,
    deletePreset,
    openSettings,
    isDemo,
  } = useWorkspace();

  const [sortKey, setSortKey] = useState<SortKey>('updatedAt');
  const [sortDesc, setSortDesc] = useState(true);
  const [menuId, setMenuId] = useState<string | null>(null);
  const [moveMenuId, setMoveMenuId] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [folderMenuOpen, setFolderMenuOpen] = useState(false);
  const [isMovingFolder, setIsMovingFolder] = useState(false);
  const [folderNameDraft, setFolderNameDraft] = useState('');
  const [folderRowMenuId, setFolderRowMenuId] = useState<string | null>(null);
  const [renamingFolderId, setRenamingFolderId] = useState<string | null>(null);
  const [renameFolderValue, setRenameFolderValue] = useState('');
  const [helpOpen, setHelpOpen] = useState(false);
  // Files picked for a bulk action, and the last one clicked (Shift-click selects the range up to it).
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkMoveOpen, setBulkMoveOpen] = useState(false);
  const [lastPicked, setLastPicked] = useState<string | null>(null);
  const [presetTitle, setPresetTitle] = useState('');
  const [presetPrompt, setPresetPrompt] = useState('');

  const folderInputRef = useRef<HTMLInputElement>(null);

  const folderId = activeView.startsWith('folder:') ? activeView.slice(7) : null;
  const currentFolder = folderId ? folders.find((f) => f.id === folderId) || null : null;
  const isFileView = activeView === 'all' || activeView === 'archive' || activeView === 'trash' || !!folderId;

  useEffect(() => {
    setFolderNameDraft(currentFolder?.name || '');
  }, [currentFolder?.id, currentFolder?.name]);

  useEffect(() => {
    setMenuId(null);
    setMoveMenuId(null);
    setRenamingId(null);
    setSelected(new Set());
    setBulkMoveOpen(false);
    setLastPicked(null);
  }, [activeView, filesTab]);

  const folderName = (id?: string | null) => (id ? folders.find((f) => f.id === id)?.name : undefined);

  // ---------- Filtering ----------
  const q = searchQuery.trim().toLowerCase();
  const files = useMemo(() => {
    let list = processes.filter(
      (p) => !q || p.title.toLowerCase().includes(q) || p.description.toLowerCase().includes(q)
    );
    if (activeView === 'trash') list = list.filter((p) => p.isDeleted);
    else if (activeView === 'archive') list = list.filter((p) => p.isArchived && !p.isDeleted);
    else if (folderId) list = list.filter((p) => !p.isDeleted && !p.isArchived && p.folderId === folderId);
    else {
      list = list.filter((p) => !p.isDeleted);
      if (filesTab === 'recents') {
        // Recents includes archived files (shown with badge)
      } else {
        list = list.filter((p) => !p.isArchived);
        if (filesTab === 'created') list = list.filter((p) => p.authorId === currentUser?.id);
        if (filesTab === 'unsorted') list = list.filter((p) => !p.folderId);
      }
    }
    const key: SortKey = activeView === 'all' && filesTab === 'recents' ? 'updatedAt' : sortKey;
    const desc = activeView === 'all' && filesTab === 'recents' ? true : sortDesc;
    return [...list].sort((a, b) => {
      const av = key === 'title' ? a.title.toLowerCase() : (a[key] ?? a.updatedAt);
      const bv = key === 'title' ? b.title.toLowerCase() : (b[key] ?? b.updatedAt);
      if (av < bv) return desc ? 1 : -1;
      if (av > bv) return desc ? -1 : 1;
      return 0;
    });
  }, [processes, q, activeView, folderId, filesTab, currentUser?.id, sortKey, sortDesc]);

  const showFolderRows = activeView === 'all' && filesTab === 'folders';
  const folderRows = folders.filter((f) => !q || f.name.toLowerCase().includes(q));
  const showQuickCards = !q && ((activeView === 'all' && filesTab === 'all') || !!folderId);
  const showLocation = activeView === 'all' && filesTab !== 'unsorted' && folders.length > 0;

  // ---------- Actions ----------
  const closeMenus = () => {
    setMenuId(null);
    setMoveMenuId(null);
  };

  const startRename = (p: ProcessItem) => {
    closeMenus();
    setRenamingId(p.id);
    setRenameValue(p.title);
  };

  const commitRename = () => {
    if (renamingId) {
      const clean = renameValue.trim();
      const prev = processes.find((p) => p.id === renamingId);
      if (clean && prev && clean !== prev.title) {
        updateProcess(renamingId, { title: clean });
        toast.success('Nama file diubah', `"${clean}"`);
      }
    }
    setRenamingId(null);
  };

  const doArchive = (p: ProcessItem) => {
    closeMenus();
    if (isDemo) {
      toast.info('Mode Demo', 'Manajemen arsip file aktif setelah mendaftar akun.');
      return;
    }
    archiveProcess(p.id);
    toast.success('Diarsipkan', `"${p.title}" dipindahkan ke Arsip.`);
  };
  const doUnarchive = (p: ProcessItem) => {
    closeMenus();
    if (isDemo) {
      toast.info('Mode Demo', 'Manajemen arsip file aktif setelah mendaftar akun.');
      return;
    }
    unarchiveProcess(p.id);
    toast.success('Dikeluarkan dari Arsip', `"${p.title}" kembali ke Semua File.`);
  };
  const doTrash = (p: ProcessItem) => {
    closeMenus();
    if (isDemo) {
      toast.info('Mode Demo', 'Penghapusan file aktif setelah mendaftar akun.');
      return;
    }
    softDeleteProcess(p.id);
    toast.success('Dipindahkan ke Sampah', `"${p.title}" bisa dipulihkan dari menu Sampah.`);
  };
  const doRestore = (p: ProcessItem) => {
    closeMenus();
    if (isDemo) {
      toast.info('Mode Demo', 'Pemulihan file aktif setelah mendaftar akun.');
      return;
    }
    restoreProcess(p.id);
    toast.success('File dipulihkan', `"${p.title}" kembali ke daftar file.`);
  };
  const doPermanentDelete = async (p: ProcessItem) => {
    closeMenus();
    if (isDemo) {
      toast.info('Mode Demo', 'Penghapusan file aktif setelah mendaftar akun.');
      return;
    }
    if (!(await confirmAction({ title: `Hapus permanen "${p.title}"?`, message: 'File ini dihapus dari server dan tidak bisa dipulihkan.', confirmLabel: 'Hapus permanen', danger: true }))) return;
    permanentDeleteProcess(p.id);
    toast.success('Dihapus permanen', `"${p.title}" telah dihapus.`);
  };
  const doMove = (p: ProcessItem, target: string | null) => {
    closeMenus();
    if (isDemo) {
      toast.info('Mode Demo', 'Pemindahan folder aktif setelah mendaftar akun.');
      return;
    }
    updateProcess(p.id, { folderId: target });
    toast.success('File dipindahkan', target ? `Ke folder "${folderName(target)}".` : 'Ke Tanpa folder.');
  };

  // ---------- Bulk actions ----------
  // Only files still listed count (a search or another view may hide some that were picked).
  const picked = files.filter((p) => selected.has(p.id));
  const allPicked = files.length > 0 && picked.length === files.length;
  const clearSelection = () => {
    setSelected(new Set());
    setBulkMoveOpen(false);
    setLastPicked(null);
  };
  const togglePick = (p: ProcessItem, range: boolean) => {
    setSelected((prev) => {
      const next = new Set(prev);
      const on = !prev.has(p.id);
      const from = range && lastPicked ? files.findIndex((f) => f.id === lastPicked) : -1;
      const to = files.findIndex((f) => f.id === p.id);
      const ids = from >= 0 && to >= 0 ? files.slice(Math.min(from, to), Math.max(from, to) + 1).map((f) => f.id) : [p.id];
      ids.forEach((id) => (on ? next.add(id) : next.delete(id)));
      return next;
    });
    setLastPicked(p.id);
  };
  const togglePickAll = () => (allPicked ? clearSelection() : setSelected(new Set(files.map((p) => p.id))));
  const bulkGuard = () => {
    setBulkMoveOpen(false);
    if (!isDemo) return true;
    toast.info('Mode Demo', 'Aksi untuk banyak file aktif setelah mendaftar akun.');
    return false;
  };
  const countText = (n: number) => `${n} file`;
  const bulkMove = (target: string | null) => {
    if (!bulkGuard() || !picked.length) return;
    picked.forEach((p) => updateProcess(p.id, { folderId: target }));
    toast.success(`${countText(picked.length)} dipindahkan`, target ? `Ke folder "${folderName(target)}".` : 'Ke Tanpa folder.');
    clearSelection();
  };
  const bulkArchive = (archive: boolean) => {
    if (!bulkGuard() || !picked.length) return;
    picked.forEach((p) => (archive ? archiveProcess(p.id) : unarchiveProcess(p.id)));
    toast.success(archive ? `${countText(picked.length)} diarsipkan` : `${countText(picked.length)} dikeluarkan dari Arsip`);
    clearSelection();
  };
  const bulkTrash = () => {
    if (!bulkGuard() || !picked.length) return;
    picked.forEach((p) => softDeleteProcess(p.id));
    toast.success(`${countText(picked.length)} dipindahkan ke Sampah`, 'Bisa dipulihkan dari menu Sampah.');
    clearSelection();
  };
  const bulkRestore = () => {
    if (!bulkGuard() || !picked.length) return;
    picked.forEach((p) => restoreProcess(p.id));
    toast.success(`${countText(picked.length)} dipulihkan`);
    clearSelection();
  };
  const bulkPermanentDelete = async () => {
    if (!bulkGuard() || !picked.length) return;
    if (!(await confirmAction({ title: `Hapus permanen ${countText(picked.length)}?`, message: 'File ini dihapus dari server dan tidak bisa dipulihkan.', items: picked.slice(0, 20).map((p) => p.title), confirmLabel: 'Hapus permanen', danger: true }))) return;
    picked.forEach((p) => permanentDeleteProcess(p.id));
    toast.success(`${countText(picked.length)} dihapus permanen`);
    clearSelection();
  };

  const handleCreateSubfolder = () => {
    setFolderMenuOpen(false);
    if (isDemo) {
      toast.info('Mode Demo', 'Pembuatan subfolder aktif setelah mendaftar akun.');
      return;
    }
    const newF = createFolder('folder baru dibuat', folderId || null);
    if (newF) {
      toast.success('Folder dibuat', `"${newF.name}"`);
      setRenamingFolderId(newF.id);
      setRenameFolderValue(newF.name);
    }
  };

  const handleDuplicateCurrentFolder = () => {
    if (!currentFolder) return;
    setFolderMenuOpen(false);
    if (isDemo) {
      toast.info('Mode Demo', 'Penggandaan folder aktif setelah mendaftar akun.');
      return;
    }
    const dup = duplicateFolder(currentFolder.id);
    if (dup) {
      toast.success('Folder digandakan', `"${dup.name}"`);
    }
  };

  const commitFolderRename = () => {
    if (renamingFolderId) {
      const clean = renameFolderValue.trim();
      const prev = folders.find((f) => f.id === renamingFolderId);
      if (clean && prev && clean !== prev.name) {
        renameFolder(renamingFolderId, clean);
        toast.success('Nama folder diubah', `"${clean}"`);
      }
    }
    setRenamingFolderId(null);
  };

  const commitFolderName = () => {
    if (!currentFolder) return;
    const clean = folderNameDraft.trim();
    if (!clean) {
      setFolderNameDraft(currentFolder.name);
      return;
    }
    if (clean !== currentFolder.name) {
      renameFolder(currentFolder.id, clean);
      toast.success('Folder diganti nama', `"${clean}"`);
    }
  };

  const handleDeleteFolder = async () => {
    if (!currentFolder) return;
    setFolderMenuOpen(false);
    if (!(await confirmAction({ title: `Hapus folder "${currentFolder.name}"?`, message: 'File di dalamnya tidak ikut terhapus: dipindahkan ke Tanpa folder.', confirmLabel: 'Hapus folder', danger: true }))) return;
    deleteFolder(currentFolder.id);
    toast.success('Folder dihapus', 'File di dalamnya dipindahkan ke Tanpa folder.');
  };

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortDesc(!sortDesc);
    else {
      setSortKey(key);
      setSortDesc(key !== 'title');
    }
  };

  // ---------- Header title ----------
  const VIEW_TITLE: Record<string, string> = {
    archive: 'Arsip',
    trash: 'Sampah',
    presets: 'Discover SOP & Preset',
    references: 'Pustaka Referensi',
    portfolio: 'Peta SOP',
    styles: 'Gaya Kustom',
    models: 'Model',
  };

  // What each menu is for, behind the info icon beside its title.
  const VIEW_INFO: Record<string, React.ReactNode> = {
    portfolio: (
      <>
        Melihat banyak SOP sekaligus, bukan satu per satu. Pilih SOP yang dinilai (semua, satu folder seperti hasil impor buku, atau tanpa folder). Isinya:
        <b> Ringkasan</b> angka utama, <b>Alur SOP</b> alur dan lama layanan tiap SOP, <b>Jabatan</b> beban kerja dan serah terima antar-jabatan, dan{' '}
        <b>Temuan</b> batas waktu yang bertentangan serta langkah yang berulang. Tab <b>Panduan jabatan</b> menyusun semua tugas satu jabatan menjadi panduan
        yang bisa dicetak. Semua dihitung dari diagram, tanpa AI.
      </>
    ),
    presets: (
      <>
        <b>Discover SOP</b>: cari contoh SOP berdasarkan kata kunci. Mulai dari contoh, atau jadikan referensi agar AI mengikuti struktur, pola keputusan, dan nama
        jabatan SOP sejenis saat menerjemahkan SOP Anda. <b>Preset</b>: prompt singkat untuk membuat diagram dengan AI; simpan preset sendiri untuk proses yang
        sering dibuat.
      </>
    ),
    references: (
      <>
        Unggah dokumen yang relevan: peraturan, SOP lama, struktur organisasi, atau daftar jabatan. Dokumen yang ditandai <b>Dipakai di chat</b> dicari setiap
        kali AI menjawab atau membuat diagram, dan bagian yang dipakai dikutip sebagai sumber [R1], [R2] yang dicek kebenarannya. Pustaka pribadi hanya bisa
        dilihat oleh akun Anda.
      </>
    ),
  };

  const members = activeTeam?.members || [];

  // ---------- Renderers ----------
  const SortHeader = ({ k, label, className = '' }: { k: SortKey; label: string; className?: string }) => {
    const locked = activeView === 'all' && filesTab === 'recents';
    const active = !locked && sortKey === k;
    const Icon = sortDesc ? ArrowDownWideNarrow : ArrowUpWideNarrow;
    return (
      <button
        disabled={locked}
        onClick={() => toggleSort(k)}
        className={`flex items-center gap-1 uppercase tracking-wider ${className} ${
          active || (locked && k === 'updatedAt') ? 'text-neutral-900 dark:text-white' : ''
        } disabled:cursor-default`}
      >
        {(active || (locked && k === 'updatedAt')) && <Icon size={12} />}
        {label}
      </button>
    );
  };

  const MenuItem = ({
    icon: Icon,
    label,
    onClick,
    danger,
  }: {
    icon: React.ElementType;
    label: string;
    onClick: () => void;
    danger?: boolean;
  }) => (
    <button
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      className={`w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-left ${
        danger
          ? 'text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40'
          : 'text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800'
      }`}
    >
      <Icon size={14} />
      {label}
    </button>
  );

  const renderFolderRow = (f: Folder) => {
    const isMovingThisFolder = isMovingFolder && folderRowMenuId === f.id;
    return (
      <div
        key={f.id}
        onClick={() => renamingFolderId !== f.id && setActiveView(`folder:${f.id}`)}
        className="group grid grid-cols-[1fr_auto] md:grid-cols-[1fr_7rem_7rem_7rem_4rem_2rem] items-center gap-3 px-4 sm:px-8 py-3 border-b border-neutral-100 dark:border-neutral-800/80 text-sm transition-colors cursor-pointer hover:bg-neutral-50 dark:hover:bg-neutral-900"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <FolderIcon size={14} className="text-neutral-400 shrink-0" />
          {renamingFolderId === f.id ? (
            <input
              autoFocus
              value={renameFolderValue}
              onClick={(e) => e.stopPropagation()}
              onChange={(e) => setRenameFolderValue(e.target.value)}
              onBlur={commitFolderRename}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitFolderRename();
                if (e.key === 'Escape') setRenamingFolderId(null);
              }}
              className="flex-1 min-w-0 px-2 py-1 rounded-full border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-800 outline-none"
            />
          ) : (
            <span className="font-medium text-neutral-900 dark:text-white truncate">{f.name}</span>
          )}
        </div>

        <div className="hidden md:block">
          <span className="text-neutral-500 dark:text-neutral-400 truncate block">Folder</span>
        </div>
        <span className="hidden md:block text-neutral-500 dark:text-neutral-400">
          {formatRelativeTime(f.createdAt)}
        </span>
        <span className="hidden md:block text-neutral-500 dark:text-neutral-400">
          {formatRelativeTime(f.createdAt)}
        </span>
        <div className="hidden md:flex justify-end">
          <UserAvatar
            name={currentUser?.name || '?'}
            image={currentUser?.profile_image_url}
            size="w-6 h-6 text-[11px]"
          />
        </div>

        {/* Row actions */}
        <div className="relative flex justify-end">
          <button
            onClick={(e) => {
              e.stopPropagation();
              setFolderRowMenuId(folderRowMenuId === f.id ? null : f.id);
            }}
            className={`p-1 rounded-full text-neutral-500 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800 ${
              folderRowMenuId === f.id ? 'opacity-100' : 'md:opacity-0 group-hover:opacity-100'
            }`}
            title="Aksi folder"
          >
            <MoreHorizontal size={16} />
          </button>

          {folderRowMenuId === f.id && (
            <>
              <div
                className="fixed inset-0 z-40 cursor-default"
                onClick={(e) => {
                  e.stopPropagation();
                  setFolderRowMenuId(null);
                }}
              />
              <div
                onClick={(e) => e.stopPropagation()}
                className="absolute right-0 top-full mt-1 w-52 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 shadow-xl p-1.5 z-50 animate-in fade-in zoom-in-95 cursor-default text-sm"
              >
                <MenuItem
                  icon={ExternalLink}
                  label="Buka folder"
                  onClick={() => {
                    setFolderRowMenuId(null);
                    setActiveView(`folder:${f.id}`);
                  }}
                />
                <MenuItem
                  icon={Pencil}
                  label="Ganti nama"
                  onClick={() => {
                    setFolderRowMenuId(null);
                    setRenamingFolderId(f.id);
                    setRenameFolderValue(f.name);
                  }}
                />
                <MenuItem
                  icon={Copy}
                  label="Duplikat folder"
                  onClick={() => {
                    setFolderRowMenuId(null);
                    const dup = duplicateFolder(f.id);
                    if (dup) toast.success('Folder digandakan', `"${dup.name}"`);
                  }}
                />
                <MenuItem
                  icon={Trash2}
                  label="Hapus folder"
                  danger
                  onClick={async () => {
                    setFolderRowMenuId(null);
                    if (!(await confirmAction({ title: `Hapus folder "${f.name}"?`, message: 'File di dalamnya tidak ikut terhapus: dipindahkan ke Tanpa folder.', confirmLabel: 'Hapus folder', danger: true }))) return;
                    deleteFolder(f.id);
                    toast.success('Folder dihapus', 'File di dalamnya dipindahkan ke Tanpa folder.');
                  }}
                />
              </div>
            </>
          )}
        </div>
      </div>
    );
  };

  const renderRow = (p: ProcessItem) => {
    const isAuthorMe = p.authorId === currentUser?.id;
    const loc = folderName(p.folderId);
    return (
      <div
        key={p.id}
        onClick={() => !p.isDeleted && renamingId !== p.id && openFile(p)}
        className={`group grid grid-cols-[1fr_auto] md:grid-cols-[1fr_7rem_7rem_7rem_4rem_2rem] items-center gap-3 px-4 sm:px-8 py-3 border-b border-neutral-100 dark:border-neutral-800/80 text-sm transition-colors ${
          p.isDeleted ? '' : 'cursor-pointer hover:bg-neutral-50 dark:hover:bg-neutral-900'
        } ${p.isArchived && activeView !== 'archive' ? 'opacity-70' : ''} ${selected.has(p.id) ? 'bg-neutral-100/70 dark:bg-neutral-800/50' : ''}`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="relative w-3.5 h-3.5 shrink-0" onClick={(e) => e.stopPropagation()}>
            <Shapes
              size={14}
              className={`absolute inset-0 text-neutral-400 transition-opacity ${selected.size ? 'opacity-0' : 'md:group-hover:opacity-0'} max-md:opacity-0`}
            />
            <input
              type="checkbox"
              checked={selected.has(p.id)}
              onChange={() => undefined}
              onClick={(e) => togglePick(p, e.shiftKey)}
              aria-label={`Pilih ${p.title}`}
              className={`absolute inset-0 w-3.5 h-3.5 m-0 cursor-pointer accent-neutral-900 dark:accent-white transition-opacity ${
                selected.size ? 'opacity-100' : 'md:opacity-0 md:group-hover:opacity-100'
              }`}
            />
          </span>
          {renamingId === p.id ? (
            <input
              autoFocus
              value={renameValue}
              onClick={(e) => e.stopPropagation()}
              onChange={(e) => setRenameValue(e.target.value)}
              onBlur={commitRename}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitRename();
                if (e.key === 'Escape') setRenamingId(null);
              }}
              className="flex-1 min-w-0 px-2 py-1 rounded-full border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-800 outline-none"
            />
          ) : (
            <DemoInteractiveTooltip
              title={`Diagram: ${p.title}`}
              description="Eksplorasi kanvas visual BPMN 2.0 interaktif lengkap dengan simulasi alur proses dan asisten AI naskah SOP."
              position="top"
              className="min-w-0"
            >
              <span className="font-medium text-neutral-900 dark:text-white truncate block">{p.title}</span>
            </DemoInteractiveTooltip>
          )}
        </div>

        <div className="hidden md:block">
          {p.isArchived && activeView !== 'archive' ? (
            <span className="text-[11px] px-1.5 py-0.5 rounded-md border border-neutral-300 dark:border-neutral-700 text-neutral-500">
              Diarsipkan
            </span>
          ) : showLocation || activeView === 'archive' || activeView === 'trash' ? (
            <span className="text-neutral-500 dark:text-neutral-400 truncate block">{loc || '—'}</span>
          ) : null}
        </div>
        <span className="hidden md:block text-neutral-500 dark:text-neutral-400">
          {formatRelativeTime(p.createdAt ?? p.updatedAt)}
        </span>
        <span className="hidden md:block text-neutral-500 dark:text-neutral-400">
          {p.isDeleted && p.deletedAt ? `Dihapus ${formatRelativeTime(p.deletedAt).toLowerCase()}` : formatRelativeTime(p.updatedAt)}
        </span>
        <div className="hidden md:flex justify-end" title={p.authorName}>
          <UserAvatar
            name={p.authorName || '?'}
            image={isAuthorMe ? currentUser?.profile_image_url : undefined}
            size="w-6 h-6 text-[11px]"
          />
        </div>

        {/* Row actions */}
        <div className="relative flex justify-end">
          <button
            onClick={(e) => {
              e.stopPropagation();
              setMoveMenuId(null);
              setMenuId(menuId === p.id ? null : p.id);
            }}
            className={`p-1 rounded-full text-neutral-500 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800 ${
              menuId === p.id ? 'opacity-100' : 'md:opacity-0 group-hover:opacity-100'
            }`}
            title="Aksi"
          >
            <MoreHorizontal size={16} />
          </button>

          {menuId === p.id && (
            <>
              <div
                className="fixed inset-0 z-40 cursor-default"
                onClick={(e) => {
                  e.stopPropagation();
                  closeMenus();
                }}
              />
              <div
                onClick={(e) => e.stopPropagation()}
                className="absolute right-0 top-full mt-1 w-52 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 shadow-xl p-1.5 z-50 animate-in fade-in zoom-in-95 cursor-default"
              >
                {p.isDeleted ? (
                  <>
                    <MenuItem icon={RotateCcw} label='Pulihkan' onClick={() => doRestore(p)} />
                    <MenuItem icon={Trash2} label="Hapus permanen" danger onClick={() => doPermanentDelete(p)} />
                  </>
                ) : moveMenuId === p.id ? (
                  <>
                    <p className="px-3 py-1 text-[11px] uppercase tracking-wider text-neutral-400">Pindahkan ke</p>
                    <MenuItem icon={Shapes} label="Tanpa folder" onClick={() => doMove(p, null)} />
                    {folders.map((f) => (
                      <MenuItem key={f.id} icon={FolderIcon} label={f.name} onClick={() => doMove(p, f.id)} />
                    ))}
                    <MenuItem
                      icon={Plus}
                      label="Folder baru"
                      onClick={() => {
                        const f = createFolder();
                        if (f) doMove(p, f.id);
                      }}
                    />
                  </>
                ) : (
                  <>
                    <MenuItem
                      icon={ExternalLink}
                      label="Buka di editor"
                      onClick={() => {
                        closeMenus();
                        openFile(p);
                      }}
                    />
                    <MenuItem icon={Pencil} label="Ganti nama" onClick={() => startRename(p)} />
                    <MenuItem
                      icon={Copy}
                      label="Duplikat file"
                      onClick={() => {
                        closeMenus();
                        const dup = duplicateProcess(p.id);
                        if (dup) toast.success('File digandakan', `"${dup.title}"`);
                      }}
                    />
                    <MenuItem icon={FolderInput} label="Pindahkan ke folder" onClick={() => setMoveMenuId(p.id)} />
                    {p.isArchived ? (
                      <MenuItem icon={ArchiveRestore} label="Keluarkan dari Arsip" onClick={() => doUnarchive(p)} />
                    ) : (
                      <MenuItem icon={Archive} label="Arsipkan" onClick={() => doArchive(p)} />
                    )}
                    <div className="my-1 border-t border-neutral-100 dark:border-neutral-800" />
                    <MenuItem icon={Trash2} label="Pindahkan ke Sampah" danger onClick={() => doTrash(p)} />
                  </>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    );
  };

  const emptyText =
    q
      ? `Tidak ada hasil untuk "${searchQuery}".`
      : activeView === 'trash'
      ? 'Sampah kosong.'
      : activeView === 'archive'
      ? 'Belum ada file yang diarsipkan.'
      : 'Daftar masih kosong.';

  const pickAllBox = (
    <input
      type="checkbox"
      checked={allPicked}
      ref={(el) => {
        if (el) el.indeterminate = picked.length > 0 && !allPicked;
      }}
      onChange={togglePickAll}
      disabled={files.length === 0}
      aria-label="Pilih semua file"
      className="w-3.5 h-3.5 m-0 shrink-0 cursor-pointer accent-neutral-900 dark:accent-white disabled:opacity-40"
    />
  );

  const bulkButton = (Icon: React.ElementType, label: string, onClick: () => void, danger = false) => (
    <button
      key={label}
      onClick={onClick}
      className={`h-8 px-2.5 rounded-full inline-flex items-center gap-1.5 text-sm font-medium transition-colors ${
        danger
          ? 'text-rose-300 hover:bg-rose-500/15 dark:text-rose-600 dark:hover:bg-rose-500/10'
          : 'text-white/90 hover:bg-white/10 dark:text-neutral-800 dark:hover:bg-neutral-900/10'
      }`}
    >
      <Icon size={14} />
      <span className="hidden sm:inline">{label}</span>
    </button>
  );

  const renderBulkBar = () =>
    picked.length > 0 && (
      <div className="sticky bottom-4 z-30 flex justify-center px-4 pointer-events-none">
        <div
          role="toolbar"
          aria-label="Aksi untuk file terpilih"
          className="pointer-events-auto relative flex items-center gap-1 rounded-xl bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 shadow-2xl px-2 py-1.5"
        >
          <span className="px-2 text-sm font-semibold tabular-nums whitespace-nowrap">{picked.length} dipilih</span>
          <span className="w-px h-5 bg-white/15 dark:bg-neutral-900/15 mx-1" />
          {activeView === 'trash' ? (
            <>
              {bulkButton(RotateCcw, 'Pulihkan', bulkRestore)}
              {bulkButton(Trash2, 'Hapus permanen', bulkPermanentDelete, true)}
            </>
          ) : (
            <>
              <div className="relative">
                {bulkButton(FolderInput, 'Pindahkan', () => setBulkMoveOpen((v) => !v))}
                {bulkMoveOpen && (
                  <>
                    <div className="fixed inset-0 z-40" onClick={() => setBulkMoveOpen(false)} />
                    <div className="absolute bottom-full left-0 mb-2 w-56 max-h-72 overflow-y-auto rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 shadow-xl p-1.5 z-50 text-neutral-900 dark:text-white">
                      <p className="px-3 py-1 text-[11px] uppercase tracking-wider text-neutral-400">Pindahkan ke</p>
                      <MenuItem icon={Shapes} label="Tanpa folder" onClick={() => bulkMove(null)} />
                      {folders.map((f) => (
                        <MenuItem key={f.id} icon={FolderIcon} label={f.name} onClick={() => bulkMove(f.id)} />
                      ))}
                      <MenuItem
                        icon={Plus}
                        label="Folder baru"
                        onClick={() => {
                          const f = createFolder();
                          if (f) bulkMove(f.id);
                        }}
                      />
                    </div>
                  </>
                )}
              </div>
              {activeView === 'archive'
                ? bulkButton(ArchiveRestore, 'Keluarkan', () => bulkArchive(false))
                : bulkButton(Archive, 'Arsipkan', () => bulkArchive(true))}
              {bulkButton(Trash2, 'Ke Sampah', bulkTrash, true)}
            </>
          )}
          <span className="w-px h-5 bg-white/15 dark:bg-neutral-900/15 mx-1" />
          <button onClick={clearSelection} aria-label="Batalkan pilihan" className="p-1.5 rounded-full text-white/70 hover:text-white hover:bg-white/10 dark:text-neutral-500 dark:hover:text-neutral-900 dark:hover:bg-neutral-900/10">
            <X size={14} />
          </button>
        </div>
      </div>
    );

  const renderFileList = () => {
    if (folderId) {
      const subfolders = folders.filter((f) => f.parentId === folderId && (!q || f.name.toLowerCase().includes(q)));
      const folderFiles = files;

      if (subfolders.length === 0 && folderFiles.length === 0) {
        return (
          <p className="py-12 text-center text-sm text-neutral-400">
            {q ? emptyText : 'Folder ini masih kosong. Buat file baru atau subfolder.'}
          </p>
        );
      }

      return (
        <>
          <div className="grid grid-cols-[1fr_auto] md:grid-cols-[1fr_7rem_7rem_7rem_4rem_2rem] gap-3 px-4 sm:px-8 py-2.5 border-b border-neutral-200 dark:border-neutral-800 text-[11px] font-medium text-neutral-500">
            <span className="flex items-center gap-2.5 min-w-0">
              {pickAllBox}
              <SortHeader k="title" label="Nama" />
            </span>
            <span className="hidden md:block uppercase tracking-wider" />
            <SortHeader k="createdAt" label="Dibuat" className="hidden md:flex" />
            <SortHeader k="updatedAt" label="Diubah" className="hidden md:flex" />
            <span className="hidden md:block text-right uppercase tracking-wider">Pemilik</span>
            <span />
          </div>

          {subfolders.map(renderFolderRow)}
          {folderFiles.map(renderRow)}
        </>
      );
    }

    if (showFolderRows) {
      return (
        <>
          <div className="grid grid-cols-[1fr_auto] md:grid-cols-[1fr_7rem_7rem] gap-3 px-4 sm:px-8 py-2.5 border-b border-neutral-200 dark:border-neutral-800 text-[11px] font-medium uppercase tracking-wider text-neutral-500">
            <span>Nama</span>
            <span className="hidden md:block">Files</span>
            <span>Dibuat</span>
          </div>
          {folderRows.length === 0 ? (
            <p className="py-12 text-center text-sm text-neutral-400">{q ? emptyText : 'Belum ada folder.'}</p>
          ) : (
            folderRows.map((f) => (
              <button
                key={f.id}
                onClick={() => setActiveView(`folder:${f.id}`)}
                className="w-full grid grid-cols-[1fr_auto] md:grid-cols-[1fr_7rem_7rem] items-center gap-3 px-4 sm:px-8 py-3 border-b border-neutral-100 dark:border-neutral-800/80 text-sm text-left hover:bg-neutral-50 dark:hover:bg-neutral-900"
              >
                <span className="flex items-center gap-2.5 font-medium text-neutral-900 dark:text-white min-w-0">
                  <FolderIcon size={14} className="text-neutral-400 shrink-0" />
                  <span className="truncate">{f.name}</span>
                </span>
                <span className="hidden md:block text-neutral-500">
                  {processes.filter((p) => p.folderId === f.id && !p.isDeleted && !p.isArchived).length}
                </span>
                <span className="text-neutral-500">{formatRelativeTime(f.createdAt)}</span>
              </button>
            ))
          )}
        </>
      );
    }

    const grouped = activeView === 'all' && filesTab === 'recents';
    const groups: { label: string; items: ProcessItem[] }[] = [];
    if (grouped) {
      files.forEach((p) => {
        const label = recencyGroup(p.updatedAt);
        const g = groups.find((x) => x.label === label);
        if (g) g.items.push(p);
        else groups.push({ label, items: [p] });
      });
    }

    return (
      <>
        <div className="grid grid-cols-[1fr_auto] md:grid-cols-[1fr_7rem_7rem_7rem_4rem_2rem] gap-3 px-4 sm:px-8 py-2.5 border-b border-neutral-200 dark:border-neutral-800 text-[11px] font-medium text-neutral-500">
          <span className="flex items-center gap-2.5 min-w-0">
            {pickAllBox}
            <SortHeader k="title" label="Nama" />
          </span>
          <span className="hidden md:block uppercase tracking-wider">
            {showLocation || activeView === 'archive' || activeView === 'trash' ? 'Lokasi' : ''}
          </span>
          <SortHeader k="createdAt" label="Dibuat" className="hidden md:flex" />
          <SortHeader k="updatedAt" label={activeView === 'trash' ? 'Dihapus' : 'Diubah'} className="hidden md:flex" />
          <span className="hidden md:block text-right uppercase tracking-wider">Pemilik</span>
          <span />
        </div>

        {files.length === 0 ? (
          <p className="py-12 text-center text-sm text-neutral-400">{emptyText}</p>
        ) : grouped ? (
          groups.map((g) => (
            <div key={g.label}>
              <h3 className="px-4 sm:px-8 pt-6 pb-3 text-lg font-semibold text-neutral-900 dark:text-white border-b border-neutral-100 dark:border-neutral-800/80">
                {g.label}
              </h3>
              {g.items.map(renderRow)}
            </div>
          ))
        ) : (
          files.map(renderRow)
        )}
      </>
    );
  };

  const quickCards = [
    {
      label: 'Diagram kosong',
      icon: Shapes,
      onClick: newBlankFile,
      tipTitle: 'Diagram BPMN Kosong',
      tipDesc: 'Buka kanvas visual BPMN 2.0 untuk mendesain proses kerja dari nol.',
    },
    {
      label: 'Buat dengan AI',
      icon: Sparkles,
      onClick: () => openAiDialog(),
      tipTitle: 'AI BPMN Generator',
      tipDesc: 'Generate alur diagram otomatis cukup dengan instruksi teks atau narasi SOP.',
    },
    {
      label: 'Impor Dokumen SOP',
      icon: FileUp,
      onClick: importSop,
      tipTitle: 'Impor Dokumen SOP',
      tipDesc: 'Ekstrak berkas PDF, Word (.docx), atau naskah SOP menjadi diagram BPMN otomatis.',
    },
    {
      label: 'Discover SOP & Preset',
      icon: Wand2,
      onClick: () => setActiveView('presets'),
      tipTitle: 'Pustaka Preset SOP',
      tipDesc: 'Jelajahi template SOP standar instansi dan proses bisnis siap pakai.',
    },
  ];

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden bg-[#fafbfc] dark:bg-neutral-950 transition-colors">
      {/* Header */}
      <header className="h-16 shrink-0 flex items-center gap-3 px-4 sm:px-8 border-b border-transparent">
        <button
          onClick={toggleMobileSidebar}
          className="md:hidden p-1.5 rounded-full text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800"
          title="Buka Menu"
        >
          <MenuIcon size={18} />
        </button>

        <div className="flex-1 min-w-0 flex items-center gap-2">
          {activeView === 'all' ? (
            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar py-1 px-0.5">
              {FILE_TABS.map((t) => (
                <button
                  key={t.id}
                  onClick={() => setFilesTab(t.id)}
                  className={`px-3 py-1.5 rounded-full text-sm whitespace-nowrap transition-colors border ${
                    filesTab === t.id
                      ? 'border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white font-semibold shadow-xs'
                      : 'border-transparent text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white font-medium'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          ) : currentFolder ? (
            <>
              <input
                ref={folderInputRef}
                value={folderNameDraft}
                onChange={(e) => setFolderNameDraft(e.target.value)}
                onBlur={commitFolderName}
                onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
                size={Math.max(8, folderNameDraft.length)}
                className="px-1.5 py-0.5 rounded-full text-lg font-semibold bg-transparent border border-transparent hover:border-neutral-300 dark:hover:border-neutral-700 focus:border-neutral-400 dark:focus:border-neutral-500 outline-none text-neutral-900 dark:text-white min-w-0"
                title="Klik untuk mengganti nama folder"
              />
              <div className="relative flex items-center gap-0.5">
                <button
                  onClick={() => {
                    setIsMovingFolder(false);
                    setFolderMenuOpen(!folderMenuOpen);
                  }}
                  className="p-1 rounded-full text-neutral-500 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800"
                  title="Opsi folder"
                >
                  <MoreHorizontal size={16} />
                </button>
                <button
                  onClick={handleCreateSubfolder}
                  className="p-1 rounded-full text-neutral-500 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800"
                  title="Subfolder baru"
                >
                  <FolderPlus size={16} />
                </button>

                {folderMenuOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-40"
                      onClick={() => {
                        setFolderMenuOpen(false);
                        setIsMovingFolder(false);
                      }}
                    />
                    <div className="absolute left-0 top-full mt-1 w-52 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 shadow-xl p-1.5 z-50 text-sm animate-in fade-in zoom-in-95 cursor-default">
                      {isMovingFolder ? (
                        <>
                          <div className="flex items-center justify-between px-2.5 py-1 text-[11px] uppercase font-semibold text-neutral-400">
                            <span>Pindahkan ke</span>
                            <button
                              onClick={() => setIsMovingFolder(false)}
                              className="text-neutral-500 hover:text-neutral-900 dark:hover:text-white"
                            >
                              Batal
                            </button>
                          </div>
                          <MenuItem
                            icon={FolderIcon}
                            label="Root (Level teratas)"
                            onClick={() => {
                              moveFolder(currentFolder.id, null);
                              setFolderMenuOpen(false);
                              setIsMovingFolder(false);
                              toast.success('Folder dipindahkan', 'Ke level teratas.');
                            }}
                          />
                          {folders
                            .filter((f) => f.id !== currentFolder.id && f.parentId !== currentFolder.id)
                            .map((f) => (
                              <MenuItem
                                key={f.id}
                                icon={FolderIcon}
                                label={f.name}
                                onClick={() => {
                                  moveFolder(currentFolder.id, f.id);
                                  setFolderMenuOpen(false);
                                  setIsMovingFolder(false);
                                  toast.success('Folder dipindahkan', `Ke dalam "${f.name}".`);
                                }}
                              />
                            ))}
                        </>
                      ) : (
                        <>
                          <MenuItem icon={FolderPlus} label="New folder" onClick={handleCreateSubfolder} />
                          <MenuItem icon={FolderInput} label="Pindahkan folder" onClick={() => setIsMovingFolder(true)} />
                          <MenuItem icon={Copy} label="Duplikat folder" onClick={handleDuplicateCurrentFolder} />
                          <MenuItem
                            icon={Pencil}
                            label="Ganti nama"
                            onClick={() => {
                              setFolderMenuOpen(false);
                              setTimeout(() => {
                                folderInputRef.current?.focus();
                                folderInputRef.current?.select();
                              }, 50);
                            }}
                          />
                          <div className="my-1 border-t border-neutral-100 dark:border-neutral-800" />
                          <MenuItem icon={Trash2} label="Hapus folder" danger onClick={handleDeleteFolder} />
                        </>
                      )}
                    </div>
                  </>
                )}
              </div>
            </>
          ) : (
            <h1 className="text-lg font-semibold text-neutral-900 dark:text-white flex items-center gap-1.5">
              {VIEW_TITLE[activeView] || 'Semua File'}
              {VIEW_INFO[activeView] && <InfoTip label={`Tentang ${VIEW_TITLE[activeView]}`}>{VIEW_INFO[activeView]}</InfoTip>}
            </h1>
          )}
        </div>

        {/* Right side */}
        <div className="flex items-center gap-2 shrink-0">
          {isFileView && (
            <div className="relative hidden sm:block">
              <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-neutral-400" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari"
                className="w-40 lg:w-48 h-8 pl-8 pr-7 text-sm rounded-full border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 outline-none focus:border-neutral-400 dark:focus:border-neutral-500 text-neutral-900 dark:text-white placeholder-neutral-400"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-700 dark:hover:text-white"
                >
                  <X size={12} />
                </button>
              )}
            </div>
          )}

          {activeView === 'trash' ? (
            <button
              disabled={files.length === 0}
              onClick={async () => {
                if (!(await confirmAction({ title: 'Kosongkan Sampah?', message: `${files.length} file di Sampah dihapus permanen dan tidak bisa dipulihkan.`, confirmLabel: 'Kosongkan', danger: true }))) return;
                emptyTrash();
                toast.success('Sampah dikosongkan');
              }}
              className="h-8 px-3 rounded-full text-sm font-semibold border border-rose-300 dark:border-rose-900 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 disabled:opacity-40"
            >
              Kosongkan Trash
            </button>
          ) : (
            null
          )}
        </div>
      </header>

      {/* Content */}
      <main className="flex-1 overflow-y-auto pb-24">
        {!isDemo && <BookImportProgress />}
        {isFileView && (
          <>
            {showQuickCards && (
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 px-4 sm:px-8 pt-4 pb-6">
                {quickCards.map(({ label, icon: Icon, onClick, tipTitle, tipDesc }) => (
                  <DemoInteractiveTooltip
                    key={label}
                    title={tipTitle}
                    description={tipDesc}
                    position="bottom"
                    className="w-full flex-1"
                  >
                    <button
                      onClick={onClick}
                      className="w-full h-24 sm:h-28 flex flex-col items-center justify-center gap-3 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 hover:border-neutral-400 dark:hover:border-neutral-600 hover:shadow-md transition text-sm text-neutral-700 dark:text-neutral-300"
                    >
                      <Icon size={24} strokeWidth={1.4} />
                      {label}
                    </button>
                  </DemoInteractiveTooltip>
                ))}
              </div>
            )}
            {renderFileList()}
            {renderBulkBar()}
          </>
        )}

        {activeView === 'portfolio' && (
          <div className="px-4 sm:px-8 py-4">
            <PortfolioPanel />
          </div>
        )}

        {activeView === 'references' && (
          <div className="px-4 sm:px-8 py-4">
            <ReferenceLibraryPanel />
          </div>
        )}

        {activeView === 'presets' && (
          <div className="px-4 sm:px-8 py-4 space-y-8 max-w-6xl">
            <DiscoverSopPanel onStartFrom={(sop) => createFromText(sop.title, sop.text)} />

            <div className="border-t border-neutral-200 dark:border-neutral-800 pt-6">
              <h2 className="text-lg font-semibold text-neutral-900 dark:text-white flex items-center gap-2">
                <Sparkles size={16} /> Preset
                <InfoTip>Prompt singkat untuk membuat diagram dengan AI. Simpan preset Anda sendiri untuk proses yang sering dibuat.</InfoTip>
              </h2>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (isDemo) {
                  toast.info('Mode Demo', 'Menyimpan preset SOP kustom memerlukan akun terdaftar.');
                  return;
                }
                const created = addPreset(presetTitle, presetPrompt);
                if (created) {
                  toast.success('Preset disimpan', `"${created.title}"`);
                  setPresetTitle('');
                  setPresetPrompt('');
                } else {
                  toast.error('Gagal menyimpan preset', 'Judul dan prompt wajib diisi.');
                }
              }}
              className="rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-4 space-y-3"
            >
              <p className="text-sm font-semibold">Buat preset baru</p>
              <input
                value={presetTitle}
                onChange={(e) => setPresetTitle(e.target.value)}
                placeholder="Judul preset"
                className="w-full h-9 px-3 text-sm rounded-full border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 outline-none focus:border-neutral-400"
              />
              <textarea
                rows={3}
                value={presetPrompt}
                onChange={(e) => setPresetPrompt(e.target.value)}
                placeholder="Prompt yang akan digunakan untuk membuat diagram BPMN..."
                className="w-full resize-none p-3 text-sm rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 outline-none focus:border-neutral-400"
              />
              <div className="flex justify-end">
                <DemoInteractiveTooltip
                  title="Simpan Preset Kustom"
                  description="Simpan template prompt SOP Anda sendiri untuk digunakan berulang kali."
                  position="top"
                >
                  <button
                    type="submit"
                    className="px-4 py-1.5 rounded-full text-sm font-semibold bg-neutral-900 dark:bg-white text-white dark:text-neutral-900"
                  >
                    Simpan preset
                  </button>
                </DemoInteractiveTooltip>
              </div>
            </form>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {[...presets.map((p) => ({ ...p, custom: true })), ...builtinPresets.map((p) => ({ ...p, custom: false }))].map(
                (p) => (
                  <div
                    key={p.id}
                    className="group rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-4 flex flex-col gap-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-semibold">{p.title}</p>
                      {p.custom ? (
                        <button
                          onClick={() => {
                            if (isDemo) {
                              toast.info('Mode Demo', 'Penghapusan preset memerlukan akun terdaftar.');
                              return;
                            }
                            deletePreset(p.id);
                            toast.success('Preset dihapus');
                          }}
                          className="text-neutral-400 hover:text-rose-600 opacity-0 group-hover:opacity-100"
                          title="Hapus preset"
                        >
                          <Trash2 size={13} />
                        </button>
                      ) : (
                        <span className="text-[11px] px-1.5 py-0.5 rounded-md bg-neutral-100 dark:bg-neutral-800 text-neutral-500">
                          Bawaan
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400 flex-1">{p.prompt}</p>
                    <DemoInteractiveTooltip
                      title={`Preset: ${p.title}`}
                      description="Generate diagram alur proses bisnis langsung dari instruksi preset ini ke editor."
                      position="top"
                    >
                      <button
                        onClick={() => openAiDialog(p.prompt)}
                        className="self-start inline-flex items-center gap-1 text-xs font-semibold text-neutral-800 dark:text-neutral-200 hover:underline"
                      >
                        <Sparkles size={11} /> Gunakan preset
                      </button>
                    </DemoInteractiveTooltip>
                  </div>
                )
              )}
            </div>
          </div>
        )}

      </main>

      {/* Help button */}
      <div className="fixed bottom-5 right-5 z-30">
        {helpOpen && (
          <>
            <div className="fixed inset-0" onClick={() => setHelpOpen(false)} />
            <div className="absolute right-0 bottom-full mb-2 w-64 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 shadow-xl p-4 text-sm space-y-2 animate-in fade-in zoom-in-95">
              <p className="font-semibold">Bantuan</p>
              <ul className="space-y-1.5 text-neutral-600 dark:text-neutral-400 list-disc pl-4">
                <li>Klik <b>File Baru</b> untuk membuat diagram BPMN baru.</li>
                <li>Impor dokumen SOP (PDF, DOCX, TXT, MD) lewat menu panah di tombol New File.</li>
                <li>Gunakan menu ⋯ pada file untuk mengarsipkan, memindahkan, atau menghapus.</li>
                <li>File di Trash dapat dipulihkan sebelum dihapus permanen.</li>
              </ul>
            </div>
          </>
        )}
        <button
          onClick={() => setHelpOpen(!helpOpen)}
          className="relative w-9 h-9 rounded-full flex items-center justify-center bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 shadow-md text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800"
          title="Bantuan"
        >
          <HelpCircle size={18} />
        </button>
      </div>
    </div>
  );
}
