'use client';

import React, { useState } from 'react';
import { Plus, Minus } from 'lucide-react';

export const FaqSection: React.FC = () => {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  const faqs = [
    {
      q: 'Apa itu Flowles dan bagaimana cara kerjanya?',
      a: 'Flowles mengubah dokumen SOP berbahasa Indonesia (teks, PDF, Word, atau hasil scan) menjadi diagram BPMN 2.0 yang siap dijalankan. AI menyusun jabatan, langkah, keputusan, dan batas waktu, lalu memeriksa dan memperbaiki hasilnya sendiri. Setiap elemen tertaut ke kalimat SOP asalnya, dan bila SOP tidak lengkap AI bertanya, bukan menebak.',
    },
    {
      q: 'Apa bedanya dengan asisten AI pembuat BPMN lain?',
      a: 'Membuat draf diagram hanyalah awalnya. Flowles melengkapi form dari kalimat SOP sehingga tanpa pengaturan manual sebelum deploy, menjalankan setiap jalur keputusan di engine Camunda 7, memeriksa kepatuhan pengendalian intern (SPIP), memantau SLA setelah berjalan, dan menemukan langkah yang terdampak saat peraturan direvisi.',
    },
    {
      q: 'Apakah diagramnya sesuai standar BPMN 2.0?',
      a: 'Ya. Keluarannya BPMN 2.0 XML (ISO/IEC 19510) dengan atribut Camunda 7, lolos bpmnlint tanpa galat, dan bisa dibuka di Camunda Modeler atau diimpor ke AlurKerja. Dalam uji kami, 23 dari 23 diagram berjalan sampai selesai di Camunda 7.22.',
    },
    {
      q: 'Apakah data SOP saya aman?',
      a: 'Sebelum teks dikirim ke AI, nama orang, nama perusahaan, NIK, email, nomor telepon, dan nomor rekening disamarkan di server. Flowles juga bisa berjalan sepenuhnya on-premise dengan model lokal (Ollama), sehingga data SOP tidak keluar dari server instansi.',
    },
    {
      q: 'Bagaimana Flowles menangani approval berlapis?',
      a: 'Flowles menghitung lapis persetujuan dan waktu maksimum proses, mengambil batas waktu dari pasal peraturan yang Anda unggah, dan memasangnya sebagai timer pengingat. Pemeriksaan kepatuhan memastikan pengaju tidak menyetujui permintaannya sendiri dan setiap persetujuan bisa menolak.',
    },
    {
      q: 'Format apa saja yang bisa diunduh?',
      a: 'Diagram dalam BPMN 2.0 XML (.bpmn) yang siap untuk AlurKerja atau Camunda 7, dokumen SOP format PermenPAN-RB atau format umum dalam PDF, serta panduan per jabatan dalam PDF atau Markdown.',
    },
  ];


  return (
    <section id="faq" className="py-24 sm:py-32 bg-white relative z-10 border-t border-neutral-100">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center">
          <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-neutral-950">
            Pertanyaan Umum
          </h2>
          <p className="mt-3 text-base text-neutral-600">
            Segala hal yang perlu Anda ketahui tentang pemodelan SOP dengan Flowles.
          </p>
        </div>

        <div className="mt-14 space-y-4">
          {faqs.map((faq, index) => {
            const isOpen = openIndex === index;
            return (
              <div
                key={index}
                className="rounded-2xl border border-neutral-200 bg-white overflow-hidden transition-all duration-200 shadow-xs hover:border-neutral-300"
              >
                <button
                  type="button"
                  onClick={() => setOpenIndex(isOpen ? null : index)}
                  className="w-full flex items-center justify-between p-6 text-left hover:bg-neutral-50/60 transition-colors"
                >
                  <span className="text-base font-bold text-neutral-900 pr-4">
                    {faq.q}
                  </span>
                  <div className="w-8 h-8 rounded-full bg-neutral-100 flex items-center justify-center shrink-0">
                    {isOpen ? (
                      <Minus className="w-4 h-4 text-neutral-900" />
                    ) : (
                      <Plus className="w-4 h-4 text-neutral-600" />
                    )}
                  </div>
                </button>
                {isOpen && (
                  <div className="px-6 pb-6 text-sm text-neutral-600 leading-relaxed border-t border-neutral-100 pt-4">
                    {faq.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
