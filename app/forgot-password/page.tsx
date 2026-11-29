'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Loader2, AlertCircle, CheckCircle2, Mail, Eye, EyeOff, KeyRound, Sun, Moon } from 'lucide-react';
import { FlowlesLogo } from '@/components/layout/FlowlesLogo';
import { useTheme } from '@/lib/theme/ThemeContext';

type Step = 'email' | 'code';

const inputClass =
  'w-full h-[58px] px-7 rounded-[30px] border-2 border-[#acacac] dark:border-neutral-700 bg-white dark:bg-neutral-900 text-base text-black dark:text-white placeholder-[#acacac] dark:placeholder-neutral-500 outline-none focus:border-black dark:focus:border-white transition-colors';
const buttonClass =
  'w-full h-[60px] rounded-[30px] bg-black dark:bg-white hover:bg-neutral-800 dark:hover:bg-neutral-100 active:scale-[0.99] text-white dark:text-black text-lg font-medium flex items-center justify-center transition-all shadow-md disabled:opacity-70 disabled:cursor-not-allowed';

async function postJson(url: string, body: unknown): Promise<{ ok: boolean; data: Record<string, string> }> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, data };
}

export default function ForgotPasswordPage() {
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const [step, setStep] = useState<Step>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [infoMessage, setInfoMessage] = useState('');

  const requestCode = async () => {
    setIsLoading(true);
    setErrorMessage('');
    setInfoMessage('');
    try {
      const { ok, data } = await postJson('/api/auth/forgot-password', { email });
      if (!ok) {
        setErrorMessage(data.error || 'Gagal mengirim kode reset password.');
        return false;
      }
      setInfoMessage(data.message || 'Jika email terdaftar, kode reset password telah dikirim.');
      return true;
    } catch {
      setErrorMessage('Tidak dapat terhubung ke server. Pastikan backend aktif.');
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) {
      setErrorMessage('Silakan masukkan alamat email Anda.');
      return;
    }
    if (await requestCode()) setStep('code');
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(code)) {
      setErrorMessage('Kode harus 6 digit angka.');
      return;
    }
    if (newPassword.length < 8) {
      setErrorMessage('Password minimal 8 karakter.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMessage('Konfirmasi password baru tidak cocok.');
      return;
    }

    setIsLoading(true);
    setErrorMessage('');
    try {
      const { ok, data } = await postJson('/api/auth/reset-password', { email, code, new_password: newPassword });
      if (!ok) {
        setErrorMessage(data.error || 'Gagal mereset password.');
        setIsLoading(false);
        return;
      }
      router.push('/login?notice=reset_success');
    } catch {
      setErrorMessage('Tidak dapat terhubung ke server. Silakan coba lagi.');
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-white dark:bg-neutral-950 transition-colors">
    <div className="min-h-screen w-full flex flex-col justify-between p-8 sm:p-14 max-w-2xl mx-auto">
      <div>
        <div className="mb-12">
          <Link href="/login" className="inline-flex items-center space-x-2 text-sm text-gray-500 dark:text-neutral-400 hover:text-black dark:hover:text-white transition-colors mb-6">
            <ArrowLeft size={16} />
            <span>Kembali ke Login</span>
          </Link>
          <div className="block">
            <FlowlesLogo className="h-10 w-auto" />
          </div>
        </div>

        <div className="w-full">
          <div className="flex items-center justify-between gap-3 mb-3">
            <h1 className="text-3xl sm:text-4xl font-medium text-black dark:text-white tracking-tight">
              {step === 'email' ? 'Lupa Password?' : 'Masukkan Kode Reset'}
            </h1>
            <button
              type="button"
              onClick={toggleTheme}
              className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 flex items-center justify-center text-neutral-700 dark:text-neutral-300 transition-colors shrink-0 border border-neutral-200/80 dark:border-neutral-700/80 shadow-2xs"
              title={theme === 'dark' ? 'Ganti ke Mode Terang' : 'Ganti ke Mode Gelap'}
              aria-label={theme === 'dark' ? 'Ganti ke Mode Terang' : 'Ganti ke Mode Gelap'}
            >
              {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            </button>
          </div>
          <p className="text-base text-[#717171] dark:text-neutral-400 leading-relaxed mb-8">
            {step === 'email'
              ? 'Masukkan alamat email yang terdaftar pada akun Flowles Anda. Kami akan mengirimkan kode 6 digit untuk membuat password baru.'
              : `Masukkan kode 6 digit yang dikirim ke ${email}, lalu buat password baru. Periksa juga folder spam.`}
          </p>

          {errorMessage && (
            <div role="alert" className="mb-6 p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300 text-sm flex items-start space-x-3">
              <AlertCircle size={18} className="shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {step === 'email' ? (
            <form onSubmit={handleEmailSubmit} className="space-y-5">
              <div className="relative">
                <label className="sr-only" htmlFor="email">Email Akun</label>
                <input
                  id="email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@perusahaan.com"
                  className="w-full h-[60px] pl-14 pr-7 rounded-[30px] border-2 border-[#acacac] dark:border-neutral-700 bg-white dark:bg-neutral-900 text-base sm:text-lg text-black dark:text-white placeholder-[#acacac] dark:placeholder-neutral-500 outline-none focus:border-black dark:focus:border-white transition-colors"
                />
                <Mail size={20} className="absolute left-6 top-1/2 -translate-y-1/2 text-gray-400" />
              </div>
              <button type="submit" disabled={isLoading} className={buttonClass}>
                {isLoading ? (
                  <div className="flex items-center space-x-2">
                    <Loader2 size={20} className="animate-spin" />
                    <span>Mengirim kode...</span>
                  </div>
                ) : (
                  <span>Kirim Kode Reset</span>
                )}
              </button>
            </form>
          ) : (
            <form onSubmit={handleResetSubmit} className="space-y-4">
              {infoMessage && (
                <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60 text-emerald-800 dark:text-emerald-300 text-sm flex items-start space-x-3">
                  <CheckCircle2 size={18} className="shrink-0 mt-0.5" />
                  <span>{infoMessage}</span>
                </div>
              )}
              <div className="relative">
                <label className="sr-only" htmlFor="code">Kode 6 digit</label>
                <input
                  id="code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="\d{6}"
                  maxLength={6}
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="Kode 6 digit"
                  className="w-full h-[58px] pl-14 pr-7 rounded-[30px] border-2 border-[#acacac] dark:border-neutral-700 bg-white dark:bg-neutral-900 text-lg tracking-[0.4em] text-black dark:text-white placeholder-[#acacac] dark:placeholder-neutral-500 placeholder:tracking-normal outline-none focus:border-black dark:focus:border-white transition-colors"
                />
                <KeyRound size={20} className="absolute left-6 top-1/2 -translate-y-1/2 text-gray-400" />
              </div>
              <div className="relative">
                <label className="sr-only" htmlFor="newPassword">Password Baru</label>
                <input
                  id="newPassword"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Password Baru (min. 8 karakter)"
                  className={`${inputClass} pr-14`}
                />
                <button
                  type="button"
                  aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-black dark:hover:text-white transition-colors p-1"
                >
                  {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                </button>
              </div>
              <div>
                <label className="sr-only" htmlFor="confirmPassword">Konfirmasi Password Baru</label>
                <input
                  id="confirmPassword"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Konfirmasi Password Baru"
                  className={inputClass}
                />
              </div>
              <div className="pt-2">
                <button type="submit" disabled={isLoading} className={buttonClass}>
                  {isLoading ? (
                    <div className="flex items-center space-x-2">
                      <Loader2 size={20} className="animate-spin" />
                      <span>Menyimpan password baru...</span>
                    </div>
                  ) : (
                    <span>Simpan Password Baru</span>
                  )}
                </button>
              </div>
              <div className="flex justify-between text-sm text-gray-500 dark:text-neutral-400 pt-2">
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() => { setCode(''); void requestCode(); }}
                  className="hover:text-black dark:hover:text-white underline disabled:opacity-50"
                >
                  Kirim ulang kode
                </button>
                <button
                  type="button"
                  onClick={() => { setStep('email'); setErrorMessage(''); setInfoMessage(''); }}
                  className="hover:text-black dark:hover:text-white underline"
                >
                  Ganti email
                </button>
              </div>
            </form>
          )}
        </div>
      </div>

      <div className="text-center text-sm text-gray-400 dark:text-neutral-500 pt-10">
        &copy; {new Date().getFullYear()} Flowles. All rights reserved.
      </div>
    </div>
    </div>
  );
}
