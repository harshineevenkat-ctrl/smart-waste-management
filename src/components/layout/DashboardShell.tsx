'use client';

import React, { useState, useEffect } from 'react';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';
import { Breadcrumbs } from './Breadcrumbs';
import DemoBanner from '../common/DemoBanner';
import { Profile, UserRole } from '@/types';
import { getCurrentUser } from '@/lib/auth';

interface DashboardShellProps {
  children: React.ReactNode;
  initialRole?: UserRole;
}

export function DashboardShell({ children, initialRole = 'household' }: DashboardShellProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [user, setUser] = useState<Profile | null>(null);

  useEffect(() => {
    let mounted = true;
    getCurrentUser().then((userData) => {
      if (mounted) {
        if (userData) {
          setUser(userData);
        } else {
          // Fallback display profile for demo render
          setUser({
            id: 'demo-fallback',
            full_name: initialRole === 'corporation' ? 'Municipal Officer' : 'Resident User',
            email: `${initialRole}@smartwaste.local`,
            role: initialRole,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          });
        }
      }
    });

    return () => {
      mounted = false;
    };
  }, [initialRole]);

  const activeRole = user?.role || initialRole;

  return (
    <div className="min-h-screen bg-[#F7F8F6] text-[#1F2933] flex flex-col font-sans antialiased">
      <DemoBanner />

      <div className="flex-1 flex">
        {/* Left Navigation Sidebar */}
        <Sidebar
          role={activeRole}
          user={user}
          isOpen={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
        />

        {/* Main Content Area */}
        <div className="flex-1 flex flex-col min-w-0 lg:pl-[264px]">
          <TopBar
            user={user}
            onOpenSidebar={() => setSidebarOpen(true)}
          />

          <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
            <Breadcrumbs />
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
