import React from 'react';
import { BinStatus, AlertSeverity, CollectionStatus } from '@/types';
import { cn } from '@/lib/utils';
import { Cpu } from 'lucide-react';

export function StatusBadge({
  status,
  className,
}: {
  status: BinStatus;
  className?: string;
}) {
  const styles: Record<BinStatus, { badge: string; dot: string; label: string }> = {
    normal: {
      badge: 'bg-[#E5F1E7] text-[#2F6B4F] border-[#8FC49A]/50',
      dot: 'bg-[#2F6B4F]',
      label: 'Normal',
    },
    warning: {
      badge: 'bg-[#FEF6E9] text-[#C28424] border-[#F6DEB5]',
      dot: 'bg-[#C28424]',
      label: 'Warning',
    },
    full: {
      badge: 'bg-[#FDEEEE] text-[#C34A4A] border-[#F6C6C6]',
      dot: 'bg-[#C34A4A]',
      label: 'Full',
    },
    offline: {
      badge: 'bg-[#EFF3F0] text-[#6F7D75] border-[#DCE7DE]',
      dot: 'bg-[#6F7D75]',
      label: 'Offline',
    },
  };

  const item = styles[status] || styles.offline;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border transition-colors',
        item.badge,
        className
      )}
    >
      <span className={cn('w-1.5 h-1.5 rounded-full shrink-0', item.dot)} />
      <span>{item.label}</span>
    </span>
  );
}

export function BinStatusPill({
  status,
  className,
}: {
  status: BinStatus;
  className?: string;
}) {
  return <StatusBadge status={status} className={className} />;
}

export function SeverityBadge({
  severity,
  className,
}: {
  severity: AlertSeverity;
  className?: string;
}) {
  const styles: Record<AlertSeverity, string> = {
    low: 'bg-[#E8F2F6] text-[#3C6E82] border-[#BFD5DE]',
    medium: 'bg-[#FEF6E9] text-[#C28424] border-[#F6DEB5]',
    high: 'bg-[#FDEEEE] text-[#C34A4A] border-[#F6C6C6]',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold border uppercase tracking-wider',
        styles[severity],
        className
      )}
    >
      {severity}
    </span>
  );
}

export function CollectionStatusBadge({
  status,
  className,
}: {
  status: CollectionStatus;
  className?: string;
}) {
  const styles: Record<CollectionStatus, string> = {
    pending: 'bg-[#FEF6E9] text-[#C28424] border-[#F6DEB5]',
    assigned: 'bg-[#E8F2F6] text-[#3C6E82] border-[#BFD5DE]',
    collected: 'bg-[#E5F1E7] text-[#2F6B4F] border-[#8FC49A]/50',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-semibold border capitalize',
        styles[status],
        className
      )}
    >
      {status}
    </span>
  );
}

export function WasteTypeBadge({
  type,
  className,
}: {
  type: 'organic' | 'recyclable';
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold uppercase tracking-wider border',
        type === 'organic'
          ? 'bg-[#E5F1E7] text-[#2F6B4F] border-[#8FC49A]/50'
          : 'bg-[#E8F2F6] text-[#3C6E82] border-[#BFD5DE]',
        className
      )}
    >
      {type}
    </span>
  );
}

export function ModeBadge({
  mode,
  className,
}: {
  mode: 'mock' | 'serial' | 'real';
  className?: string;
}) {
  const isMock = mode === 'mock';
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border',
        isMock
          ? 'bg-[#E8F2F6] text-[#3C6E82] border-[#BFD5DE]'
          : 'bg-[#E5F1E7] text-[#2F6B4F] border-[#8FC49A]/50',
        className
      )}
    >
      <span>{isMock ? 'Mock / Simulation' : 'Serial Hardware (9600)'}</span>
    </span>
  );
}

export function HardwareStatusBadge({
  isConnected,
  isMock,
  onClick,
  className,
}: {
  isConnected: boolean;
  isMock: boolean;
  onClick?: () => void;
  className?: string;
}) {
  const Component = onClick ? 'button' : 'div';
  let label = 'Arduino Offline';
  let style = 'bg-[#FDEEEE] text-[#C34A4A] border-[#F6C6C6]';
  let dot = 'bg-[#C34A4A]';

  if (isMock) {
    label = isConnected ? 'Mock Hardware' : 'Mock Offline';
    style = 'bg-[#E8F2F6] text-[#3C6E82] border-[#BFD5DE]';
    dot = isConnected ? 'bg-[#3C6E82]' : 'bg-[#6F7D75]';
  } else if (isConnected) {
    label = 'Arduino Connected';
    style = 'bg-[#E5F1E7] text-[#2F6B4F] border-[#8FC49A]/50';
    dot = 'bg-[#2F6B4F]';
  }

  return (
    <Component
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={cn(
        'inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border transition-all shadow-2xs',
        onClick && 'cursor-pointer hover:opacity-90 active:scale-95',
        style,
        className
      )}
      title="Hardware status"
    >
      <Cpu className="w-3.5 h-3.5" />
      <span className={cn('w-1.5 h-1.5 rounded-full', dot)} />
      <span>{label}</span>
    </Component>
  );
}
