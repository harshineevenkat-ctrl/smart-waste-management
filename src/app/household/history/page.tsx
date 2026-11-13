'use client';

import React, { useState, useEffect } from 'react';
import {
  Filter,
  Search,
  CheckCircle,
  ShieldAlert,
  Clock,
  Sparkles,
  CheckCircle2,
  XCircle,
  FileSpreadsheet,
  Info,
} from 'lucide-react';
import { MOCK_PREDICTIONS, MOCK_MODEL_FEEDBACK } from '@/lib/mock-data';
import { formatDateTime } from '@/lib/utils';
import { WasteTypeBadge } from '@/components/common/StatusBadge';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState } from '@/components/common/EmptyState';
import { ModelFeedbackRecord, FeedbackStatus } from '@/types';

const CLASS_LABELS: Record<string, string> = {
  Bouteille_plastique: 'Plastic Bottle',
  Brique_en_carton: 'Carton Packaging',
  Emballage_metallique: 'Metal Packaging / Can',
  Ordure_ménagère: 'Mixed Household Waste',
  Papier_Carton: 'Paper / Cardboard',
  Verre: 'Glass',
  organic: 'Organic Waste',
  ORGANIC: 'Organic Waste',
  RECYCLABLE: 'Recyclable Container',
  UNKNOWN: 'Unknown Object',
};

