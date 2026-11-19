import React from 'react';
import { UploadCloud, Sparkles, CheckCheck } from 'lucide-react';

export const WorkflowSteps: React.FC = () => {
  const steps = [
    {
      num: '01',
      icon: UploadCloud,
      title: 'Tulis atau Unggah Narasi SOP',
      desc: 'Tempel naskah prosedur operasional perusahaan Anda dalam bentuk teks naratif atau dokumen pedoman kerja standar.',
    },
    {
      num: '02',
      icon: Sparkles,
      title: 'AI Memetakan Elemen & Logika',
      desc: 'Mesin AI secara otomatis mengidentifikasi pemrakarsa (Start), aktivitas (Task), percabangan syarat (Gateway), dan hasil akhir.',
    },
    {
      num: '03',
      icon: CheckCheck,
      title: 'Diagram Siap Diedit & Dijalankan',
      desc: 'Diagram BPMN 2.0 tersaji seketika di kanvas interaktif. Sesuaikan komponen, simulasikan alur, dan unduh XML atau gambarnya.',
    },
  ];

  return (
    <section id="how-it-works" className="py-20 md:py-28 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto">
          <span className="text-xs font-bold uppercase tracking-wider text-neutral-900">
            Alur Sederhana
          </span>
          <h2 className="mt-3 text-3xl sm:text-4xl font-bold tracking-tight text-neutral-950">
            3 Langkah Mudah Dari SOP ke BPMN 2.0
          </h2>
          <p className="mt-4 text-base sm:text-lg text-neutral-600">
            Hemat waktu hingga 90% dibanding merancang diagram dari kanvas kosong.
          </p>
        </div>

        <div className="mt-16 grid grid-cols-1 md:grid-cols-3 gap-8 relative">
          {steps.map((step, idx) => {
            const Icon = step.icon;
            return (
              <div
                key={idx}
                className="relative flex flex-col p-8 rounded-2xl border border-neutral-200 bg-white shadow-xs hover:shadow-md transition-all duration-200"
              >
                <div className="flex items-center justify-between mb-6">
                  <div className="w-12 h-12 rounded-xl bg-neutral-100 text-neutral-900 flex items-center justify-center border border-neutral-200">
                    <Icon className="w-6 h-6" />
                  </div>
                  <span className="text-3xl font-black text-neutral-200 font-mono">
                    {step.num}
                  </span>
                </div>

                <h3 className="text-xl font-bold text-neutral-950 mb-3">
                  {step.title}
                </h3>
                <p className="text-sm text-neutral-600 leading-relaxed">
                  {step.desc}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
