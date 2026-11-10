'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff, Loader2, AlertCircle, CheckCircle2, ShieldAlert, Sun, Moon } from 'lucide-react';
import { FlowlesLogo } from '@/components/layout/FlowlesLogo';
import { useTheme } from '@/lib/theme/ThemeContext';

export default function RegisterPage() {
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [pendingSuccess, setPendingSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !email || !password) {
      setErrorMessage('Semua bidang wajib diisi.');
      return;
    }

    if (password.length < 8) {
      setErrorMessage('Password minimal 8 karakter.');
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage('Konfirmasi password tidak cocok.');
      return;
    }

    setIsLoading(true);
    setErrorMessage('');

    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setErrorMessage(data.error || 'Pendaftaran gagal.');
        setIsLoading(false);
        return;
      }

      if (data.pending) {
        setPendingSuccess(true);
        setIsLoading(false);
      } else {
        // First admin registered or automatic approval
        const nextUrl = data.redirectTo || '/tools';
        router.push(nextUrl);
        router.refresh();
      }
    } catch {
      setErrorMessage('Tidak dapat terhubung ke server. Pastikan backend aktif.');
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-white dark:bg-neutral-950 flex flex-col lg:flex-row items-stretch justify-between relative overflow-x-hidden selection:bg-neutral-900 selection:text-white transition-colors">
      {/* Left Column: Register Form */}
      <div className="w-full lg:w-[50%] xl:w-[48%] flex flex-col justify-between p-8 sm:p-12 md:p-16 lg:py-14 lg:pl-16 lg:pr-10 z-10">
        {/* Top: Logo */}
        <div className="mb-8">
          <Link href="/" className="inline-flex items-center shrink-0" title="Flowles">
            <FlowlesLogo className="h-10 w-auto shrink-0" />
          </Link>
        </div>

        {/* Center: Main Form Content */}
        <div className="max-w-[480px] w-full my-auto">
          <div className="flex items-center justify-between gap-3 mb-3">
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-medium text-black dark:text-white tracking-tight">
              Buat Akun Baru
            </h1>
            <button
              type="button"
              onClick={toggleTheme}
              className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 flex items-center justify-center text-neutral-700 dark:text-neutral-300 transition-colors shrink-0 border border-neutral-200/80 dark:border-neutral-700/80 shadow-2xs"
              title={theme === 'dark' ? 'Ganti ke Mode Terang' : 'Ganti ke Mode Gelap'}
            >
              {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            </button>
          </div>
          <p className="text-base sm:text-lg text-neutral-500 dark:text-neutral-400 leading-relaxed mb-6">
            Mulai otomatisasi dan transformasi SOP naratif ke BPMN 2.0 dengan Flowles.
          </p>

          {/* Pending Approval Notice */}
          {pendingSuccess ? (
            <div className="p-6 rounded-[24px] bg-amber-50 border border-amber-200 text-amber-900 space-y-4 animate-in fade-in">
              <div className="flex items-center space-x-3 text-amber-800">
                <ShieldAlert size={28} className="shrink-0" />
                <h2 className="text-lg font-bold">Pendaftaran Berhasil!</h2>
              </div>
              <p className="text-sm leading-relaxed text-amber-800">
                Akun Anda telah terdaftar dan saat ini berstatus <strong>Pending</strong>.
                Administrator akan meninjau dan mengaktifkan akun Anda sebelum Anda dapat login.
              </p>
              <div className="pt-2">
                <Link
                  href="/login"
                  className="inline-flex items-center justify-center px-6 py-3 rounded-full bg-black text-white text-sm font-medium hover:bg-neutral-800 transition"
                >
                  Kembali ke Halaman Login
                </Link>
              </div>
            </div>
          ) : (
            <>
              {errorMessage && (
                <div className="mb-6 p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-sm flex items-start space-x-3">
                  <AlertCircle size={18} className="shrink-0 mt-0.5" />
                  <span>{errorMessage}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                {/* Full Name Field */}
                <div>
                  <label className="sr-only" htmlFor="name">Nama Lengkap</label>
                  <input
                    id="name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Nama Lengkap"
                    className="w-full h-[58px] px-7 rounded-[30px] border-2 border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-base sm:text-lg text-black dark:text-white placeholder-neutral-400 dark:placeholder-neutral-500 outline-none focus:border-black dark:focus:border-white transition-colors"
                  />
                </div>

                {/* Email Field */}
                <div>
                  <label className="sr-only" htmlFor="email">Email</label>
                  <input
                    id="email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Email"
                    className="w-full h-[58px] px-7 rounded-[30px] border-2 border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-base sm:text-lg text-black dark:text-white placeholder-neutral-400 dark:placeholder-neutral-500 outline-none focus:border-black dark:focus:border-white transition-colors"
                  />
                </div>

                {/* Password Field */}
                <div className="relative">
                  <label className="sr-only" htmlFor="password">Password</label>
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Password (min. 8 karakter)"
                    className="w-full h-[58px] pl-7 pr-14 rounded-[30px] border-2 border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-base sm:text-lg text-black dark:text-white placeholder-neutral-400 dark:placeholder-neutral-500 outline-none focus:border-black dark:focus:border-white transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-black dark:hover:text-white transition-colors p-1"
                    title={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                  >
                    {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                  </button>
                </div>

                {/* Confirm Password Field */}
                <div>
                  <label className="sr-only" htmlFor="confirmPassword">Konfirmasi Password</label>
                  <input
                    id="confirmPassword"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Konfirmasi Password"
                    className="w-full h-[58px] px-7 rounded-[30px] border-2 border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-base sm:text-lg text-black dark:text-white placeholder-neutral-400 dark:placeholder-neutral-500 outline-none focus:border-black dark:focus:border-white transition-colors"
                  />
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={isLoading}
                    className="w-full h-12 sm:h-[60px] rounded-full sm:rounded-[30px] bg-black dark:bg-white hover:bg-neutral-800 dark:hover:bg-neutral-100 active:scale-[0.99] text-white dark:text-black text-base sm:text-lg font-medium flex items-center justify-center transition-all shadow-md disabled:opacity-70 disabled:cursor-not-allowed"
                  >
                    {isLoading ? (
                      <div className="flex items-center space-x-2">
                        <Loader2 size={20} className="animate-spin" />
                        <span>Mendaftarkan akun...</span>
                      </div>
                    ) : (
                      <span>Daftar Akun</span>
                    )}
                  </button>
                </div>
              </form>
            </>
          )}
        </div>

        {/* Bottom: Login Link */}
        <div className="mt-8 text-center text-base sm:text-xl text-black dark:text-neutral-300">
          <span>Already a member? </span>
          <Link
            href="/login"
            className="font-semibold text-[#006ec5] hover:underline"
          >
            Login now
          </Link>
        </div>
      </div>

      {/* Right Column: Hero Illustration Card */}
      <div className="hidden lg:flex w-full lg:w-[50%] xl:w-[52%] p-6 sm:p-10 lg:p-8 xl:p-12 items-center justify-center relative">
        <div
          className="w-full max-w-[698px] h-[816px] max-h-[92vh] rounded-[30px] overflow-hidden relative shadow-2xl bg-neutral-900 flex flex-col justify-end p-10 xl:p-14 border border-neutral-100"
          style={{ position: 'relative' }}
        >
          <Image
            src="/image/login-hero.jpg"
            alt="Flowles collaboration"
            fill
            priority
            sizes="(max-width: 1200px) 50vw, 698px"
            className="object-cover object-center filter brightness-[0.92] contrast-[1.05]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
          <div className="relative z-10 text-center max-w-[490px] mx-auto mb-6">
            <h2 className="text-3xl xl:text-4xl font-medium text-white leading-snug drop-shadow-md">
              Make Your easier and organized with{' '}
              <span className="font-bold italic">Flowles</span>
            </h2>
          </div>
        </div>
      </div>
    </div>
  );
}

