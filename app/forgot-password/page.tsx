'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Loader2, AlertCircle, CheckCircle2, Mail } from 'lucide-react';
import { FlowlesLogo } from '@/components/layout/FlowlesLogo';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) {
      setErrorMessage('Silakan masukkan alamat email Anda.');
      return;
    }

    setIsLoading(true);
    setErrorMessage('');
    setSuccessMessage('');

    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setErrorMessage(data.error || 'Gagal mengirim instruksi reset password.');
        setIsLoading(false);
        return;
      }

      setSuccessMessage(
        data.message || 'Jika email terdaftar, tautan reset password telah dikirim.'
      );
      setIsLoading(false);
    } catch {
      setErrorMessage('Tidak dapat terhubung ke server. Pastikan backend aktif.');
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
            Lupa Password?
          </h1>
          <p className="text-base text-[#717171] leading-relaxed mb-8">
            Masukkan alamat email yang terdaftar pada akun Flowles Anda. Kami akan mengirimkan tautan untuk membuat password baru.
          </p>

          {errorMessage && (
            <div className="mb-6 p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-sm flex items-start space-x-3">
              <AlertCircle size={18} className="shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {successMessage ? (
            <div className="p-6 rounded-[24px] bg-emerald-50 border border-emerald-200 text-emerald-900 space-y-4">
              <div className="flex items-center space-x-3 text-emerald-800">
                <CheckCircle2 size={26} className="shrink-0" />
                <h2 className="text-lg font-bold">Email Telah Dikirim</h2>
              </div>
              <p className="text-sm leading-relaxed text-emerald-800">
                {successMessage} Periksa kotak masuk dan folder spam email Anda.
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
            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label className="sr-only" htmlFor="email">Email Akun</label>
                <div className="relative">
                  <input
                    id="email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nama@perusahaan.com"
                    className="w-full h-[60px] pl-14 pr-7 rounded-[30px] border-2 border-[#acacac] text-base sm:text-lg text-black placeholder-[#acacac] outline-none focus:border-black transition-colors"
                  />
                  <Mail size={20} className="absolute left-6 top-1/2 -translate-y-1/2 text-gray-400" />
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full h-[60px] rounded-[30px] bg-black hover:bg-neutral-800 active:scale-[0.99] text-white text-lg font-medium flex items-center justify-center transition-all shadow-md disabled:opacity-70 disabled:cursor-not-allowed"
              >
                {isLoading ? (
                  <div className="flex items-center space-x-2">
                    <Loader2 size={20} className="animate-spin" />
                    <span>Mengirim tautan...</span>
                  </div>
                ) : (
                  <span>Kirim Tautan Reset</span>
                )}
              </button>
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

