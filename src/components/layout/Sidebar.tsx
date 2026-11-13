'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Recycle,
  LayoutDashboard,
  Camera,
  History,
  Trash2,
  Bell,
  Truck,
  BarChart3,
  Settings,
  MapPin,
  Sliders,
  LogOut,
  X,
  Sparkles,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Profile, UserRole } from '@/types';
import { createClient, isSupabaseConfigured, isDemoMode } from '@/lib/supabase/client';
import { clearDemoSession } from '@/lib/auth';

interface SidebarProps {
  role: UserRole;
  user?: Profile | null;
  isOpen: boolean;
  onClose: () => void;
}

export function Sidebar({ role, user, isOpen, onClose }: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const isDemo = isDemoMode();

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      if (isSupabaseConfigured()) {
        const supabase = createClient();
        await supabase.auth.signOut();
      }
      clearDemoSession();
      router.push('/login');
      router.refresh();
    } catch {
      router.push('/login');
    } finally {
      setIsLoggingOut(false);
    }
  };

  // Grouped Navigation Structure
  const corporationGroups = [
    {
      title: 'Overview',
      items: [
        { href: '/corporation', label: 'Overview', icon: LayoutDashboard },
      ],
    },
    {
      title: 'Monitoring',
      items: [
        { href: '/corporation/bins', label: 'Smart Bins', icon: Trash2 },
        { href: '/corporation/map', label: 'Fleet Map & Routing', icon: MapPin },
        { href: '/corporation/alerts', label: 'Alerts', icon: Bell },
      ],
    },
    {
      title: 'Operations',
      items: [
        { href: '/corporation/collections', label: 'Collection Tasks', icon: Truck },
        { href: '/corporation/model-feedback', label: 'Model Feedback', icon: Sparkles },
        { href: '/corporation/analytics', label: 'Analytics', icon: BarChart3 },
      ],
    },
    {
      title: 'System',
      items: [
        { href: '/corporation/calibration', label: 'Calibration', icon: Sliders },
        { href: '/corporation/settings', label: 'Settings', icon: Settings },
      ],
    },
  ];

  const householdGroups = [
    {
      title: 'Overview',
      items: [
        { href: '/household', label: 'Overview', icon: LayoutDashboard },
      ],
    },
    {
      title: 'Intake & History',
      items: [
        { href: '/household/live', label: 'Live Sorting', icon: Camera },
        { href: '/household/history', label: 'Disposal History', icon: History },
      ],
    },
  ];

  const groups = role === 'corporation' ? corporationGroups : householdGroups;

  const initials = user?.full_name
    ? user.full_name
      .split(' ')
      .map((n) => n[0])
      .join('')
      .slice(0, 2)
      .toUpperCase()
    : role === 'corporation'
      ? 'MO'
      : 'RU';

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-[#102C20]/40 backdrop-blur-xs lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      {/* Sidebar container */}
      <aside
        className={cn(
          'fixed top-0 bottom-0 left-0 z-50 w-[268px] bg-[#F4F8F5] text-[#1C2B22] flex flex-col border-r border-[#DCE7DE] transition-transform duration-300 ease-in-out lg:translate-x-0 shadow-xs',
          isOpen ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        {/* Brand Header */}
        <div className="h-18 px-5 flex items-center justify-between border-b border-[#DCE7DE] bg-white/70 backdrop-blur-xs">
          <Link href="/" className="flex items-center gap-3 group">
            <div className="w-9 h-9 rounded-xl bg-[#E5F1E7] text-[#2F6B4F] flex items-center justify-center border border-[#8FC49A]/50 group-hover:bg-[#173D2B] group-hover:text-white transition-all duration-200 shrink-0 shadow-2xs">
              <Recycle className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <span className="font-semibold text-xs text-[#173D2B] tracking-tight leading-tight block">
                AI-Based Agentic
              </span>
              <span className="text-[11px] text-[#2F6B4F] font-semibold leading-none block mt-0.5">
                Smart Waste System
              </span>
              <span className="text-[9px] text-[#68766D] font-medium tracking-wide uppercase block mt-0.5 truncate" title="Identify. Verify. Learn. Segregate.">
                Identify &bull; Verify &bull; Learn
              </span>
            </div>
          </Link>

          {/* Mobile close button */}
          <button
            type="button"
            onClick={onClose}
            className="lg:hidden p-1.5 rounded-lg text-[#68766D] hover:text-[#1C2B22] hover:bg-[#E5F1E7]"
            aria-label="Close menu"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Groups */}
        <nav className="flex-1 px-3.5 py-4 space-y-5 overflow-y-auto">
          {groups.map((group) => (
            <div key={group.title} className="space-y-1">
              <h3 className="px-3 text-[10px] font-bold text-[#8F9E94] uppercase tracking-wider">
                {group.title}
              </h3>
              <div className="space-y-0.5 pt-1">
                {group.items.map((item) => {
                  const isActive =
                    pathname === item.href ||
                    (item.href !== '/household' &&
                      item.href !== '/corporation' &&
                      pathname.startsWith(item.href));
                  const Icon = item.icon;

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={onClose}
                      className={cn(
                        'flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium transition-all duration-200',
                        isActive
                          ? 'bg-[#E5F1E7] text-[#173D2B] font-semibold border border-[#8FC49A]/50 shadow-2xs'
                          : 'text-[#68766D] hover:bg-[#E5F1E7]/50 hover:text-[#1C2B22]'
                      )}
                    >
                      <Icon
                        className={cn(
                          'w-4 h-4 shrink-0 transition-colors',
                          isActive ? 'text-[#2F6B4F]' : 'text-[#8F9E94]'
                        )}
                      />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Bottom Area: Mode Badge, User Profile & Logout */}
        <div className="p-3.5 border-t border-[#DCE7DE] bg-white/80 space-y-3">
          {/* Mode Badge */}
          <div className="flex items-center justify-between text-xs">
            <span className="text-[11px] font-medium text-[#68766D]">System Mode</span>
            <span
              className={cn(
                'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-semibold tracking-wide border',
                isDemo
                  ? 'bg-[#E8F2F6] text-[#3C6E82] border-[#D0E0E8]'
                  : 'bg-[#E5F1E7] text-[#2F6B4F] border-[#8FC49A]/40'
              )}
            >
              <Sparkles className="w-2.5 h-2.5" />
              <span>{isDemo ? 'Mock Telemetry' : 'Live Serial (9600)'}</span>
            </span>
          </div>

          {/* User profile row */}
          <div className="flex items-center justify-between gap-2 pt-1">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-full bg-[#E5F1E7] text-[#173D2B] font-bold text-xs flex items-center justify-center border border-[#8FC49A]/50 shrink-0 shadow-2xs">
                {initials}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#1C2B22] truncate">
                  {user?.full_name || (role === 'corporation' ? 'Municipal Officer' : 'Resident')}
                </p>
                <div className="flex items-center gap-1 mt-0.5">
                  <span className="inline-block px-1.5 py-0.2 rounded text-[10px] font-medium bg-[#F0F5F1] text-[#68766D] capitalize border border-[#DCE7DE]">
                    {role}
                  </span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              disabled={isLoggingOut}
              className="p-1.5 rounded-lg text-[#68766D] hover:text-[#C34A4A] hover:bg-[#FDEEEE] transition-colors shrink-0"
              title="Sign Out"
              aria-label="Sign Out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
