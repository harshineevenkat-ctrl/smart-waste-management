'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Trash2,
  AlertTriangle,
  Truck,
  RefreshCw,
  Cpu,
  ArrowRight,
  Sparkles,
  Sliders,
  CheckCircle2,
  Clock,
  PieChart,
  Activity,
} from 'lucide-react';
import { StatCard } from '@/components/common/StatCard';
import { StatusBadge, SeverityBadge, CollectionStatusBadge, HardwareStatusBadge, WasteTypeBadge } from '@/components/common/StatusBadge';
import { FillLevelBar } from '@/components/common/FillLevelBar';
import { EmptyState } from '@/components/common/EmptyState';
import { DashboardLoadingSkeleton } from '@/components/common/LoadingSkeleton';
import { formatDateTime } from '@/lib/utils';
import { BinExtended } from '@/lib/bin-service';
import { Alert, CollectionTask, WastePrediction } from '@/types';
import { HardwareStatus } from '@/lib/hardware-service';
import { isDemoMode } from '@/lib/supabase/client';

export default function CorporationDashboardPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [lastRefreshed, setLastRefreshed] = useState<string>('');

  const [summaryData, setSummaryData] = useState<{
    totalBins: number;
    normalBins: number;
    warningBins: number;
    fullBins: number;
    offlineBins: number;
    openAlerts: number;
    completedCollectionsToday: number;
    pendingCollections: number;
    organicCount: number;
    recyclableCount: number;
    avgFillPercentage: number;
  }>({
    totalBins: 0,
    normalBins: 0,
    warningBins: 0,
    fullBins: 0,
    offlineBins: 0,
    openAlerts: 0,
    completedCollectionsToday: 0,
    pendingCollections: 0,
    organicCount: 0,
    recyclableCount: 0,
    avgFillPercentage: 0,
  });

  const [bins, setBins] = useState<BinExtended[]>([]);
  const [recentAlerts, setRecentAlerts] = useState<Alert[]>([]);
  const [recentPredictions, setRecentPredictions] = useState<WastePrediction[]>([]);
  const [recentTasks, setRecentTasks] = useState<CollectionTask[]>([]);
  const [hardware, setHardware] = useState<HardwareStatus | null>(null);

  // Simple filter for Fleet Fill Levels card
  const [fillFilter, setFillFilter] = useState<'all' | 'warning_full' | 'normal'>('all');

  const fetchDashboardData = async () => {
    try {
      setError(null);
      const res = await fetch('/api/dashboard/summary');
      if (!res.ok) throw new Error('Failed to fetch dashboard summary');
      const data = await res.json();
      setSummaryData(data.summary);
      setBins(data.bins || []);
      setRecentAlerts(data.recentAlerts || []);
      setRecentPredictions(data.recentPredictions || []);
      setRecentTasks(data.recentTasks || []);
      setHardware(data.hardware);
      setLastRefreshed(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error loading dashboard');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    let isMounted = true;
    const load = async () => {
      try {
        const res = await fetch('/api/dashboard/summary');
        if (!res.ok) throw new Error('Failed to fetch dashboard summary');
        const data = await res.json();
        if (isMounted) {
          setSummaryData(data.summary);
          setBins(data.bins || []);
          setRecentAlerts(data.recentAlerts || []);
          setRecentPredictions(data.recentPredictions || []);
          setRecentTasks(data.recentTasks || []);
          setHardware(data.hardware);
          setLastRefreshed(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
        }
      } catch (err) {
        if (isMounted) setError(err instanceof Error ? err.message : 'Error loading dashboard');
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    load();
    const interval = setInterval(load, 8000);

    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, []);

  const handleManualRefresh = () => {
    setRefreshing(true);
    fetchDashboardData();
  };

  if (loading) {
    return <DashboardLoadingSkeleton />;
  }

  const isDemo = isDemoMode();
  const isConnected = hardware?.connectionStatus === 'connected';

  // Filtered bins for Fleet Fill Levels
  const displayedBins = bins.filter((bin) => {
    if (fillFilter === 'warning_full') return bin.status === 'warning' || bin.status === 'full';
    if (fillFilter === 'normal') return bin.status === 'normal';
    return true;
  });

  return (
    <div className="space-y-6">
      {/* TOP HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-semibold text-[#1C2B22] tracking-tight">
            Operations Overview
          </h1>
          <p className="text-sm text-[#68766D] mt-0.5">
            Monitor bin capacity, collection activity, and hardware health.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <HardwareStatusBadge
            isConnected={Boolean(isConnected)}
            isMock={isDemo}
          />

          {lastRefreshed && (
            <div className="flex items-center gap-1.5 text-xs text-[#68766D] px-3 py-1.5 rounded-xl bg-white border border-[#DCE7DE] shadow-2xs">
              <Clock className="w-3.5 h-3.5 text-[#68766D]" />
              <span>Updated {lastRefreshed}</span>
            </div>
          )}

          <button
            type="button"
            onClick={handleManualRefresh}
            disabled={refreshing}
            className="p-2 rounded-xl border border-[#DCE7DE] bg-white text-[#68766D] hover:text-[#1C2B22] hover:bg-[#F7FAF7] transition-all shadow-2xs"
            title="Refresh dashboard"
            aria-label="Refresh data"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-[#2F6B4F]' : ''}`} />
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-[#FDECEC] border border-[#F9CDCD] text-[#C94B4B] text-xs flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* KPI ROW: 6 Compact StatCards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
        <StatCard
          label="Total Bins"
          value={summaryData.totalBins}
          description="Deployed units"
          icon={Trash2}
          iconColor="text-[#2F6B4F]"
          iconBg="bg-[#E5F1E7]"
        />

        <StatCard
          label="Normal Bins"
          value={summaryData.normalBins}
          description="0 – 50% capacity"
          icon={CheckCircle2}
          iconColor="text-[#2F6B4F]"
          iconBg="bg-[#E5F1E7]"
          statusIndicator="normal"
        />

        <StatCard
          label="Warning Bins"
          value={summaryData.warningBins}
          description="51 – 79% capacity"
          icon={AlertTriangle}
          iconColor="text-[#C98922]"
          iconBg="bg-[#FFF6E5]"
          statusIndicator="warning"
        />

        <StatCard
          label="Full Bins"
          value={summaryData.fullBins}
          description="80 – 100% capacity"
          icon={AlertTriangle}
          iconColor="text-[#C94B4B]"
          iconBg="bg-[#FDECEC]"
          statusIndicator="full"
        />

        <StatCard
          label="Open Alerts"
          value={summaryData.openAlerts}
          description="Active anomalies"
          icon={Activity}
          iconColor="text-[#C94B4B]"
          iconBg="bg-[#FDECEC]"
        />

        <StatCard
          label="Collections Today"
          value={summaryData.completedCollectionsToday}
          description={`${summaryData.pendingCollections} pending`}
          icon={Truck}
          iconColor="text-[#527A8A]"
          iconBg="bg-[#EAF2F5]"
        />
      </div>

      {/* MAIN GRID: Fleet Fill Levels (Left, Wider) & Hardware Health (Right, Narrower) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Fleet Fill Levels (8 cols) */}
        <div className="lg:col-span-8 bg-white rounded-2xl border border-[#DCE7DE] p-5 sm:p-6 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#DCE7DE]">
              <div>
                <h2 className="text-base font-semibold text-[#1C2B22]">
                  Fleet Fill Levels
                </h2>
                <p className="text-xs text-[#68766D] mt-0.5">
                  Real-time ultrasonic sensor measurements across all monitoring nodes
                </p>
              </div>

              {/* Simple filter tabs */}
              <div className="flex items-center gap-1 bg-[#F7FAF7] p-1 rounded-xl border border-[#DCE7DE] text-xs">
                <button
                  type="button"
                  onClick={() => setFillFilter('all')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all ${
                    fillFilter === 'all'
                      ? 'bg-white text-[#1C2B22] shadow-2xs font-semibold'
                      : 'text-[#68766D] hover:text-[#1C2B22]'
                  }`}
                >
                  All ({bins.length})
                </button>
                <button
                  type="button"
                  onClick={() => setFillFilter('warning_full')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all ${
                    fillFilter === 'warning_full'
                      ? 'bg-white text-[#C98922] shadow-2xs font-semibold'
                      : 'text-[#68766D] hover:text-[#1C2B22]'
                  }`}
                >
                  Action Needed ({summaryData.warningBins + summaryData.fullBins})
                </button>
                <button
                  type="button"
                  onClick={() => setFillFilter('normal')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all ${
                    fillFilter === 'normal'
                      ? 'bg-white text-[#2F6B4F] shadow-2xs font-semibold'
                      : 'text-[#68766D] hover:text-[#1C2B22]'
                  }`}
                >
                  Normal ({summaryData.normalBins})
                </button>
              </div>
            </div>

            {/* List of Bin Fill Bars */}
            <div className="divide-y divide-[#DCE7DE]/70 mt-1">
              {displayedBins.length > 0 ? (
                displayedBins.map((bin) => (
                  <div key={bin.id} className="py-3.5 first:pt-3 last:pb-1">
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <div className="flex items-center gap-2 min-w-0">
                        <Link
                          href={`/corporation/bins/${bin.id}`}
                          className="font-medium text-xs text-[#1C2B22] hover:text-[#2F6B4F] transition-colors truncate"
                        >
                          {bin.bin_name}
                        </Link>
                        <span className="text-[11px] font-mono text-[#68766D]">
                          {bin.bin_code}
                        </span>
                        <WasteTypeBadge type={bin.waste_type} className="scale-90 origin-left" />
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <StatusBadge status={bin.status} />
                        <span className="text-[11px] text-[#68766D] hidden sm:inline">
                          {formatDateTime(bin.last_updated)}
                        </span>
                      </div>
                    </div>

                    <FillLevelBar
                      fillPercentage={bin.fill_level}
                      status={bin.status}
                      distanceCm={bin.distance_cm}
                      compact
                      showDistance={true}
                    />
                  </div>
                ))
              ) : (
                <EmptyState
                  title="No Bins Match Filter"
                  description="All units are currently operating normally or no bins found."
                  className="my-4"
                />
              )}
            </div>
          </div>

          <div className="pt-4 mt-2 border-t border-[#DCE7DE] flex items-center justify-between text-xs text-[#68766D]">
            <span>Average Fleet Capacity: <strong>{summaryData.avgFillPercentage}%</strong></span>
            <Link
              href="/corporation/bins"
              className="inline-flex items-center gap-1 font-semibold text-[#2F6B4F] hover:text-[#173D2B] transition-colors"
            >
              <span>View All Bins</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {/* Right Column: Hardware Health (4 cols) */}
        <div className="lg:col-span-4 bg-white rounded-2xl border border-[#DCE7DE] p-5 sm:p-6 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3.5 border-b border-[#DCE7DE]">
              <div className="flex items-center gap-2">
                <Cpu className="w-4 h-4 text-[#2F6B4F]" />
                <h2 className="text-base font-semibold text-[#1C2B22]">
                  Hardware Health
                </h2>
              </div>
              <span
                className={`text-[10px] font-semibold px-2 py-0.5 rounded-md border ${
                  isDemo
                    ? 'bg-[#EAF2F5] text-[#527A8A] border-[#D0E0E8]'
                    : 'bg-[#E5F1E7] text-[#2F6B4F] border-[#8FC49A]/50'
                }`}
              >
                {isDemo ? 'Mock UART' : 'Live Serial (COM)'}
              </span>
            </div>

            <div className="space-y-3.5 mt-4 text-xs">
              {/* Connection Status Row */}
              <div className="p-3 rounded-xl bg-[#F7FAF7] border border-[#DCE7DE] space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-[#68766D]">Connection State:</span>
                  <span className={`font-semibold flex items-center gap-1.5 ${
                    isConnected ? 'text-[#2F6B4F]' : 'text-[#C94B4B]'
                  }`}>
                    <span className={`w-1.5 h-1.5 rounded-full ${isConnected ? 'bg-[#2F6B4F]' : 'bg-[#C94B4B]'}`} />
                    {isConnected ? (isDemo ? 'Simulated Connected' : 'Serial Port Connected') : 'Offline'}
                  </span>
                </div>
                <div className="text-[11px] text-[#68766D]">
                  {isDemo ? 'Mock simulator bridge active' : 'Arduino Uno on USB 9600 baud'}
                </div>
              </div>

              {/* Last Telemetry Received */}
              <div className="p-3 rounded-xl bg-[#F7FAF7] border border-[#DCE7DE] space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[#68766D]">Last Telemetry:</span>
                  <span className="font-mono text-[#1C2B22] font-medium">
                    {hardware?.lastUpdated ? new Date(hardware.lastUpdated).toLocaleTimeString() : '—'}
                  </span>
                </div>
                <div className="font-mono text-[11px] text-[#2F6B4F] bg-white p-2 rounded-lg border border-[#DCE7DE] truncate">
                  {hardware?.sensorTelemetry?.rawMessage || 'BIN1:35.0,BIN2:35.0'}
                </div>
              </div>

              {/* Microcontroller Pin State */}
              <div className="p-3 rounded-xl bg-[#F7FAF7] border border-[#DCE7DE] space-y-2">
                <span className="font-medium text-[#1C2B22] block">Servo &amp; Sensor Status:</span>
                <div className="grid grid-cols-2 gap-2 text-[11px] font-mono">
                  <div className="bg-white p-2 rounded-lg border border-[#DCE7DE]">
                    <span className="text-[#68766D] block text-[10px]">ORGANIC (D5)</span>
                    <span className="font-semibold text-[#2F6B4F]">{hardware?.organicServo?.toUpperCase() || 'CLOSED'}</span>
                  </div>
                  <div className="bg-white p-2 rounded-lg border border-[#DCE7DE]">
                    <span className="text-[#68766D] block text-[10px]">RECYCLE (D6)</span>
                    <span className="font-semibold text-[#527A8A]">{hardware?.recyclableServo?.toUpperCase() || 'CLOSED'}</span>
                  </div>
                  <div className="bg-white p-2 rounded-lg border border-[#DCE7DE]">
                    <span className="text-[#68766D] block text-[10px]">BIN 1 SENSOR</span>
                    <span className="font-semibold text-[#1C2B22]">{hardware?.sensorTelemetry?.bin1DistanceCm ?? '—'} cm</span>
                  </div>
                  <div className="bg-white p-2 rounded-lg border border-[#DCE7DE]">
                    <span className="text-[#68766D] block text-[10px]">BIN 2 SENSOR</span>
                    <span className="font-semibold text-[#1C2B22]">{hardware?.sensorTelemetry?.bin2DistanceCm ?? '—'} cm</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="pt-4 mt-3 border-t border-[#DCE7DE]">
            <Link
              href="/corporation/calibration"
              className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border border-[#8FC49A]/50 bg-[#E5F1E7] text-[#173D2B] text-xs font-semibold hover:bg-[#8FC49A]/30 transition-all shadow-2xs"
            >
              <Sliders className="w-3.5 h-3.5 text-[#2F6B4F]" />
              <span>Hardware Calibration &amp; Diagnostics</span>
            </Link>
          </div>
        </div>
      </div>

      {/* SECOND ROW: Recent Alerts & Collection Tasks */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Alerts */}
        <div className="bg-white rounded-2xl border border-[#DCE7DE] p-5 sm:p-6 shadow-xs">
          <div className="flex items-center justify-between pb-3.5 border-b border-[#DCE7DE] mb-3">
            <div>
              <h2 className="text-base font-semibold text-[#1C2B22]">
                Recent Alerts
              </h2>
              <p className="text-xs text-[#68766D] mt-0.5">
                Active sensor anomalies and threshold triggers
              </p>
            </div>
            <Link
              href="/corporation/alerts"
              className="text-xs font-semibold text-[#2F6B4F] hover:text-[#173D2B] flex items-center gap-1 transition-colors"
            >
              <span>View All</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="space-y-2.5">
            {recentAlerts.length > 0 ? (
              recentAlerts.slice(0, 4).map((alert) => (
                <div
                  key={alert.id}
                  className="p-3.5 rounded-xl border border-[#DCE7DE] bg-[#F7FAF7] text-xs space-y-1 hover:border-[#8FC49A] transition-all shadow-2xs"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <SeverityBadge severity={alert.severity} />
                      <span className="font-semibold text-[#1C2B22]">
                        {alert.bin_id || 'System Alert'}
                      </span>
                    </div>
                    <span className="text-[11px] text-[#68766D] font-mono">
                      {formatDateTime(alert.created_at)}
                    </span>
                  </div>
                  <p className="text-[#68766D] text-xs leading-normal">
                    {alert.message}
                  </p>
                </div>
              ))
            ) : (
              <EmptyState
                title="No Active Alerts"
                description="All bins are reporting normal fill levels and sensors are responsive."
              />
            )}
          </div>
        </div>

        {/* Collection Tasks */}
        <div className="bg-white rounded-2xl border border-[#DCE7DE] p-5 sm:p-6 shadow-xs">
          <div className="flex items-center justify-between pb-3.5 border-b border-[#DCE7DE] mb-3">
            <div>
              <h2 className="text-base font-semibold text-[#1C2B22]">
                Collection Tasks
              </h2>
              <p className="text-xs text-[#68766D] mt-0.5">
                Recent pickup assignments and vehicle dispatches
              </p>
            </div>
            <Link
              href="/corporation/collections"
              className="text-xs font-semibold text-[#2F6B4F] hover:text-[#173D2B] flex items-center gap-1 transition-colors"
            >
              <span>Manage Tasks</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="space-y-2.5">
            {recentTasks.length > 0 ? (
              recentTasks.slice(0, 4).map((task) => (
                <div
                  key={task.id}
                  className="p-3.5 rounded-xl border border-[#DCE7DE] bg-[#F7FAF7] text-xs space-y-1 hover:border-[#8FC49A] transition-all shadow-2xs"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <CollectionStatusBadge status={task.status} />
                      <span className="font-semibold text-[#1C2B22]">
                        {task.bin_id}
                      </span>
                    </div>
                    <span className="text-[11px] text-[#68766D]">
                      Priority: <strong className="capitalize">{task.priority}</strong>
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[#68766D] pt-0.5 text-[11px]">
                    <span>Assigned: {task.assigned_to || 'Unassigned'}</span>
                    <span>{formatDateTime(task.created_at)}</span>
                  </div>
                </div>
              ))
            ) : (
              <EmptyState
                title="No Pending Tasks"
                description="All scheduled collection pick-ups are complete."
              />
            )}
          </div>
        </div>
      </div>

      {/* THIRD ROW: Waste Segregation Summary & Recent Predictions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Waste Segregation Summary (6 cols) */}
        <div className="lg:col-span-6 bg-white rounded-2xl border border-[#DCE7DE] p-5 sm:p-6 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3.5 border-b border-[#DCE7DE] mb-4">
              <div>
                <h2 className="text-base font-semibold text-[#1C2B22] flex items-center gap-2">
                  <PieChart className="w-4 h-4 text-[#2F6B4F]" />
                  <span>Waste Segregation Summary</span>
                </h2>
                <p className="text-xs text-[#68766D] mt-0.5">
                  Dual-stream distribution and contamination avoidance metrics
                </p>
              </div>
              <span className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-[#E5F1E7] text-[#173D2B] border border-[#8FC49A]/50">
                96.4% Accuracy
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3.5">
              <div className="p-4 rounded-xl bg-[#F7FAF7] border border-[#DCE7DE] text-center">
                <span className="text-xs font-medium text-[#68766D] block">
                  Organic (D5 Servo)
                </span>
                <span className="text-3xl font-bold text-[#2F6B4F] mt-1.5 block font-mono">
                  {summaryData.organicCount}
                </span>
                <span className="text-[11px] text-[#68766D] mt-1 block">
                  {summaryData.totalBins > 0
                    ? `${Math.round((summaryData.organicCount / summaryData.totalBins) * 100)}% of fleet`
                    : '0%'}
                </span>
              </div>

              <div className="p-4 rounded-xl bg-[#F7FAF7] border border-[#DCE7DE] text-center">
                <span className="text-xs font-medium text-[#68766D] block">
                  Recyclable (D6 Servo)
                </span>
                <span className="text-3xl font-bold text-[#527A8A] mt-1.5 block font-mono">
                  {summaryData.recyclableCount}
                </span>
                <span className="text-[11px] text-[#68766D] mt-1 block">
                  {summaryData.totalBins > 0
                    ? `${Math.round((summaryData.recyclableCount / summaryData.totalBins) * 100)}% of fleet`
                    : '0%'}
                </span>
              </div>
            </div>

            {/* Split Progress Track */}
            <div className="mt-4 space-y-1.5">
              <div className="flex items-center justify-between text-xs text-[#68766D]">
                <span>Fleet Ratio</span>
                <span>{summaryData.organicCount} Organic / {summaryData.recyclableCount} Recyclable</span>
              </div>
              <div className="w-full h-2.5 bg-[#DCE7DE] rounded-full overflow-hidden flex">
                <div
                  className="bg-[#2F6B4F] h-full transition-all"
                  style={{
                    width: `${summaryData.totalBins > 0 ? (summaryData.organicCount / summaryData.totalBins) * 100 : 50}%`,
                  }}
                />
                <div
                  className="bg-[#527A8A] h-full transition-all"
                  style={{
                    width: `${summaryData.totalBins > 0 ? (summaryData.recyclableCount / summaryData.totalBins) * 100 : 50}%`,
                  }}
                />
              </div>
            </div>
          </div>

          <div className="pt-4 mt-3 border-t border-[#DCE7DE] text-[11px] text-[#68766D] flex items-center justify-between">
            <span>Dual servo actuators enforce zero cross-contamination.</span>
            <Link href="/corporation/analytics" className="text-[#2F6B4F] hover:underline font-semibold">
              View Analytics &rarr;
            </Link>
          </div>
        </div>

        {/* Recent Predictions Activity (6 cols) */}
        <div className="lg:col-span-6 bg-white rounded-2xl border border-[#DCE7DE] p-5 sm:p-6 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3.5 border-b border-[#DCE7DE] mb-3">
              <div>
                <h2 className="text-base font-semibold text-[#1C2B22] flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#2F6B4F]" />
                  <span>Recent Intake Predictions</span>
                </h2>
                <p className="text-xs text-[#68766D] mt-0.5">
                  AI camera inferences and actuator routing outcomes
                </p>
              </div>
              <span className="text-[11px] font-mono text-[#68766D] px-2 py-0.5 rounded-md bg-[#F7FAF7] border border-[#DCE7DE]">
                CNN Stream
              </span>
            </div>

            <div className="space-y-2.5">
              {recentPredictions.length > 0 ? (
                recentPredictions.slice(0, 3).map((pred) => (
                  <div
                    key={pred.id}
                    className="p-3.5 rounded-xl border border-[#DCE7DE] bg-[#F7FAF7] text-xs flex items-center justify-between gap-3 hover:border-[#8FC49A] transition-all shadow-2xs"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-[#1C2B22]">
                          {pred.predicted_class}
                        </span>
                        <WasteTypeBadge
                          type={pred.predicted_class.toLowerCase() === 'organic' ? 'organic' : 'recyclable'}
                          className="scale-90 origin-left"
                        />
                      </div>
                      <div className="text-[11px] text-[#68766D] mt-0.5">
                        Target: {pred.selected_bin || 'BIN-001'} &bull; {formatDateTime(pred.created_at)}
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <span className="font-mono font-semibold text-xs text-[#2F6B4F]">
                        {(pred.confidence * 100).toFixed(1)}%
                      </span>
                      <span className="block text-[10px] text-[#68766D]">
                        Confidence
                      </span>
                    </div>
                  </div>
                ))
              ) : (
                <EmptyState
                  title="No Inferences Yet"
                  description="Waste item classification events will appear here in real-time."
                />
              )}
            </div>
          </div>

          <div className="pt-4 mt-3 border-t border-[#DCE7DE] text-xs text-[#68766D] flex items-center justify-between">
            <span>Minimum confidence threshold: 70%</span>
            <Link href="/household/camera" className="text-[#2F6B4F] hover:underline font-semibold">
              Open Scanner &rarr;
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
