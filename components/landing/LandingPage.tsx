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

export const LandingPage: React.FC = () => {
  useEffect(() => {
    // Memastikan tampilan khusus landing page selalu tema putih bersih
    document.documentElement.classList.remove('dark');
  }, []);

  return (
    <div className="relative min-h-screen bg-white text-neutral-900 flex flex-col selection:bg-neutral-950 selection:text-white overflow-x-clip font-sans antialiased">
      {/* 1. Detail Flow Garis Hitam Lengkung Tebal & Animasi Maskot Meluncur Saat Scroll */}
      <CurvedFlowRibbon pngSrc="/image/person-flow.png" />

      {/* 2. Top Header / Navbar */}
      <Navbar />

      {/* 3. Main Content Sections (Aligned 99% with Figma Design) */}
      <main className="flex-1 relative z-10">
        {/* Section A: Hero + 4-Tab Interactive Demo Container */}
        <HeroSection />

        {/* Section B: 3 Alternating Feature Rows */}
        <AlternatingFeatures />

        {/* Section C: Kenal Tim Flowles (6 Member Cards) */}
        <TeamSection />

        {/* Section D: Cepat Dimodelkan. Tetap dalam Kendali (Workspace & Line Art) */}
        <WorkspaceDeepDive />

        {/* Section E: Pertanyaan Umum (FAQ Accordion) */}
        <FaqSection />

        {/* Section F: Bawa SOP Anda ke Model BPMN (Pre-footer CTA) */}
        <CtaSection />
      </main>

      {/* 4. Footer Solid Black */}
      <Footer />
    </div>
  );
};
