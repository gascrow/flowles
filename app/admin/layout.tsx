'use client';

import React from 'react';
import { AdminSidebar } from '@/components/admin/AdminSidebar';
import { AdminNavProvider } from '@/components/admin/AdminNavContext';

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AdminNavProvider>
      <div className="flex h-screen w-full overflow-hidden bg-white dark:bg-neutral-950 transition-colors">
        {/* Permanent fixed-width Admin Sidebar */}
        <AdminSidebar />

        {/* Main Content Area */}
        <div className="flex-1 flex flex-col h-full min-w-0 overflow-hidden bg-[#fafbfc] dark:bg-neutral-950">
          {children}
        </div>
      </div>
    </AdminNavProvider>
  );
}
