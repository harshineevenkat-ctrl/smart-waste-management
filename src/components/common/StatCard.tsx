import React from 'react';
import { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

interface StatCardProps {
  label: string;
  value: string | number;
  description?: string;
  icon?: LucideIcon;
  iconColor?: string; // e.g. text-[#2F6B4F]
  iconBg?: string; // e.g. bg-[#E5F1E7]
  statusIndicator?: 'normal' | 'warning' | 'full' | 'offline' | 'neutral';
  className?: string;
}

export function StatCard({
  label,
  value,
  description,
  icon: Icon,
  iconColor = 'text-[#2F6B4F]',
  iconBg = 'bg-[#E5F1E7]',
  statusIndicator,
  className,
}: StatCardProps) {
  const indicatorDots = {
    normal: 'bg-[#2F6B4F]',
    warning: 'bg-[#C28424]',
    full: 'bg-[#C34A4A]',
    offline: 'bg-[#6F7D75]',
    neutral: 'bg-[#8F9E94]',
  };

  return (
    <div
      className={cn(
        'bg-white rounded-2xl border border-[#DCE7DE] p-5 shadow-2xs card-premium flex flex-col justify-between',
        className
      )}
    >
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2 min-w-0">
          {statusIndicator && (
            <span
              className={cn('w-2 h-2 rounded-full shrink-0', indicatorDots[statusIndicator])}
            />
          )}
          <span className="text-xs font-semibold text-[#68766D] truncate">
            {label}
          </span>
        </div>
        {Icon && (
          <div
            className={cn(
              'w-8 h-8 rounded-xl flex items-center justify-center shrink-0 border border-transparent shadow-2xs',
              iconBg,
              iconColor
            )}
          >
            <Icon className="w-4 h-4" />
          </div>
        )}
      </div>

      <div>
        <div className="text-2xl sm:text-[30px] font-bold font-mono text-[#173D2B] tracking-tight leading-tight">
          {value}
        </div>
        {description && (
          <p className="text-xs text-[#8F9E94] mt-1.5 leading-normal">
            {description}
          </p>
        )}
      </div>
    </div>
  );
}
