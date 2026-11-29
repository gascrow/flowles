import React from 'react';
import Link from 'next/link';
import { FlowlesLogo } from '@/components/layout/FlowlesLogo';

/** Every link here goes somewhere real: a section of this page or a page of the app. */
const COLUMNS: Array<{ title: string; links: Array<{ label: string; href: string; page?: boolean }> }> = [
  {
    title: 'Produk',
    links: [
      { label: 'Demo interaktif', href: '#demo' },
      { label: 'Fitur', href: '#features' },
      { label: 'On-premise dan keamanan', href: '#adopsi' },
      { label: 'Coba editor BPMN', href: '/demo', page: true },
    ],
  },
  {
    title: 'Fitur',
    links: [
      { label: 'Siap deploy', href: '#fitur-siap-deploy' },
      { label: 'Kepatuhan SPIP', href: '#fitur-kepatuhan' },
      { label: 'Perubahan peraturan', href: '#fitur-peraturan' },
      { label: 'Peta SOP', href: '#fitur-peta-sop' },
    ],
  },
  {
    title: 'Perusahaan',
    links: [
      { label: 'Kenal tim kami', href: '#team' },
      { label: 'Pertanyaan umum', href: '#faq' },
    ],
  },
  {
    title: 'Akun',
    links: [
      { label: 'Masuk', href: '/login', page: true },
      { label: 'Daftar', href: '/register', page: true },
      { label: 'Lupa password', href: '/forgot-password', page: true },
    ],
  },
];

export const Footer: React.FC = () => {
  return (
    <footer className="relative z-10 bg-neutral-950 pb-12 pt-16 text-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 gap-10 border-b border-neutral-800 pb-12 md:grid-cols-3 lg:grid-cols-6">
          <div className="col-span-2 space-y-4 md:col-span-3 lg:col-span-2">
            <Link href="/" className="inline-block" aria-label="Flowles, kembali ke beranda">
              <FlowlesLogo variant="white" className="h-8 w-auto shrink-0" />
            </Link>
            <p className="max-w-sm text-xs leading-relaxed text-neutral-400 sm:text-sm">
              Dari dokumen SOP menjadi proses BPMN 2.0 yang teruji di engine, patuh pengendalian intern, dan terpantau setelah berjalan.
            </p>
          </div>
          {COLUMNS.map((col) => (
            <div key={col.title} className="space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-neutral-300">{col.title}</h4>
              <ul className="space-y-2 text-xs text-neutral-400 sm:text-sm">
                {col.links.map((l) => (
                  <li key={l.label}>
                    {l.page ? (
                      <Link href={l.href} className="transition-colors hover:text-white">
                        {l.label}
                      </Link>
                    ) : (
                      <a href={l.href} className="transition-colors hover:text-white">
                        {l.label}
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="mt-8 flex flex-col items-center justify-between gap-4 text-xs text-neutral-500 sm:flex-row">
          <p>© {new Date().getFullYear()} Flowles. All rights reserved.</p>
          <a href="#" className="transition-colors hover:text-white">
            Kembali ke atas ↑
          </a>
        </div>
      </div>
    </footer>
  );
};
