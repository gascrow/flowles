'use client';

import React, { useState } from 'react';
import { 
  FileText, 
  Cpu, 
  Workflow, 
  Play, 
  RotateCcw, 
  Download, 
  CheckCircle2, 
  ArrowRight, 
  Check, 
  ZoomIn, 
  ZoomOut, 
  Maximize2 
} from 'lucide-react';

export const InteractiveDemo: React.FC = () => {
  const [activeTab, setActiveTab] = useState<number>(0);
  const [selectedSample, setSelectedSample] = useState<'pengadaan' | 'cuti' | 'reimburse'>('pengadaan');
  const [simStep, setSimStep] = useState<number>(1);

  const sampleTexts = {
    pengadaan: `1. Karyawan mengajukan formulir permohonan pengadaan barang kantor ke Manajer Divisi.
2. Manajer memeriksa ketersediaan anggaran dan urgensi permohonan.
3. Jika disetujui, berkas diteruskan ke bagian Keuangan untuk penerbitan PO; jika ditolak, berkas dikembalikan ke pemohon untuk revisi.
4. Bagian Keuangan melakukan pembayaran vendor dan mengirimkan bukti pembayaran ke logistik.
5. Logistik menerima barang dan proses pengadaan selesai.`,
    cuti: `1. Karyawan mengisi form permohonan cuti tahunan melalui portal internal.
2. Atasan langsung meninjau jadwal kerja tim dan kuota cuti pemohon.
3. Jika disetujui, notifikasi dikirimkan ke HRD untuk pencatatan saldo; jika ditolak, alasan penolakan dikirimkan ke karyawan.
4. HRD memperbarui data presensi karyawan dan proses selesai.`,
    reimburse: `1. Karyawan mengunggah kuitansi klaim pengeluaran operasional.
2. Tim Verifikator Keuangan memvalidasi kelengkapan kuitansi dan nominal.
3. Jika nominal melebihi 5 juta rupiah, diperlukan persetujuan Direktur Keuangan.
4. Bagian Kasir memproses transfer dana ke rekening pemohon dan mengarsipkan bukti transfer.`,
  };

  const tabs = [
    { id: 0, title: '1. Input SOP', icon: FileText, label: 'Naskah Prosedur' },
    { id: 1, title: '2. Analisis AI', icon: Cpu, label: 'Heuristik & Logika' },
    { id: 2, title: '3. Diagram BPMN', icon: Workflow, label: 'Kanvas 2.0' },
    { id: 3, title: '4. Simulasi Alur', icon: Play, label: 'Eksekusi & Ekspor' },
  ];

  return (
    <div className="w-full max-w-ful mx-auto rounded-3xl overflow-hidden shadow-2xl border border-neutral-800 bg-neutral-900 text-neutral-100 transition-all">
      {/* 4 Tabs Bar at Top */}
      <div className="grid grid-cols-2 sm:grid-cols-4 bg-neutral-950 border-b border-neutral-800">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center justify-center gap-2.5 py-4 px-3 text-xs sm:text-sm font-semibold transition-all relative ${
                isActive
                  ? 'bg-neutral-900 text-white shadow-inner'
                  : 'text-neutral-400 hover:text-neutral-200 hover:bg-neutral-900/50'
              }`}
            >
              <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-neutral-500'}`} />
              <div className="text-left">
                <span className="block leading-tight">{tab.title}</span>
                <span className="text-[10px] text-neutral-500 font-normal hidden md:block">
                  {tab.label}
                </span>
              </div>
              {isActive && (
                <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-white" />
              )}
            </button>
          );
        })}
      </div>

      {/* Main Interactive Container Content */}
      <div className="p-4 sm:p-6 lg:p-8 min-h-[460px] flex flex-col justify-between bg-gradient-to-b from-neutral-900 to-neutral-950">
        {/* TAB 0: Input / Unggah SOP */}
        {activeTab === 0 && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-4 border-b border-neutral-800">
              <div>
                <h4 className="text-base font-semibold text-white">Naskah Dokumen SOP (Bahasa Indonesia)</h4>
                <p className="text-xs text-neutral-400">Pilih salah satu contoh SOP di bawah atau ubah teks sesuai kebutuhan Anda:</p>
              </div>
              <div className="flex items-center gap-1.5 bg-neutral-950 p-1 rounded-xl border border-neutral-800">
                <button
                  onClick={() => setSelectedSample('pengadaan')}
                  className={`px-2.5 py-1 text-xs rounded-lg font-medium transition-colors ${
                    selectedSample === 'pengadaan' ? 'bg-neutral-800 text-white' : 'text-neutral-400 hover:text-white'
                  }`}
                >
                  Pengadaan
                </button>
                <button
                  onClick={() => setSelectedSample('cuti')}
                  className={`px-2.5 py-1 text-xs rounded-lg font-medium transition-colors ${
                    selectedSample === 'cuti' ? 'bg-neutral-800 text-white' : 'text-neutral-400 hover:text-white'
                  }`}
                >
                  Cuti
                </button>
                <button
                  onClick={() => setSelectedSample('reimburse')}
                  className={`px-2.5 py-1 text-xs rounded-lg font-medium transition-colors ${
                    selectedSample === 'reimburse' ? 'bg-neutral-800 text-white' : 'text-neutral-400 hover:text-white'
                  }`}
                >
                  Reimbursement
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
              <div className="md:col-span-8">
                <textarea
                  value={sampleTexts[selectedSample]}
                  readOnly
                  rows={7}
                  className="w-full p-4 rounded-2xl bg-neutral-950 border border-neutral-800 font-mono text-xs sm:text-sm leading-relaxed text-neutral-200 focus:outline-none resize-none"
                />
              </div>

              <div className="md:col-span-4 flex flex-col justify-between p-4 rounded-2xl bg-neutral-950 border border-neutral-800">
                <div>
                  <span className="text-xs font-semibold text-neutral-400 uppercase tracking-wider">Statistik SOP</span>
                  <div className="mt-3 space-y-2.5 text-xs text-neutral-300">
                    <div className="flex justify-between">
                      <span className="text-neutral-500">Jumlah Tahapan:</span>
                      <span className="font-semibold text-white">4 - 5 Langkah</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-neutral-500">Gerbang Logika:</span>
                      <span className="font-semibold text-white">XOR Gateway Terdeteksi</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-neutral-500">Bahasa:</span>
                      <span className="font-semibold text-white">Indonesia (Baku)</span>
                    </div>
                  </div>
                </div>

                <button
                  onClick={() => setActiveTab(1)}
                  className="mt-4 w-full py-2.5 px-4 rounded-xl bg-white hover:bg-neutral-200 text-neutral-950 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                >
                  <span>Analisis dengan AI</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TAB 1: Analisis AI & Heuristik */}
        {activeTab === 1 && (
          <div className="space-y-6">
            <div className="flex items-center justify-between pb-4 border-b border-neutral-800">
              <div>
                <h4 className="text-base font-semibold text-white">Hasil Ekstraksi Logika AI</h4>
                <p className="text-xs text-neutral-400">Elemen BPMN yang berhasil dipetakan secara otomatis:</p>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-neutral-800 text-white text-xs font-medium border border-neutral-700">
                100% Parsing Sukses
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-4 rounded-2xl bg-neutral-950 border border-neutral-800">
                <span className="text-[11px] font-semibold text-neutral-400 uppercase tracking-wider block mb-2">
                  Aktor / Swimlanes Terdeteksi
                </span>
                <div className="space-y-1.5">
                  <div className="px-2.5 py-1.5 rounded-lg bg-neutral-900 text-xs font-medium text-neutral-200">
                    👤 Pemohon (Karyawan)
                  </div>
                  <div className="px-2.5 py-1.5 rounded-lg bg-neutral-900 text-xs font-medium text-neutral-200">
                    👤 Manajer Divisi (Penyetuju)
                  </div>
                  <div className="px-2.5 py-1.5 rounded-lg bg-neutral-900 text-xs font-medium text-neutral-200">
                    👤 Bagian Keuangan (Eksekutor)
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-neutral-950 border border-neutral-800">
                <span className="text-[11px] font-semibold text-neutral-400 uppercase tracking-wider block mb-2">
                  Struktur Node BPMN
                </span>
                <div className="space-y-1.5 text-xs text-neutral-300">
                  <div className="flex items-center justify-between">
                    <span className="text-neutral-500">Start & End Events:</span>
                    <span className="font-semibold text-white">2 Node</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-neutral-500">Activity (User/Service):</span>
                    <span className="font-semibold text-white">4 Task</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-neutral-500">Exclusive Gateway:</span>
                    <span className="font-semibold text-white">1 XOR Node</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-neutral-500">Sequence Flows:</span>
                    <span className="font-semibold text-white">6 Alur Relasi</span>
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-neutral-950 border border-neutral-800 flex flex-col justify-between">
                <div>
                  <span className="text-[11px] font-semibold text-neutral-400 uppercase tracking-wider block mb-2">
                    Kepatuhan Standar
                  </span>
                  <div className="space-y-1.5 text-xs text-neutral-300">
                    <div className="flex items-center gap-1.5 text-white">
                      <CheckCircle2 className="w-4 h-4 text-white" />
                      <span>PRD Bab 6.1 JSON Valid</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-white">
                      <CheckCircle2 className="w-4 h-4 text-white" />
                      <span>Sesuai OMG BPMN 2.0</span>
                    </div>
                  </div>
                </div>

                <button
                  onClick={() => setActiveTab(2)}
                  className="mt-4 w-full py-2 px-3 rounded-xl bg-white hover:bg-neutral-200 text-neutral-950 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                >
                  <span>Buka Editor Diagram</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: Editor BPMN 2.0 */}
        {activeTab === 2 && (
          <div className="space-y-4">
            {/* Canvas Header & Mini Controls */}
            <div className="flex items-center justify-between pb-3 border-b border-neutral-800 text-xs">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded bg-neutral-800 text-white font-semibold">
                  BPMN 2.0 Canvas
                </span>
                <span className="text-neutral-400">Skala: 100% | Mode: Horizontal Flow</span>
              </div>
              <div className="flex items-center gap-1">
                <button className="p-1.5 rounded-lg bg-neutral-950 hover:bg-neutral-800 text-neutral-400">
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
                <button className="p-1.5 rounded-lg bg-neutral-950 hover:bg-neutral-800 text-neutral-400">
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <button className="p-1.5 rounded-lg bg-neutral-950 hover:bg-neutral-800 text-neutral-400">
                  <Maximize2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Simulated Interactive BPMN Canvas View */}
            <div className="relative h-64 rounded-2xl bg-neutral-950 border border-neutral-800 p-4 flex items-center justify-center overflow-x-auto">
              {/* Dot Grid */}
              <div 
                className="absolute inset-0 opacity-[0.15]"
                style={{
                  backgroundImage: 'radial-gradient(#ffffff 1px, transparent 1px)',
                  backgroundSize: '16px 16px'
                }}
              />

              {/* Graphical Interactive Flow */}
              <div className="relative z-10 flex items-center gap-4 min-w-[580px]">
                {/* Start Node */}
                <div className="flex flex-col items-center">
                  <div className="w-10 h-10 rounded-full border-2 border-white bg-neutral-900 flex items-center justify-center shadow-lg">
                    <div className="w-3 h-3 rounded-full bg-white" />
                  </div>
                  <span className="mt-1 text-[10px] text-neutral-400 font-medium">Start</span>
                </div>

                <div className="w-8 h-0.5 bg-neutral-600 relative">
                  <div className="absolute right-0 -top-1 w-2 h-2 border-t-2 border-r-2 border-neutral-600 rotate-45" />
                </div>

                {/* Task 1 */}
                <div className="w-32 py-2 px-3 rounded-xl border border-white/50 bg-white/10 text-center shadow-md">
                  <span className="text-[9px] text-neutral-300 font-bold uppercase block">User Task</span>
                  <span className="text-xs font-medium text-white truncate block">Pengajuan Form</span>
                </div>

                <div className="w-8 h-0.5 bg-neutral-600 relative">
                  <div className="absolute right-0 -top-1 w-2 h-2 border-t-2 border-r-2 border-neutral-600 rotate-45" />
                </div>

                {/* XOR Gateway */}
                <div className="flex flex-col items-center">
                  <div className="w-10 h-10 rotate-45 border-2 border-white bg-neutral-900 flex items-center justify-center shadow-lg">
                    <span className="-rotate-45 text-xs font-bold text-white">×</span>
                  </div>
                  <span className="mt-2 text-[10px] text-neutral-300 font-medium">Disetujui?</span>
                </div>

                <div className="w-8 h-0.5 bg-neutral-600 relative">
                  <div className="absolute right-0 -top-1 w-2 h-2 border-t-2 border-r-2 border-neutral-600 rotate-45" />
                </div>

                {/* Task 2 */}
                <div className="w-32 py-2 px-3 rounded-xl border border-white/50 bg-white/10 text-center shadow-md">
                  <span className="text-[9px] text-neutral-300 font-bold uppercase block">Service Task</span>
                  <span className="text-xs font-medium text-white truncate block">Proses Bayar PO</span>
                </div>

                <div className="w-8 h-0.5 bg-neutral-600 relative">
                  <div className="absolute right-0 -top-1 w-2 h-2 border-t-2 border-r-2 border-neutral-600 rotate-45" />
                </div>

                {/* End Node */}
                <div className="flex flex-col items-center">
                  <div className="w-10 h-10 rounded-full border-4 border-white bg-neutral-900 flex items-center justify-center shadow-lg">
                    <div className="w-2.5 h-2.5 rounded-full bg-white" />
                  </div>
                  <span className="mt-1 text-[10px] text-neutral-400 font-medium">Selesai</span>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 text-xs">
              <span className="text-neutral-400">Drag & drop elemen palet aktif</span>
              <button
                onClick={() => setActiveTab(3)}
                className="py-1.5 px-3 rounded-xl bg-white hover:bg-neutral-200 text-neutral-950 font-bold flex items-center gap-1 transition-colors"
              >
                <span>Uji Simulasi Alur</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* TAB 3: Simulasi & Ekspor XML */}
        {activeTab === 3 && (
          <div className="space-y-6">
            <div className="flex items-center justify-between pb-4 border-b border-neutral-800">
              <div>
                <h4 className="text-base font-semibold text-white">Simulasi Eksekusi & Ekspor Berkas</h4>
                <p className="text-xs text-neutral-400">Jalankan token proses dan unduh diagram dalam format standar:</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setSimStep((prev) => (prev % 3) + 1)}
                  className="px-3 py-1.5 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-xs font-medium text-white flex items-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Langkah Berikutnya</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Simulation Status Card */}
              <div className="p-5 rounded-2xl bg-neutral-950 border border-neutral-800 space-y-4">
                <span className="text-xs font-semibold text-neutral-400 uppercase tracking-wider block">
                  Status Eksekusi Token
                </span>
                <div className="space-y-2">
                  <div className={`p-3 rounded-xl border text-xs transition-all ${simStep === 1 ? 'border-white bg-white/10 text-white font-medium' : 'border-neutral-900 text-neutral-500'}`}>
                    1. Token berada di User Task: Formulir Diajukan
                  </div>
                  <div className={`p-3 rounded-xl border text-xs transition-all ${simStep === 2 ? 'border-white bg-white/10 text-white font-medium' : 'border-neutral-900 text-neutral-500'}`}>
                    2. Evaluasi XOR Gateway: Persetujuan Manajer Terpenuhi
                  </div>
                  <div className={`p-3 rounded-xl border text-xs transition-all ${simStep === 3 ? 'border-white bg-white/10 text-white font-medium' : 'border-neutral-900 text-neutral-500'}`}>
                    3. Eksekusi Pembayaran Selesai & Alur Berhasil Ditutup
                  </div>
                </div>
              </div>

              {/* Export Actions Card */}
              <div className="p-5 rounded-2xl bg-neutral-950 border border-neutral-800 flex flex-col justify-between">
                <div>
                  <span className="text-xs font-semibold text-neutral-400 uppercase tracking-wider block mb-3">
                    Unduh Diagram Standar
                  </span>
                  <div className="space-y-2 text-xs">
                    <button className="w-full py-2.5 px-3 rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-left flex items-center justify-between text-white font-medium">
                      <span>BPMN 2.0 XML (.bpmn)</span>
                      <Download className="w-3.5 h-3.5 text-neutral-400" />
                    </button>
                    <button className="w-full py-2.5 px-3 rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-left flex items-center justify-between text-white font-medium">
                      <span>Gambar Vektor (.svg)</span>
                      <Download className="w-3.5 h-3.5 text-neutral-400" />
                    </button>
                    <button className="w-full py-2.5 px-3 rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-left flex items-center justify-between text-white font-medium">
                      <span>Dokumen Audit (.pdf)</span>
                      <Download className="w-3.5 h-3.5 text-neutral-400" />
                    </button>
                  </div>
                </div>

                <div className="pt-3 text-[11px] text-neutral-300 flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5 text-white" />
                  <span>Kompatibel 100% dengan Camunda Modeler</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
