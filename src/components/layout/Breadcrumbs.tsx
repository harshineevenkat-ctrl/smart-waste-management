'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronRight, Home } from 'lucide-react';

export function Breadcrumbs() {
  const pathname = usePathname();
  const segments = pathname.split('/').filter(Boolean);

  if (segments.length === 0) return null;

  return (
    <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-[#667085] mb-5">
      <Link
        href={segments[0] === 'corporation' ? '/corporation' : '/household'}
        className="flex items-center gap-1 text-[#667085] hover:text-[#3F6B4F] transition-colors"
      >
        <Home className="w-3.5 h-3.5 text-[#98A2B3]" />
        <span className="capitalize">{segments[0]}</span>
      </Link>

      {segments.slice(1).map((segment, idx) => {
        const path = `/${segments.slice(0, idx + 2).join('/')}`;
        const isLast = idx === segments.length - 2;

        return (
          <React.Fragment key={path}>
            <ChevronRight className="w-3 h-3 text-[#98A2B3]" />
            {isLast ? (
              <span className="font-semibold text-[#1F2933] capitalize">
                {segment.replace(/-/g, ' ')}
              </span>
            ) : (
              <Link
                href={path}
                className="text-[#667085] hover:text-[#3F6B4F] transition-colors capitalize"
              >
                {segment.replace(/-/g, ' ')}
              </Link>
            )}
          </React.Fragment>
        );
      })}
    </nav>
  );
}
