'use client';

import React, { useState, useEffect } from 'react';
import {
  Brain,
  Search,
  CheckCircle,
  XCircle,
  Clock,
  Download,
  AlertCircle,
  X,
  FileSpreadsheet,
  Info,
  Eye,
  RefreshCw,
} from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState } from '@/components/common/EmptyState';
import { ModelFeedback, FeedbackStatus } from '@/types';
import { formatDateTime } from '@/lib/utils';

export default function CorporationModelFeedbackPage() {
  const [feedbackList, setFeedbackList] = useState<ModelFeedback[]>([]);
  const [metrics, setMetrics] = useState({
    pendingReview: 0,
    approved: 0,
    rejected: 0,
    readyForRetraining: 0,
    total: 0,
  });
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<FeedbackStatus | 'all'>('all');
  const [classFilter, setClassFilter] = useState<string>('all');

  // Detail Modal State
  const [selectedItem, setSelectedItem] = useState<ModelFeedback | null>(null);

  // Confirmation Dialog States
  const [confirmAction, setConfirmAction] = useState<{
    type: 'approve' | 'reject' | 'export_one';
    item: ModelFeedback;
  } | null>(null);
  const [isProcessingAction, setIsProcessingAction] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const fetchFeedback = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/model-feedback');
      if (res.ok) {
        const json = await res.json();
        setFeedbackList(json.data || []);
        if (json.metrics) {
          setMetrics(json.metrics);
        }
      }
    } catch (err) {
      console.error('Failed to fetch model feedback:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFeedback();
  }, []);

  const handleStatusUpdate = async (id: string, newStatus: FeedbackStatus, notes?: string) => {
    setIsProcessingAction(true);
    try {
      const res = await fetch(`/api/model-feedback/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus, notes }),
      });

      if (res.ok) {
        setToastMessage(`Feedback record updated to "${newStatus}".`);
        setConfirmAction(null);
        if (selectedItem?.id === id) {
          setSelectedItem(null);
        }
        await fetchFeedback();
      } else {
        const errJson = await res.json().catch(() => ({}));
        alert(errJson.error || 'Failed to update feedback status.');
      }
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Error updating feedback');
    } finally {
      setIsProcessingAction(false);
    }
  };

  const handleExportCsv = async () => {
    try {
      const res = await fetch('/api/model-feedback?export=true');
      if (res.ok) {
        const blob = await res.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `model_retraining_manifest_${Date.now()}.csv`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.URL.revokeObjectURL(url);
        setToastMessage('Export manifest generated: for offline retraining only.');
        await fetchFeedback();
      } else {
        const errJson = await res.json().catch(() => ({}));
        alert(errJson.error || 'Failed to export approved feedback.');
      }
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Error generating export');
    }
  };

  // Filtered feedback
  const filteredList = feedbackList.filter((fb) => {
    if (statusFilter !== 'all' && fb.status !== statusFilter) return false;
    if (classFilter !== 'all' && fb.corrected_class !== classFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const matchClass = fb.corrected_class.toLowerCase().includes(q);
      const matchRaw = (fb.raw_model_class || '').toLowerCase().includes(q);
      const matchNotes = (fb.notes || '').toLowerCase().includes(q);
      const matchId = fb.id.toLowerCase().includes(q);
      if (!matchClass && !matchRaw && !matchNotes && !matchId) return false;
    }
    return true;
  });

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <PageHeader
          title="Active Learning Feedback Review"
          subtitle="Human-in-the-loop audit desk for evaluating user waste classifications before offline model retraining."
        />
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={fetchFeedback}
            className="p-2 rounded-xl border border-[#DCE7DE] bg-white text-[#68766D] hover:text-[#1C2B22] hover:bg-[#F7FAF7] transition-all shadow-2xs"
            title="Refresh feedback list"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={metrics.approved === 0}
            className="px-4 py-2 rounded-xl bg-[#2F6B4F] hover:bg-[#173D2B] text-white text-xs font-semibold flex items-center gap-1.5 shadow-2xs disabled:opacity-40 transition-all hover:scale-[1.01]"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Retraining Manifest ({metrics.approved})</span>
          </button>
        </div>
      </div>

      {/* Toast Notification */}
      {toastMessage && (
        <div className="p-3.5 rounded-xl bg-[#E5F1E7] border border-[#8FC49A]/50 text-[#173D2B] text-xs flex items-center justify-between shadow-2xs animate-in fade-in">
          <div className="flex items-center gap-2 font-medium">
            <CheckCircle className="w-4 h-4 text-[#2F6B4F] shrink-0" />
            <span>{toastMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            className="p-1 text-[#173D2B] hover:bg-[#8FC49A]/30 rounded-lg transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Pending Review */}
        <div className="bg-white rounded-2xl border border-[#DCE7DE] p-5 shadow-xs flex items-center justify-between hover:border-[#8FC49A] transition-all">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#68766D] block">
              Pending Review
            </span>
            <span className="text-2xl font-bold font-mono text-[#8F5F11] mt-0.5 block">
              {metrics.pendingReview}
            </span>
            <span className="text-[10px] text-[#68766D]">Awaiting officer audit</span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[#FFF6E5] text-[#8F5F11] flex items-center justify-center border border-[#FDE3B5]">
            <Clock className="w-5 h-5" />
          </div>
        </div>

        {/* Approved */}
        <div className="bg-white rounded-2xl border border-[#DCE7DE] p-5 shadow-xs flex items-center justify-between hover:border-[#8FC49A] transition-all">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#68766D] block">
              Approved
            </span>
            <span className="text-2xl font-bold font-mono text-[#2F6B4F] mt-0.5 block">
              {metrics.approved}
            </span>
            <span className="text-[10px] text-[#68766D]">Verified for dataset</span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[#E5F1E7] text-[#2F6B4F] flex items-center justify-center border border-[#8FC49A]/50">
            <CheckCircle className="w-5 h-5" />
          </div>
        </div>

        {/* Rejected */}
        <div className="bg-white rounded-2xl border border-[#DCE7DE] p-5 shadow-xs flex items-center justify-between hover:border-[#8FC49A] transition-all">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#68766D] block">
              Rejected
            </span>
            <span className="text-2xl font-bold font-mono text-[#C94B4B] mt-0.5 block">
              {metrics.rejected}
            </span>
            <span className="text-[10px] text-[#68766D]">Inaccurate corrections</span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[#FDECEC] text-[#C94B4B] flex items-center justify-center border border-[#F9CDCD]">
            <XCircle className="w-5 h-5" />
          </div>
        </div>

        {/* Ready for Retraining */}
        <div className="bg-white rounded-2xl border border-[#DCE7DE] p-5 shadow-xs flex items-center justify-between hover:border-[#8FC49A] transition-all">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#68766D] block">
              Ready for Retraining
            </span>
            <span className="text-2xl font-bold font-mono text-[#527A8A] mt-0.5 block">
              {metrics.readyForRetraining}
            </span>
            <span className="text-[10px] text-[#68766D]">Offline manifest pool</span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[#EAF2F5] text-[#527A8A] flex items-center justify-center border border-[#CFE1E8]">
            <Brain className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Model Retraining Policy Notice Banner */}
      <div className="p-4 rounded-2xl bg-white border border-[#DCE7DE] text-xs flex items-start gap-3 shadow-xs">
        <Info className="w-4 h-4 text-[#2F6B4F] shrink-0 mt-0.5" />
        <div className="space-y-0.5 text-[#68766D] leading-relaxed">
          <strong className="text-[#1C2B22]">Active Learning Architecture Contract:</strong>
          <p className="text-[11px]">
            User corrections do not hot-reload or instantly retrain the operational MobileNetV2 model.
            Approved samples accumulate in this audit review desk and are periodically exported as a clean CSV manifest
            for verified offline model retraining cycles.
          </p>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white rounded-2xl border border-[#DCE7DE] p-3.5 shadow-xs flex flex-col md:flex-row items-center justify-between gap-3 text-xs">
        <div className="relative w-full md:w-80">
          <Search className="w-3.5 h-3.5 text-[#68766D] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search feedback, classes, notes..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3.5 py-1.5 rounded-xl border border-[#DCE7DE] bg-[#F7FAF7] text-xs text-[#1C2B22] placeholder:text-[#68766D] focus:outline-hidden focus:ring-1 focus:ring-[#2F6B4F]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto justify-end">
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] text-[#68766D]">Status:</span>
            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as FeedbackStatus | 'all')}
              className="px-3 py-1.5 rounded-xl border border-[#DCE7DE] bg-white text-xs text-[#1C2B22] focus:outline-hidden focus:ring-1 focus:ring-[#2F6B4F]"
            >
              <option value="all">All Statuses</option>
              <option value="pending_review">Pending Review</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
              <option value="exported_for_training">Exported</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-[11px] text-[#68766D]">Class:</span>
            <select
              aria-label="Filter by corrected class"
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-[#DCE7DE] bg-white text-xs text-[#1C2B22] focus:outline-hidden focus:ring-1 focus:ring-[#2F6B4F]"
            >
              <option value="all">All Classes</option>
              <option value="Bouteille_plastique">Plastic Bottle</option>
              <option value="Brique_en_carton">Carton Packaging</option>
              <option value="Emballage_metallique">Metal Packaging</option>
              <option value="Ordure_ménagère">Mixed Waste</option>
              <option value="Papier_Carton">Paper / Cardboard</option>
              <option value="Verre">Glass</option>
              <option value="organic">Organic</option>
            </select>
          </div>
        </div>
      </div>

      {/* Feedback Table / List */}
      <div className="bg-white rounded-2xl border border-[#DCE7DE] overflow-hidden shadow-xs">
        {loading ? (
          <div className="py-16 text-center text-xs text-[#68766D]">
            <div className="w-7 h-7 border-2 border-[#2F6B4F] border-t-transparent rounded-full animate-spin mx-auto mb-2" />
            <span>Loading active learning feedback...</span>
          </div>
        ) : filteredList.length === 0 ? (
          <div className="p-8">
            <EmptyState
              title="No Feedback Records Found"
              description="No user active learning feedback records match the current filter criteria."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#DCE7DE] bg-[#F7FAF7] text-[#68766D] text-[11px] font-semibold uppercase tracking-wider">
                  <th className="py-3 px-4">Item ID</th>
                  <th className="py-3 px-4">Original AI Prediction</th>
                  <th className="py-3 px-4">User Correction</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Submitted</th>
                  <th className="py-3 px-4 text-right">Review Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE7DE]/70">
                {filteredList.map((fb) => {
                  const isPending = fb.status === 'pending_review';
                  const isApproved = fb.status === 'approved';

                  return (
                    <tr key={fb.id} className="hover:bg-[#F7FAF7] transition-colors">
                      <td className="py-3 px-4">
                        <span className="font-mono font-semibold text-[#1C2B22] text-[11px]">
                          {fb.id.slice(0, 12)}
                        </span>
                        <span className="text-[10px] text-[#68766D] block">
                          {fb.feedback_source}
                        </span>
                      </td>

                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1.5 font-medium text-[#68766D]">
                          <span>{fb.raw_model_class || 'UNKNOWN'}</span>
                          <span className="font-mono text-[10px] px-1.5 py-0.5 rounded-md bg-[#F7FAF7] border border-[#DCE7DE] text-[#68766D]">
                            {fb.model_confidence !== null ? `${(fb.model_confidence * 100).toFixed(0)}%` : '—'}
                          </span>
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <span className="font-semibold text-[#1C2B22]">
                          {fb.corrected_class}
                        </span>
                        {fb.notes && (
                          <span className="text-[10px] text-[#68766D] block truncate max-w-xs">
                            &quot;{fb.notes}&quot;
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wide border ${
                            fb.status === 'approved'
                              ? 'bg-[#E5F1E7] text-[#173D2B] border-[#8FC49A]/50'
                              : fb.status === 'rejected'
                              ? 'bg-[#FDECEC] text-[#C94B4B] border-[#F9CDCD]'
                              : fb.status === 'exported_for_training'
                              ? 'bg-[#EAF2F5] text-[#1C3A4B] border-[#BFD5DE]'
                              : 'bg-[#FFF6E5] text-[#8F5F11] border-[#FDE3B5]'
                          }`}
                        >
                          {fb.status.replace(/_/g, ' ')}
                        </span>
                      </td>

                      <td className="py-3 px-4 text-[#68766D] text-[11px]">
                        {formatDateTime(fb.created_at)}
                      </td>

                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSelectedItem(fb)}
                            className="p-1.5 rounded-xl border border-[#DCE7DE] text-[#68766D] hover:text-[#1C2B22] hover:bg-white transition-all"
                            title="View details"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>

                          {isPending && (
                            <>
                              <button
                                type="button"
                                onClick={() => setConfirmAction({ type: 'approve', item: fb })}
                                className="px-2.5 py-1 rounded-xl bg-[#E5F1E7] hover:bg-[#8FC49A]/40 text-[#173D2B] font-semibold text-[11px] border border-[#8FC49A]/50 transition-all"
                              >
                                Approve
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmAction({ type: 'reject', item: fb })}
                                className="px-2.5 py-1 rounded-xl bg-[#FDECEC] hover:bg-[#F9CDCD] text-[#C94B4B] font-semibold text-[11px] border border-[#F9CDCD] transition-all"
                              >
                                Reject
                              </button>
                            </>
                          )}

                          {isApproved && (
                            <button
                              type="button"
                              onClick={() => setConfirmAction({ type: 'export_one', item: fb })}
                              className="px-2.5 py-1 rounded-xl bg-[#EAF2F5] hover:bg-[#BFD5DE] text-[#1C3A4B] font-semibold text-[11px] border border-[#BFD5DE] transition-all"
                            >
                              Mark Exported
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* DETAIL MODAL */}
      {selectedItem && (
        <div className="fixed inset-0 z-50 bg-[#102C20]/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full border border-[#DCE7DE] shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="p-4 border-b border-[#DCE7DE] flex items-center justify-between bg-[#F7FAF7]">
              <div className="flex items-center gap-2">
                <Brain className="w-4 h-4 text-[#2F6B4F]" />
                <span className="font-semibold text-xs text-[#1C2B22]">Feedback Inspection</span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedItem(null)}
                className="p-1 rounded-xl hover:bg-[#DCE7DE] text-[#68766D] transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              {/* Image Preview if available */}
              {selectedItem.image_url ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={selectedItem.image_url}
                  alt="Scanned item preview"
                  className="w-full aspect-16/9 object-contain rounded-xl bg-[#F7FAF7] border border-[#DCE7DE]"
                />
              ) : (
                <div className="p-4 rounded-xl bg-[#F7FAF7] border border-[#DCE7DE] text-center text-[#68766D] text-[11px]">
                  Intake camera capture stored in local buffer
                </div>
              )}

              <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-[#F7FAF7] border border-[#DCE7DE]">
                <div>
                  <span className="text-[10px] uppercase text-[#68766D] font-semibold block">
                    Original AI Prediction
                  </span>
                  <span className="text-sm font-bold text-[#68766D]">
                    {selectedItem.raw_model_class || 'UNKNOWN'}
                  </span>
                  <span className="text-[10px] font-mono text-[#68766D] block">
                    Confidence: {selectedItem.model_confidence !== null ? `${(selectedItem.model_confidence * 100).toFixed(1)}%` : 'N/A'}
                  </span>
                </div>

                <div>
                  <span className="text-[10px] uppercase text-[#68766D] font-semibold block">
                    User Corrected Class
                  </span>
                  <span className="text-sm font-bold text-[#2F6B4F]">
                    {selectedItem.corrected_class}
                  </span>
                  <span className="text-[10px] text-[#68766D] block">
                    Source: {selectedItem.feedback_source}
                  </span>
                </div>
              </div>

              {selectedItem.notes && (
                <div>
                  <span className="text-[11px] font-semibold text-[#68766D] block mb-1">
                    User Additional Notes:
                  </span>
                  <p className="p-3 rounded-xl bg-[#F7FAF7] border border-[#DCE7DE] text-[#1C2B22] italic text-xs">
                    &quot;{selectedItem.notes}&quot;
                  </p>
                </div>
              )}

              <div className="text-[11px] text-[#68766D] space-y-1 pt-1 border-t border-[#DCE7DE]">
                <div>Submitted: {formatDateTime(selectedItem.created_at)}</div>
                {selectedItem.reviewed_at && (
                  <div>Reviewed: {formatDateTime(selectedItem.reviewed_at)}</div>
                )}
                <div>Status: <strong className="uppercase">{selectedItem.status.replace(/_/g, ' ')}</strong></div>
              </div>
            </div>

            <div className="p-4 bg-[#F7FAF7] border-t border-[#DCE7DE] flex items-center justify-between">
              <button
                type="button"
                onClick={() => setSelectedItem(null)}
                className="px-3.5 py-1.5 rounded-xl border border-[#DCE7DE] text-[#68766D] hover:bg-white text-xs font-medium transition-colors"
              >
                Close
              </button>

              {selectedItem.status === 'pending_review' && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmAction({ type: 'reject', item: selectedItem });
                    }}
                    className="px-3 py-1.5 rounded-xl border border-[#F9CDCD] bg-[#FDECEC] text-[#C94B4B] hover:bg-[#F9CDCD] text-xs font-semibold transition-colors"
                  >
                    Reject
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmAction({ type: 'approve', item: selectedItem });
                    }}
                    className="px-3.5 py-1.5 rounded-xl bg-[#2F6B4F] text-white hover:bg-[#173D2B] text-xs font-semibold transition-colors shadow-2xs"
                  >
                    Approve for Retraining
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* CONFIRMATION DIALOG */}
      {confirmAction && (
        <div className="fixed inset-0 z-50 bg-[#102C20]/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full border border-[#DCE7DE] shadow-2xl p-5 space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-start gap-3">
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                  confirmAction.type === 'approve'
                    ? 'bg-[#E5F1E7] text-[#2F6B4F]'
                    : confirmAction.type === 'reject'
                    ? 'bg-[#FDECEC] text-[#C94B4B]'
                    : 'bg-[#EAF2F5] text-[#527A8A]'
                }`}
              >
                {confirmAction.type === 'approve' ? (
                  <CheckCircle className="w-5 h-5" />
                ) : confirmAction.type === 'reject' ? (
                  <AlertCircle className="w-5 h-5" />
                ) : (
                  <FileSpreadsheet className="w-5 h-5" />
                )}
              </div>
              <div className="space-y-1">
                <h3 className="font-semibold text-sm text-[#1C2B22]">
                  {confirmAction.type === 'approve'
                    ? 'Approve Feedback Correction?'
                    : confirmAction.type === 'reject'
                    ? 'Reject Feedback Correction?'
                    : 'Mark as Exported for Training?'}
                </h3>
                <p className="text-xs text-[#68766D] leading-relaxed">
                  {confirmAction.type === 'approve'
                    ? `Confirm that "${confirmAction.item.corrected_class}" is the true label. It will be added to the verified retraining candidate pool.`
                    : confirmAction.type === 'reject'
                    ? 'This user suggestion will be marked as invalid and excluded from future model retraining datasets.'
                    : 'Mark this record as having been packaged into an offline dataset export.'}
                </p>
              </div>
            </div>

            <div className="pt-2 flex items-center justify-end gap-2 border-t border-[#DCE7DE]">
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                disabled={isProcessingAction}
                className="px-3.5 py-1.5 rounded-xl border border-[#DCE7DE] text-[#68766D] hover:bg-[#F7FAF7] text-xs font-medium transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isProcessingAction}
                onClick={() => {
                  const targetStatus: FeedbackStatus =
                    confirmAction.type === 'approve'
                      ? 'approved'
                      : confirmAction.type === 'reject'
                      ? 'rejected'
                      : 'exported_for_training';
                  handleStatusUpdate(confirmAction.item.id, targetStatus);
                }}
                className={`px-4 py-1.5 rounded-xl text-white text-xs font-semibold shadow-2xs transition-colors ${
                  confirmAction.type === 'approve'
                    ? 'bg-[#2F6B4F] hover:bg-[#173D2B]'
                    : confirmAction.type === 'reject'
                    ? 'bg-[#C94B4B] hover:bg-[#A83838]'
                    : 'bg-[#527A8A] hover:bg-[#3D5C68]'
                }`}
              >
                {isProcessingAction
                  ? 'Processing...'
                  : confirmAction.type === 'approve'
                  ? 'Confirm Approval'
                  : confirmAction.type === 'reject'
                  ? 'Confirm Rejection'
                  : 'Mark Exported'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
