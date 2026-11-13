import React from 'react';
import { cn } from '@/lib/utils';
import { BinStatus } from '@/types';

interface FillLevelBarProps {
  fillPercentage: number;
  status?: BinStatus;
  distanceCm?: number | null;
  label?: string;
  showDistance?: boolean;
  compact?: boolean;
  className?: string;
}

export function FillLevelBar({
  fillPercentage,
  status,
  distanceCm,
  label,
  showDistance = true,
  compact = false,
  className,
}: FillLevelBarProps) {
  const percentage = Math.max(0, Math.min(100, Math.round(fillPercentage)));
  const isOffline = status === 'offline';

  // Determine fill color strictly based on thresholds
  let barColor = 'bg-[#2F6B4F]';
  let textColor = 'text-[#2F6B4F]';

  if (isOffline) {
    barColor = 'bg-[#6F7D75]';
    textColor = 'text-[#6F7D75]';
  } else if (percentage >= 80 || status === 'full') {
    barColor = 'bg-[#C34A4A]';
    textColor = 'text-[#C34A4A]';
  } else if (percentage > 50 || status === 'warning') {
    barColor = 'bg-[#C28424]';
    textColor = 'text-[#C28424]';
  }

  return (
    <div className={cn('w-full', className)}>
      <div className="flex items-center justify-between text-xs font-medium mb-1.5">
        <span className="text-[#68766D] font-medium">{label || 'Fill Level'}</span>
        <span className={cn('font-bold font-mono text-sm tracking-tight', textColor)}>
          {isOffline ? 'Offline' : `${percentage}%`}
        </span>
      </div>

      {/* Progress Track */}
      <div
        className={cn(
          'w-full bg-[#E8F0EA] rounded-full overflow-hidden p-0.5',
          compact ? 'h-2' : 'h-3',
          isOffline && 'border border-dashed border-[#8F9E94] bg-transparent'
        )}
      >
        {!isOffline && (
          <div
            className={cn('h-full rounded-full transition-all duration-700 ease-out shadow-2xs', barColor)}
            style={{ width: `${percentage}%` }}
          />
        )}
      </div>

      {/* Supporting Distance Text */}
      {showDistance && (
        <div className="mt-1.5 flex items-center justify-between text-[11px] text-[#8F9E94]">
          <span className="font-mono">
            {distanceCm !== null && distanceCm !== undefined && !isOffline
              ? `Distance: ${typeof distanceCm === 'number' ? distanceCm.toFixed(1) : distanceCm} cm`
              : 'Distance: —'}
          </span>
          <span className="capitalize font-medium">{isOffline ? 'Offline' : status || (percentage >= 80 ? 'Full' : percentage > 50 ? 'Warning' : 'Normal')}</span>
        </div>
      )}
    </div>
  );
}
