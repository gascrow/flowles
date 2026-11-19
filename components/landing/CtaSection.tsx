import React from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

export const CtaSection: React.FC = () => {
  return (
    <section className="py-24 sm:py-32 relative z-10 bg-white border-t border-neutral-100">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
        <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-neutral-950 leading-tight">
          Bawa SOP Anda ke Model BPMN.
        </h2>
        <p className="mt-4 text-base sm:text-lg text-neutral-600 max-w-xl mx-auto">
          Mulai buat diagram alur kerja pertama Anda sekarang tanpa biaya.
        </p>

        <div className="mt-8 flex justify-center">
          <Link
            href="/tours"
            className="inline-flex items-center gap-2 px-8 py-3.5 rounded-full bg-neutral-950 text-white text-base font-semibold hover:bg-neutral-800 transition-all shadow-lg hover:shadow-xl hover:-translate-y-0.5 active:translate-y-0"
          >
            <span>Coba</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </section>
  );
};
