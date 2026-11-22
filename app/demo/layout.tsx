'use client';

import React from 'react';
import { UserSidebar } from '@/components/dashboard/UserSidebar';
import { UserNavProvider } from '@/components/dashboard/UserNavContext';
import { WorkspaceProvider } from '@/components/dashboard/WorkspaceContext';
import { FileActionsProvider } from '@/components/dashboard/FileActions';
import { SettingsModal } from '@/components/dashboard/SettingsModal';
import { ToastProvider } from '@/components/ui/Toast';

export default function DemoLayout({ children }: { children: React.ReactNode }) {
  return (
    <ToastProvider>
      <WorkspaceProvider isDemo={true}>
        <FileActionsProvider>
          <UserNavProvider>
            <div className="flex h-screen w-full overflow-hidden bg-white dark:bg-neutral-950 transition-colors">
              <UserSidebar />
              <div className="flex-1 flex flex-col h-full min-w-0 overflow-hidden bg-[#fafbfc] dark:bg-neutral-950">
                {children}
              </div>
            </div>
            <SettingsModal />
          </UserNavProvider>
        </FileActionsProvider>
      </WorkspaceProvider>
    </ToastProvider>
  );
}
