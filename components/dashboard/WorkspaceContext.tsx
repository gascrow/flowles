'use client';

import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { AuthUser } from '@/lib/auth/session';

export interface TeamMember {
  email: string;
  name: string;
  role: 'Admin' | 'Member';
  status: 'active' | 'invited';
}

export interface Team {
  id: string;
  name: string;
  plan: 'Free' | 'Pro' | 'Edu';
  initial: string;
  color: string;
  members?: TeamMember[];
  inviteLinkEnabled?: boolean;
  diagramFormat?: string;
  linkAccess?: string;
  iconUrl?: string;
  logoUrl?: string;
}

export interface Folder {
  id: string;
  teamId: string;
  name: string;
  parentId?: string | null;
  createdAt: number;
}

export interface ProcessItem {
  id: string;
  teamId: string;
  title: string;
  description: string;
  content?: string;
  createdAt?: number;
  updatedAt: number;
  elementsCount: number;
  status: 'draft' | 'completed' | 'verified';
  isStarred: boolean;
  category: string;
  folderId?: string | null;
  authorId?: string;
  authorName?: string;
  isArchived?: boolean;
  isDeleted?: boolean;
  deletedAt?: number;
}

export interface AiPreset {
  id: string;
  title: string;
  prompt: string;
}

/** Sidebar view: 'all' | 'archive' | 'trash' | 'presets' | 'styles' | 'models' | `folder:<id>` */
export type SidebarView = 'all' | 'archive' | 'trash' | 'presets' | 'styles' | 'models' | `folder:${string}`;
/** Tabs inside "All Files" */
export type FilesTab = 'all' | 'recents' | 'created' | 'folders' | 'unsorted';
export type SettingsSection = 'members' | 'api' | 'team' | 'profile' | 'appearance';

type NewProcess = Omit<ProcessItem, 'id' | 'teamId' | 'updatedAt' | 'createdAt' | 'authorId' | 'authorName'>;

interface WorkspaceContextType {
  currentUser: AuthUser | null;
  updateCurrentUser: (patch: Partial<AuthUser>) => void;
  // Teams
  teams: Team[];
  activeTeam: Team | null;
  setActiveTeam: (team: Team) => void;
  createTeam: (name: string) => Team | null;
  updateTeam: (id: string, patch: Partial<Team>) => void;
  deleteTeam: (id: string) => boolean;
  inviteMember: (email: string) => { ok: boolean; error?: string };
  removeMember: (email: string) => void;
  // Folders
  folders: Folder[];
  createFolder: (name?: string, parentId?: string | null) => Folder | null;
  renameFolder: (id: string, name: string) => void;
  duplicateFolder: (id: string) => Folder | null;
  moveFolder: (id: string, targetParentId: string | null) => void;
  deleteFolder: (id: string) => void;
  // Files
  processes: ProcessItem[];
  addProcess: (item: NewProcess) => ProcessItem | null;
  duplicateProcess: (id: string) => ProcessItem | null;
  updateProcess: (id: string, patch: Partial<ProcessItem>) => void;
  touchProcess: (id: string) => void;
  archiveProcess: (id: string) => void;
  unarchiveProcess: (id: string) => void;
  softDeleteProcess: (id: string) => void;
  restoreProcess: (id: string) => void;
  permanentDeleteProcess: (id: string) => void;
  emptyTrash: () => void;
  // AI presets (per user)
  presets: AiPreset[];
  addPreset: (title: string, prompt: string) => AiPreset | null;
  deletePreset: (id: string) => void;
  // Navigation / UI state
  activeView: SidebarView;
  setActiveView: (v: SidebarView) => void;
  filesTab: FilesTab;
  setFilesTab: (t: FilesTab) => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  settingsSection: SettingsSection | null;
  openSettings: (section?: SettingsSection) => void;
  closeSettings: () => void;
}

const TEAM_COLORS = ['bg-amber-400', 'bg-orange-600', 'bg-pink-500', 'bg-emerald-500', 'bg-sky-500', 'bg-violet-500'];

