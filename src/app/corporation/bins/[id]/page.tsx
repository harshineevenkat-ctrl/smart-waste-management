'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowLeft,
  MapPin,
  Cpu,
  Bell,
  Truck,
  TrendingUp,
  Sparkles,
  Plus,
  CheckCircle,
  History,
  X,
  Radio,
  Clock,
} from 'lucide-react';
import { StatusBadge, WasteTypeBadge, SeverityBadge, CollectionStatusBadge } from '@/components/common/StatusBadge';
import { FillGauge } from '@/components/common/FillGauge';
import { EmptyState } from '@/components/common/EmptyState';
import { formatDateTime } from '@/lib/utils';
import { BinExtended } from '@/lib/bin-service';
import { Alert, CollectionTask, SensorReadingRow } from '@/types';
import { MOCK_PREDICTIONS } from '@/lib/mock-data';

export default function BinDetailPage() {
  const params = useParams();
  const binId = params?.id as string;

  const [bin, setBin] = useState<BinExtended | null>(null);
  const [readings, setReadings] = useState<SensorReadingRow[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [tasks, setTasks] = useState<CollectionTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);

  // Tab section state
  const [activeTab, setActiveTab] = useState<'telemetry' | 'predictions' | 'alerts' | 'collections'>('telemetry');

  // Dialog state
  const [showTaskDialog, setShowTaskDialog] = useState(false);
  const [showCollectConfirm, setShowCollectConfirm] = useState(false);
  const [taskPriority, setTaskPriority] = useState<'high' | 'medium' | 'low'>('high');
  const [taskDriver, setTaskDriver] = useState('Sanitation Truck #1');

  const fetchBinDetails = async () => {
    try {
      const res = await fetch(`/api/bins/${binId}`);
      if (res.ok) {
        const data = await res.json();
        setBin(data.bin);
        setReadings(data.readings || []);
        setAlerts(data.alerts || []);
        setTasks(data.tasks || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBinDetails();
  }, [binId]);

  const handleCreateTask = async () => {
    if (!bin) return;
    try {
      const res = await fetch('/api/collection-tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bin_id: bin.id,
          priority: taskPriority,
          assigned_to: taskDriver,
        }),
      });

      if (res.ok) {
        setActionFeedback('New collection dispatch task created successfully.');
        setShowTaskDialog(false);
        fetchBinDetails();
        setTimeout(() => setActionFeedback(null), 3500);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleMarkCollected = async () => {
    if (!bin) return;
    const activeTask = tasks.find((t) => t.status !== 'collected');
    try {
      if (activeTask) {
        await fetch(`/api/collection-tasks/${activeTask.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: 'collected' }),
        });
      } else {
        await fetch('/api/sensor-readings', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            bin_id: bin.id,
            distance_cm: 38.0,
            device_id: 'MANUAL-COLLECT-RESET',
          }),
        });
      }

      setActionFeedback(`${bin.bin_name} marked as collected! Fill level reset.`);
      setShowCollectConfirm(false);
      fetchBinDetails();
      setTimeout(() => setActionFeedback(null), 3500);
    } catch (err) {
      console.error(err);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-8 bg-[#E4E7EC] rounded-lg w-1/3" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="h-48 bg-white rounded-xl border border-[#E4E7EC]" />
          <div className="h-48 bg-white rounded-xl border border-[#E4E7EC]" />
          <div className="h-48 bg-white rounded-xl border border-[#E4E7EC]" />
        </div>
      </div>
    );
  }

  if (!bin) {
    return (
      <div className="p-12 text-center space-y-4">
        <h2 className="text-base font-semibold text-[#1F2933]">Bin Node Not Found</h2>
        <p className="text-xs text-[#667085]">The requested bin identifier does not exist in the active fleet registry.</p>
        <Link
          href="/corporation/bins"
          className="inline-block px-4 py-2 rounded-lg bg-[#3F6B4F] text-white text-xs font-semibold hover:bg-[#31563E]"
        >
          Return to Bins
        </Link>
      </div>
    );
  }

  const binPredictions = MOCK_PREDICTIONS.filter(
    (p) => p.bin_id === bin.id || p.selected_bin === bin.bin_code
  );

  return (
    <div className="space-y-6">
      {/* Header Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <Link
            href="/corporation/bins"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#667085] hover:text-[#3F6B4F] mb-2 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Bins Directory</span>
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-semibold text-[#1F2933] tracking-tight">
              {bin.bin_name}
            </h1>
            <span className="font-mono text-xs font-semibold px-2 py-0.5 rounded bg-[#F1F4EF] text-[#1F2933]">
              {bin.bin_code}
            </span>
            <WasteTypeBadge type={bin.waste_type} />
            <StatusBadge status={bin.status} />
          </div>
        </div>

        {/* Primary Actions */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setShowTaskDialog(true)}
            className="px-3.5 py-2 rounded-lg border border-[#E4E7EC] bg-white hover:bg-[#F1F4EF] text-[#1F2933] text-xs font-semibold flex items-center gap-1.5 shadow-2xs transition-colors"
          >
            <Plus className="w-3.5 h-3.5 text-[#667085]" />
            <span>Create Collection Task</span>
          </button>
          <button
            type="button"
            onClick={() => setShowCollectConfirm(true)}
            className="px-3.5 py-2 rounded-lg bg-[#3F6B4F] hover:bg-[#31563E] text-white text-xs font-semibold shadow-2xs flex items-center gap-1.5 transition-colors"
          >
            <CheckCircle className="w-3.5 h-3.5" />
            <span>Mark Collected</span>
          </button>
        </div>
      </div>

      {actionFeedback && (
        <div className="p-3.5 rounded-xl bg-[#EAF5EC] border border-[#CDE0D0] text-xs text-[#4C8B5C] font-semibold flex items-center gap-2 animate-in fade-in">
          <CheckCircle className="w-4 h-4 shrink-0 text-[#4C8B5C]" />
          <span>{actionFeedback}</span>
        </div>
      )}

      {/* OVERVIEW CARDS: Fill Level, Location & Telemetry, Pinout Hardware */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* Fill Level Gauge Box */}
        <div className="bg-white rounded-xl border border-[#E4E7EC] p-5 shadow-2xs flex flex-col justify-between">
          <div>
            <span className="text-xs font-medium text-[#667085] block mb-1">Current Fill Capacity</span>
            <FillGauge
              fillPercentage={bin.status === 'offline' ? 0 : bin.fill_level}
              status={bin.status}
              distanceCm={bin.distance_cm}
              size="lg"
            />
          </div>
          <div className="pt-3 border-t border-[#E4E7EC] text-[11px] text-[#667085] flex items-center justify-between">
            <span>Ultrasonic Distance:</span>
            <span className="font-mono font-semibold text-[#1F2933]">
              {bin.distance_cm !== null && bin.distance_cm !== undefined
                ? `${bin.distance_cm.toFixed(1)} cm to lid`
                : 'No reading (Offline)'}
            </span>
          </div>
        </div>

        {/* Location & Coordinates */}
        <div className="bg-white rounded-xl border border-[#E4E7EC] p-5 shadow-2xs flex flex-col justify-between">
          <div>
            <span className="text-xs font-medium text-[#667085] block mb-1">Geographical Node Position</span>
            <div className="flex items-center gap-1.5 text-[#1F2933] font-semibold text-base mt-2">
              <MapPin className="w-4 h-4 text-[#3F6B4F]" />
              <span>{bin.location_name}</span>
            </div>
            <div className="mt-2 text-xs font-mono text-[#667085]">
              GPS: {bin.latitude?.toFixed(4) ?? 12.9716}, {bin.longitude?.toFixed(4) ?? 77.5946}
            </div>
            <p className="text-xs text-[#98A2B3] mt-2">
              Assigned collection zone: Central Sector Zone A
            </p>
          </div>

          <div className="pt-3 border-t border-[#E4E7EC] flex items-center justify-between text-[11px]">
            <span className="text-[#98A2B3]">Routing Node</span>
            <Link href="/corporation/map" className="text-[#3F6B4F] hover:underline font-medium flex items-center gap-1">
              <span>View On Fleet Map</span>
              &rarr;
            </Link>
          </div>
        </div>

        {/* Sensor State & Hardware Pinout */}
        <div className="bg-white rounded-xl border border-[#E4E7EC] p-5 shadow-2xs flex flex-col justify-between">
          <div>
            <span className="text-xs font-medium text-[#667085] block mb-1">Hardware Interface Pin Contract</span>
            <div className="flex items-center gap-1.5 text-[#1F2933] font-semibold text-sm mt-2">
              <Cpu className="w-4 h-4 text-[#527A8A]" />
              <span>
                {bin.waste_type === 'organic' ? 'Servo D5 & HC-SR04 D8/D9' : 'Servo D6 & HC-SR04 D10/D11'}
              </span>
            </div>
            <div className="mt-2 text-xs text-[#667085] space-y-1">
              <div>Actuation: SG90 Micro Servo (0&deg; &ndash; 90&deg; pulse)</div>
              <div>Ultrasonic Echo: pulseIn timeout 30,000 &mu;s</div>
              <div>Full Depth Threshold: 80% (distance &le; 8 cm)</div>
            </div>
          </div>

          <div className="pt-3 border-t border-[#E4E7EC] text-[11px] text-[#98A2B3] flex items-center justify-between">
            <span className="flex items-center gap-1">
              <Clock className="w-3 h-3" />
              <span>Last Ping: {formatDateTime(bin.last_updated)}</span>
            </span>
            <span className="capitalize">{bin.status}</span>
          </div>
        </div>
      </div>

      {/* Fill-level History Chart Card */}
      <div className="bg-white rounded-xl border border-[#E4E7EC] p-5 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4 pb-3 border-b border-[#E4E7EC]">
          <div>
            <h2 className="text-base font-semibold text-[#1F2933] flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-[#3F6B4F]" />
              <span>Fill-Level Telemetry Timeline</span>
            </h2>
            <p className="text-xs text-[#667085] mt-0.5">
              Ultrasonic volume progression over recorded sampling cycles
            </p>
          </div>

          <div className="flex items-center gap-4 text-[11px] text-[#667085]">
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#4C8B5C]" />
              <span>Normal (&le;50%)</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#C98922]" />
              <span>Warning (51–79%)</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#C94B4B]" />
              <span>Critical (&ge;80%)</span>
            </div>
          </div>
        </div>

        {/* Clean Timeline Bars with Threshold Guide */}
        <div className="h-40 w-full flex items-end justify-between gap-3 pt-6 px-4 border-b border-[#E4E7EC] relative">
          {/* Threshold guide line at 80% */}
          <div className="absolute left-0 right-0 top-8 border-b border-dashed border-[#F9CDCD] pointer-events-none flex justify-end pr-2">
            <span className="text-[10px] font-mono text-[#C94B4B] -mt-2">80% Full Threshold</span>
          </div>

          {[
            { time: '10:00 AM', fill: 20 },
            { time: '11:00 AM', fill: 35 },
            { time: '12:00 PM', fill: 45 },
            { time: '01:00 PM', fill: 58 },
            { time: '02:00 PM', fill: 68 },
            { time: 'Current', fill: bin.status === 'offline' ? 0 : bin.fill_level },
          ].map((pt, i) => (
            <div key={i} className="flex-1 flex flex-col items-center gap-1 h-full justify-end z-10">
              <span className="text-[11px] font-mono font-semibold text-[#1F2933]">
                {pt.fill}%
              </span>
              <div
                className={`w-full max-w-[44px] rounded-t-md transition-all ${
                  pt.fill >= 80
                    ? 'bg-[#C94B4B]'
                    : pt.fill > 50
                    ? 'bg-[#C98922]'
                    : 'bg-[#4C8B5C]'
                }`}
                style={{ height: `${Math.max(pt.fill, 6)}%` }}
              />
              <span className="text-[10px] text-[#98A2B3] whitespace-nowrap mt-1">{pt.time}</span>
            </div>
          ))}
        </div>
      </div>

      {/* SEGMENTED CONTENT TABS: Telemetry Log, Predictions, Alerts, Collections */}
      <div className="bg-white rounded-xl border border-[#E4E7EC] shadow-2xs overflow-hidden">
        {/* Tab Headers */}
        <div className="flex border-b border-[#E4E7EC] bg-[#F7F8F6] text-xs font-medium overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab('telemetry')}
            className={`px-5 py-3 transition-colors border-b-2 flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'telemetry'
                ? 'border-[#3F6B4F] text-[#3F6B4F] font-semibold bg-white'
                : 'border-transparent text-[#667085] hover:text-[#1F2933]'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span>Telemetry History ({readings.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('predictions')}
            className={`px-5 py-3 transition-colors border-b-2 flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'predictions'
                ? 'border-[#3F6B4F] text-[#3F6B4F] font-semibold bg-white'
                : 'border-transparent text-[#667085] hover:text-[#1F2933]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>AI Predictions ({binPredictions.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('alerts')}
            className={`px-5 py-3 transition-colors border-b-2 flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'alerts'
                ? 'border-[#3F6B4F] text-[#3F6B4F] font-semibold bg-white'
                : 'border-transparent text-[#667085] hover:text-[#1F2933]'
            }`}
          >
            <Bell className="w-3.5 h-3.5" />
            <span>Alerts ({alerts.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('collections')}
            className={`px-5 py-3 transition-colors border-b-2 flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'collections'
                ? 'border-[#3F6B4F] text-[#3F6B4F] font-semibold bg-white'
                : 'border-transparent text-[#667085] hover:text-[#1F2933]'
            }`}
          >
            <Truck className="w-3.5 h-3.5" />
            <span>Collection History ({tasks.length})</span>
          </button>
        </div>

        {/* Tab Content Panels */}
        <div className="p-5">
          {activeTab === 'telemetry' && (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F7F8F6] border-b border-[#E4E7EC] text-[#667085] font-semibold text-[11px] uppercase tracking-wider">
                  <tr>
                    <th className="px-4 py-3">Timestamp</th>
                    <th className="px-4 py-3">Device Node</th>
                    <th className="px-4 py-3">Ultrasonic Distance</th>
                    <th className="px-4 py-3">Fill Percentage</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4E7EC]/70">
                  {readings.length > 0 ? (
                    readings.map((reading) => (
                      <tr key={reading.id} className="hover:bg-[#F7F8F6]">
                        <td className="px-4 py-3 text-[#1F2933]">
                          {formatDateTime(reading.recorded_at)}
                        </td>
                        <td className="px-4 py-3 font-mono text-[#667085]">{reading.device_id}</td>
                        <td className="px-4 py-3 font-mono font-semibold text-[#1F2933]">
                          {reading.distance_cm !== null ? `${reading.distance_cm.toFixed(1)} cm` : 'N/A'}
                        </td>
                        <td className="px-4 py-3">
                          <span className="font-semibold text-[#4C8B5C]">
                            {reading.fill_percentage}%
                          </span>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={4} className="px-4 py-8 text-center text-[#98A2B3]">
                        No sensor telemetry recorded yet for this unit.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {activeTab === 'predictions' && (
            <div className="space-y-3">
              {binPredictions.length > 0 ? (
                binPredictions.map((pred) => (
                  <div
                    key={pred.id}
                    className="p-3.5 rounded-lg border border-[#E4E7EC] bg-[#F7F8F6] text-xs flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-[#1F2933]">{pred.predicted_class}</span>
                        <WasteTypeBadge
                          type={pred.predicted_class.toLowerCase() === 'organic' ? 'organic' : 'recyclable'}
                          className="scale-90 origin-left"
                        />
                      </div>
                      <p className="text-[11px] text-[#667085] mt-1">{pred.action_taken}</p>
                      <span className="text-[10px] text-[#98A2B3] block mt-1">{formatDateTime(pred.created_at)}</span>
                    </div>
                    <div className="text-right">
                      <span className="font-mono font-semibold text-[#3F6B4F]">
                        {(pred.confidence * 100).toFixed(1)}%
                      </span>
                      <span className="block text-[10px] text-[#98A2B3]">Confidence</span>
                    </div>
                  </div>
                ))
              ) : (
                <EmptyState
                  title="No Inferences Recorded"
                  description="No camera waste intake events have been routed to this bin."
                />
              )}
            </div>
          )}

          {activeTab === 'alerts' && (
            <div className="space-y-3">
              {alerts.length > 0 ? (
                alerts.map((alt) => (
                  <div
                    key={alt.id}
                    className="p-3.5 rounded-lg border border-[#E4E7EC] bg-[#F7F8F6] text-xs flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <SeverityBadge severity={alt.severity} />
                        <span className="text-[11px] text-[#98A2B3]">{formatDateTime(alt.created_at)}</span>
                      </div>
                      <p className="text-[#1F2933] font-medium">{alt.message}</p>
                    </div>
                  </div>
                ))
              ) : (
                <EmptyState
                  title="No Alerts"
                  description="No anomalous conditions or overflow alerts recorded."
                />
              )}
            </div>
          )}

          {activeTab === 'collections' && (
            <div className="space-y-3">
              {tasks.length > 0 ? (
                tasks.map((t) => (
                  <div
                    key={t.id}
                    className="p-3.5 rounded-lg border border-[#E4E7EC] bg-[#F7F8F6] text-xs flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <CollectionStatusBadge status={t.status} />
                        <span className="text-[11px] text-[#98A2B3]">{formatDateTime(t.created_at)}</span>
                      </div>
                      <p className="text-[#1F2933]">Assigned to: <strong>{t.assigned_to || 'Unassigned'}</strong></p>
                    </div>
                  </div>
                ))
              ) : (
                <EmptyState
                  title="No Collection History"
                  description="No collection tasks have been generated for this bin."
                />
              )}
            </div>
          )}
        </div>
      </div>

      {/* Confirmation Dialog: Create Task */}
      {showTaskDialog && (
        <div className="fixed inset-0 z-50 bg-[#1F2933]/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full border border-[#E4E7EC] p-6 shadow-xl animate-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-[#E4E7EC]">
              <h3 className="font-semibold text-sm text-[#1F2933]">
                Dispatch Collection Task &bull; {bin.bin_code}
              </h3>
              <button
                type="button"
                onClick={() => setShowTaskDialog(false)}
                className="p-1 text-[#98A2B3] hover:bg-[#F1F4EF] rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="mt-4 space-y-3 text-xs">
              <div>
                <label className="font-medium text-[#1F2933] block mb-1">Priority:</label>
                <select
                  value={taskPriority}
                  onChange={(e) => setTaskPriority(e.target.value as 'high' | 'medium' | 'low')}
                  className="w-full px-3 py-2 rounded-lg border border-[#E4E7EC] bg-[#F7F8F6] text-[#1F2933]"
                >
                  <option value="high">High (Urgent pickup required)</option>
                  <option value="medium">Medium (Next scheduled shift)</option>
                  <option value="low">Low (Routine maintenance)</option>
                </select>
              </div>
              <div>
                <label className="font-medium text-[#1F2933] block mb-1">Assign Driver / Vehicle:</label>
                <input
                  type="text"
                  value={taskDriver}
                  onChange={(e) => setTaskDriver(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#E4E7EC] bg-[#F7F8F6] text-[#1F2933]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-[#E4E7EC]">
                <button
                  type="button"
                  onClick={() => setShowTaskDialog(false)}
                  className="px-3.5 py-2 rounded-lg border border-[#E4E7EC] text-[#667085] hover:bg-[#F1F4EF] font-medium"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleCreateTask}
                  className="px-4 py-2 rounded-lg bg-[#3F6B4F] hover:bg-[#31563E] text-white font-semibold"
                >
                  Confirm Dispatch
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Dialog: Mark as Collected */}
      {showCollectConfirm && (
        <div className="fixed inset-0 z-50 bg-[#1F2933]/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full border border-[#E4E7EC] p-6 shadow-xl animate-in zoom-in-95">
            <div className="flex items-center gap-2 pb-3 border-b border-[#E4E7EC] text-[#1F2933] font-semibold text-sm">
              <CheckCircle className="w-5 h-5 text-[#3F6B4F]" />
              <span>Confirm Waste Collection Pickup</span>
            </div>
            <div className="mt-4 space-y-3 text-xs">
              <p className="text-[#667085] leading-relaxed">
                Are you sure you want to mark <strong>{bin.bin_name} ({bin.bin_code})</strong> as collected?
                This will reset the fill level to empty and mark any pending collection task as completed.
              </p>
              <div className="flex justify-end gap-2 pt-3 border-t border-[#E4E7EC]">
                <button
                  type="button"
                  onClick={() => setShowCollectConfirm(false)}
                  className="px-3.5 py-2 rounded-lg border border-[#E4E7EC] text-[#667085] hover:bg-[#F1F4EF] font-medium"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleMarkCollected}
                  className="px-4 py-2 rounded-lg bg-[#3F6B4F] hover:bg-[#31563E] text-white font-semibold"
                >
                  Yes, Mark Collected
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
