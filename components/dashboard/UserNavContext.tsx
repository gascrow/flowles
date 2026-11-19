'use client';

import React, { createContext, useContext, useState } from 'react';

interface UserNavContextType {
  isMobileSidebarOpen: boolean;
  toggleMobileSidebar: () => void;
  closeMobileSidebar: () => void;
  openMobileSidebar: () => void;
}

const UserNavContext = createContext<UserNavContextType | undefined>(undefined);

export const UserNavProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  const toggleMobileSidebar = () => setIsMobileSidebarOpen((prev) => !prev);
  const closeMobileSidebar = () => setIsMobileSidebarOpen(false);
  const openMobileSidebar = () => setIsMobileSidebarOpen(true);

  return (
    <UserNavContext.Provider
      value={{
        isMobileSidebarOpen,
        toggleMobileSidebar,
        closeMobileSidebar,
        openMobileSidebar,
      }}
    >
      {children}
    </UserNavContext.Provider>
  );
};

export const useUserNav = (): UserNavContextType => {
  const context = useContext(UserNavContext);
  if (!context) {
    throw new Error('useUserNav must be used within a UserNavProvider');
  }
  return context;
};
