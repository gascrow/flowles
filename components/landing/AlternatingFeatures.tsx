'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight, Check } from 'lucide-react';
import { ComplianceScene, FormScene, PortfolioScene, RegulationScene } from './demo/scenes-features';
import { Highlight } from './Highlight';

/**
 * Feature rows: what Flowles adds after a draft diagram exists. Each row shows the feature working,
 * as a scripted demo with a cursor, next to what it does and why it matters.
 */
const ROWS = [
  {
    id: 'fitur-siap-deploy',
    kicker: 'Siap deploy',
    title: 'Tanpa pengaturan manual sebelum deploy',
    highlight: 'sebelum deploy',
    text: 'Draf BPMN biasanya masih harus dilengkapi form, penugasan, dan kondisi sebelum bisa dijalankan. Flowles mengambilnya langsung dari kalimat SOP.',
    points: ['Field form dan tipenya dari kalimat SOP, tanpa AI', 'Penanggung jawab dari lane jabatan', 'Daftar kesiapan deploy dengan perbaikan sekali klik'],
    Scene: FormScene,
  },
  {
    id: 'fitur-kepatuhan',
    kicker: 'Patuh pengendalian intern',
    title: 'Diagram valid belum tentu patuh',
    highlight: 'patuh',
    text: 'Flowles memeriksa setiap SOP terhadap prinsip SPIP: pengaju tidak menyetujui permintaannya sendiri, tidak ada jalur tanpa persetujuan, dan setiap persetujuan bisa menolak serta punya batas waktu.',
    points: ['Temuan ditandai di diagram beserta dasar aturannya', 'Aturan organisasi sendiri diatur admin', 'Perbaikan selalu menunggu konfirmasi Anda'],
    Scene: ComplianceScene,
  },
  {
    id: 'fitur-peraturan',
    kicker: 'Peraturan berubah',
    title: 'Revisi peraturan, semua SOP ikut menyesuaikan',
    highlight: 'semua SOP',
    text: 'Unggah versi baru sebuah Perbup atau Permen. Flowles membandingkannya pasal per pasal dan menemukan setiap langkah di semua SOP yang batas waktunya berasal dari pasal yang berubah.',
    points: ['Perbandingan pasal: dihapus dan ditambah terlihat jelas', 'Batas waktu diperbarui sekali klik, tanpa AI', 'Langkah lain ditandai untuk ditinjau'],
    Scene: RegulationScene,
  },
  {
    id: 'fitur-peta-sop',
    kicker: 'Seluruh organisasi',
    title: 'Ratusan SOP dalam satu peta',
    highlight: 'satu peta',
    text: 'Lihat semua SOP sekaligus: batas waktu yang bertentangan antar-SOP, beban tiap jabatan, dan langkah yang berulang. Setiap jabatan mendapat panduan kerja dari SOP resmi.',
    points: ['Konflik batas waktu antar-SOP', 'Beban dan total batas waktu per jabatan', 'Panduan jabatan siap cetak, dan impor buku SOP sekaligus'],
    Scene: PortfolioScene,
  },
];

export const AlternatingFeatures: React.FC = () => {
  return (
    <section id="features" className="relative z-10 mx-auto max-w-7xl scroll-mt-24 space-y-24 px-4 pt-10 sm:px-6 md:space-y-36 lg:px-8">
      <div className="mx-auto max-w-3xl text-center">
        <h2 className="text-3xl font-extrabold leading-tight tracking-tight text-neutral-950 sm:text-4xl">Draf diagram baru <Highlight>permulaan</Highlight></h2>
        <p className="mt-4 text-base leading-relaxed text-neutral-600 sm:text-lg">
          Membuat BPMN dengan AI kini umum. Flowles memastikan hasilnya siap dijalankan, patuh aturan, dan tetap sesuai saat peraturan dan organisasi berubah.
        </p>
      </div>
      {ROWS.map((row, i) => {
        const Scene = row.Scene;
        const flip = i % 2 === 1;
        return (
          <div key={row.title} id={row.id} className="grid scroll-mt-28 grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-16">
            <div className={`space-y-5 lg:col-span-5 ${flip ? 'lg:order-2' : ''}`}>
              <p className="text-xs font-bold uppercase tracking-wider text-neutral-500">{row.kicker}</p>
              <h3 className="text-3xl font-extrabold leading-tight tracking-tight text-neutral-950 sm:text-4xl">{row.title.split(row.highlight)[0]}<Highlight>{row.highlight}</Highlight>{row.title.split(row.highlight)[1]}</h3>
              <p className="text-base leading-relaxed text-neutral-600 sm:text-lg">{row.text}</p>
              <ul className="space-y-2.5">
                {row.points.map((p) => (
                  <li key={p} className="flex items-start gap-2.5 text-sm text-neutral-800 sm:text-base">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-neutral-950 text-white">
                      <Check className="h-3 w-3" />
                    </span>
                    {p}
                  </li>
                ))}
              </ul>
              <Link
                href="/demo"
                className="inline-flex items-center gap-2 rounded-full bg-neutral-950 px-6 py-2.5 text-sm font-semibold text-white shadow-md transition-all hover:-translate-y-0.5 hover:bg-neutral-800 hover:shadow-lg active:translate-y-0"
              >
                Coba <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            <div className={`lg:col-span-7 ${flip ? 'lg:order-1' : ''}`}>
              <Scene />
            </div>
          </div>
        );
      })}
    </section>
  );
};
