'use client';

import React from 'react';
import { DashboardShell } from '@/components/layout/DashboardShell';

export default function CorporationLayout({ children }: { children: React.ReactNode }) {
  return <DashboardShell initialRole="corporation">{children}</DashboardShell>;
}
