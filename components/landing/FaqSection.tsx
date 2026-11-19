'use client';

import React, { useState } from 'react';
import { Plus, Minus } from 'lucide-react';

export const FaqSection: React.FC = () => {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  const faqs = [
    {
      q: 'Apa itu Flowles dan bagaimana cara kerjanya?',
      a: 'Flowles adalah platform pintar yang mengubah teks dokumen Standar Operasional Prosedur (SOP) menjadi diagram visual BPMN 2.0 secara otomatis. Mesin AI mengekstrak entitas proses, tugas (task), kondisi percabangan (gateway), dan aktor, kemudian menghasilkan diagram interaktif yang siap diedit dan diekspor.',
    },
    {
      q: 'Apakah diagram BPMN yang dihasilkan memenuhi standar resmi OMG?',
      a: 'Ya, seluruh diagram yang dihasilkan 100% mematuhi spesifikasi resmi OMG BPMN 2.0 dengan metadata Diagram Interchange (BPMNDiagram, BPMNPlane, BPMNShape, dan BPMNEdge), sehingga valid di berbagai tool enterprise.',
    },
    {
      q: 'Bagaimana jika SOP saya memiliki banyak percabangan rumit?',
      a: 'Flowles dilengkapi algoritma heuristik canggih untuk mendeteksi percabangan kondisional (XOR Gateway) dan alur paralel (AND Gateway), menatanya dalam tata letak horizontal otomatis tanpa garis yang tumpang tindih.',
    },
    {
      q: 'Apakah data dokumen SOP saya aman dan terjaga kerahasiaannya?',
      a: 'Keamanan dokumen Anda adalah prioritas utama kami. Dokumen ditransmisikan melalui enkripsi TLS tingkat tinggi dan tidak pernah digunakan untuk melatih model AI publik.',
    },
    {
      q: 'Format file apa saja yang didukung untuk ekspor diagram?',
      a: 'Anda dapat mengekspor diagram dalam format XML standar BPMN 2.0 (.bpmn), gambar vektor SVG resolusi tinggi tanpa pecah, serta laporan dokumen PDF siap cetak.',
    },
    {
      q: 'Apakah Flowles bisa diintegrasikan dengan Camunda Modeler?',
      a: 'Sangat bisa. Berkas .bpmn XML yang diunduh dari Flowles dapat langsung dibuka, disimulasikan, dan dieksekusi di Camunda Modeler maupun Camunda 7/8 BPMN engine.',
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
