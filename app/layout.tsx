import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'SOP2Flow - AI-Powered SOP to BPMN 2.0 Visualizer',
  description: 'Transformasi Standar Operasional Prosedur (SOP) naratif menjadi diagram visual BPMN 2.0 secara instan dengan agen AI.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="id" className="h-full">
      <body className="h-full bg-white text-gray-900 antialiased overflow-hidden">
        {children}
      </body>
    </html>
  );
}
