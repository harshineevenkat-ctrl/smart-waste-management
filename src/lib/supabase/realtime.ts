import { createClient, isSupabaseConfigured } from './client';
import { RealtimeChannel } from '@supabase/supabase-js';

export type TableName =
  | 'bins'
  | 'sensor_readings'
  | 'alerts'
  | 'collection_tasks'
  | 'system_events'
  | 'bin_calibrations'
  | 'hardware_commands';

export interface SubscriptionOptions {
  table: TableName;
  event?: 'INSERT' | 'UPDATE' | 'DELETE' | '*';
  filter?: string;
  onPayload: (payload: Record<string, unknown>) => void;
  fallbackPollingIntervalMs?: number;
  onFallbackPoll?: () => void;
}

/**
 * Manages Supabase Realtime Postgres change stream subscriptions with
 * automatic cleanup and controlled fallback polling when Supabase is unconfigured or offline.
 */
export function subscribeToTableChanges(options: SubscriptionOptions): () => void {
  const {
    table,
    event = '*',
    filter,
    onPayload,
    fallbackPollingIntervalMs = 8000,
    onFallbackPoll,
  } = options;

  let channel: RealtimeChannel | null = null;
  let pollingInterval: NodeJS.Timeout | null = null;
  let isUnmounted = false;

  if (isSupabaseConfigured()) {
    try {
      const supabase = createClient();
      const channelName = `realtime-${table}-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;

      channel = supabase
        .channel(channelName)
        .on(
          'postgres_changes',
          {
            event: event as 'INSERT' | 'UPDATE' | 'DELETE' | '*',
            schema: 'public',
            table,
            filter: filter || undefined,
          },
          (payload) => {
            if (!isUnmounted) {
              onPayload(payload);
            }
          }
        )
        .subscribe((status) => {
          if (status === 'SUBSCRIBED') {
            // Realtime successfully active
          } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
            // Start fallback polling if channel failed
            if (!pollingInterval && onFallbackPoll && !isUnmounted) {
              pollingInterval = setInterval(onFallbackPoll, fallbackPollingIntervalMs);
            }
          }
        });
    } catch {
      // Fallback to polling
    }
  }

  // If Supabase not configured or in demo mode, use controlled fallback polling
  if (!isSupabaseConfigured() && onFallbackPoll) {
    pollingInterval = setInterval(onFallbackPoll, fallbackPollingIntervalMs);
  }

  // Return cleanup function to guarantee no duplicate channels or polling leaks
  return () => {
    isUnmounted = true;
    if (channel) {
      const supabase = createClient();
      supabase.removeChannel(channel).catch(() => {});
      channel = null;
    }
    if (pollingInterval) {
      clearInterval(pollingInterval);
      pollingInterval = null;
    }
  };
}
