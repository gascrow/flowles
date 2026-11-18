'use client';

import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { AuthUser } from '@/lib/auth/session';

export interface Team {
  id: string;
  name: string;
  plan: 'Free' | 'Pro' | 'Edu';
  initial: string;
  color: string;
}

export interface ProcessItem {
  id: string;
  teamId: string;
  title: string;
  description: string;
  content?: string;
  updatedAt: number;
  elementsCount: number;
  status: 'draft' | 'completed' | 'verified';
  isStarred: boolean;
  category: string;
  isDeleted?: boolean;
  deletedAt?: number;
}

export type NavTab = 'recents' | 'drafts' | 'resources' | 'trash';

interface WorkspaceContextType {
  teams: Team[];
  activeTeam: Team | null;
  setActiveTeam: (team: Team) => void;
  createTeam: (name: string) => Team | null;
  processes: ProcessItem[];
  addProcess: (item: Omit<ProcessItem, 'id' | 'teamId' | 'updatedAt'>) => ProcessItem | null;
  activeTab: NavTab;
  setActiveTab: (tab: NavTab) => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  softDeleteProcess: (id: string) => void;
  restoreProcess: (id: string) => void;
  permanentDeleteProcess: (id: string) => void;
  toggleStar: (id: string) => void;
  currentUser: AuthUser | null;
}

// Avatar colors for team initials (similar to Figma team switcher)
const TEAM_COLORS = ['bg-amber-400', 'bg-orange-600', 'bg-pink-500', 'bg-emerald-500', 'bg-sky-500', 'bg-violet-500'];

function storageKey(userId: string) {
  return `flowles_workspace_${userId}`;
}

const WorkspaceContext = createContext<WorkspaceContextType | undefined>(undefined);

export const WorkspaceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [teams, setTeams] = useState<Team[]>([]);
  const [activeTeamId, setActiveTeamId] = useState<string | null>(null);
  const [processes, setProcesses] = useState<ProcessItem[]>([]);
  const [activeTab, setActiveTab] = useState<NavTab>('recents');
  const [searchQuery, setSearchQuery] = useState('');
  const loaded = useRef(false);

  // Load user, then their persisted workspace (no dummy data)
  useEffect(() => {
    fetch('/api/auth/me')
      .then(async (res) => {
        if (!res.ok) return;
        const data = await res.json();
        const u: AuthUser | undefined = data?.user;
        if (!u) return;
        setCurrentUser(u);

        let saved: { teams?: Team[]; processes?: ProcessItem[]; activeTeamId?: string } = {};
        try {
          saved = JSON.parse(localStorage.getItem(storageKey(u.id)) || '{}');
        } catch {
          saved = {};
        }

        const personal: Team = {
          id: `team-${u.id}`,
          name: `${u.name}'s team`,
          plan: 'Free',
          initial: (u.name || 'U').charAt(0).toUpperCase(),
          color: TEAM_COLORS[0],
        };
        const savedTeams = (saved.teams || []).filter((t) => t.id !== personal.id);
        const allTeams = [personal, ...savedTeams];

        setTeams(allTeams);
        setProcesses(saved.processes || []);
        setActiveTeamId(
          saved.activeTeamId && allTeams.some((t) => t.id === saved.activeTeamId)
            ? saved.activeTeamId
            : personal.id
        );
        loaded.current = true;
      })
      .catch(() => {});
  }, []);

  // Persist workspace per user
  useEffect(() => {
    if (!loaded.current || !currentUser) return;
    try {
      localStorage.setItem(
        storageKey(currentUser.id),
        JSON.stringify({ teams, processes, activeTeamId })
      );
    } catch {
      // ignore quota errors
    }
  }, [teams, processes, activeTeamId, currentUser]);

  const activeTeam = teams.find((t) => t.id === activeTeamId) || null;

  const createTeam = (name: string): Team | null => {
    const clean = name.trim();
    if (!clean) return null;
    const team: Team = {
      id: `team-${Date.now()}`,
      name: clean,
      plan: 'Free',
      initial: clean.charAt(0).toUpperCase(),
      color: TEAM_COLORS[teams.length % TEAM_COLORS.length],
    };
    setTeams((prev) => [...prev, team]);
    setActiveTeamId(team.id);
    return team;
  };

  const addProcess = (item: Omit<ProcessItem, 'id' | 'teamId' | 'updatedAt'>): ProcessItem | null => {
    if (!activeTeamId) return null;
    const created: ProcessItem = {
      ...item,
      id: `proc-${Date.now()}`,
      teamId: activeTeamId,
      updatedAt: Date.now(),
    };
    setProcesses((prev) => [created, ...prev]);
    return created;
  };

  const softDeleteProcess = (id: string) =>
    setProcesses((prev) =>
      prev.map((p) => (p.id === id ? { ...p, isDeleted: true, deletedAt: Date.now() } : p))
    );

  const restoreProcess = (id: string) =>
    setProcesses((prev) =>
      prev.map((p) => (p.id === id ? { ...p, isDeleted: false, deletedAt: undefined } : p))
    );

  const permanentDeleteProcess = (id: string) =>
    setProcesses((prev) => prev.filter((p) => p.id !== id));

  const toggleStar = (id: string) =>
    setProcesses((prev) => prev.map((p) => (p.id === id ? { ...p, isStarred: !p.isStarred } : p)));

  return (
    <WorkspaceContext.Provider
      value={{
        teams,
        activeTeam,
        setActiveTeam: (t) => setActiveTeamId(t.id),
        createTeam,
        processes: processes.filter((p) => p.teamId === activeTeamId),
        addProcess,
        activeTab,
        setActiveTab,
        searchQuery,
        setSearchQuery,
        softDeleteProcess,
        restoreProcess,
        permanentDeleteProcess,
        toggleStar,
        currentUser,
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
  return `${d} hari lalu`;
}
