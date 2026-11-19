import React from 'react';
import Link from 'next/link';
import { FlowlesLogo } from '@/components/layout/FlowlesLogo';

export const Footer: React.FC = () => {
  return (
    <footer className="bg-neutral-950 text-white pt-16 pb-12 relative z-10 border-t border-neutral-900">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-10 pb-12 border-b border-neutral-800">
          {/* Brand & Mission (spans 2 columns) */}
          <div className="lg:col-span-2 space-y-4">
            <div className="inline-block brightness-200">
              <FlowlesLogo className="h-8 w-auto shrink-0" />
            </div>
            <p className="text-xs sm:text-sm text-neutral-400 max-w-sm leading-relaxed">
              Platform cerdas pengubah narasi SOP menjadi diagram visual BPMN 2.0 yang tervalidasi dan siap dieksekusi secara instan.
            </p>
          </div>

          {/* Column 1: Produk */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-neutral-300">Produk</h4>
            <ul className="space-y-2 text-xs text-neutral-400">
              <li>
                <a href="#features" className="hover:text-white transition-colors">Fitur Utama</a>
              </li>
              <li>
                <a href="#demo" className="hover:text-white transition-colors">Demo Interaktif</a>
              </li>
              <li>
                <Link href="/tours" className="hover:text-white transition-colors">BPMN 2.0 Editor</Link>
              </li>
              <li>
                <span className="text-neutral-500">Pembaruan Versi</span>
              </li>
            </ul>
          </div>

          {/* Column 2: Solusi */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-neutral-300">Solusi</h4>
            <ul className="space-y-2 text-xs text-neutral-400">
              <li>
                <span className="hover:text-white cursor-pointer transition-colors">Business Analyst</span>
              </li>
              <li>
                <span className="hover:text-white cursor-pointer transition-colors">Quality Assurance</span>
              </li>
              <li>
                <span className="hover:text-white cursor-pointer transition-colors">Tim Operasional</span>
              </li>
              <li>
                <span className="hover:text-white cursor-pointer transition-colors">Enterprise Process</span>
              </li>
            </ul>
          </div>

          {/* Column 3: Perusahaan */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-neutral-300">Perusahaan</h4>
            <ul className="space-y-2 text-xs text-neutral-400">
              <li>
                <a href="#team" className="hover:text-white transition-colors">Kenal Tim Kami</a>
              </li>
              <li>
                <span className="hover:text-white cursor-pointer transition-colors">Tentang Flowles</span>
              </li>
              <li>
                <span className="hover:text-white cursor-pointer transition-colors">Kontak</span>
              </li>
              <li>
                <span className="hover:text-white cursor-pointer transition-colors">Karir</span>
              </li>
            </ul>
          </div>

          {/* Column 4: Bantuan */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-neutral-300">Bantuan</h4>
            <ul className="space-y-2 text-xs text-neutral-400">
              <li>
                <a href="#faq" className="hover:text-white transition-colors">FAQ</a>
              </li>
              <li>
                <span className="hover:text-white cursor-pointer transition-colors">Dokumentasi PRD</span>
              </li>
              <li>
                <Link href="/login" className="hover:text-white transition-colors">Masuk</Link>
              </li>
              <li>
                <Link href="/tours" className="hover:text-white transition-colors">Coba</Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="mt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-neutral-500">
          <p>© {new Date().getFullYear()} Flowles. All rights reserved.</p>
          <p className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-white" />
            <span>Memenuhi Standar Resmi OMG BPMN 2.0 & Camunda</span>
          </p>
        </div>
      </div>
    </footer>
  );
};
