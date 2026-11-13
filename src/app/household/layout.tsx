'use client';

import React from 'react';
import { DashboardShell } from '@/components/layout/DashboardShell';

export default function HouseholdLayout({ children }: { children: React.ReactNode }) {
  return <DashboardShell initialRole="household">{children}</DashboardShell>;
}
