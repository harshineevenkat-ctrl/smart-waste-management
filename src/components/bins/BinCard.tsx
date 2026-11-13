import React from 'react';
import Link from 'next/link';
import { MapPin, ArrowRight, Clock } from 'lucide-react';
import { Bin } from '@/types';
import { FillLevelBar } from '../common/FillLevelBar';
import { StatusBadge, WasteTypeBadge } from '../common/StatusBadge';
import { formatDateTime } from '@/lib/utils';
import { cn } from '@/lib/utils';

interface BinCardProps {
  bin: Bin;
  distanceCm?: number;
  showDetailLink?: boolean;
  className?: string;
}

export function BinCard({ bin, distanceCm, showDetailLink = true, className }: BinCardProps) {
  const isFull = bin.status === 'full';

  return (
    <div
      className={cn(
        'bg-white rounded-2xl border p-5.5 shadow-2xs card-premium flex flex-col justify-between',
        isFull ? 'border-[#F6C6C6] bg-[#FFFBFB]' : 'border-[#DCE7DE] hover:border-[#8FC49A]',
        className
      )}
    >
      <div>
        {/* Header: Name, code, and badges */}
        <div className="flex items-start justify-between gap-3 mb-3.5">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded-md bg-[#F0F5F1] text-[#173D2B] border border-[#DCE7DE]">
                {bin.bin_code}
              </span>
              <WasteTypeBadge type={bin.waste_type} />
            </div>
            <h3 className="font-semibold text-[#173D2B] mt-2 text-base tracking-tight">
              {bin.bin_name}
            </h3>
          </div>
          <StatusBadge status={bin.status} />
        </div>

        {/* Location */}
        <div className="flex items-center gap-1.5 text-xs text-[#68766D] mb-4">
          <MapPin className="w-3.5 h-3.5 text-[#8F9E94] shrink-0" />
          <span className="truncate">{bin.location_name}</span>
          {bin.latitude && bin.longitude && (
            <span className="text-[#8F9E94] text-[11px] font-mono shrink-0">
              ({bin.latitude.toFixed(3)}, {bin.longitude.toFixed(3)})
            </span>
          )}
        </div>

        {/* Horizontal Fill Level Progress Bar */}
        <div className="py-2">
          <FillLevelBar
            fillPercentage={bin.fill_level}
            status={bin.status}
            distanceCm={distanceCm}
            label="Fill Capacity"
          />
        </div>
      </div>

      {/* Footer info & link */}
      <div className="pt-3.5 mt-3 border-t border-[#DCE7DE] flex items-center justify-between text-xs text-[#8F9E94]">
        <div className="flex items-center gap-1.5">
          <Clock className="w-3.5 h-3.5" />
          <span>{formatDateTime(bin.last_updated)}</span>
        </div>

        {showDetailLink && (
          <Link
            href={`/corporation/bins/${bin.id}`}
            className="inline-flex items-center gap-1 font-semibold text-[#2F6B4F] hover:text-[#173D2B] transition-colors"
          >
            <span>View Details</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        )}
      </div>
    </div>
  );
}
