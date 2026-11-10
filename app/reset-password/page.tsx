'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Eye, EyeOff, Loader2, AlertCircle, CheckCircle2, Lock } from 'lucide-react';
import { FlowlesLogo } from '@/components/layout/FlowlesLogo';

function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get('token') || '';

  const [targetEmail, setTargetEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isVerifying, setIsVerifying] = useState(true);
  const [tokenInvalid, setTokenInvalid] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [isSuccess, setIsSuccess] = useState(false);

  useEffect(() => {
    if (!token) {
      setTokenInvalid(true);
      setIsVerifying(false);
      return;
    }

    fetch('/api/auth/verify-reset-token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token }),
    })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setTokenInvalid(true);
        } else {
          setTargetEmail(data.email || '');
        }
      })
      .catch(() => {
        setTokenInvalid(true);
      })
      .finally(() => {
        setIsVerifying(false);
      });
  }, [token]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPassword) {
      setErrorMessage('Silakan masukkan password baru.');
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
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, new_password: newPassword }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setErrorMessage(data.error || 'Gagal mereset password.');
        setIsLoading(false);
        return;
      }

      setIsSuccess(true);
      setIsLoading(false);
    } catch {
      setErrorMessage('Tidak dapat terhubung ke server. Silakan coba lagi.');
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-white flex flex-col justify-between p-8 sm:p-14 max-w-xl mx-auto">
      <div>
        <div className="mb-10">
          <Link href="/login" className="inline-block" title="Flowles">
            <FlowlesLogo className="h-10 w-auto" />
          </Link>
        </div>

        <div className="w-full">
          <h1 className="text-3xl sm:text-4xl font-medium text-black tracking-tight mb-3">
            Atur Ulang Password
          </h1>

          {isVerifying ? (
            <div className="py-12 flex flex-col items-center justify-center text-gray-500 space-y-3">
              <Loader2 size={24} className="animate-spin text-black" />
              <p className="text-sm">Memverifikasi tautan reset password...</p>
            </div>
          ) : tokenInvalid ? (
            <div className="p-6 rounded-[24px] bg-rose-50 border border-rose-200 text-rose-900 space-y-4">
              <div className="flex items-center space-x-3 text-rose-800">
                <AlertCircle size={26} className="shrink-0" />
                <h2 className="text-lg font-bold">Tautan Tidak Valid</h2>
              </div>
              <p className="text-sm leading-relaxed text-rose-800">
                Tautan reset password ini sudah tidak valid atau telah kedaluwarsa. Silakan ajukan permintaan reset baru.
              </p>
              <div className="pt-2">
                <Link
                  href="/forgot-password"
                  className="inline-flex items-center justify-center px-6 py-3 rounded-full bg-black text-white text-sm font-medium hover:bg-neutral-800 transition"
                >
                  Minta Tautan Baru
                </Link>
              </div>
            </div>
          ) : isSuccess ? (
            <div className="p-6 rounded-[24px] bg-emerald-50 border border-emerald-200 text-emerald-900 space-y-4">
              <div className="flex items-center space-x-3 text-emerald-800">
                <CheckCircle2 size={26} className="shrink-0" />
                <h2 className="text-lg font-bold">Password Berhasil Diubah!</h2>
              </div>
              <p className="text-sm leading-relaxed text-emerald-800">
                Password akun Anda telah berhasil diperbarui. Silakan login kembali dengan password baru Anda.
              </p>
              <div className="pt-2">
                <Link
                  href="/login?notice=reset_success"
                  className="inline-flex items-center justify-center px-6 py-3 rounded-full bg-black text-white text-sm font-medium hover:bg-neutral-800 transition"
                >
                  Masuk Sekarang
                </Link>
              </div>
            </div>
          ) : (
            <>
              <p className="text-base text-[#717171] leading-relaxed mb-6">
                Masukkan password baru untuk akun <strong>{targetEmail}</strong>.
              </p>

              {errorMessage && (
                <div className="mb-6 p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-sm flex items-start space-x-3">
                  <AlertCircle size={18} className="shrink-0 mt-0.5" />
                  <span>{errorMessage}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="relative">
                  <label className="sr-only" htmlFor="newPassword">Password Baru</label>
                  <input
                    id="newPassword"
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Password Baru (min. 8 karakter)"
                    className="w-full h-[58px] pl-7 pr-14 rounded-[30px] border-2 border-[#acacac] text-base text-black placeholder-[#acacac] outline-none focus:border-black transition-colors"
                  />
                  <button
                    type="button"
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
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Konfirmasi Password Baru"
                    className="w-full h-[58px] px-7 rounded-[30px] border-2 border-[#acacac] text-base text-black placeholder-[#acacac] outline-none focus:border-black transition-colors"
                  />
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={isLoading}
                    className="w-full h-[60px] rounded-[30px] bg-black hover:bg-neutral-800 active:scale-[0.99] text-white text-lg font-medium flex items-center justify-center transition-all shadow-md disabled:opacity-70 disabled:cursor-not-allowed"
                  >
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
              </form>
            </>
          )}
        </div>
      </div>

      <div className="text-center text-sm text-gray-400 pt-10">
        &copy; {new Date().getFullYear()} Flowles. All rights reserved.
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-white" />}>
      <ResetPasswordForm />
    </Suspense>
  );
}
