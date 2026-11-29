'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { FlowlesLogo } from '@/components/layout/FlowlesLogo';
import { Menu, X } from 'lucide-react';

export const Navbar: React.FC = () => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  // After the first bit of scrolling the bar detaches into a floating, rounded pill.
  const [floating, setFloating] = useState(false);
  useEffect(() => {
    const onScroll = () => setFloating(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header className="sticky top-0 z-50 h-16 w-full">
      <div
        className={`absolute left-1/2 -translate-x-1/2 overflow-hidden backdrop-blur-md transition-all duration-300 ease-out ${
          floating
            ? `top-3 w-[calc(100%-24px)] max-w-5xl border border-neutral-200 bg-white/85 shadow-lg ${mobileMenuOpen ? 'rounded-3xl' : 'rounded-full'}`
            : 'top-0 w-full max-w-[100vw] rounded-none border border-transparent bg-white/95 shadow-xs'
        }`}
      >
      <div className={`mx-auto flex items-center justify-between transition-all duration-300 ${floating ? 'h-14 max-w-5xl pl-5 pr-2.5' : 'h-16 max-w-7xl px-4 sm:px-6 lg:px-8'}`}>
        {/* Brand Logo (Hitam di Navbar Latar Putih) */}
        <Link href="/" className="flex items-center gap-2 group">
          <FlowlesLogo variant="black" className={`${floating ? 'h-8' : 'h-9'} w-auto shrink-0 transition-all duration-200 group-hover:scale-105`} />
        </Link>

        {/* Center Navigation Links (matching Figma screenshot) */}
        <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-neutral-600">
          <Link
            href="/"
            className="hover:text-neutral-950 transition-colors"
          >
            Beranda
          </Link>
          <a
            href="#features"
            className="hover:text-neutral-950 transition-colors"
          >
            Fitur
          </a>
          <a
            href="#team"
            className="hover:text-neutral-950 transition-colors"
          >
            Tentang Kami
          </a>
          <a
            href="#faq"
            className="hover:text-neutral-950 transition-colors"
          >
            FAQ
          </a>
        </nav>

        {/* Right CTA Buttons: Masuk & Coba (Pill matching Figma) */}
        <div className="hidden md:flex items-center gap-4">
          <Link
            href="/login"
            className="text-sm font-medium text-neutral-700 hover:text-neutral-950 transition-colors px-2 py-1"
          >
            Masuk
          </Link>
          <Link
            href="/demo"
            className="inline-flex items-center justify-center px-6 py-2 rounded-full text-sm font-semibold text-white bg-neutral-950 hover:bg-neutral-800 shadow-xs hover:shadow-md transition-all duration-150 hover:-translate-y-0.5 active:translate-y-0"
          >
            Coba
          </Link>
        </div>

        {/* Mobile menu toggle */}
        <div className="flex md:hidden items-center">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-2 rounded-lg text-neutral-700 hover:bg-neutral-100"
            aria-label="Menu"
          >
            {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className={`md:hidden space-y-3 px-4 pt-2 pb-6 ${floating ? '' : 'border-b border-neutral-200 bg-white'}`}>
          <div className="flex flex-col space-y-2 pt-2 text-base font-medium text-neutral-700">
            <a
              href="#demo"
              onClick={() => setMobileMenuOpen(false)}
              className="px-3 py-2 rounded-lg hover:bg-neutral-100"
            >
              Demo
            </a>
            <a
              href="#features"
              onClick={() => setMobileMenuOpen(false)}
              className="px-3 py-2 rounded-lg hover:bg-neutral-100"
            >
              Fitur
            </a>
            <a
              href="#team"
              onClick={() => setMobileMenuOpen(false)}
              className="px-3 py-2 rounded-lg hover:bg-neutral-100"
            >
              Tentang Kami
            </a>
            <a
              href="#faq"
              onClick={() => setMobileMenuOpen(false)}
              className="px-3 py-2 rounded-lg hover:bg-neutral-100"
            >
              FAQ
            </a>
          </div>

          <div className="pt-4 border-t border-neutral-200 flex flex-col gap-2">
            <Link
              href="/login"
              className="w-full text-center py-2.5 px-4 text-sm font-medium border border-neutral-300 rounded-full text-neutral-800 hover:bg-neutral-50"
            >
              Masuk
            </Link>
            <Link
              href="/demo"
              onClick={() => setMobileMenuOpen(false)}
              className="w-full text-center py-2.5 px-4 text-sm font-semibold text-white bg-neutral-950 hover:bg-neutral-800 rounded-full"
            >
              Coba
            </Link>
          </div>
        </div>
      )}
      </div>
    </header>
  );
};
