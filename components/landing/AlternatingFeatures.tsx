'use client';

import React from 'react';
import Link from 'next/link';
import { 
  ArrowRight, 
  CheckCircle2, 
  ShieldCheck, 
  Lock, 
  FileText, 
  Cpu, 
  Check 
} from 'lucide-react';

export const AlternatingFeatures: React.FC = () => {
  return (
    <section id="features" className="scroll-mt-24 pt-10 relative z-10 space-y-20 md:space-y-48 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      {/* ROW 1: Dari SOP Menjadi Diagram BPMN 2.0 */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
        <div className="lg:col-span-5 space-y-6">
          <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-neutral-950 leading-tight">
            Dari SOP Menjadi Diagram BPMN 2.0
          </h2>
          <p className="text-base sm:text-lg text-neutral-600 leading-relaxed">
            Ubah teks dokumen SOP naratif panjang menjadi diagram alur visual berstandar BPMN 2.0 dalam hitungan detik tanpa perlu menggambar manual dari nol.
          </p>
          <div>
            <Link
              href="/demo"
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-neutral-950 text-white text-sm font-semibold hover:bg-neutral-800 transition-all shadow-md hover:shadow-lg hover:-translate-y-0.5 active:translate-y-0"
            >
              <span>Coba</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>

        <div className="lg:col-span-7">
          <div className="rounded-3xl border border-neutral-200/90 bg-white p-6 shadow-xl backdrop-blur-sm">
            {/* Top Bar */}
            <div className="flex items-center  justify-between pb-4 border-b border-neutral-100">
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-neutral-200" />
                <span className="w-3 h-3 rounded-full bg-neutral-200" />
                <span className="w-3 h-3 rounded-full bg-neutral-200" />
                <span className="ml-2 text-xs font-mono text-neutral-400">flowles/pipeline/extractor</span>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-neutral-100 text-neutral-800 text-xs font-semibold border border-neutral-300">
                AI Auto-Layout
              </span>
            </div>

            {/* Split View Mockup */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-5">
              <div className="p-4 rounded-2xl bg-neutral-50 border border-neutral-200 text-xs font-mono space-y-2">
                <span className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider block">
                  Narasi SOP Asli
                </span>
                <p className="text-neutral-700 leading-relaxed">
                  &ldquo;Karyawan mengajukan berkas PO ke Manajer. Manajer melakukan review kelayakan anggaran dalam 24 jam...&rdquo;
                </p>
                <div className="pt-2 text-neutral-900 font-semibold flex items-center gap-1">
                  <Cpu className="w-3.5 h-3.5 text-neutral-900" />
                  <span>Menganalisis Entitas...</span>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-white border border-neutral-200 flex flex-col justify-center items-center relative shadow-sm">
                <span className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider block mb-3">
                  Luaran Visual BPMN
                </span>
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-full border-2 border-neutral-950 bg-neutral-100 flex items-center justify-center">
                    <div className="w-2 h-2 rounded-full bg-neutral-950" />
                  </div>
                  <div className="w-4 h-0.5 bg-neutral-300" />
                  <div className="px-2 py-1 rounded-lg border border-neutral-300 bg-neutral-50 text-[10px] font-medium text-neutral-900">
                    Review PO
                  </div>
                  <div className="w-4 h-0.5 bg-neutral-300" />
                  <div className="w-6 h-6 rotate-45 border-2 border-neutral-950 bg-neutral-50 flex items-center justify-center">
                    <span className="-rotate-45 text-[9px] font-bold text-neutral-950">×</span>
                  </div>
                </div>
                <span className="mt-3 text-[10px] font-medium text-neutral-900">
                  ✓ Diagram Interchange Terbentuk
                </span>
              </div>

              <div className="p-4 rounded-2xl bg-neutral-50 border border-neutral-200 text-xs font-mono space-y-2">
                <span className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider block">
                  Narasi SOP Asli
                </span>
                <p className="text-neutral-700 leading-relaxed">
                  &ldquo;Karyawan mengajukan berkas PO ke Manajer. Manajer melakukan review kelayakan anggaran dalam 24 jam...&rdquo;
                </p>
                <div className="pt-2 text-neutral-900 font-semibold flex items-center gap-1">
                  <Cpu className="w-3.5 h-3.5 text-neutral-900" />
                  <span>Menganalisis Entitas...</span>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-white border border-neutral-200 flex flex-col justify-center items-center relative shadow-sm">
                <span className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider block mb-3">
                  Luaran Visual BPMN
                </span>
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-full border-2 border-neutral-950 bg-neutral-100 flex items-center justify-center">
                    <div className="w-2 h-2 rounded-full bg-neutral-950" />
                  </div>
                  <div className="w-4 h-0.5 bg-neutral-300" />
                  <div className="px-2 py-1 rounded-lg border border-neutral-300 bg-neutral-50 text-[10px] font-medium text-neutral-900">
                    Review PO
                  </div>
                  <div className="w-4 h-0.5 bg-neutral-300" />
                  <div className="w-6 h-6 rotate-45 border-2 border-neutral-950 bg-neutral-50 flex items-center justify-center">
                    <span className="-rotate-45 text-[9px] font-bold text-neutral-950">×</span>
                  </div>
                </div>
                <span className="mt-3 text-[10px] font-medium text-neutral-900">
                  ✓ Diagram Interchange Terbentuk
                </span>
              </div>

            </div>
          </div>
        </div>
      </div>

      {/* ROW 2: Validasi Otomatis, Proses Lebih Andal (Reversed Layout) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
        <div className="lg:col-span-7 order-2 lg:order-1">
          <div className="rounded-3xl border border-neutral-200/90 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between pb-4 border-b border-neutral-100">
              <span className="text-xs font-bold text-neutral-800 uppercase tracking-wider flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-neutral-950" />
                Mesin Validasi Logika Alur
              </span>
              <span className="text-xs font-medium text-neutral-400">Status: 0 Kesalahan Kritis</span>
            </div>

            <div className="mt-5 space-y-3">
              <div className="p-3.5 rounded-2xl bg-neutral-50 border border-neutral-200 flex items-center justify-between text-xs">
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-xl bg-neutral-200 text-neutral-900 flex items-center justify-center">
                    <Check className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="font-bold text-neutral-900 block">Pencegahan Deadlock</span>
                    <span className="text-neutral-500">Semua percabangan XOR memiliki jalur penyelesaian akhir.</span>
                  </div>
                </div>
                <span className="text-neutral-900 font-semibold text-[11px]">Valid</span>
              </div>

              <div className="p-3.5 rounded-2xl bg-neutral-50 border border-neutral-200 flex items-center justify-between text-xs">
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-xl bg-neutral-200 text-neutral-900 flex items-center justify-center">
                    <Check className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="font-bold text-neutral-900 block">Kepatuhan Standar OMG BPMN 2.0</span>
                    <span className="text-neutral-500">Struktur ID elemen dan schema XML terverifikasi secara resmi.</span>
                  </div>
                </div>
                <span className="text-neutral-900 font-semibold text-[11px]">Valid</span>
              </div>
            <div className="p-3.5 rounded-2xl bg-neutral-50 border border-neutral-200 flex items-center justify-between text-xs">
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-xl bg-neutral-200 text-neutral-900 flex items-center justify-center">
                    <Check className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="font-bold text-neutral-900 block">Pencegahan Deadlock</span>
                    <span className="text-neutral-500">Semua percabangan XOR memiliki jalur penyelesaian akhir.</span>
                  </div>
                </div>
                <span className="text-neutral-900 font-semibold text-[11px]">Valid</span>
              </div>

              <div className="p-3.5 rounded-2xl bg-neutral-50 border border-neutral-200 flex items-center justify-between text-xs">
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-xl bg-neutral-200 text-neutral-900 flex items-center justify-center">
                    <Check className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="font-bold text-neutral-900 block">Kepatuhan Standar OMG BPMN 2.0</span>
                    <span className="text-neutral-500">Struktur ID elemen dan schema XML terverifikasi secara resmi.</span>
                  </div>
                </div>
                <span className="text-neutral-900 font-semibold text-[11px]">Valid</span>
              </div>

            </div>
          </div>
        </div>

        <div className="lg:col-span-5 space-y-6 order-1 lg:order-2">
          <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-neutral-950 leading-tight">
            Validasi Otomatis, Proses Lebih Andal
          </h2>
          <p className="text-base sm:text-lg text-neutral-600 leading-relaxed">
            Deteksi kesalahan logika, percabangan gateway tak berujung, dan ketidaksesuaian alur sebelum diagram diimplementasikan ke sistem operasional.
          </p>
          <div>
            <Link
              href="/demo"
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-neutral-950 text-white text-sm font-semibold hover:bg-neutral-800 transition-all shadow-md hover:shadow-lg hover:-translate-y-0.5 active:translate-y-0"
            >
              <span>Coba</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </div>

      {/* ROW 3: Privasi SOP Tetap di Tangan Anda */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center pb-20">
        <div className="lg:col-span-5 space-y-6">
          <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-neutral-950 leading-tight">
            Privasi SOP Tetap di Tangan Anda
          </h2>
          <p className="text-base sm:text-lg text-neutral-600 leading-relaxed">
            Seluruh data naskah SOP dan diagram proses dienkripsi dengan standar keamanan tinggi. Kendali penuh atas akses dan kepemilikan dokumen tetap milik Anda.
          </p>
          <div>
            <Link
              href="/demo"
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-neutral-950 text-white text-sm font-semibold hover:bg-neutral-800 transition-all shadow-md hover:shadow-lg hover:-translate-y-0.5 active:translate-y-0"
            >
              <span>Coba</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>

        <div className="lg:col-span-7">
          <div className="rounded-3xl border border-neutral-200/90 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between pb-4 border-b border-neutral-100">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-neutral-900" />
                <span className="text-xs font-bold text-neutral-800 uppercase tracking-wider">
                  Keamanan Dokumen Korporat
                </span>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-neutral-100 text-neutral-700 text-xs font-semibold border border-neutral-200">
                End-to-End Control
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-5">
              <div className="p-4 rounded-2xl bg-neutral-50 border border-neutral-200">
                <ShieldCheck className="w-6 h-6 text-neutral-900 mb-2" />
                <span className="text-xs font-bold text-neutral-900 block">Enkripsi Data In-Transit</span>
                <p className="mt-1 text-xs text-neutral-600 leading-relaxed">
                  Proses transmisi data dokumen terlindungi TLS standar industri perbankan.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-neutral-50 border border-neutral-200">
                <FileText className="w-6 h-6 text-neutral-900 mb-2" />
                <span className="text-xs font-bold text-neutral-900 block">Hak Milik Penuh</span>
                <p className="mt-1 text-xs text-neutral-600 leading-relaxed">
                  Tidak ada pelatihan model AI publik menggunakan dokumen SOP rahasia Anda.
                </p>
              </div>


            <div className="p-4 rounded-2xl bg-neutral-50 border border-neutral-200">
                <ShieldCheck className="w-6 h-6 text-neutral-900 mb-2" />
                <span className="text-xs font-bold text-neutral-900 block">Enkripsi Data In-Transit</span>
                <p className="mt-1 text-xs text-neutral-600 leading-relaxed">
                  Proses transmisi data dokumen terlindungi TLS standar industri perbankan.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-neutral-50 border border-neutral-200">
                <FileText className="w-6 h-6 text-neutral-900 mb-2" />
                <span className="text-xs font-bold text-neutral-900 block">Hak Milik Penuh</span>
                <p className="mt-1 text-xs text-neutral-600 leading-relaxed">
                  Tidak ada pelatihan model AI publik menggunakan dokumen SOP rahasia Anda.
                </p>
              </div>
              
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
