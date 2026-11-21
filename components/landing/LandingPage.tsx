'use client';

import React, { useEffect } from 'react';
import { Navbar } from './Navbar';
import { HeroSection } from './HeroSection';
import { AlternatingFeatures } from './AlternatingFeatures';
import { TeamSection } from './TeamSection';
import { WorkspaceDeepDive } from './WorkspaceDeepDive';
import { FaqSection } from './FaqSection';
import { CtaSection } from './CtaSection';
import { Footer } from './Footer';
import { CurvedFlowRibbon } from './CurvedFlowRibbon';
import { FadeInSection } from './FadeInSection';

export const LandingPage: React.FC = () => {
  useEffect(() => {
    // Memastikan tampilan khusus landing page selalu tema putih bersih
    document.documentElement.classList.remove('dark');
  }, []);

  return (
    <div className="relative min-h-screen bg-white text-neutral-900 flex flex-col selection:bg-neutral-950 selection:text-white overflow-x-clip w-full max-w-full font-sans antialiased">
      {/* 1. Detail Flow Garis Hitam Lengkung Tebal & Animasi Maskot Meluncur Saat Scroll */}
      <CurvedFlowRibbon pngSrc="/image/person-flow.png" />

      {/* 2. Top Header / Navbar (Sticky Tetap Berada di Atas Saat Scroll) */}
      <Navbar />

      {/* 3. Main Content Sections dengan Animasi Mulus saat Dimuat & Discroll */}
      <main className="flex-1 relative z-10">
        {/* Section A: Hero + 4-Tab Interactive Demo Container */}
        <FadeInSection delayMs={100}>
          <HeroSection />
        </FadeInSection>

        {/* Section B: 3 Alternating Feature Rows */}
        <FadeInSection delayMs={150}>
          <AlternatingFeatures />
        </FadeInSection>

        {/* Section C: Kenal Tim Flowles (6 Member Cards) */}
        <FadeInSection delayMs={150}>
          <TeamSection />
        </FadeInSection>

        {/* Section D: Cepat Dimodelkan. Tetap dalam Kendali (Workspace & Line Art) */}
        <FadeInSection delayMs={150}>
          <WorkspaceDeepDive />
        </FadeInSection>

        {/* Section E: Pertanyaan Umum (FAQ Accordion) */}
        <FadeInSection delayMs={150}>
          <FaqSection />
        </FadeInSection>

        {/* Section F: Bawa SOP Anda ke Model BPMN (Pre-footer CTA) */}
        <FadeInSection delayMs={150}>
          <CtaSection />
        </FadeInSection>
      </main>

      {/* 4. Footer Solid Black (Tanpa animasi fade-in sesuai permintaan) */}
      <Footer />
    </div>
  );
};
