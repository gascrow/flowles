import React from 'react';
import { 
  Cpu, 
  Workflow, 
  SplitSquareVertical, 
  PlayCircle, 
  Download, 
  Users, 
  FileCheck2, 
  Zap 
} from 'lucide-react';

export const FeaturesSection: React.FC = () => {
  const features = [
    {
      icon: Cpu,
      title: 'AI Parsing & Heuristic Extraction',
      description: 'Ekstraksi otomatis teks SOP berbahasa Indonesia menjadi skema terstruktur proses, task, sequence flow, dan gateway tanpa rumit.',
      tag: 'Kecerdasan Buatan',
    },
    {
      icon: Workflow,
      title: 'Standar Resmi BPMN 2.0 (OMG)',
      description: 'Diagram yang dihasilkan 100% kompatibel dengan standar BPMN 2.0 dunia. Dapat diimpor ke Camunda, Signavio, atau engine eksekusi lainnya.',
      tag: 'Industri Standar',
    },
    {
      icon: SplitSquareVertical,
      title: 'Split Workspace Dual-Mode',
      description: 'Bekerja secara sinergis antara teks dokumen SOP di satu sisi dan kanvas visual diagram di sisi lain dengan sinkronisasi real-time.',
      tag: 'Produktivitas',
    },
    {
      icon: PlayCircle,
      title: 'Simulasi Logika Alur Interaktif',
      description: 'Lakukan verifikasi proses sebelum diterbitkan. Uji setiap kemungkinan percabangan XOR/AND dan temukan potensi bottleneck seketika.',
      tag: 'Simulasi & Validasi',
    },
    {
      icon: Download,
      title: 'Ekspor Multi-Format Siap Pakai',
      description: 'Unduh diagram Anda dalam format standar XML (.bpmn), gambar vektor SVG jernih, maupun dokumen laporan PDF untuk kebutuhan audit.',
      tag: 'Fleksibilitas',
    },
    {
      icon: Users,
      title: 'Manajemen Kolaborasi & Peran',
      description: 'Kelola alur persetujuan SOP dengan kontrol akses berbasis peran (Admin, User, Reviewer) untuk memastikan tata kelola korporat yang rapi.',
      tag: 'Keamanan Tim',
    },
  ];

  return (
    <section id="features" className="py-20 md:py-28 bg-neutral-50/60 border-y border-neutral-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-neutral-200 text-neutral-700 text-xs font-semibold uppercase tracking-wider shadow-xs">
            <Zap className="w-3.5 h-3.5 text-neutral-900" />
            Fitur Utama
          </div>
          <h2 className="mt-4 text-3xl sm:text-4xl font-bold tracking-tight text-neutral-950">
            Solusi Lengkap Transformasi SOP Modern
          </h2>
          <p className="mt-4 text-base sm:text-lg text-neutral-600">
            Didesain khusus untuk Business Analyst, Tim Operasional, Quality Assurance, dan Tim Pengembang Proses Bisnis.
          </p>
        </div>

        <div className="mt-16 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {features.map((feat, idx) => {
            const Icon = feat.icon;
            return (
              <div
                key={idx}
                className="relative rounded-2xl border border-neutral-200 bg-white p-6 sm:p-7 shadow-xs hover:shadow-md transition-all duration-200 hover:-translate-y-1 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <div className="w-11 h-11 rounded-xl bg-neutral-100 text-neutral-900 flex items-center justify-center border border-neutral-200">
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-neutral-100 text-neutral-600 border border-neutral-200">
                      {feat.tag}
                    </span>
                  </div>

                  <h3 className="mt-5 text-lg font-bold text-neutral-950">
                    {feat.title}
                  </h3>
                  <p className="mt-2.5 text-sm text-neutral-600 leading-relaxed">
                    {feat.description}
                  </p>
                </div>

                <div className="mt-6 pt-4 border-t border-neutral-100 flex items-center gap-1.5 text-xs font-semibold text-neutral-800">
                  <FileCheck2 className="w-3.5 h-3.5 text-neutral-900" />
                  <span>Fitur Standar Flowles</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
