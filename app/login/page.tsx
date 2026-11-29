'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Eye, EyeOff, Loader2, AlertCircle, CheckCircle2, Sun, Moon } from 'lucide-react';
import { FlowlesLogo } from '@/components/layout/FlowlesLogo';
import { AuthShowcase } from '@/components/auth/AuthShowcase';
import { useTheme } from '@/lib/theme/ThemeContext';

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { theme, toggleTheme } = useTheme();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successNotice, setSuccessNotice] = useState('');

  useEffect(() => {
    const errorParam = searchParams.get('error');
    const noticeParam = searchParams.get('notice');

    if (errorParam === 'pending') {
      setErrorMessage('Akun Anda masih berstatus pending dan menunggu persetujuan Administrator.');
    } else if (noticeParam === 'registered') {
      setSuccessNotice('Pendaftaran berhasil! Akun Anda sedang menunggu persetujuan admin.');
    } else if (noticeParam === 'reset_success') {
      setSuccessNotice('Password berhasil diubah. Silakan masuk dengan password baru Anda.');
    }
  }, [searchParams]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      setErrorMessage('Silakan masukkan email dan password.');
      return;
    }

    setIsLoading(true);
    setErrorMessage('');

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        if (data.pending) {
          setErrorMessage('Akun Anda masih berstatus pending dan menunggu persetujuan Administrator.');
        } else {
          setErrorMessage(data.error || 'Email atau password salah.');
        }
        setIsLoading(false);
        return;
      }

      const nextUrl = searchParams.get('next') || data.redirectTo || '/dashboard';
      router.push(nextUrl);
      router.refresh();
    } catch {
      setErrorMessage('Tidak dapat terhubung ke server. Pastikan backend aktif.');
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen px-4 py-8 w-full bg-white dark:bg-neutral-950 flex flex-col lg:flex-row items-stretch justify-between relative overflow-x-hidden selection:bg-neutral-900 selection:text-white transition-colors">
      {/* Left Column: Form & Brand */}
      <div className="w-full lg:w-[50%] xl:w-[48%] flex flex-col justify-between p-8 sm:p-12 md:p-16 lg:py-14 lg:pl-16 lg:pr-10 z-10">
        {/* Top: Logo */}
        <div className="mb-8 sm:mb-14">
          <Link href="/" className="inline-flex items-center shrink-0" title="Flowles">
            <FlowlesLogo className="h-10 w-auto shrink-0" />
          </Link>
        </div>

        {/* Center: Main Form Content */}
        <div className="max-w-[600px] w-full my-auto">
          {/* Welcome back heading with Theme Toggle placed right next to it */}
          <div className="flex items-center justify-between gap-3 mb-3 sm:mb-4">
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-medium text-black dark:text-white tracking-tight">
              Selamat Datang!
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

          <p className="text-sm sm:text-base lg:text-lg text-[#717171] dark:text-neutral-400 leading-relaxed mb-6 sm:mb-8">
          </p>

          {/* Error & Success Alerts */}
          {errorMessage && (
            <div className="mb-5 p-3.5 sm:p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300 text-xs sm:text-sm flex items-start space-x-2.5 sm:space-x-3">
              <AlertCircle size={17} className="shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {successNotice && (
            <div className="mb-5 p-3.5 sm:p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60 text-emerald-800 dark:text-emerald-300 text-xs sm:text-sm flex items-start space-x-2.5 sm:space-x-3">
              <CheckCircle2 size={17} className="shrink-0 mt-0.5" />
              <span>{successNotice}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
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
                className="w-full h-12 sm:h-[60px] px-5 sm:px-7 rounded-full sm:rounded-[30px] border-2 border-[#acacac] dark:border-neutral-700 text-sm sm:text-base text-black dark:text-white placeholder-[#acacac] dark:placeholder-neutral-500 bg-white dark:bg-neutral-900 outline-none focus:border-black dark:focus:border-white transition-colors"
              />
            </div>

            {/* Password Field */}
            <div className="relative">
              <label className="sr-only" htmlFor="password">Password</label>
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
                className="w-full h-12 sm:h-[60px] pl-5 sm:pl-7 pr-12 sm:pr-14 rounded-full sm:rounded-[30px] border-2 border-[#acacac] dark:border-neutral-700 text-sm sm:text-base text-black dark:text-white placeholder-[#acacac] dark:placeholder-neutral-500 bg-white dark:bg-neutral-900 outline-none focus:border-black dark:focus:border-white transition-colors"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-4 sm:right-5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-black dark:hover:text-white transition-colors p-1"
                title={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>

            {/* Forgot Password Link */}
            <div className="flex justify-end pt-1 pb-2">
              <Link
                href="/forgot-password"
                className="text-xs sm:text-sm font-semibold text-[#046dca] hover:underline"
              >
                Lupa password?
              </Link>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isLoading}
              className="w-full h-12 sm:h-[60px] rounded-full sm:rounded-[30px] bg-black dark:bg-white hover:bg-neutral-800 dark:hover:bg-neutral-100 active:scale-[0.99] text-white dark:text-black text-base sm:text-lg font-medium flex items-center justify-center transition-all shadow-md disabled:opacity-70 disabled:cursor-not-allowed"
            >
              {isLoading ? (
                <div className="flex items-center space-x-2">
                  <Loader2 size={18} className="animate-spin" />
                  <span>Memproses...</span>
                </div>
              ) : (
                <span>Masuk</span>
              )}
            </button>
          </form>
        </div>

        {/* Bottom: Register Link */}
        <div className="mt-8 sm:mt-12 text-center text-sm sm:text-lg text-black dark:text-neutral-300">
          <span>Bukan anggota? </span>
          <Link
            href="/register"
            className="font-semibold text-[#006ec5] hover:underline"
          >
            Daftar Sekarang
          </Link>
        </div>
      </div>

      {/* Right Column: Hero Illustration Card (matching Figma) */}
      <div className="hidden lg:flex w-full lg:w-[50%] xl:w-[52%] p-6 sm:p-10 lg:p-8 xl:p-12 items-center justify-center relative">
        <AuthShowcase />
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-white" />}>
      <LoginForm />
    </Suspense>
  );
}