export default function HouseholdHistoryPage() {
  const [activeTab, setActiveTab] = useState<'disposals' | 'feedback'>('disposals');

  // Disposal history filters
  const [filterType, setFilterType] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Feedback history state
  const [feedbackList, setFeedbackList] = useState<ModelFeedbackRecord[]>([]);
  const [feedbackStatusFilter, setFeedbackStatusFilter] = useState<FeedbackStatus | 'all'>('all');
  const [feedbackSearch, setFeedbackSearch] = useState('');

  useEffect(() => {
    let isMounted = true;
    async function loadFeedback() {
      try {
        const res = await fetch('/api/model-feedback');
        if (res.ok) {
          const json = await res.json();
          if (isMounted && Array.isArray(json.data)) {
            setFeedbackList(json.data);
            return;
          }
        }
      } catch {
        // Fallback to client mock data
      }
      if (isMounted) {
        setFeedbackList(MOCK_MODEL_FEEDBACK);
      }
    }
    loadFeedback();
    return () => {
      isMounted = false;
    };
  }, []);

  const filteredPredictions = MOCK_PREDICTIONS.filter((pred) => {
    const matchesFilter =
      filterType === 'all' || pred.predicted_class.toLowerCase() === filterType.toLowerCase();

    const matchesSearch =
      searchQuery === '' ||
      pred.predicted_class.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (pred.selected_bin && pred.selected_bin.toLowerCase().includes(searchQuery.toLowerCase()));

    return matchesFilter && matchesSearch;
  });

  const filteredFeedback = feedbackList.filter((fb) => {
    const matchesStatus =
      feedbackStatusFilter === 'all' || fb.status === feedbackStatusFilter;
    const matchesSearch =
      feedbackSearch === '' ||
      fb.corrected_class.toLowerCase().includes(feedbackSearch.toLowerCase()) ||
      (fb.raw_model_class && fb.raw_model_class.toLowerCase().includes(feedbackSearch.toLowerCase())) ||
      (fb.notes && fb.notes.toLowerCase().includes(feedbackSearch.toLowerCase()));
    return matchesStatus && matchesSearch;
  });

  const getStatusBadge = (status: FeedbackStatus) => {
    switch (status) {
      case 'pending_review':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#FFF6E5] text-[#8F5F11] border border-[#FDE3B5]">
            <Clock className="w-3 h-3 text-[#C98922]" />
            Pending Review
          </span>
        );
      case 'approved':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#EAF5EC] text-[#2A5235] border border-[#CDE0D0]">
            <CheckCircle2 className="w-3 h-3 text-[#4C8B5C]" />
            Approved for Dataset
          </span>
        );
      case 'rejected':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#FDECEC] text-[#8F2D2D] border border-[#F9CDCD]">
            <XCircle className="w-3 h-3 text-[#C94B4B]" />
            Rejected
          </span>
        );
      case 'exported_for_training':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#EAF2F5] text-[#2E4B56] border border-[#BFD5DE]">
            <FileSpreadsheet className="w-3 h-3 text-[#527A8A]" />
            Exported for Retraining
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <PageHeader
        title="Disposal & Feedback History"
        subtitle="Review intake classifications, actuator events, and track status of your active learning corrections."
      />

      {/* Primary Tab Navigation */}
      <div className="flex items-center gap-2 border-b border-[#DCE7DE] pb-2 text-xs">
        <button
          type="button"
          onClick={() => setActiveTab('disposals')}
          className={`px-4 py-2 rounded-xl font-semibold transition-all ${
            activeTab === 'disposals'
              ? 'bg-[#173D2B] text-white shadow-xs'
              : 'text-[#68766D] hover:text-[#1C2B22] hover:bg-white'
          }`}
        >
          Disposal Records ({MOCK_PREDICTIONS.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('feedback')}
          className={`px-4 py-2 rounded-xl font-semibold flex items-center gap-2 transition-all ${
            activeTab === 'feedback'
              ? 'bg-[#173D2B] text-white shadow-xs'
              : 'text-[#68766D] hover:text-[#1C2B22] hover:bg-white'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5 text-[#8FC49A]" />
          <span>My Feedback ({feedbackList.length})</span>
        </button>
      </div>

      {activeTab === 'disposals' ? (
        <>
          {/* Filter Toolbar */}
          <div className="bg-white rounded-2xl border border-[#DCE7DE] p-3.5 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
            <div className="relative w-full sm:w-72">
              <Search className="w-3.5 h-3.5 text-[#68766D] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search history..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3.5 py-1.5 rounded-xl border border-[#DCE7DE] bg-[#F7FAF7] text-xs text-[#1C2B22] placeholder:text-[#68766D] focus:outline-hidden focus:ring-1 focus:ring-[#2F6B4F]"
              />
            </div>

            <div className="flex items-center gap-1.5 w-full sm:w-auto justify-end">
              <Filter className="w-3.5 h-3.5 text-[#68766D] mr-1 hidden sm:inline" />
              <button
                type="button"
                onClick={() => setFilterType('all')}
                className={`px-3 py-1.5 rounded-xl font-medium transition-colors ${
                  filterType === 'all'
                    ? 'bg-[#E5F1E7] text-[#173D2B] font-semibold'
                    : 'text-[#68766D] hover:bg-[#F7FAF7]'
                }`}
              >
                All Items
              </button>
              <button
                type="button"
                onClick={() => setFilterType('organic')}
                className={`px-3 py-1.5 rounded-xl font-medium transition-colors ${
                  filterType === 'organic'
                    ? 'bg-[#E5F1E7] text-[#173D2B] font-semibold'
                    : 'text-[#68766D] hover:bg-[#F7FAF7]'
                }`}
              >
                Organic
              </button>
              <button
                type="button"
                onClick={() => setFilterType('recyclable')}
                className={`px-3 py-1.5 rounded-xl font-medium transition-colors ${
                  filterType === 'recyclable'
                    ? 'bg-[#EAF2F5] text-[#1C3A4B] font-semibold'
                    : 'text-[#68766D] hover:bg-[#F7FAF7]'
                }`}
              >
                Recyclable
              </button>
            </div>
          </div>

          {/* Table Card */}
          <div className="bg-white rounded-2xl border border-[#DCE7DE] overflow-hidden shadow-xs">
            {filteredPredictions.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F7FAF7] border-b border-[#DCE7DE] text-[#68766D] font-semibold uppercase tracking-wider text-[11px]">
                    <tr>
                      <th className="px-5 py-3.5">Date &amp; Time</th>
                      <th className="px-5 py-3.5">Item Category</th>
                      <th className="px-5 py-3.5">Confidence</th>
                      <th className="px-5 py-3.5">Recommended Bin</th>
                      <th className="px-5 py-3.5">Outcome</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#DCE7DE]/70">
                    {filteredPredictions.map((pred) => {
                      const isHighConf = pred.confidence >= 0.7;

                      return (
                        <tr key={pred.id} className="hover:bg-[#F7FAF7] transition-colors">
                          <td className="px-5 py-4 text-[#1C2B22] whitespace-nowrap">
                            {formatDateTime(pred.created_at)}
                          </td>
                          <td className="px-5 py-4 whitespace-nowrap">
                            <WasteTypeBadge
                              type={pred.predicted_class.toLowerCase() === 'organic' ? 'organic' : 'recyclable'}
                            />
                          </td>
                          <td className="px-5 py-4 whitespace-nowrap font-mono font-medium text-[#1C2B22]">
                            {(pred.confidence * 100).toFixed(1)}%
                          </td>
                          <td className="px-5 py-4 whitespace-nowrap font-mono text-[#68766D]">
                            {pred.selected_bin || 'BIN-001'}
                          </td>
                          <td className="px-5 py-4 whitespace-nowrap">
                            <div className="flex items-center gap-1.5 text-xs">
                              {isHighConf ? (
                                <>
                                  <CheckCircle className="w-3.5 h-3.5 text-[#2F6B4F]" />
                                  <span className="text-[#2F6B4F] font-semibold">Lid Opened Automatically</span>
                                </>
                              ) : (
                                <>
                                  <ShieldAlert className="w-3.5 h-3.5 text-[#C98922]" />
                                  <span className="text-[#C98922] font-semibold">Manual Check Required</span>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-10">
                <EmptyState
                  title="No Disposal Records"
                  description="No disposal events found matching your search and filter criteria."
                />
              </div>
            )}
          </div>
        </>
      ) : (
        /* MY FEEDBACK (ACTIVE LEARNING) SECTION */
        <div className="space-y-4">
          {/* Truthfulness Notice Banner */}
          <div className="p-4 rounded-2xl bg-white border border-[#DCE7DE] text-xs text-[#68766D] flex items-start gap-3 shadow-xs">
            <Info className="w-4 h-4 text-[#2F6B4F] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <span className="font-semibold text-[#1C2B22] block">
                Human-in-the-Loop Active Learning Process
              </span>
              <p className="leading-relaxed text-[11px]">
                Your corrections are stored securely and reviewed by municipal operations teams. Only approved feedback is exported into training manifests for scheduled offline model retraining. User feedback does not alter the running model instantaneously.
              </p>
            </div>
          </div>

          {/* Feedback Filter Bar */}
          <div className="bg-white rounded-2xl border border-[#DCE7DE] p-3.5 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
            <div className="relative w-full sm:w-72">
              <Search className="w-3.5 h-3.5 text-[#68766D] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search feedback..."
                value={feedbackSearch}
                onChange={(e) => setFeedbackSearch(e.target.value)}
                className="w-full pl-9 pr-3.5 py-1.5 rounded-xl border border-[#DCE7DE] bg-[#F7FAF7] text-xs text-[#1C2B22] placeholder:text-[#68766D] focus:outline-hidden focus:ring-1 focus:ring-[#2F6B4F]"
              />
            </div>

            <div className="flex items-center gap-1.5 w-full sm:w-auto overflow-x-auto pb-1 sm:pb-0">
              <Filter className="w-3.5 h-3.5 text-[#68766D] mr-1 hidden sm:inline" />
              {(['all', 'pending_review', 'approved', 'rejected', 'exported_for_training'] as const).map(
                (statusKey) => (
                  <button
                    key={statusKey}
                    type="button"
                    onClick={() => setFeedbackStatusFilter(statusKey)}
                    className={`px-3 py-1.5 rounded-xl font-medium whitespace-nowrap transition-colors ${
                      feedbackStatusFilter === statusKey
                        ? 'bg-[#E5F1E7] text-[#173D2B] font-semibold'
                        : 'text-[#68766D] hover:bg-[#F7FAF7]'
                    }`}
                  >
                    {statusKey === 'all'
                      ? 'All'
                      : statusKey === 'pending_review'
                      ? 'Pending'
                      : statusKey === 'approved'
                      ? 'Approved'
                      : statusKey === 'rejected'
                      ? 'Rejected'
                      : 'Exported'}
                  </button>
                )
              )}
            </div>
          </div>

          {/* Feedback Records Table */}
          <div className="bg-white rounded-2xl border border-[#DCE7DE] overflow-hidden shadow-xs">
            {filteredFeedback.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F7FAF7] border-b border-[#DCE7DE] text-[#68766D] font-semibold uppercase tracking-wider text-[11px]">
                    <tr>
                      <th className="px-5 py-3.5">Date Submitted</th>
                      <th className="px-5 py-3.5">AI Prediction</th>
                      <th className="px-5 py-3.5">Your Correction</th>
                      <th className="px-5 py-3.5">Review Status</th>
                      <th className="px-5 py-3.5">Notes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#DCE7DE]/70">
                    {filteredFeedback.map((fb) => (
                      <tr key={fb.id} className="hover:bg-[#F7FAF7] transition-colors">
                        <td className="px-5 py-4 text-[#1C2B22] whitespace-nowrap">
                          {formatDateTime(fb.created_at)}
                        </td>
                        <td className="px-5 py-4 whitespace-nowrap">
                          <div className="space-y-0.5">
                            <span className="font-semibold text-[#1C2B22] block">
                              {CLASS_LABELS[fb.raw_model_class || ''] || fb.raw_model_class || 'UNKNOWN'}
                            </span>
                            {fb.model_confidence !== null && (
                              <span className="text-[11px] font-mono text-[#68766D]">
                                {(Number(fb.model_confidence) * 100).toFixed(1)}% conf
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-5 py-4 whitespace-nowrap">
                          <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-semibold bg-[#E5F1E7] text-[#173D2B] border border-[#8FC49A]/50">
                            {CLASS_LABELS[fb.corrected_class] || fb.corrected_class}
                          </span>
                        </td>
                        <td className="px-5 py-4 whitespace-nowrap">
                          {getStatusBadge(fb.status)}
                        </td>
                        <td className="px-5 py-4 text-[#68766D] max-w-xs truncate">
                          {fb.notes || <span className="text-[#98A2B3] italic">No notes</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-10">
                <EmptyState
                  title="No Feedback Submissions"
                  description="You have not submitted any corrections matching your filter criteria yet."
                />
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
