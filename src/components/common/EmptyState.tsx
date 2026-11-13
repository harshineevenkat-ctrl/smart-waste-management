import React from 'react';
import { LucideIcon, Inbox } from 'lucide-react';
import { cn } from '@/lib/utils';

interface EmptyStateProps {
  icon?: LucideIcon;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}

export function EmptyState({
  icon: Icon = Inbox,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        'p-8 rounded-xl border border-dashed border-[#E4E7EC] bg-[#F7F8F6] text-center flex flex-col items-center justify-center',
        className
      )}
    >
      <div className="w-10 h-10 rounded-full bg-[#E7F0E8] text-[#3F6B4F] flex items-center justify-center mb-3">
        <Icon className="w-5 h-5 text-[#3F6B4F]" />
      </div>
      <h4 className="text-sm font-semibold text-[#1F2933] mb-1">{title}</h4>
      {description && (
        <p className="text-xs text-[#667085] max-w-sm mb-4 leading-relaxed">
          {description}
        </p>
      )}
      {action && <div>{action}</div>}
    </div>
  );
}
