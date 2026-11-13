'use client';

import React, { useState, useEffect } from 'react';
import {
  Plus,
  CheckCircle,
  Clock,
  UserCheck,
  RefreshCw,
  X,
  MapPin,
  Check,
} from 'lucide-react';
import { CollectionStatusBadge, SeverityBadge } from '@/components/common/StatusBadge';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState } from '@/components/common/EmptyState';
import { formatDateTime } from '@/lib/utils';
import { CollectionTask, CollectionStatus, AlertSeverity } from '@/types';
import { BinExtended } from '@/lib/bin-service';

export default function CorporationCollectionsPage() {
  const [tasks, setTasks] = useState<CollectionTask[]>([]);
  const [bins, setBins] = useState<BinExtended[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Create Task Modal state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newBinId, setNewBinId] = useState('');
  const [newPriority, setNewPriority] = useState<AlertSeverity>('high');
  const [newAssignee, setNewAssignee] = useState('Sanitation Truck #1');

  // Confirmation dialog state for completing/assigning task
  const [confirmCollectTask, setConfirmCollectTask] = useState<CollectionTask | null>(null);
  const [assigningTask, setAssigningTask] = useState<CollectionTask | null>(null);
  const [assigneeName, setAssigneeName] = useState('Sanitation Truck #3');

  const fetchData = async () => {
    try {
      const [tasksRes, binsRes] = await Promise.all([
        fetch('/api/collection-tasks'),
        fetch('/api/bins'),
      ]);

      if (tasksRes.ok) {
        const data = await tasksRes.json();
        setTasks(data.tasks || []);
      }
      if (binsRes.ok) {
        const data = await binsRes.json();
        setBins(data.bins || []);
        if (data.bins?.length > 0 && !newBinId) {
          setNewBinId(data.bins[0].id);
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBinId) return;

    try {
      const res = await fetch('/api/collection-tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bin_id: newBinId,
          priority: newPriority,
          assigned_to: newAssignee,
        }),
      });

      if (res.ok) {
        setToastMessage(`New collection dispatch scheduled for bin ${newBinId}.`);
        setShowCreateModal(false);
        fetchData();
        setTimeout(() => setToastMessage(null), 3500);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleUpdateStatus = async (
    taskId: string,
    newStatus: CollectionStatus,
    driver?: string | null
  ) => {
    try {
      const res = await fetch(`/api/collection-tasks/${taskId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: newStatus,
          assigned_to: driver !== undefined ? driver : undefined,
        }),
      });

      if (res.ok) {
        setToastMessage(`Task ${taskId} updated to ${newStatus.toUpperCase()}.`);
        setConfirmCollectTask(null);
        setAssigningTask(null);
        fetchData();
        setTimeout(() => setToastMessage(null), 3500);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const getBinData = (binId: string) => {
    return bins.find((item) => item.id === binId || item.bin_code === binId);
  };

  const pendingCount = tasks.filter((t) => t.status === 'pending').length;
  const assignedCount = tasks.filter((t) => t.status === 'assigned').length;
  const collectedCount = tasks.filter((t) => t.status === 'collected').length;

  const filteredTasks = tasks.filter((t) => {
    if (statusFilter === 'all') return true;
    return t.status === statusFilter;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <PageHeader
        title="Collection Tasks"
        subtitle="Schedule and track pickups for bins requiring service."
        actions={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={fetchData}
              className="px-3 py-2 rounded-lg border border-[#E4E7EC] bg-white hover:bg-[#F1F4EF] text-[#1F2933] text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-2xs"
            >
              <RefreshCw className="w-3.5 h-3.5 text-[#7A8594]" />
              <span>Sync</span>
            </button>
            <button
              type="button"
              onClick={() => setShowCreateModal(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#3F6B4F] hover:bg-[#31563E] text-white text-xs font-semibold shadow-2xs transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Create Task</span>
            </button>
          </div>
        }
      />

      {toastMessage && (
        <div className="p-3.5 rounded-xl bg-[#EAF5EC] border border-[#CDE0D0] text-xs text-[#4C8B5C] font-semibold flex items-center gap-2 animate-in fade-in">
          <CheckCircle className="w-4 h-4 text-[#4C8B5C] shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* SEGMENTED FILTER CONTROLS */}
      <div className="bg-white rounded-xl border border-[#E4E7EC] p-1.5 shadow-2xs flex items-center gap-1 max-w-lg">
        <button
          type="button"
          onClick={() => setStatusFilter('all')}
          className={`flex-1 py-2 px-3 rounded-lg text-xs font-medium transition-colors text-center ${
            statusFilter === 'all'
              ? 'bg-[#E7F0E8] text-[#3F6B4F] font-semibold'
              : 'text-[#667085] hover:text-[#1F2933]'
          }`}
        >
          All ({tasks.length})
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('pending')}
          className={`flex-1 py-2 px-3 rounded-lg text-xs font-medium transition-colors text-center ${
            statusFilter === 'pending'
              ? 'bg-[#FFF6E5] text-[#C98922] font-semibold'
              : 'text-[#667085] hover:text-[#1F2933]'
          }`}
        >
          Pending ({pendingCount})
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('assigned')}
          className={`flex-1 py-2 px-3 rounded-lg text-xs font-medium transition-colors text-center ${
            statusFilter === 'assigned'
              ? 'bg-[#EAF2F5] text-[#527A8A] font-semibold'
              : 'text-[#667085] hover:text-[#1F2933]'
          }`}
        >
          Assigned ({assignedCount})
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('collected')}
          className={`flex-1 py-2 px-3 rounded-lg text-xs font-medium transition-colors text-center ${
            statusFilter === 'collected'
              ? 'bg-[#EAF5EC] text-[#4C8B5C] font-semibold'
              : 'text-[#667085] hover:text-[#1F2933]'
          }`}
        >
          Collected ({collectedCount})
        </button>
      </div>

      {/* TASKS LIST */}
      <div className="bg-white rounded-xl border border-[#E4E7EC] overflow-hidden shadow-2xs">
        {loading ? (
          <div className="p-12 text-center text-xs text-[#98A2B3] animate-pulse">
            Loading collection tasks...
          </div>
        ) : filteredTasks.length > 0 ? (
          <div className="divide-y divide-[#E4E7EC]/70">
            {filteredTasks.map((task) => {
              const bin = getBinData(task.bin_id);
              const fillLevel = bin?.fill_level ?? 85;

              return (
                <div
                  key={task.id}
                  className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-5 hover:bg-[#F7F8F6]/60 transition-colors"
                >
                  <div className="space-y-2 flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <CollectionStatusBadge status={task.status} />
                      <SeverityBadge severity={task.priority} />
                      <span className="text-xs font-mono font-medium text-[#1F2933]">
                        {task.bin_id}
                      </span>
                      {bin && (
                        <span className="text-xs text-[#667085]">
                          &bull; {bin.bin_name}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-y-1 gap-x-4 text-xs text-[#667085]">
                      {bin?.location_name && (
                        <div className="flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-[#98A2B3]" />
                          <span>{bin.location_name}</span>
                        </div>
                      )}
                      <div className="flex items-center gap-1">
                        <span>Fill Level:</span>
                        <strong className="text-[#1F2933] font-mono">{fillLevel}%</strong>
                      </div>
                      <div className="flex items-center gap-1">
                        <UserCheck className="w-3.5 h-3.5 text-[#98A2B3]" />
                        <span>Driver: <strong className="text-[#1F2933]">{task.assigned_to || 'Unassigned'}</strong></span>
                      </div>
                      <div className="flex items-center gap-1 text-[#98A2B3]">
                        <Clock className="w-3 h-3" />
                        <span>{formatDateTime(task.created_at)}</span>
                      </div>
                    </div>

                    {/* Slim Progress Pipeline: Pending → Assigned → Collected */}
                    <div className="pt-2 flex items-center gap-2 max-w-md">
                      <div className="flex items-center gap-1.5 text-[11px] font-medium">
                        <span className="w-2 h-2 rounded-full bg-[#C98922]" />
                        <span className={task.status === 'pending' ? 'text-[#C98922] font-semibold' : 'text-[#98A2B3]'}>Pending</span>
                      </div>
                      <span className="text-[#D0D5DD]">&rarr;</span>
                      <div className="flex items-center gap-1.5 text-[11px] font-medium">
                        <span className={`w-2 h-2 rounded-full ${task.status === 'assigned' || task.status === 'collected' ? 'bg-[#527A8A]' : 'bg-[#D0D5DD]'}`} />
                        <span className={task.status === 'assigned' ? 'text-[#527A8A] font-semibold' : 'text-[#98A2B3]'}>Assigned</span>
                      </div>
                      <span className="text-[#D0D5DD]">&rarr;</span>
                      <div className="flex items-center gap-1.5 text-[11px] font-medium">
                        <span className={`w-2 h-2 rounded-full ${task.status === 'collected' ? 'bg-[#4C8B5C]' : 'bg-[#D0D5DD]'}`} />
                        <span className={task.status === 'collected' ? 'text-[#4C8B5C] font-semibold' : 'text-[#98A2B3]'}>Collected</span>
                      </div>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-2 shrink-0">
                    {task.status === 'pending' && (
                      <button
                        type="button"
                        onClick={() => setAssigningTask(task)}
                        className="px-3 py-1.5 rounded-lg border border-[#E4E7EC] bg-white hover:bg-[#F1F4EF] text-[#1F2933] text-xs font-semibold shadow-2xs transition-colors"
                      >
                        Assign Driver
                      </button>
                    )}

                    {task.status !== 'collected' && (
                      <button
                        type="button"
                        onClick={() => setConfirmCollectTask(task)}
                        className="px-3.5 py-1.5 rounded-lg bg-[#3F6B4F] hover:bg-[#31563E] text-white text-xs font-semibold shadow-2xs transition-colors flex items-center gap-1"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Mark Collected</span>
                      </button>
                    )}

                    {task.status === 'collected' && (
                      <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#EAF5EC] text-[#4C8B5C] border border-[#CDE0D0] text-xs font-medium">
                        <CheckCircle className="w-3.5 h-3.5" />
                        <span>Completed</span>
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="p-10">
            <EmptyState
              title="No Collection Tasks"
              description="No tasks found matching the selected status filter."
            />
          </div>
        )}
      </div>

      {/* Modal: Create Task */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-[#1F2933]/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full border border-[#E4E7EC] p-6 shadow-xl animate-in zoom-in-95">
            <div className="flex items-center justify-between pb-3.5 border-b border-[#E4E7EC]">
              <h3 className="font-semibold text-sm text-[#1F2933]">
                Schedule New Collection Dispatch
              </h3>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="p-1 rounded-lg text-[#98A2B3] hover:bg-[#F1F4EF]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateTask} className="mt-4 space-y-4 text-xs">
              <div>
                <label className="font-medium text-[#1F2933] block mb-1">
                  Target Bin Node:
                </label>
                <select
                  value={newBinId}
                  onChange={(e) => setNewBinId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#E4E7EC] bg-[#F7F8F6] text-[#1F2933]"
                  required
                >
                  {bins.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.bin_name} ({b.bin_code}) &bull; {b.fill_level}%
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="font-medium text-[#1F2933] block mb-1">
                  Dispatch Priority:
                </label>
                <select
                  value={newPriority}
                  onChange={(e) => setNewPriority(e.target.value as AlertSeverity)}
                  className="w-full px-3 py-2 rounded-lg border border-[#E4E7EC] bg-[#F7F8F6] text-[#1F2933]"
                >
                  <option value="high">High (Urgent overflow mitigation)</option>
                  <option value="medium">Medium (Next standard route)</option>
                  <option value="low">Low (Routine maintenance)</option>
                </select>
              </div>

              <div>
                <label className="font-medium text-[#1F2933] block mb-1">
                  Assigned Driver / Truck:
                </label>
                <input
                  type="text"
                  value={newAssignee}
                  onChange={(e) => setNewAssignee(e.target.value)}
                  placeholder="e.g. Sanitation Vehicle #2"
                  className="w-full px-3 py-2 rounded-lg border border-[#E4E7EC] bg-[#F7F8F6] text-[#1F2933]"
                  required
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-[#E4E7EC]">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-3.5 py-2 rounded-lg border border-[#E4E7EC] text-[#667085] hover:bg-[#F1F4EF] font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#3F6B4F] hover:bg-[#31563E] text-white font-semibold"
                >
                  Create Task
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Assign Driver */}
      {assigningTask && (
        <div className="fixed inset-0 z-50 bg-[#1F2933]/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full border border-[#E4E7EC] p-6 shadow-xl animate-in zoom-in-95">
            <div className="flex items-center justify-between pb-3.5 border-b border-[#E4E7EC]">
              <h3 className="font-semibold text-sm text-[#1F2933]">
                Assign Collection Vehicle
              </h3>
              <button
                type="button"
                onClick={() => setAssigningTask(null)}
                className="p-1 rounded-lg text-[#98A2B3] hover:bg-[#F1F4EF]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-xs">
              <div>
                <label className="font-medium text-[#1F2933] block mb-1">
                  Driver Name or Vehicle ID:
                </label>
                <input
                  type="text"
                  value={assigneeName}
                  onChange={(e) => setAssigneeName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#E4E7EC] bg-[#F7F8F6] text-[#1F2933]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-[#E4E7EC]">
                <button
                  type="button"
                  onClick={() => setAssigningTask(null)}
                  className="px-3.5 py-2 rounded-lg border border-[#E4E7EC] text-[#667085] hover:bg-[#F1F4EF] font-medium"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => handleUpdateStatus(assigningTask.id, 'assigned', assigneeName)}
                  className="px-4 py-2 rounded-lg bg-[#3F6B4F] hover:bg-[#31563E] text-white font-semibold"
                >
                  Confirm Assignment
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Dialog: Mark as Collected */}
      {confirmCollectTask && (
        <div className="fixed inset-0 z-50 bg-[#1F2933]/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full border border-[#E4E7EC] p-6 shadow-xl animate-in zoom-in-95">
            <div className="flex items-center gap-2 pb-3 border-b border-[#E4E7EC] text-[#1F2933] font-semibold text-sm">
              <CheckCircle className="w-5 h-5 text-[#3F6B4F]" />
              <span>Confirm Completion of Task</span>
            </div>
            <div className="mt-4 space-y-3 text-xs">
              <p className="text-[#667085] leading-relaxed">
                Confirm that <strong>{confirmCollectTask.bin_id}</strong> has been emptied and restored to zero capacity?
              </p>
              <div className="flex justify-end gap-2 pt-3 border-t border-[#E4E7EC]">
                <button
                  type="button"
                  onClick={() => setConfirmCollectTask(null)}
                  className="px-3.5 py-2 rounded-lg border border-[#E4E7EC] text-[#667085] hover:bg-[#F1F4EF] font-medium"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => handleUpdateStatus(confirmCollectTask.id, 'collected')}
                  className="px-4 py-2 rounded-lg bg-[#3F6B4F] hover:bg-[#31563E] text-white font-semibold"
                >
                  Confirm Collected
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
