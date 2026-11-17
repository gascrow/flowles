'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import { AuthUser } from '@/lib/auth/session';

export interface Team {
  id: string;
  name: string;
  plan: 'Free' | 'Pro' | 'Enterprise';
  role: 'owner' | 'admin' | 'member';
  initial: string;
  membersCount: number;
}

export interface ProcessItem {
  id: string;
  teamId: string;
  title: string;
  description: string;
  updatedAt: string;
  elementsCount: number;
  status: 'draft' | 'completed' | 'verified';
  isStarred: boolean;
  category: string;
  isDeleted?: boolean;
  deletedAt?: string;
}

export type NavTab = 'recents' | 'drafts' | 'resources' | 'trash';

interface WorkspaceContextType {
  teams: Team[];
  activeTeam: Team;
  setActiveTeam: (team: Team) => void;
  createTeam: (name: string) => void;
  processes: ProcessItem[];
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

const DEFAULT_TEAMS: Team[] = [
  {
    id: 'team-personal',
    name: "Dyno Fadillah Ramadhani's team",
    plan: 'Free',
    role: 'owner',
    initial: 'D',
    membersCount: 1,
  },
  {
    id: 'team-flowles-core',
    name: 'Flowles Core Operations',
    plan: 'Pro',
    role: 'admin',
    initial: 'F',
    membersCount: 4,
  },
  {
    id: 'team-it-support',
    name: 'IT Infrastructure & Support',
    plan: 'Free',
    role: 'member',
    initial: 'I',
    membersCount: 3,
  },
];

const INITIAL_PROCESSES: ProcessItem[] = [
  {
    id: 'proc-1',
    teamId: 'team-personal',
    title: 'SOP Pengadaan Barang & Jasa',
    description: 'Alur persetujuan pengadaan perlengkapan kantor dengan 3 level otorisasi.',
    updatedAt: '10 menit lalu',
    elementsCount: 9,
    status: 'completed',
    isStarred: true,
    category: 'Operasional',
    isDeleted: false,
  },
  {
    id: 'proc-2',
    teamId: 'team-personal',
    title: 'Alur Onboarding Karyawan Baru',
    description: 'Proses administrasi HR, setup perangkat IT, dan pengenalan divisi.',
    updatedAt: '2 jam lalu',
    elementsCount: 12,
    status: 'verified',
    isStarred: false,
    category: 'HR & GA',
    isDeleted: false,
  },
  {
    id: 'proc-3',
    teamId: 'team-personal',
    title: 'Penanganan Insiden Sistem IT',
    description: 'Prosedur eskalasi tiket gangguan server dari Level 1 hingga DevOps.',
    updatedAt: 'Kemarin',
    elementsCount: 8,
    status: 'draft',
    isStarred: true,
    category: 'Teknologi',
    isDeleted: false,
  },
  {
    id: 'proc-4',
    teamId: 'team-personal',
    title: 'Pengajuan & Verifikasi Reimbursement',
    description: 'Klaim biaya medis dan operasional via finance dengan lampiran bukti transfer.',
    updatedAt: '3 hari lalu',
    elementsCount: 7,
    status: 'completed',
    isStarred: false,
    category: 'Keuangan',
    isDeleted: false,
  },
  {
    id: 'proc-5',
    teamId: 'team-personal',
    title: 'Draft Alur Audit Server Tahunan (Arsip)',
    description: 'Draft proses audit kepatuhan server yang sebelumnya dipindahkan ke tempat sampah.',
    updatedAt: '1 minggu lalu',
    elementsCount: 5,
    status: 'draft',
    isStarred: false,
    category: 'Teknologi',
    isDeleted: true,
    deletedAt: '2 hari lalu',
  },
];

const WorkspaceContext = createContext<WorkspaceContextType | undefined>(undefined);

export const WorkspaceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [teams, setTeams] = useState<Team[]>(DEFAULT_TEAMS);
  const [activeTeam, setActiveTeam] = useState<Team>(DEFAULT_TEAMS[0]);
  const [processes, setProcesses] = useState<ProcessItem[]>(INITIAL_PROCESSES);
  const [activeTab, setActiveTab] = useState<NavTab>('recents');
  const [searchQuery, setSearchQuery] = useState('');

  // Fetch logged-in user to dynamically set default team name
  useEffect(() => {
    fetch('/api/auth/me')
      .then(async (res) => {
        if (res.ok) {
          const data = await res.json();
          if (data?.user) {
            const u: AuthUser = data.user;
            setCurrentUser(u);
            const userTeamName = `${u.name}'s team`;
            setTeams((prev) => {
              const updated = [...prev];
              updated[0] = {
                ...updated[0],
                name: userTeamName,
                initial: u.name.charAt(0).toUpperCase(),
              };
              return updated;
            });
            setActiveTeam((prev) => ({
              ...prev,
              name: userTeamName,
              initial: u.name.charAt(0).toUpperCase(),
            }));
          }
        }
      })
      .catch(() => {});
  }, []);

  const createTeam = (name: string) => {
    if (!name.trim()) return;
    const newTeam: Team = {
      id: `team-${Date.now()}`,
      name: name.trim(),
      plan: 'Free',
      role: 'owner',
      initial: name.trim().charAt(0).toUpperCase(),
      membersCount: 1,
    };
    setTeams((prev) => [...prev, newTeam]);
    setActiveTeam(newTeam);
  };

  const softDeleteProcess = (id: string) => {
    setProcesses((prev) =>
      prev.map((item) =>
        item.id === id
          ? { ...item, isDeleted: true, deletedAt: 'Baru saja' }
          : item
      )
    );
  };

  const restoreProcess = (id: string) => {
    setProcesses((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, isDeleted: false, deletedAt: undefined } : item
      )
    );
  };

  const permanentDeleteProcess = (id: string) => {
    setProcesses((prev) => prev.filter((item) => item.id !== id));
  };

  const toggleStar = (id: string) => {
    setProcesses((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, isStarred: !item.isStarred } : item
      )
    );
  };

  return (
    <WorkspaceContext.Provider
      value={{
        teams,
        activeTeam,
        setActiveTeam,
        createTeam,
        processes,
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
  const context = useContext(WorkspaceContext);
  if (!context) {
    throw new Error('useWorkspace must be used within a WorkspaceProvider');
  }
  return context;
};
