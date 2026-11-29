'use client';

import React, { useState } from 'react';
import { ArrowRight, X } from 'lucide-react';

interface DemoOnboardingModalProps {
  isOpen: boolean;
  onClose: () => void;
  onComplete: (data: {
    email: string;
    firstName: string;
    lastName: string;
    foundFrom: string;
  }) => void;
}

export const DemoOnboardingModal: React.FC<DemoOnboardingModalProps> = ({
  isOpen,
  onClose,
  onComplete,
}) => {
  const [email, setEmail] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [foundFrom, setFoundFrom] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    const surveyData = {
      email: email || 'demo@flowles.com',
      firstName: firstName || 'Tamu',
      lastName: lastName || 'Flowles',
      foundFrom: foundFrom || 'Direct Demo',
    };

    setTimeout(() => {
      setIsSubmitting(false);
      onComplete(surveyData);
    }, 300);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/60 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative w-full max-w-4xl bg-white rounded-3xl shadow-2xl border border-neutral-100 overflow-hidden text-neutral-900 transition-all">

        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-10 p-6 sm:p-10 lg:p-12 items-center">
          {/* KOLOM KIRI: FORMULIR PEMETAAN USER */}
          <div className="md:col-span-7 space-y-6">

            {/* Title */}
            <div>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0a1128] leading-tight">
                Beritahu sedikit tentangmu
              </h2>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Field 1: Work Email */}
              <div className="space-y-1.5">
                <label className="block text-xs sm:text-sm font-semibold text-neutral-800">
                  Alamat email kantor saya...
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="user@useflowles.com"
                  className="w-full px-4 py-2.5 sm:py-3 text-sm rounded-full border border-black focus:border-black focus:ring-2 focus:ring-black outline-none text-neutral-900 transition-all shadow-xs"
                />
              </div>

              {/* Field 2: Name (First Name + Last Name) */}
              <div className="space-y-1.5">
                <label className="block text-xs sm:text-sm font-semibold text-neutral-800">
                  Kamu bisa memanggil saya...
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="text"
                    required
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="Nama Depan"
                    className="w-full px-3.5 py-2.5 text-sm rounded-full border border-neutral-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none text-neutral-900 transition-all placeholder:text-neutral-400"
                  />
                  <input
                    type="text"
                    required
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder="Nama Belakang"
                    className="w-full px-3.5 py-2.5 text-sm rounded-full border border-neutral-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none text-neutral-900 transition-all placeholder:text-neutral-400"
                  />
                </div>
              </div>

              {/* Field 3: Referral Source */}
              <div className="space-y-1.5">
                <label className="block text-xs sm:text-sm font-semibold text-neutral-800">
                  Saya menemukan Flowles dari...
                </label>
                <textarea
                  rows={2}
                  value={foundFrom}
                  onChange={(e) => setFoundFrom(e.target.value)}
                  placeholder="LinkedIn post from Raphäel, SaaS Podcast, Product Newsletter, Referral from Alexander, etc."
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-neutral-300 focus:border-black focus:ring-2 focus:ring-black outline-none text-neutral-900 transition-all placeholder:text-neutral-400 resize-none"
                />
              </div>

              {/* Action Buttons: Skip & Next */}
              <div className="pt-2 flex items-center gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-5 py-3 rounded-xl border border-neutral-300 hover:border-neutral-400 hover:bg-neutral-50 text-neutral-700 font-semibold text-sm transition-all cursor-pointer"
                >
                  Skip
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="flex-1 py-3 px-6 rounded-xl bg-[#070b19] hover:bg-black text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-md hover:shadow-lg transition-all duration-150 active:scale-[0.99] disabled:opacity-70 cursor-pointer"
                >
                  <span>{isSubmitting ? 'Memuat Demo...' : 'Selanjutnya'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </form>
          </div>

          {/* KOLOM KANAN: TESTIMONIAL CARD & TRUSTED SOCIAL PROOF */}
          <div className="md:col-span-5 flex flex-col justify-center items-center">
            {/* Testimonial Card with 4-Point Golden Sparkles */}
            <div className="relative w-full bg-white border border-neutral-200/90 rounded-2xl p-6 shadow-sm">
              {/* Sparkle Kiri Atas */}
              <div className="absolute -top-3.5 -left-3.5 z-10 text-black">
                <svg className="w-8 h-8 fill-current drop-shadow-sm" viewBox="0 0 24 24">
                  <path d="M12 0C12 6.627 6.627 12 0 12C6.627 12 12 17.373 12 24C12 17.373 17.373 12 24 12C17.373 12 12 6.627 12 0Z" />
                </svg>
              </div>

              {/* Sparkle Kanan Bawah */}
              <div className="absolute -bottom-3.5 -right-3.5 z-10 text-black">
                <svg className="w-7 h-7 fill-current drop-shadow-sm" viewBox="0 0 24 24">
                  <path d="M12 0C12 6.627 6.627 12 0 12C6.627 12 12 17.373 12 24C12 17.373 17.373 12 24 12C17.373 12 12 6.627 12 0Z" />
                </svg>
              </div>

              {/* Quote Headline */}
              <h3 className="text-base sm:text-lg font-extrabold text-neutral-900 leading-snug">
                We cut our product onboarding time by 53% with Flowles.
              </h3>

              {/* Quote Body */}
              <p className="mt-2.5 text-xs sm:text-[13px] text-neutral-600 leading-relaxed">
                From 30 days to 14, aiming for under 2 hours for self-service. This acceleration was impossible before Flowles.
              </p>
              
            </div>

            {/* Trusted By Logos */}
            <div className="mt-7 w-full text-center space-y-3">
              <div className="flex items-center justify-center gap-5 sm:gap-6 text-neutral-700 opacity-80 text-xs sm:text-sm font-semibold select-none">
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