function storageKey(userId: string) {
  return `flowles_workspace_${userId}`;
}

const uid = (prefix: string) => `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

const WorkspaceContext = createContext<WorkspaceContextType | undefined>(undefined);

export const WorkspaceProvider: React.FC<{ children: React.ReactNode; isDemo?: boolean }> = ({
  children,
  isDemo = false,
}) => {
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [teams, setTeams] = useState<Team[]>([]);
  const [activeTeamId, setActiveTeamId] = useState<string | null>(null);
  const [folders, setFolders] = useState<Folder[]>([]);
  const [processes, setProcesses] = useState<ProcessItem[]>([]);
  const [presets, setPresets] = useState<AiPreset[]>([]);
  const [activeView, setActiveViewState] = useState<SidebarView>('all');
  const [filesTab, setFilesTab] = useState<FilesTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [settingsSection, setSettingsSection] = useState<SettingsSection | null>(null);
  const loaded = useRef(false);

  // Load user, then their persisted workspace (support mode demo murni terisolasi)
  useEffect(() => {
    if (isDemo) {
      // Inisialisasi akun demo murni (tidak mereferensikan/menyimpan data user sebelumnya)
      const demoName = 'Pengguna Demo';
      const demoEmail = 'demo@flowles.com';

      const demoUser: AuthUser = {
        id: 'demo-user-guest',
        name: demoName,
        email: demoEmail,
        role: 'user',
      };
      setCurrentUser(demoUser);

      const demoTeam: Team = {
        id: 'team-demo',
        name: 'Demo Workspace',
        plan: 'Pro',
        initial: 'D',
        color: TEAM_COLORS[0],
        members: [{ email: demoEmail, name: demoName, role: 'Admin', status: 'active' }],
        inviteLinkEnabled: true,
      };

      const demoFolders: Folder[] = [
        { id: 'f-demo-1', teamId: 'team-demo', name: 'Operasional & Logistik', createdAt: Date.now() - 86400000 * 2 },
        { id: 'f-demo-2', teamId: 'team-demo', name: 'HRD & SDM', createdAt: Date.now() - 86400000 * 4 },
      ];

      const demoProcesses: ProcessItem[] = [
        {
          id: 'p-demo-1',
          teamId: 'team-demo',
          title: 'SOP Pengadaan Barang & Jasa Kantor',
          description: 'Alur persetujuan pengadaan sarana kerja dari pemohon, verifikasi manajer, penerbitan PO ke keuangan, hingga serah terima logistik.',
          elementsCount: 14,
          status: 'completed',
          isStarred: true,
          category: 'Operasional',
          folderId: 'f-demo-1',
          authorId: 'demo-user-guest',
          authorName: demoName,
          updatedAt: Date.now() - 1000 * 60 * 25,
          createdAt: Date.now() - 86400000 * 2,
        },
        {
          id: 'p-demo-2',
          teamId: 'team-demo',
          title: 'SOP Pengajuan & Verifikasi Cuti Karyawan',
          description: 'Prosedur pengajuan hak cuti tahunan, pengecekan jadwal kerja tim oleh atasan, dan pembaruan database presensi HRD.',
          elementsCount: 9,
          status: 'verified',
          isStarred: false,
          category: 'Human Resources',
          folderId: 'f-demo-2',
          authorId: 'demo-user-guest',
          authorName: demoName,
          updatedAt: Date.now() - 1000 * 60 * 120,
          createdAt: Date.now() - 86400000 * 3,
        },
        {
          id: 'p-demo-3',
          teamId: 'team-demo',
          title: 'SOP Klaim Reimbursement Operasional',
          description: 'Proses validasi kuitansi pengeluaran operasional, verifikasi nominal oleh keuangan, dan transfer kasir.',
          elementsCount: 11,
          status: 'draft',
          isStarred: false,
          category: 'Keuangan',
          folderId: null,
          authorId: 'demo-user-guest',
          authorName: demoName,
          updatedAt: Date.now() - 1000 * 60 * 360,
          createdAt: Date.now() - 86400000 * 5,
        },
      ];

      setTeams([demoTeam]);
      setActiveTeamId('team-demo');
      setFolders(demoFolders);
      setProcesses(demoProcesses);
      loaded.current = true;
      return;
    }

    fetch('/api/auth/me')
      .then(async (res) => {
        if (!res.ok) return;
        const data = await res.json();
        const u: AuthUser | undefined = data?.user;
        if (!u) return;
        setCurrentUser(u);

        let saved: {
          teams?: Team[];
          folders?: Folder[];
          processes?: ProcessItem[];
          presets?: AiPreset[];
          activeTeamId?: string;
        } = {};
        try {
          saved = JSON.parse(localStorage.getItem(storageKey(u.id)) || '{}');
        } catch {
          saved = {};
        }

        const self: TeamMember = { email: u.email, name: u.name, role: 'Admin', status: 'active' };
        const savedPersonal = (saved.teams || []).find((t) => t.id === `team-${u.id}`);
        const personal: Team = {
          id: `team-${u.id}`,
          name: savedPersonal?.name || `${u.name}'s Team`,
          plan: 'Free',
          initial: (savedPersonal?.name || u.name || 'U').charAt(0).toUpperCase(),
          color: TEAM_COLORS[0],
          members: savedPersonal?.members?.length ? savedPersonal.members : [self],
          inviteLinkEnabled: savedPersonal?.inviteLinkEnabled ?? true,
        };
        const otherTeams = (saved.teams || [])
          .filter((t) => t.id !== personal.id)
          .map((t) => ({ ...t, members: t.members?.length ? t.members : [self] }));
        const allTeams = [personal, ...otherTeams];

        setTeams(allTeams);
        setFolders(saved.folders || []);
        setProcesses(
          (saved.processes || []).map((p) => ({
            ...p,
            createdAt: p.createdAt ?? p.updatedAt,
            authorId: p.authorId ?? u.id,
            authorName: p.authorName ?? u.name,
          }))
        );
        setPresets(saved.presets || []);
        setActiveTeamId(
          saved.activeTeamId && allTeams.some((t) => t.id === saved.activeTeamId) ? saved.activeTeamId : personal.id
        );
        loaded.current = true;
      })
      .catch(() => {});
  }, []);

  // Persist workspace per user (abaikan mode demo agar tidak pernah menyimpan ke storage)
  useEffect(() => {
    if (!loaded.current || !currentUser || isDemo) return;
    try {
      localStorage.setItem(
        storageKey(currentUser.id),
        JSON.stringify({ teams, folders, processes, presets, activeTeamId })
      );
    } catch {
      // ignore quota errors
    }
  }, [teams, folders, processes, presets, activeTeamId, currentUser, isDemo]);

  const activeTeam = teams.find((t) => t.id === activeTeamId) || null;

  const updateCurrentUser = (patch: Partial<AuthUser>) => {
    setCurrentUser((prev) => (prev ? { ...prev, ...patch } : null));
  };

  // ---- Teams ----
  const createTeam = (name: string): Team | null => {
    const clean = name.trim();
    if (!clean || !currentUser) return null;
    const team: Team = {
      id: uid('team'),
      name: clean,
      plan: 'Free',
      initial: clean.charAt(0).toUpperCase(),
      color: TEAM_COLORS[teams.length % TEAM_COLORS.length],
      members: [{ email: currentUser.email, name: currentUser.name, role: 'Admin', status: 'active' }],
      inviteLinkEnabled: true,
    };
    setTeams((prev) => [...prev, team]);
    setActiveTeamId(team.id);
    setActiveViewState('all');
    return team;
  };

  const updateTeam = (id: string, patch: Partial<Team>) =>
    setTeams((prev) =>
      prev.map((t) =>
        t.id === id
          ? { ...t, ...patch, initial: (patch.name ?? t.name).trim().charAt(0).toUpperCase() || t.initial }
          : t
      )
    );

  const deleteTeam = (id: string): boolean => {
    if (!currentUser || id === `team-${currentUser.id}`) return false;
    setTeams((prev) => prev.filter((t) => t.id !== id));
    setFolders((prev) => prev.filter((f) => f.teamId !== id));
    setProcesses((prev) => prev.filter((p) => p.teamId !== id));
    if (activeTeamId === id) setActiveTeamId(`team-${currentUser.id}`);
    setActiveViewState('all');
    return true;
  };

  const inviteMember = (email: string): { ok: boolean; error?: string } => {
    const clean = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) return { ok: false, error: 'Format email tidak valid.' };
    if (!activeTeam) return { ok: false, error: 'Tim aktif belum siap.' };
    if ((activeTeam.members || []).some((m) => m.email.toLowerCase() === clean))
      return { ok: false, error: 'Email sudah menjadi anggota tim.' };
    updateTeam(activeTeam.id, {
      members: [...(activeTeam.members || []), { email: clean, name: clean.split('@')[0], role: 'Member', status: 'invited' }],
    });
    return { ok: true };
  };

  const removeMember = (email: string) => {
    if (!activeTeam) return;
    updateTeam(activeTeam.id, { members: (activeTeam.members || []).filter((m) => m.email !== email) });
  };

  // ---- Folders ----
  const createFolder = (name?: string, parentId?: string | null): Folder | null => {
    if (!activeTeamId) return null;
    const folder: Folder = {
      id: uid('folder'),
      teamId: activeTeamId,
      name: name?.trim() || 'Untitled Folder',
      parentId: parentId || null,
      createdAt: Date.now(),
    };
    setFolders((prev) => [...prev, folder]);
    return folder;
  };

  const renameFolder = (id: string, name: string) => {
    const clean = name.trim();
    if (!clean) return;
    setFolders((prev) => prev.map((f) => (f.id === id ? { ...f, name: clean } : f)));
  };

  const duplicateFolder = (id: string): Folder | null => {
    const src = folders.find((f) => f.id === id);
    if (!src || !activeTeamId) return null;
    const newFolder: Folder = {
      id: uid('folder'),
      teamId: activeTeamId,
      name: `${src.name} (Copy)`,
      parentId: src.parentId || null,
      createdAt: Date.now(),
    };
    setFolders((prev) => [...prev, newFolder]);
    // Duplicate files in this folder too
    const filesToCopy = processes.filter((p) => p.folderId === id && !p.isDeleted);
    const now = Date.now();
    const clonedFiles: ProcessItem[] = filesToCopy.map((p) => ({
      ...p,
      id: uid('proc'),
      folderId: newFolder.id,
      title: `${p.title} (Copy)`,
      createdAt: now,
      updatedAt: now,
    }));
    if (clonedFiles.length) {
      setProcesses((prev) => [...clonedFiles, ...prev]);
    }
    return newFolder;
  };

  const moveFolder = (id: string, targetParentId: string | null) => {
    if (id === targetParentId) return;
    setFolders((prev) => prev.map((f) => (f.id === id ? { ...f, parentId: targetParentId } : f)));
  };

  const deleteFolder = (id: string) => {
    setFolders((prev) => prev.filter((f) => f.id !== id && f.parentId !== id));
    // Files inside the folder become "unsorted" (not deleted)
    setProcesses((prev) => prev.map((p) => (p.folderId === id ? { ...p, folderId: null } : p)));
    if (activeView === `folder:${id}`) setActiveViewState('all');
  };

  // ---- Files ----
  const addProcess = (item: NewProcess): ProcessItem | null => {
    if (!activeTeamId) return null;
    const now = Date.now();
    const created: ProcessItem = {
      ...item,
      id: uid('proc'),
      teamId: activeTeamId,
      createdAt: now,
      updatedAt: now,
      authorId: currentUser?.id,
      authorName: currentUser?.name,
    };
    setProcesses((prev) => [created, ...prev]);
    return created;
  };

  const duplicateProcess = (id: string): ProcessItem | null => {
    const src = processes.find((p) => p.id === id);
    if (!src || !activeTeamId) return null;
    const now = Date.now();
    const cloned: ProcessItem = {
      ...src,
      id: uid('proc'),
      title: `${src.title} (Copy)`,
      createdAt: now,
      updatedAt: now,
    };
    setProcesses((prev) => [cloned, ...prev]);
    return cloned;
  };

  const patch = (id: string, fn: (p: ProcessItem) => ProcessItem) =>
    setProcesses((prev) => prev.map((p) => (p.id === id ? fn(p) : p)));

  const updateProcess = (id: string, data: Partial<ProcessItem>) => patch(id, (p) => ({ ...p, ...data, updatedAt: Date.now() }));
  const touchProcess = (id: string) => patch(id, (p) => ({ ...p, updatedAt: Date.now() }));
  const archiveProcess = (id: string) => patch(id, (p) => ({ ...p, isArchived: true }));
  const unarchiveProcess = (id: string) => patch(id, (p) => ({ ...p, isArchived: false }));
  const softDeleteProcess = (id: string) => patch(id, (p) => ({ ...p, isDeleted: true, deletedAt: Date.now() }));
  const restoreProcess = (id: string) => patch(id, (p) => ({ ...p, isDeleted: false, deletedAt: undefined }));
  const permanentDeleteProcess = (id: string) => setProcesses((prev) => prev.filter((p) => p.id !== id));
  const emptyTrash = () => setProcesses((prev) => prev.filter((p) => !(p.teamId === activeTeamId && p.isDeleted)));

  // ---- Presets ----
  const addPreset = (title: string, prompt: string): AiPreset | null => {
    if (!title.trim() || !prompt.trim()) return null;
    const preset: AiPreset = { id: uid('preset'), title: title.trim(), prompt: prompt.trim() };
    setPresets((prev) => [preset, ...prev]);
    return preset;
  };
  const deletePreset = (id: string) => setPresets((prev) => prev.filter((p) => p.id !== id));

  const setActiveView = (v: SidebarView) => {
    setActiveViewState(v);
    setSearchQuery('');
  };

  return (
    <WorkspaceContext.Provider
      value={{
        currentUser,
        updateCurrentUser,
        teams,
        activeTeam,
        setActiveTeam: (t) => {
          setActiveTeamId(t.id);
          setActiveViewState('all');
        },
        createTeam,
        updateTeam,
        deleteTeam,
        inviteMember,
        removeMember,
        folders: folders.filter((f) => f.teamId === activeTeamId),
        createFolder,
        renameFolder,
        duplicateFolder,
        moveFolder,
        deleteFolder,
        processes: processes.filter((p) => p.teamId === activeTeamId),
        addProcess,
        duplicateProcess,
        updateProcess,
        touchProcess,
        archiveProcess,
        unarchiveProcess,
        softDeleteProcess,
        restoreProcess,
        permanentDeleteProcess,
        emptyTrash,
        presets,
        addPreset,
        deletePreset,
        activeView,
        setActiveView,
        filesTab,
        setFilesTab,
        searchQuery,
        setSearchQuery,
        settingsSection,
        openSettings: (s = 'members') => setSettingsSection(s),
        closeSettings: () => setSettingsSection(null),
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
};

export const useWorkspace = (): WorkspaceContextType => {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error('useWorkspace must be used within a WorkspaceProvider');
  return ctx;
};

export function formatRelativeTime(ts: number): string {
  const diff = Math.max(0, Date.now() - ts);
  const m = Math.floor(diff / 60000);
  if (m < 1) return 'Baru saja';
  if (m < 60) return `${m} menit lalu`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} jam lalu`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d} hari lalu`;
  const mo = Math.floor(d / 30);
  if (mo < 12) return `${mo} bulan lalu`;
  return `${Math.floor(mo / 12)} tahun lalu`;
}
