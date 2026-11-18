'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Users,
  KeyRound,
  Settings as SettingsIcon,
  UserCircle2,
  Eye,
  Trash2,
  Sun,
  Moon,
  Check,
  Copy,
  ChevronDown,
  Upload,
} from 'lucide-react';
import { useWorkspace, SettingsSection } from './WorkspaceContext';
import { UserAvatar } from './UserSidebar';
import { useTheme } from '@/lib/theme/ThemeContext';
import { useToast } from '@/components/ui/Toast';

const NAV: { group: string; items: { id: SettingsSection; label: string; icon: React.ElementType }[] }[] = [
  {
    group: 'Team',
    items: [
      { id: 'members', label: 'Team Members', icon: Users },
      { id: 'api', label: 'API Tokens', icon: KeyRound },
      { id: 'team', label: 'Team Settings', icon: SettingsIcon },
    ],
  },
  {
    group: 'Personal',
    items: [
      { id: 'profile', label: 'Profile', icon: UserCircle2 },
      { id: 'appearance', label: 'Appearance', icon: Eye },
    ],
  },
];

const inputCls =
  'w-full h-9 px-3 text-xs rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800/80 outline-none focus:border-blue-500 dark:focus:border-blue-400 text-neutral-900 dark:text-white transition-colors';
const selectCls =
  'w-full h-9 px-3 text-xs rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800/80 outline-none focus:border-blue-500 dark:focus:border-blue-400 text-neutral-900 dark:text-white appearance-none pr-8 cursor-pointer transition-colors';
const primaryBtn =
  'px-3.5 h-9 rounded-lg text-xs font-semibold bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 hover:bg-neutral-800 dark:hover:bg-neutral-100 disabled:opacity-40 transition';

