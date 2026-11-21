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
        {/* Tombol Tutup / Lewati di pojok kanan atas */}
        <button
          onClick={onClose}
          type="button"
          aria-label="Tutup dan Lewati"
          className="absolute top-4 right-4 z-10 p-2 text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 rounded-full transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-10 p-6 sm:p-10 lg:p-12 items-center">
          {/* KOLOM KIRI: FORMULIR PEMETAAN USER */}
          <div className="md:col-span-7 space-y-6">

            {/* Title */}
            <div>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0a1128] leading-tight">
                Tell us a bit about you
              </h2>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Field 1: Work Email */}
              <div className="space-y-1.5">
                <label className="block text-xs sm:text-sm font-semibold text-neutral-800">
                  My Work Email is...
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="thomas@usejimo.com"
                  className="w-full px-4 py-2.5 sm:py-3 text-sm rounded-xl border border-blue-500 focus:border-blue-600 focus:ring-4 focus:ring-blue-100 outline-none text-neutral-900 transition-all shadow-xs"
                />
              </div>

              {/* Field 2: Name (First Name + Last Name) */}
              <div className="space-y-1.5">
                <label className="block text-xs sm:text-sm font-semibold text-neutral-800">
                  You can call me...
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="text"
                    required
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="First Name"
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-neutral-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none text-neutral-900 transition-all placeholder:text-neutral-400"
                  />
                  <input
                    type="text"
                    required
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder="Last Name"
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-neutral-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none text-neutral-900 transition-all placeholder:text-neutral-400"
                  />
                </div>
              </div>

              {/* Field 3: Referral Source */}
              <div className="space-y-1.5">
                <label className="block text-xs sm:text-sm font-semibold text-neutral-800">
                  I found Flowles from...
                </label>
                <textarea
                  rows={2}
                  value={foundFrom}
                  onChange={(e) => setFoundFrom(e.target.value)}
                  placeholder="LinkedIn post from Raphäel, SaaS Podcast, Product Newsletter, Referral from Alexander, etc."
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-neutral-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none text-neutral-900 transition-all placeholder:text-neutral-400 resize-none"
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
                  <span>{isSubmitting ? 'Memuat Demo...' : 'Next'}</span>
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
              <div className="absolute -top-3.5 -left-3.5 z-10 text-amber-400">
                <svg className="w-8 h-8 fill-current drop-shadow-sm" viewBox="0 0 24 24">
                  <path d="M12 0C12 6.627 6.627 12 0 12C6.627 12 12 17.373 12 24C12 17.373 17.373 12 24 12C17.373 12 12 6.627 12 0Z" />
                </svg>
              </div>

              {/* Sparkle Kanan Bawah */}
              <div className="absolute -bottom-3.5 -right-3.5 z-10 text-amber-400">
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

              {/* Author & Logo Row */}
              <div className="mt-5 pt-4 border-t border-neutral-100 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full overflow-hidden bg-neutral-200 shrink-0">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&h=100&fit=crop&crop=faces"
                      alt="Florian Labadens"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-neutral-900 leading-tight">
                      Florian Labadens
                    </h4>
                    <p className="text-[11px] text-neutral-500">
                      SVP Product, Zenchef
                    </p>
                  </div>
                </div>

                {/* Partner Logo */}
                <span className="font-serif italic font-extrabold text-neutral-800 text-base tracking-tight select-none">
                  zenchef
                </span>
              </div>
            </div>

            {/* Trusted By Logos */}
            <div className="mt-7 w-full text-center space-y-3">
              <p className="text-[11px] font-semibold text-neutral-500 tracking-wide">
                Trusted by the 1000+ best product-driven folks
              </p>
              <div className="flex items-center justify-center gap-5 sm:gap-6 text-neutral-700 opacity-80 text-xs sm:text-sm font-semibold select-none">
                <span className="hover:opacity-100 transition-opacity">bigcartel</span>
                <span className="hover:opacity-100 transition-opacity">checkout.com</span>
                <span className="hover:opacity-100 transition-opacity">Drivepoint</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
