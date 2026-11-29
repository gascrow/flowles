'use client';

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
import { UserAvatar } from '@/components/dashboard/UserSidebar';
import { useToast } from '@/components/ui/Toast';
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
  const doPermanentDelete = (p: ProcessItem) => {
    closeMenus();
    if (isDemo) {
      toast.info('Mode Demo', 'Penghapusan file aktif setelah mendaftar akun.');
      return;
    }
    if (!confirm(`Hapus permanen "${p.title}"? Tindakan ini tidak dapat dibatalkan.`)) return;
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

  const handleDeleteFolder = () => {
    if (!currentFolder) return;
    setFolderMenuOpen(false);
    if (!confirm(`Hapus folder "${currentFolder.name}"? File di dalamnya akan dipindahkan ke Tanpa folder.`)) return;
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
        className="group grid grid-cols-[1fr_auto] md:grid-cols-[1fr_7rem_7rem_7rem_4rem_2rem] items-center gap-3 px-4 sm:px-8 py-3 border-b border-neutral-100 dark:border-neutral-800/80 text-xs transition-colors cursor-pointer hover:bg-neutral-50 dark:hover:bg-neutral-900"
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
              className="flex-1 min-w-0 px-2 py-1 rounded-md border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-800 outline-none"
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
            size="w-6 h-6 text-[10px]"
          />
        </div>

        {/* Row actions */}
        <div className="relative flex justify-end">
          <button
            onClick={(e) => {
              e.stopPropagation();
              setFolderRowMenuId(folderRowMenuId === f.id ? null : f.id);
            }}
            className={`p-1 rounded-md text-neutral-500 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800 ${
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
                className="absolute right-0 top-full mt-1 w-52 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 shadow-xl p-1.5 z-50 animate-in fade-in zoom-in-95 cursor-default text-xs"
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
                  onClick={() => {
                    setFolderRowMenuId(null);
                    if (!confirm(`Hapus folder "${f.name}"?`)) return;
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
        className={`group grid grid-cols-[1fr_auto] md:grid-cols-[1fr_7rem_7rem_7rem_4rem_2rem] items-center gap-3 px-4 sm:px-8 py-3 border-b border-neutral-100 dark:border-neutral-800/80 text-xs transition-colors ${
          p.isDeleted ? '' : 'cursor-pointer hover:bg-neutral-50 dark:hover:bg-neutral-900'
        } ${p.isArchived && activeView !== 'archive' ? 'opacity-70' : ''}`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <Shapes size={14} className="text-neutral-400 shrink-0" />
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
              className="flex-1 min-w-0 px-2 py-1 rounded-md border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-800 outline-none"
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
            <span className="text-[10px] px-1.5 py-0.5 rounded-md border border-neutral-300 dark:border-neutral-700 text-neutral-500">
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
            size="w-6 h-6 text-[10px]"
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
            className={`p-1 rounded-md text-neutral-500 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800 ${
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
                    <MenuItem icon={RotateCcw} label="Pulihkan" onClick={() => doRestore(p)} />
                    <MenuItem icon={Trash2} label="Hapus permanen" danger onClick={() => doPermanentDelete(p)} />
                  </>
                ) : moveMenuId === p.id ? (
                  <>
                    <p className="px-3 py-1 text-[10px] uppercase tracking-wider text-neutral-400">Pindahkan ke</p>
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

  const renderFileList = () => {
    if (folderId) {
      const subfolders = folders.filter((f) => f.parentId === folderId && (!q || f.name.toLowerCase().includes(q)));
      const folderFiles = files;

      if (subfolders.length === 0 && folderFiles.length === 0) {
        return (
          <p className="py-12 text-center text-xs text-neutral-400">
            {q ? emptyText : 'Folder ini masih kosong. Buat file baru atau subfolder.'}
          </p>
        );
      }

      return (
        <>
          <div className="grid grid-cols-[1fr_auto] md:grid-cols-[1fr_7rem_7rem_7rem_4rem_2rem] gap-3 px-4 sm:px-8 py-2.5 border-b border-neutral-200 dark:border-neutral-800 text-[10px] font-medium text-neutral-500">
            <SortHeader k="title" label="Nama" />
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
          <div className="grid grid-cols-[1fr_auto] md:grid-cols-[1fr_7rem_7rem] gap-3 px-4 sm:px-8 py-2.5 border-b border-neutral-200 dark:border-neutral-800 text-[10px] font-medium uppercase tracking-wider text-neutral-500">
            <span>Nama</span>
            <span className="hidden md:block">Files</span>
            <span>Dibuat</span>
          </div>
          {folderRows.length === 0 ? (
            <p className="py-12 text-center text-xs text-neutral-400">{q ? emptyText : 'Belum ada folder.'}</p>
          ) : (
            folderRows.map((f) => (
              <button
                key={f.id}
                onClick={() => setActiveView(`folder:${f.id}`)}
                className="w-full grid grid-cols-[1fr_auto] md:grid-cols-[1fr_7rem_7rem] items-center gap-3 px-4 sm:px-8 py-3 border-b border-neutral-100 dark:border-neutral-800/80 text-xs text-left hover:bg-neutral-50 dark:hover:bg-neutral-900"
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
        <div className="grid grid-cols-[1fr_auto] md:grid-cols-[1fr_7rem_7rem_7rem_4rem_2rem] gap-3 px-4 sm:px-8 py-2.5 border-b border-neutral-200 dark:border-neutral-800 text-[10px] font-medium text-neutral-500">
          <SortHeader k="title" label="Nama" />
          <span className="hidden md:block uppercase tracking-wider">
            {showLocation || activeView === 'archive' || activeView === 'trash' ? 'Lokasi' : ''}
          </span>
          <SortHeader k="createdAt" label="Dibuat" className="hidden md:flex" />
          <SortHeader k="updatedAt" label={activeView === 'trash' ? 'Dihapus' : 'Diubah'} className="hidden md:flex" />
          <span className="hidden md:block text-right uppercase tracking-wider">Pemilik</span>
          <span />
        </div>

        {files.length === 0 ? (
          <p className="py-12 text-center text-xs text-neutral-400">{emptyText}</p>
        ) : grouped ? (
          groups.map((g) => (
            <div key={g.label}>
              <h3 className="px-4 sm:px-8 pt-6 pb-3 text-base font-semibold text-neutral-900 dark:text-white border-b border-neutral-100 dark:border-neutral-800/80">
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
          className="md:hidden p-1.5 rounded-lg text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800"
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
                  className={`px-3 py-1.5 rounded-lg text-xs whitespace-nowrap transition-colors border ${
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
                className="px-1.5 py-0.5 rounded-md text-base font-semibold bg-transparent border border-transparent hover:border-neutral-300 dark:hover:border-neutral-700 focus:border-neutral-400 dark:focus:border-neutral-500 outline-none text-neutral-900 dark:text-white min-w-0"
                title="Klik untuk mengganti nama folder"
              />
              <div className="relative flex items-center gap-0.5">
                <button
                  onClick={() => {
                    setIsMovingFolder(false);
                    setFolderMenuOpen(!folderMenuOpen);
                  }}
                  className="p-1 rounded-md text-neutral-500 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800"
                  title="Opsi folder"
                >
                  <MoreHorizontal size={16} />
                </button>
                <button
                  onClick={handleCreateSubfolder}
                  className="p-1 rounded-md text-neutral-500 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800"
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
                    <div className="absolute left-0 top-full mt-1 w-52 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 shadow-xl p-1.5 z-50 text-xs animate-in fade-in zoom-in-95 cursor-default">
                      {isMovingFolder ? (
                        <>
                          <div className="flex items-center justify-between px-2.5 py-1 text-[10px] uppercase font-semibold text-neutral-400">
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
            <h1 className="text-base font-semibold text-neutral-900 dark:text-white">
              {VIEW_TITLE[activeView] || 'Semua File'}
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
                className="w-40 lg:w-48 h-8 pl-8 pr-7 text-xs rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 outline-none focus:border-neutral-400 dark:focus:border-neutral-500 text-neutral-900 dark:text-white placeholder-neutral-400"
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
              onClick={() => {
                if (!confirm('Kosongkan Sampah? Semua file di Sampah akan dihapus permanen.')) return;
                emptyTrash();
                toast.success('Sampah dikosongkan');
              }}
              className="h-8 px-3 rounded-lg text-xs font-semibold border border-rose-300 dark:border-rose-900 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 disabled:opacity-40"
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
                      className="w-full h-24 sm:h-28 flex flex-col items-center justify-center gap-3 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 hover:border-neutral-400 dark:hover:border-neutral-600 hover:shadow-md transition text-xs text-neutral-700 dark:text-neutral-300"
                    >
                      <Icon size={24} strokeWidth={1.4} />
                      {label}
                    </button>
                  </DemoInteractiveTooltip>
                ))}
              </div>
            )}
            {renderFileList()}
          </>
        )}

        {activeView === 'portfolio' && (
          <div className="px-4 sm:px-8 py-4 max-w-5xl">
            <PortfolioPanel />
          </div>
        )}

        {activeView === 'references' && (
          <div className="px-4 sm:px-8 py-4 max-w-5xl">
            <ReferenceLibraryPanel />
          </div>
        )}

        {activeView === 'presets' && (
          <div className="px-4 sm:px-8 py-4 space-y-8 max-w-6xl">
            <DiscoverSopPanel onStartFrom={(sop) => createFromText(sop.title, sop.text)} />

            <div className="border-t border-neutral-200 dark:border-neutral-800 pt-6">
              <h2 className="text-base font-semibold text-neutral-900 dark:text-white flex items-center gap-2">
                <Sparkles size={16} /> Preset
              </h2>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
                Prompt singkat untuk membuat diagram dengan AI. Simpan preset Anda sendiri untuk proses yang sering dibuat.
              </p>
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
              <p className="text-xs font-semibold">Buat preset baru</p>
              <input
                value={presetTitle}
                onChange={(e) => setPresetTitle(e.target.value)}
                placeholder="Judul preset"
                className="w-full h-9 px-3 text-xs rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 outline-none focus:border-neutral-400"
              />
              <textarea
                rows={3}
                value={presetPrompt}
                onChange={(e) => setPresetPrompt(e.target.value)}
                placeholder="Prompt yang akan digunakan untuk membuat diagram BPMN..."
                className="w-full resize-none p-3 text-xs rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 outline-none focus:border-neutral-400"
              />
              <div className="flex justify-end">
                <DemoInteractiveTooltip
                  title="Simpan Preset Kustom"
                  description="Simpan template prompt SOP Anda sendiri untuk digunakan berulang kali."
                  position="top"
                >
                  <button
                    type="submit"
                    className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-neutral-900 dark:bg-white text-white dark:text-neutral-900"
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
                      <p className="text-xs font-semibold">{p.title}</p>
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
                        <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-neutral-100 dark:bg-neutral-800 text-neutral-500">
                          Bawaan
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-neutral-500 dark:text-neutral-400 flex-1">{p.prompt}</p>
                    <DemoInteractiveTooltip
                      title={`Preset: ${p.title}`}
                      description="Generate diagram alur proses bisnis langsung dari instruksi preset ini ke editor."
                      position="top"
                    >
                      <button
                        onClick={() => openAiDialog(p.prompt)}
                        className="self-start inline-flex items-center gap-1 text-[11px] font-semibold text-neutral-800 dark:text-neutral-200 hover:underline"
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
            <div className="absolute right-0 bottom-full mb-2 w-64 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 shadow-xl p-4 text-xs space-y-2 animate-in fade-in zoom-in-95">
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
