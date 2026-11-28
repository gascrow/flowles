'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Loader2, AlertCircle, CheckCircle2, Mail, Eye, EyeOff, KeyRound } from 'lucide-react';
import { FlowlesLogo } from '@/components/layout/FlowlesLogo';

type Step = 'email' | 'code';

const inputClass =
  'w-full h-[58px] px-7 rounded-[30px] border-2 border-[#acacac] text-base text-black placeholder-[#acacac] outline-none focus:border-black transition-colors';
const buttonClass =
  'w-full h-[60px] rounded-[30px] bg-black hover:bg-neutral-800 active:scale-[0.99] text-white text-lg font-medium flex items-center justify-center transition-all shadow-md disabled:opacity-70 disabled:cursor-not-allowed';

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
    <div className="min-h-screen w-full bg-white flex flex-col justify-between p-8 sm:p-14 max-w-2xl mx-auto">
      <div>
        <div className="mb-12">
          <Link href="/login" className="inline-flex items-center space-x-2 text-sm text-gray-500 hover:text-black transition-colors mb-6">
            <ArrowLeft size={16} />
            <span>Kembali ke Login</span>
          </Link>
          <div className="block">
            <FlowlesLogo className="h-10 w-auto" />
          </div>
        </div>

        <div className="w-full">
          <h1 className="text-3xl sm:text-4xl font-medium text-black tracking-tight mb-3">
            {step === 'email' ? 'Lupa Password?' : 'Masukkan Kode Reset'}
          </h1>
          <p className="text-base text-[#717171] leading-relaxed mb-8">
            {step === 'email'
              ? 'Masukkan alamat email yang terdaftar pada akun Flowles Anda. Kami akan mengirimkan kode 6 digit untuk membuat password baru.'
              : `Masukkan kode 6 digit yang dikirim ke ${email}, lalu buat password baru. Periksa juga folder spam.`}
          </p>

          {errorMessage && (
            <div role="alert" className="mb-6 p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-sm flex items-start space-x-3">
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
                  className="w-full h-[60px] pl-14 pr-7 rounded-[30px] border-2 border-[#acacac] text-base sm:text-lg text-black placeholder-[#acacac] outline-none focus:border-black transition-colors"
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
                <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-start space-x-3">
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
                  className="w-full h-[58px] pl-14 pr-7 rounded-[30px] border-2 border-[#acacac] text-lg tracking-[0.4em] text-black placeholder-[#acacac] placeholder:tracking-normal outline-none focus:border-black transition-colors"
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
                  className="absolute right-5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-black transition-colors p-1"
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
              <div className="flex justify-between text-sm text-gray-500 pt-2">
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() => { setCode(''); void requestCode(); }}
                  className="hover:text-black underline disabled:opacity-50"
                >
                  Kirim ulang kode
                </button>
                <button
                  type="button"
                  onClick={() => { setStep('email'); setErrorMessage(''); setInfoMessage(''); }}
                  className="hover:text-black underline"
                >
                  Ganti email
                </button>
              </div>
            </form>
          )}
        </div>
      </div>

      <div className="text-center text-sm text-gray-400 pt-10">
        &copy; {new Date().getFullYear()} Flowles. All rights reserved.
      </div>
    </div>
  );
}