export const SettingsModal: React.FC = () => {
  const toast = useToast();
  const { theme, setTheme } = useTheme();
  const {
    settingsSection,
    openSettings,
    closeSettings,
    activeTeam,
    updateTeam,
    deleteTeam,
    inviteMember,
    removeMember,
    currentUser,
    updateCurrentUser,
  } = useWorkspace();

  const [email, setEmail] = useState('');
  const [teamName, setTeamName] = useState('');
  const [diagramFormat, setDiagramFormat] = useState('BPMN 2.0 (Flowles)');
  const [linkAccess, setLinkAccess] = useState('Anyone with the link can Edit');
  const [fullName, setFullName] = useState('');

  const teamIconInputRef = useRef<HTMLInputElement>(null);
  const teamLogoInputRef = useRef<HTMLInputElement>(null);
  const userPhotoInputRef = useRef<HTMLInputElement>(null);

  const isOpen = !!settingsSection;

  useEffect(() => {
    if (isOpen && activeTeam) {
      setTeamName(activeTeam.name || '');
      setDiagramFormat(activeTeam.diagramFormat || 'BPMN 2.0 (Flowles)');
      setLinkAccess(activeTeam.linkAccess || 'Anyone with the link can Edit');
    }
    if (isOpen && currentUser) {
      setFullName(currentUser.name || '');
    }
  }, [isOpen, activeTeam, currentUser]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeSettings();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, closeSettings]);

  if (!settingsSection || !activeTeam) return null;

  const members = activeTeam.members || [];
  const isPersonal = activeTeam.id === `team-${currentUser?.id}`;
  const inviteLink =
    typeof window !== 'undefined' ? `${window.location.origin}/register?invite=${encodeURIComponent(activeTeam.id)}` : '';

  // ---- Handlers ----
  const handleInvite = (e: React.FormEvent) => {
    e.preventDefault();
    const res = inviteMember(email);
    if (res.ok) {
      toast.success('Undangan dibuat', `${email.trim()} ditambahkan ke ${activeTeam.name}.`);
      setEmail('');
    } else {
      toast.error('Gagal mengundang', res.error);
    }
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(inviteLink);
      toast.success('Link disalin', 'Link undangan tersalin ke clipboard.');
    } catch {
      toast.error('Gagal menyalin link');
    }
  };

  const handleSaveTeamName = () => {
    const clean = teamName.trim();
    if (!clean) {
      toast.error('Nama tim tidak boleh kosong');
      return;
    }
    if (clean !== activeTeam.name) {
      updateTeam(activeTeam.id, { name: clean });
      toast.success('Nama tim diperbarui', `"${clean}"`);
    }
  };

  const handleDiagramFormatChange = (fmt: string) => {
    setDiagramFormat(fmt);
    updateTeam(activeTeam.id, { diagramFormat: fmt });
    toast.success('Diagram format diperbarui', fmt);
  };

  const handleLinkAccessChange = (acc: string) => {
    setLinkAccess(acc);
    updateTeam(activeTeam.id, { linkAccess: acc });
    toast.success('Akses tautan diperbarui', acc);
  };

  const handleDeleteTeam = () => {
    if (isPersonal) {
      toast.error('Tim pribadi tidak dapat dihapus');
      return;
    }
    if (!confirm(`Hapus tim "${activeTeam.name}" beserta seluruh folder & file-nya? Tindakan ini tidak dapat dibatalkan.`)) return;
    if (deleteTeam(activeTeam.id)) {
      toast.success('Tim berhasil dihapus');
      closeSettings();
    }
  };

  const handleSaveFullName = () => {
    const clean = fullName.trim();
    if (!clean) return;
    if (clean !== currentUser?.name) {
      updateCurrentUser({ name: clean });
      toast.success('Nama profil diperbarui', `"${clean}"`);
    }
  };

  const handleFileUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    onDone: (dataUrl: string) => void,
    successMsg: string
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Gagal upload', 'Pilih file gambar (.png, .jpg, .svg, .webp).');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onDone(reader.result);
        toast.success(successMsg);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleDeleteAccount = () => {
    if (!confirm('Hapus akun Anda? Seluruh data akun akan dihapus permanen. Tindakan ini tidak dapat dibatalkan.')) return;
    toast.error('Aksi dibatasi', 'Hubungi administrator untuk menghapus akun Anda.');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/50 backdrop-blur-xs">
      <div className="fixed inset-0" onClick={closeSettings} />
      <div className="relative w-full max-w-4xl h-[88vh] max-h-[660px] flex flex-col rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 text-neutral-900 dark:text-neutral-100">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-200 dark:border-neutral-800">
          <h2 className="text-lg font-semibold text-neutral-900 dark:text-white">Settings</h2>
          <button
            onClick={closeSettings}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-neutral-100 hover:bg-neutral-200 dark:bg-neutral-800 dark:hover:bg-neutral-700 text-neutral-700 dark:text-neutral-200 transition"
          >
            Close
            <kbd className="text-[10px] px-1 py-0.5 rounded bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 font-mono text-neutral-500">
              Esc
            </kbd>
          </button>
        </div>

        <div className="flex-1 flex min-h-0">
          {/* Sidebar */}
          <aside className="w-48 sm:w-56 shrink-0 border-r border-neutral-200 dark:border-neutral-800 p-4 space-y-6 overflow-y-auto">
            {NAV.map((g) => (
              <div key={g.group}>
                <p className="px-3 mb-2 text-[10px] font-semibold tracking-wider uppercase text-neutral-400 dark:text-neutral-500">
                  {g.group}
                </p>
                <div className="space-y-0.5">
                  {g.items.map(({ id, label, icon: Icon }) => {
                    const active = settingsSection === id;
                    return (
                      <button
                        key={id}
                        onClick={() => openSettings(id)}
                        className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                          active
                            ? 'bg-blue-600 text-white font-medium shadow-xs'
                            : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 hover:text-neutral-900 dark:hover:text-white'
                        }`}
                      >
                        <Icon size={15} className="shrink-0" />
                        <span className="truncate">{label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </aside>

          {/* Content */}
          <section className="flex-1 overflow-y-auto p-6 sm:p-8">
            {/* 1. TEAM SETTINGS (Matches Image 1 & Image 2) */}
            {settingsSection === 'team' && (
              <div className="space-y-8 max-w-3xl">
                <div className="grid grid-cols-1 lg:grid-cols-[1fr_260px] gap-8">
                  {/* Left Column: General & Sharing */}
                  <div className="space-y-6">
                    <div>
                      <h3 className="text-base font-semibold text-neutral-900 dark:text-white mb-4">General</h3>
                      <div className="space-y-4">
                        <div>
                          <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300 block mb-1.5">
                            Team Name
                          </label>
                          <input
                            type="text"
                            value={teamName}
                            onChange={(e) => setTeamName(e.target.value)}
                            onBlur={handleSaveTeamName}
                            onKeyDown={(e) => e.key === 'Enter' && handleSaveTeamName()}
                            placeholder="Team Name"
                            className={inputCls}
                          />
                          <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-1 italic">
                            Can be changed at any time.
                          </p>
                        </div>

                        <div>
                          <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300 block mb-1.5">
                            Diagram Format
                          </label>
                          <div className="relative">
                            <select
                              value={diagramFormat}
                              onChange={(e) => handleDiagramFormatChange(e.target.value)}
                              className={selectCls}
                            >
                              <option value="BPMN 2.0 (Flowles)">BPMN 2.0 (Flowles)</option>
                              <option value="Freeform">Freeform</option>
                              <option value="Standard Process">Standard Process</option>
                            </select>
                            <ChevronDown
                              size={14}
                              className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 pointer-events-none"
                            />
                          </div>
                          <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-1 italic">
                            Default format for new architecture and flowchart diagrams created by AI.
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="pt-2">
                      <h3 className="text-base font-semibold text-neutral-900 dark:text-white mb-4">Sharing</h3>
                      <div>
                        <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300 block mb-1.5">
                          Link Access for New Files
                        </label>
                        <div className="relative">
                          <select
                            value={linkAccess}
                            onChange={(e) => handleLinkAccessChange(e.target.value)}
                            className={selectCls}
                          >
                            <option value="Anyone with the link can Edit">Anyone with the link can Edit</option>
                            <option value="Anyone with the link can View">Anyone with the link can View</option>
                            <option value="Only Team Members">Only Team Members</option>
                          </select>
                          <ChevronDown
                            size={14}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 pointer-events-none"
                          />
                        </div>
                        <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-1 italic">
                          Who can open a new team file from its Flowles link.
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Right Column: Team Icon & Logo */}
                  <div className="space-y-6">
                    <div>
                      <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300 block mb-2">
                        Team Icon
                      </label>
                      <div className="w-28 h-28 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-neutral-100 dark:bg-neutral-800/60 flex flex-col items-center justify-center text-xs text-neutral-400 overflow-hidden relative mb-2">
                        {activeTeam.iconUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={activeTeam.iconUrl} alt="Team Icon" className="w-full h-full object-cover" />
                        ) : (
                          <div className="flex flex-col items-center justify-center text-neutral-400 gap-1 p-2 text-center">
                            <Upload size={18} />
                            <span className="text-[11px]">Upload icon</span>
                          </div>
                        )}
                      </div>
                      <input
                        ref={teamIconInputRef}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) =>
                          handleFileUpload(
                            e,
                            (url) => updateTeam(activeTeam.id, { iconUrl: url }),
                            'Icon tim berhasil diupload'
                          )
                        }
                      />
                      <button
                        type="button"
                        onClick={() => teamIconInputRef.current?.click()}
                        className="px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 text-xs font-medium hover:bg-neutral-100 dark:hover:bg-neutral-800 transition"
                      >
                        Upload Icon
                      </button>
                      <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-2 italic leading-relaxed">
                        Used across the app. Square images work best. ≤512×512px.
                      </p>
                    </div>

                    <div>
                      <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300 block mb-2">
                        Team Logo
                      </label>
                      <div className="w-48 h-20 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-neutral-100 dark:bg-neutral-800/60 flex flex-col items-center justify-center text-xs text-neutral-400 overflow-hidden relative mb-2">
                        {activeTeam.logoUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={activeTeam.logoUrl} alt="Team Logo" className="w-full h-full object-contain p-2" />
                        ) : (
                          <div className="flex flex-col items-center justify-center text-neutral-400 gap-1 p-2 text-center">
                            <Upload size={18} />
                            <span className="text-[11px]">Upload custom logo</span>
                          </div>
                        )}
                      </div>
                      <input
                        ref={teamLogoInputRef}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) =>
                          handleFileUpload(
                            e,
                            (url) => updateTeam(activeTeam.id, { logoUrl: url }),
                            'Logo tim berhasil diupload'
                          )
                        }
                      />
                      <button
                        type="button"
                        onClick={() => teamLogoInputRef.current?.click()}
                        className="px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 text-xs font-medium hover:bg-neutral-100 dark:hover:bg-neutral-800 transition"
                      >
                        Upload Logo
                      </button>
                      <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-2 italic leading-relaxed">
                        Watermark on PNG/PDF exports. Rectangular images work best.
                      </p>
                    </div>
                  </div>
                </div>

                {/* Danger Zone (Image 2) */}
                <div className="rounded-xl border border-rose-500/40 bg-rose-500/[0.02] dark:bg-rose-500/[0.04] p-5 space-y-3">
                  <h4 className="text-sm font-semibold text-rose-500">Danger Zone</h4>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    Proceed with caution, once completed, these actions cannot be undone.
                  </p>
                  <div>
                    <button
                      type="button"
                      onClick={handleDeleteTeam}
                      disabled={isPersonal}
                      className="px-4 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-xs font-medium text-neutral-900 dark:text-white hover:bg-neutral-100 dark:hover:bg-neutral-700 disabled:opacity-40 transition"
                    >
                      Delete Team
                    </button>
                    {isPersonal && (
                      <p className="text-[11px] text-neutral-400 mt-1 italic">Tim pribadi tidak dapat dihapus.</p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* 2. PROFILE SETTINGS (Matches Image 3) */}
            {settingsSection === 'profile' && (
              <div className="space-y-8 max-w-3xl">
                <div className="grid grid-cols-1 lg:grid-cols-[1fr_220px] gap-8 items-start">
                  {/* Left Column: Name, Email, Password, Danger Zone */}
                  <div className="space-y-5">
                    <div>
                      <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300 block mb-1.5">
                        Full Name
                      </label>
                      <input
                        type="text"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        onBlur={handleSaveFullName}
                        onKeyDown={(e) => e.key === 'Enter' && handleSaveFullName()}
                        placeholder="Full Name"
                        className={inputCls}
                      />
                    </div>

                    <div>
                      <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300 block mb-1">
                        Email
                      </label>
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-neutral-800 dark:text-neutral-200">{currentUser?.email || '-'}</span>
                        <button
                          type="button"
                          onClick={() => toast.info('Ubah email', 'Verifikasi email baru segera hadir.')}
                          className="text-xs font-medium text-blue-500 hover:underline"
                        >
                          Change
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300 block mb-1">
                        Password
                      </label>
                      <span className="text-xs text-neutral-600 dark:text-neutral-400">Managed by Flowles Auth</span>
                    </div>

                    {/* Danger Zone (Image 3) */}
                    <div className="rounded-xl border border-rose-500/40 bg-rose-500/[0.02] dark:bg-rose-500/[0.04] p-5 space-y-3 pt-4">
                      <h4 className="text-sm font-semibold text-rose-500">Danger Zone</h4>
                      <p className="text-xs text-neutral-500 dark:text-neutral-400">
                        Proceed with caution, once completed, these actions cannot be undone.
                      </p>
                      <button
                        type="button"
                        onClick={handleDeleteAccount}
                        className="px-4 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-xs font-medium text-neutral-900 dark:text-white hover:bg-neutral-100 dark:hover:bg-neutral-700 transition"
                      >
                        Delete Account
                      </button>
                    </div>
                  </div>

                  {/* Right Column: Big Profile Photo & Upload button */}
                  <div className="flex flex-col items-center gap-3">
                    <div className="w-36 h-36 sm:w-44 sm:h-44 rounded-full border border-neutral-300 dark:border-neutral-700 overflow-hidden bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center relative shadow-xs">
                      {currentUser?.profile_image_url && !currentUser.profile_image_url.startsWith('/user.png') ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={currentUser.profile_image_url}
                          alt="Profile Photo"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span className="text-4xl font-bold text-neutral-400 dark:text-neutral-500">
                          {currentUser?.name?.charAt(0).toUpperCase() || 'U'}
                        </span>
                      )}
                    </div>
                    <input
                      ref={userPhotoInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) =>
                        handleFileUpload(
                          e,
                          (url) => updateCurrentUser({ profile_image_url: url }),
                          'Foto profil berhasil diperbarui'
                        )
                      }
                    />
                    <button
                      type="button"
                      onClick={() => userPhotoInputRef.current?.click()}
                      className="w-36 sm:w-44 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 text-xs font-medium text-neutral-800 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition text-center"
                    >
                      Upload Photo
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* 3. TEAM MEMBERS */}
            {settingsSection === 'members' && (
              <div className="grid grid-cols-1 lg:grid-cols-[1fr_280px] gap-6">
                <div className="space-y-4">
                  <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
                    Flowles dibuat untuk kolaborasi tim. Semua anggota tim melihat folder dan file yang sama di dashboard.
                  </p>
                  <form onSubmit={handleInvite} className="flex gap-2">
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="Undang via alamat email"
                      className={inputCls}
                    />
                    <button type="submit" disabled={!email.trim()} className={primaryBtn}>
                      Invite
                    </button>
                  </form>
                  <ul className="divide-y divide-neutral-100 dark:divide-neutral-800">
                    {members.map((m) => {
                      const isMe = m.email === currentUser?.email;
                      return (
                        <li key={m.email} className="flex items-center gap-3 py-2.5">
                          <UserAvatar
                            name={m.name}
                            image={isMe ? currentUser?.profile_image_url : undefined}
                            size="w-8 h-8 text-xs"
                          />
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-semibold truncate">
                              {m.name} {isMe && <span className="font-normal text-neutral-500">(You)</span>}
                            </p>
                            <p className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate">{m.email}</p>
                          </div>
                          {m.status === 'invited' && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300">
                              Diundang
                            </span>
                          )}
                          <span className="text-xs text-neutral-600 dark:text-neutral-400 w-14 text-right">{m.role}</span>
                          {!isMe && (
                            <button
                              onClick={() => {
                                removeMember(m.email);
                                toast.success('Anggota dihapus', m.email);
                              }}
                              className="p-1 rounded-md text-neutral-400 hover:text-rose-600"
                              title="Hapus anggota"
                            >
                              <Trash2 size={13} />
                            </button>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </div>

                <div className="h-fit rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-800/40 p-4 space-y-3">
                  <p className="text-xs font-semibold">Settings</p>
                  <label className="flex items-center justify-between text-xs">
                    Invite Link
                    <button
                      type="button"
                      role="switch"
                      aria-checked={!!activeTeam.inviteLinkEnabled}
                      onClick={() => updateTeam(activeTeam.id, { inviteLinkEnabled: !activeTeam.inviteLinkEnabled })}
                      className={`w-9 h-5 rounded-full relative transition-colors ${
                        activeTeam.inviteLinkEnabled ? 'bg-neutral-900 dark:bg-white' : 'bg-neutral-300 dark:bg-neutral-700'
                      }`}
                    >
                      <span
                        className={`absolute top-0.5 w-4 h-4 rounded-full bg-white dark:bg-neutral-900 transition-all ${
                          activeTeam.inviteLinkEnabled ? 'left-[18px]' : 'left-0.5'
                        }`}
                      />
                    </button>
                  </label>
                  {activeTeam.inviteLinkEnabled && (
                    <div className="space-y-1.5">
                      <p className="text-[11px] text-neutral-500 dark:text-neutral-400 break-all">{inviteLink}</p>
                      <button
                        onClick={copyLink}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-neutral-800 dark:text-neutral-200 hover:underline"
                      >
                        <Copy size={11} /> Copy link
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* 4. API TOKENS */}
            {settingsSection === 'api' && (
              <div className="space-y-2">
                <h3 className="text-sm font-semibold">API Tokens</h3>
                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                  Token API untuk integrasi eksternal belum tersedia. Fitur ini segera hadir.
                </p>
              </div>
            )}

            {/* 5. APPEARANCE */}
            {settingsSection === 'appearance' && (
              <div className="space-y-3">
                <h3 className="text-sm font-semibold">Tema</h3>
                <div className="grid grid-cols-2 gap-3 max-w-sm">
                  {(['light', 'dark'] as const).map((t) => (
                    <button
                      key={t}
                      onClick={() => {
                        setTheme(t);
                        toast.success(t === 'dark' ? 'Mode gelap aktif' : 'Mode terang aktif');
                      }}
                      className={`flex items-center justify-between px-3 py-3 rounded-xl border text-xs transition ${
                        theme === t
                          ? 'border-neutral-900 dark:border-white font-semibold'
                          : 'border-neutral-200 dark:border-neutral-700 hover:border-neutral-400'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        {t === 'dark' ? <Moon size={14} /> : <Sun size={14} />}
                        {t === 'dark' ? 'Gelap' : 'Terang'}
                      </span>
                      {theme === t && <Check size={14} />}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
