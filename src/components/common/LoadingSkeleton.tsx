import React from 'react';
import { cn } from '@/lib/utils';

export function LoadingSkeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        'animate-pulse bg-[#E4E7EC] rounded-lg',
        className
      )}
    />
  );
}

export function DashboardLoadingSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="h-10 bg-[#E4E7EC] rounded-xl w-1/3" />
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[...Array(6)].map((_, i) => (
          <div key={i} className="h-24 bg-white rounded-xl border border-[#E4E7EC] p-4" />
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="h-72 bg-white rounded-xl border border-[#E4E7EC]" />
        <div className="h-72 bg-white rounded-xl border border-[#E4E7EC]" />
      </div>
    </div>
  );
}
