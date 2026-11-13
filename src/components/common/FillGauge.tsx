import React from 'react';
import { cn } from '@/lib/utils';
import { FillLevelBar } from './FillLevelBar';
import { BinStatus } from '@/types';

interface FillGaugeProps {
  fillPercentage: number;
  label?: string;
  size?: 'sm' | 'md' | 'lg';
  showBar?: boolean;
  status?: BinStatus;
  distanceCm?: number | null;
  className?: string;
}

export function FillGauge({
  fillPercentage,
  label,
  size = 'md',
  showBar = true,
  status,
  distanceCm,
  className,
}: FillGaugeProps) {
  const percentage = Math.max(0, Math.min(100, Math.round(fillPercentage)));

  if (size === 'lg') {
    // Large Gauge for Bin Detail Page
    const isOffline = status === 'offline';
    let strokeColor = '#2F6B4F'; // Normal
    if (isOffline) strokeColor = '#6F7D75';
    else if (percentage >= 80 || status === 'full') strokeColor = '#C34A4A';
    else if (percentage > 50 || status === 'warning') strokeColor = '#C28424';

    // SVG semi-circle gauge calculation
    const radius = 64;
    const circumference = Math.PI * radius;
    const strokeDashoffset = circumference - (circumference * percentage) / 100;

    return (
      <div className={cn('flex flex-col items-center justify-center p-4', className)}>
        <div className="relative w-44 h-28 flex items-center justify-center">
          <svg className="w-44 h-44 -rotate-180 transform" viewBox="0 0 160 160">
            {/* Background arc */}
            <circle
              cx="80"
              cy="80"
              r={radius}
              fill="transparent"
              stroke="#E8F0EA"
              strokeWidth="12"
              strokeDasharray={circumference}
              strokeDashoffset="0"
              strokeLinecap="round"
            />
            {/* Value arc */}
            {!isOffline && (
              <circle
                cx="80"
                cy="80"
                r={radius}
                fill="transparent"
                stroke={strokeColor}
                strokeWidth="12"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                strokeLinecap="round"
                className="transition-all duration-700 ease-out"
              />
            )}
          </svg>

          <div className="absolute top-10 flex flex-col items-center">
            <span className="text-3xl font-extrabold text-[#173D2B] font-mono">
              {isOffline ? '—' : `${percentage}%`}
            </span>
            <span className="text-xs font-semibold text-[#68766D] mt-0.5">
              {label || 'Capacity'}
            </span>
          </div>
        </div>

        {distanceCm !== null && distanceCm !== undefined && !isOffline && (
          <p className="text-xs text-[#8F9E94] mt-2 font-mono">
            Sensor Distance: {distanceCm.toFixed(1)} cm
          </p>
        )}
      </div>
    );
  }

  // Standard horizontal fill bar for cards and lists
  return (
    <FillLevelBar
      fillPercentage={fillPercentage}
      status={status}
      distanceCm={distanceCm}
      label={label}
      compact={size === 'sm'}
      showDistance={showBar}
      className={className}
    />
  );
}
