'use client';

import React, { useState, useEffect } from 'react';
import {
  Bell,
  Filter,
  CheckCircle,
  Info,
  CheckCheck,
  Search,
  Truck,
  AlertTriangle,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  X,
} from 'lucide-react';
import { SeverityBadge } from '@/components/common/StatusBadge';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState } from '@/components/common/EmptyState';
import { formatDateTime } from '@/lib/utils';
import { Alert } from '@/types';

export default function CorporationAlertsPage() {
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [severityFilter, setSeverityFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [showHowItWorks, setShowHowItWorks] = useState(false);
  const [simulationToast, setSimulationToast] = useState<string | null>(null);

  // Dialog states
  const [resolvingAlert, setResolvingAlert] = useState<Alert | null>(null);
  const [taskingAlert, setTaskingAlert] = useState<Alert | null>(null);
  const [driverName, setDriverName] = useState('Sanitation Truck #2');

  const fetchAlerts = async () => {
    try {
      const res = await fetch('/api/alerts');
      if (res.ok) {
        const data = await res.json();
        setAlerts(data.alerts || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAlerts();
  }, []);

  const handleResolveAlert = async () => {
    if (!resolvingAlert) return;
    try {
      const res = await fetch(`/api/alerts/${resolvingAlert.id}/resolve`, {
        method: 'PATCH',
      });
      if (res.ok) {
        setSimulationToast(`Alert ${resolvingAlert.id} resolved successfully.`);
        setResolvingAlert(null);
        fetchAlerts();
        setTimeout(() => setSimulationToast(null), 3500);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleCreateCollectionTask = async () => {
    if (!taskingAlert || !taskingAlert.bin_id) return;
    try {
      const res = await fetch('/api/collection-tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bin_id: taskingAlert.bin_id,
          priority: taskingAlert.severity,
          assigned_to: driverName,
        }),
      });

      if (res.ok) {
        setSimulationToast(`Collection task created for bin ${taskingAlert.bin_id}.`);
        setTaskingAlert(null);
        setTimeout(() => setSimulationToast(null), 3500);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const activeCount = alerts.filter((a) => !a.is_resolved).length;
  const highPriorityCount = alerts.filter((a) => !a.is_resolved && a.severity === 'high').length;
  const resolvedCount = alerts.filter((a) => a.is_resolved).length;

  const filteredAlerts = alerts.filter((alert) => {
    const matchesSearch =
      alert.message.toLowerCase().includes(searchQuery.toLowerCase()) ||
      alert.alert_type.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (alert.bin_id && alert.bin_id.toLowerCase().includes(searchQuery.toLowerCase()));

    const matchesSeverity = severityFilter === 'all' || alert.severity === severityFilter;
    const matchesStatus =
      statusFilter === 'all' ||
      (statusFilter === 'resolved' && alert.is_resolved) ||
      (statusFilter === 'active' && !alert.is_resolved);

    return matchesSearch && matchesSeverity && matchesStatus;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <PageHeader
        title="Alerts"
        subtitle="Monitor sensor threshold triggers, full bin warnings, and hardware events."
        actions={
          <button
            type="button"
            onClick={fetchAlerts}
            className="px-3.5 py-2 rounded-lg border border-[#E4E7EC] bg-white hover:bg-[#F1F4EF] text-[#1F2933] text-xs font-semibold flex items-center gap-1.5 shadow-2xs transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5 text-[#7A8594]" />
            <span>Refresh</span>
          </button>
        }
      />

      {/* SUMMARY CHIPS */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="bg-white rounded-2xl border border-[#DCE7DE] p-5 shadow-xs flex items-center justify-between hover:border-[#8FC49A] transition-all">
          <div>
            <span className="text-xs font-semibold text-[#68766D] block">Active Alerts</span>
            <span className="text-2xl font-bold font-mono text-[#1C2B22] mt-0.5 block">{activeCount}</span>
          </div>
          <span className="w-3 h-3 rounded-full bg-[#C98922] shadow-2xs" />
        </div>

        <div className="bg-white rounded-2xl border border-[#DCE7DE] p-5 shadow-xs flex items-center justify-between hover:border-[#8FC49A] transition-all">
          <div>
            <span className="text-xs font-semibold text-[#68766D] block">High Priority</span>
            <span className="text-2xl font-bold font-mono text-[#C94B4B] mt-0.5 block">{highPriorityCount}</span>
          </div>
          <span className="w-3 h-3 rounded-full bg-[#C94B4B] shadow-2xs" />
        </div>

        <div className="bg-white rounded-2xl border border-[#DCE7DE] p-5 shadow-xs flex items-center justify-between hover:border-[#8FC49A] transition-all">
          <div>
            <span className="text-xs font-semibold text-[#68766D] block">Resolved</span>
            <span className="text-2xl font-bold font-mono text-[#2F6B4F] mt-0.5 block">{resolvedCount}</span>
          </div>
          <span className="w-3 h-3 rounded-full bg-[#2F6B4F] shadow-2xs" />
        </div>
      </div>

      {/* COLLAPSIBLE: "How Alerts Work" Info Panel */}
      <div className="rounded-2xl border border-[#DCE7DE] bg-white overflow-hidden shadow-xs">
        <button
          type="button"
          onClick={() => setShowHowItWorks(!showHowItWorks)}
          className="w-full p-4 flex items-center justify-between text-xs font-semibold text-[#1C2B22] hover:bg-[#F7FAF7] transition-colors"
        >
          <div className="flex items-center gap-2">
            <Info className="w-4 h-4 text-[#2F6B4F]" />
            <span>How Automated Alerts Work (4 Baseline Triggers)</span>
          </div>
          {showHowItWorks ? (
            <ChevronUp className="w-4 h-4 text-[#68766D]" />
          ) : (
            <ChevronDown className="w-4 h-4 text-[#68766D]" />
          )}
        </button>

        {showHowItWorks && (
          <div className="p-4 pt-0 border-t border-[#DCE7DE] text-xs text-[#68766D] bg-[#F7FAF7] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-xl bg-white border border-[#DCE7DE]">
              <span className="font-semibold text-[#1C2B22] block mb-1">1. Fill Level &ge; 80%</span>
              <p className="text-[11px] leading-relaxed">High severity overflow alert. Flags bin for immediate collection pickup.</p>
            </div>
            <div className="p-3.5 rounded-xl bg-white border border-[#DCE7DE]">
              <span className="font-semibold text-[#1C2B22] block mb-1">2. Sensor Offline</span>
              <p className="text-[11px] leading-relaxed">Triggered if ultrasonic echo times out for more than 15 consecutive seconds.</p>
            </div>
            <div className="p-3.5 rounded-xl bg-white border border-[#DCE7DE]">
              <span className="font-semibold text-[#1C2B22] block mb-1">3. Low Confidence &lt; 70%</span>
              <p className="text-[11px] leading-relaxed">Optical classification below safety threshold; bin lid remains stationary.</p>
            </div>
            <div className="p-3.5 rounded-xl bg-white border border-[#DCE7DE]">
              <span className="font-semibold text-[#1C2B22] block mb-1">4. Full Bin Safety Lock</span>
              <p className="text-[11px] leading-relaxed">Attempts to open a full bin are blocked by firmware safety guards.</p>
            </div>
          </div>
        )}
      </div>

      {simulationToast && (
        <div className="p-3.5 rounded-xl bg-[#E5F1E7] border border-[#8FC49A]/50 text-xs text-[#173D2B] font-semibold flex items-center gap-2 animate-in fade-in shadow-xs">
          <CheckCircle className="w-4 h-4 shrink-0 text-[#2F6B4F]" />
          <span>{simulationToast}</span>
        </div>
      )}

      {/* SEARCH AND FILTERS IN ONE ROW */}
      <div className="bg-white rounded-2xl border border-[#DCE7DE] p-3.5 shadow-xs flex flex-col md:flex-row items-center justify-between gap-3 text-xs">
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-[#68766D] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search alerts by message, bin, or type..."
            className="w-full pl-9 pr-3.5 py-1.5 rounded-xl border border-[#DCE7DE] bg-[#F7FAF7] text-xs text-[#1C2B22] placeholder:text-[#68766D] focus:outline-hidden focus:ring-1 focus:ring-[#2F6B4F]"
          />
        </div>

        <div className="flex items-center gap-2.5 w-full md:w-auto justify-end flex-wrap">
          <div className="flex items-center gap-1.5">
            <span className="text-[#68766D] hidden sm:inline">Severity:</span>
            <select
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-[#DCE7DE] bg-[#F7FAF7] text-xs text-[#1C2B22] focus:outline-hidden focus:ring-1 focus:ring-[#2F6B4F]"
            >
              <option value="all">All Severities</option>
              <option value="high">High (Full &ge;80% / Offline)</option>
              <option value="medium">Medium (Warning / Low Conf)</option>
              <option value="low">Low (Routine)</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-[#68766D] hidden sm:inline">Status:</span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-[#DCE7DE] bg-[#F7FAF7] text-xs text-[#1C2B22] focus:outline-hidden focus:ring-1 focus:ring-[#2F6B4F]"
            >
              <option value="all">All Statuses</option>
              <option value="active">Active Only</option>
              <option value="resolved">Resolved Only</option>
            </select>
          </div>
        </div>
      </div>

      {/* ALERTS LIST */}
      <div className="bg-white rounded-2xl border border-[#DCE7DE] overflow-hidden shadow-xs">
        {loading ? (
          <div className="p-12 text-center text-xs text-[#68766D] animate-pulse">Loading system alerts...</div>
        ) : filteredAlerts.length > 0 ? (
          <div className="divide-y divide-[#DCE7DE]/70">
            {filteredAlerts.map((alert) => {
              const isResolved = alert.is_resolved;
              const isHigh = alert.severity === 'high' && !isResolved;

              return (
                <div
                  key={alert.id}
                  className={`p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors ${
                    isResolved
                      ? 'bg-white opacity-75 hover:opacity-100'
                      : isHigh
                      ? 'bg-[#FDECEC]/30 hover:bg-[#FDECEC]/50'
                      : 'bg-white hover:bg-[#F7FAF7]'
                  }`}
                >
                  <div className="space-y-1.5 max-w-2xl">
                    <div className="flex flex-wrap items-center gap-2">
                      <SeverityBadge severity={alert.severity} />
                      <span className="text-[11px] font-mono text-[#68766D]">
                        {formatDateTime(alert.created_at)}
                      </span>
                      <span className="text-[11px] font-mono font-medium px-2 py-0.5 rounded-md bg-[#F7FAF7] border border-[#DCE7DE] text-[#68766D]">
                        {alert.alert_type}
                      </span>
                      {alert.bin_id && (
                        <span className="text-[11px] font-mono text-[#2F6B4F] font-semibold">
                          Node: {alert.bin_id}
                        </span>
                      )}
                    </div>
                    <h3 className="font-semibold text-[#1C2B22] text-sm leading-snug">
                      {alert.message}
                    </h3>
                    {isResolved && (
                      <p className="text-[11px] text-[#2F6B4F] flex items-center gap-1 font-semibold">
                        <CheckCheck className="w-3.5 h-3.5" />
                        <span>Resolved at {formatDateTime(alert.resolved_at)}</span>
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {alert.bin_id && !isResolved && (
                      <button
                        type="button"
                        onClick={() => setTaskingAlert(alert)}
                        className="px-3.5 py-1.5 rounded-xl border border-[#DCE7DE] bg-white hover:bg-[#F7FAF7] text-[#1C2B22] text-xs font-semibold shadow-2xs flex items-center gap-1.5 transition-all"
                      >
                        <Truck className="w-3.5 h-3.5 text-[#527A8A]" />
                        <span>Create Task</span>
                      </button>
                    )}

                    {isResolved ? (
                      <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#E5F1E7] text-[#173D2B] border border-[#8FC49A]/50 text-xs font-semibold">
                        <CheckCircle className="w-3.5 h-3.5 text-[#2F6B4F]" />
                        <span>Resolved</span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setResolvingAlert(alert)}
                        className="px-3.5 py-1.5 rounded-xl bg-[#2F6B4F] hover:bg-[#173D2B] text-white text-xs font-semibold transition-all shadow-2xs"
                      >
                        Resolve Alert
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="p-10">
            <EmptyState
              title="No Alerts Found"
              description="No anomaly alerts match your search or filter settings."
            />
          </div>
        )}
      </div>

      {/* Confirmation Dialog: Resolve Alert */}
      {resolvingAlert && (
        <div className="fixed inset-0 z-50 bg-[#1F2933]/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full border border-[#E4E7EC] p-6 shadow-xl animate-in zoom-in-95">
            <div className="flex items-center gap-2 pb-3 border-b border-[#E4E7EC] text-[#1F2933] font-semibold text-sm">
              <CheckCircle className="w-5 h-5 text-[#3F6B4F]" />
              <span>Confirm Alert Resolution</span>
            </div>
            <div className="mt-4 space-y-3 text-xs">
              <p className="text-[#667085] leading-relaxed">
                Are you sure you want to resolve this alert condition?
              </p>
              <p className="p-3 rounded-lg bg-[#F7F8F6] border border-[#E4E7EC] text-xs text-[#1F2933] font-medium">
                {resolvingAlert.message}
              </p>
              <div className="flex justify-end gap-2 pt-3 border-t border-[#E4E7EC]">
                <button
                  type="button"
                  onClick={() => setResolvingAlert(null)}
                  className="px-3.5 py-2 rounded-lg border border-[#E4E7EC] text-[#667085] hover:bg-[#F1F4EF] font-medium"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleResolveAlert}
                  className="px-4 py-2 rounded-lg bg-[#3F6B4F] hover:bg-[#31563E] text-white font-semibold"
                >
                  Confirm Resolution
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Dialog: Create Collection Task from Alert */}
      {taskingAlert && (
        <div className="fixed inset-0 z-50 bg-[#1F2933]/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full border border-[#E4E7EC] p-6 shadow-xl animate-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-[#E4E7EC]">
              <h3 className="font-semibold text-sm text-[#1F2933] flex items-center gap-2">
                <Truck className="w-4 h-4 text-[#3F6B4F]" />
                <span>Create Collection Task &bull; {taskingAlert.bin_id}</span>
              </h3>
              <button
                type="button"
                onClick={() => setTaskingAlert(null)}
                className="p-1 text-[#98A2B3] hover:bg-[#F1F4EF] rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="mt-4 space-y-3 text-xs">
              <p className="text-[#667085]">
                Dispatch a sanitation vehicle to clear this alert condition.
              </p>
              <div>
                <label className="font-medium text-[#1F2933] block mb-1">
                  Assign Sanitation Driver:
                </label>
                <input
                  type="text"
                  value={driverName}
                  onChange={(e) => setDriverName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#E4E7EC] bg-[#F7F8F6] text-[#1F2933]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-[#E4E7EC]">
                <button
                  type="button"
                  onClick={() => setTaskingAlert(null)}
                  className="px-3.5 py-2 rounded-lg border border-[#E4E7EC] text-[#667085] hover:bg-[#F1F4EF] font-medium"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleCreateCollectionTask}
                  className="px-4 py-2 rounded-lg bg-[#3F6B4F] hover:bg-[#31563E] text-white font-semibold"
                >
                  Schedule Dispatch
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
