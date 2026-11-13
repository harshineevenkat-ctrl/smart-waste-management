import React from 'react';
import { Loader2, Recycle } from 'lucide-react';

export default function Loading() {
  return (
    <div className="min-h-[50vh] flex flex-col items-center justify-center p-6 text-center antialiased">
      <div className="relative mb-4">
        <div className="w-12 h-12 rounded-full border-2 border-[#E7F0E8] flex items-center justify-center bg-white shadow-xs">
          <Recycle className="w-6 h-6 text-[#3F6B4F] animate-spin" />
        </div>
        <Loader2 className="w-12 h-12 text-[#3F6B4F] animate-spin absolute inset-0 opacity-30" />
      </div>
      <p className="text-sm font-semibold text-[#1F2933]">
        Loading Smart Waste Management Telemetry...
      </p>
      <p className="text-xs text-[#667085] mt-1">Synchronizing bins and sensors</p>
    </div>
  );
}
