'use client';

import React from 'react';
import { UserSidebar } from '@/components/dashboard/UserSidebar';
import { UserNavProvider } from '@/components/dashboard/UserNavContext';
import { WorkspaceProvider } from '@/components/dashboard/WorkspaceContext';

export default function UserDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <WorkspaceProvider>
      <UserNavProvider>
        <div className="flex h-screen w-full overflow-hidden bg-white dark:bg-neutral-950 transition-colors">
          {/* Permanent fixed-width User Sidebar */}
          <UserSidebar />

          {/* Main Dashboard Content Area */}
          <div className="flex-1 flex flex-col h-full min-w-0 overflow-hidden bg-[#fafbfc] dark:bg-neutral-950">
            {children}
          </div>
        </div>
      </UserNavProvider>
    </WorkspaceProvider>
  );
}
