import React from 'react';
import Link from 'next/link';
import { Trash2, Home, ArrowLeft } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="min-h-screen bg-[#F7F8F6] text-[#1F2933] flex flex-col items-center justify-center p-6 text-center antialiased">
      <div className="w-14 h-14 rounded-2xl bg-white border border-[#E4E7EC] flex items-center justify-center text-[#7A8594] mb-4 shadow-xs">
        <Trash2 className="w-7 h-7" />
      </div>
      <span className="text-xs font-mono font-semibold uppercase tracking-wider text-[#3F6B4F] bg-[#E7F0E8] border border-[#CDE0D0] px-2.5 py-1 rounded-full mb-3">
        404 Not Found
      </span>
      <h1 className="text-2xl sm:text-3xl font-semibold text-[#1F2933] mb-2 tracking-tight">
        Page or Resource Not Located
      </h1>
      <p className="text-xs sm:text-sm text-[#667085] max-w-md mb-6 leading-relaxed">
        The requested waste management route or bin telemetry page does not exist or has been relocated.
      </p>

      <div className="flex items-center gap-3">
        <Link
          href="/"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#3F6B4F] hover:bg-[#31563E] text-white text-xs font-medium transition-colors shadow-xs"
        >
          <Home className="w-3.5 h-3.5" />
          <span>Go to Landing Page</span>
        </Link>
        <Link
          href="/login"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#E4E7EC] bg-white text-[#1F2933] text-xs font-medium hover:bg-[#EDF2EC] hover:border-[#CDE0D0] transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Access Login</span>
        </Link>
      </div>
    </div>
  );
}
