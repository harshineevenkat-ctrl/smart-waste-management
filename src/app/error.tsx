'use client';

import React, { useEffect } from 'react';
import { AlertTriangle, RefreshCw, Home } from 'lucide-react';
import Link from 'next/link';

export default function ErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Unhandled Application Error:', error);
  }, [error]);

  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center p-6 text-center max-w-md mx-auto">
      <div className="w-12 h-12 rounded-2xl bg-[#FDECEC] border border-[#F9CDCD] flex items-center justify-center text-[#C94B4B] mb-4">
        <AlertTriangle className="w-6 h-6" />
      </div>
      <h2 className="text-xl font-semibold text-[#1F2933] mb-2 tracking-tight">
        Something Went Wrong
      </h2>
      <p className="text-xs text-[#667085] mb-6 leading-relaxed">
        An unexpected error occurred while communicating with the waste management services.
        {error.message && (
          <span className="block mt-2 font-mono text-[11px] bg-white border border-[#E4E7EC] p-2.5 rounded-lg text-[#1F2933]">
            {error.message}
          </span>
        )}
      </p>

      <div className="flex items-center gap-3">
        <button
          onClick={() => reset()}
          type="button"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#3F6B4F] hover:bg-[#31563E] text-white text-xs font-medium transition-colors shadow-xs"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Try Again</span>
        </button>
        <Link
          href="/"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#E4E7EC] bg-white text-[#1F2933] text-xs font-medium hover:bg-[#EDF2EC] hover:border-[#CDE0D0] transition-colors"
        >
          <Home className="w-3.5 h-3.5" />
          <span>Return Home</span>
        </Link>
      </div>
    </div>
  );
}
