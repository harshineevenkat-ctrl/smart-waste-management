'use client';

import React from 'react';
import { Info, Sparkles } from 'lucide-react';
import { isDemoMode } from '@/lib/auth';

export default function DemoBanner() {
  const demo = isDemoMode();
  if (!demo) return null;

  return (
    <aside
      aria-label="Demo notice"
      className="bg-[#FFF6E5] border-b border-[#FDE3B5] px-4 py-1.5 text-xs text-[#C98922]"
    >
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Sparkles className="w-3.5 h-3.5 text-[#C98922] shrink-0" />
          <span>
            <strong className="font-semibold uppercase tracking-wider text-[10px] bg-[#FDE3B5] px-1.5 py-0.5 rounded text-[#8F5F11] mr-1.5">
              Prototype Mode
            </strong>
            Simulated sensor telemetry &amp; dual-bin actuator controls active for evaluation.
          </span>
        </div>
        <div className="hidden sm:flex items-center gap-1.5 text-[11px] text-[#8F5F11] font-medium">
          <Info className="w-3 h-3" />
          <span>Smart Waste IoT &amp; AI System</span>
        </div>
      </div>
    </aside>
  );
}
