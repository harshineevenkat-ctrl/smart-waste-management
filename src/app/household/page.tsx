'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Sparkles,
  Camera,
  TrendingUp,
  Apple,
  Wine,
  Lightbulb,
  CheckCircle,
  ArrowRight,
  MapPin,
  Flag,
  X,
  AlertTriangle,
} from 'lucide-react';
import { MOCK_PREDICTIONS } from '@/lib/mock-data';
import { formatDateTime } from '@/lib/utils';
import { StatusBadge, WasteTypeBadge } from '@/components/common/StatusBadge';
import { FillLevelBar } from '@/components/common/FillLevelBar';
import { StatCard } from '@/components/common/StatCard';
import { PageHeader } from '@/components/common/PageHeader';
import { BinExtended } from '@/lib/bin-service';
import { WastePrediction } from '@/types';

export default function HouseholdDashboardPage() {
  const [bins, setBins] = useState<BinExtended[]>([]);
  const [predictions, setPredictions] = useState<WastePrediction[]>(MOCK_PREDICTIONS);
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportIssueType, setReportIssueType] = useState('FULL_BIN');
  const [reportBinId, setReportBinId] = useState('BIN-ORGANIC');
  const [reportNotes, setReportNotes] = useState('');
  const [reportFeedback, setReportFeedback] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    const loadHouseholdData = async () => {
      try {
        const [binsRes, predRes] = await Promise.all([
          fetch('/api/bins'),
          fetch('/api/predictions'),
        ]);
        if (binsRes.ok) {
          const bData = await binsRes.json();
          if (isMounted) setBins(bData.bins || []);
        }
        if (predRes.ok) {
          const pData = await predRes.json();
          if (isMounted && pData.predictions?.length > 0) {
            setPredictions(pData.predictions);
          }
        }
      } catch (err) {
        console.error(err);
      }
    };

    loadHouseholdData();
    return () => {
      isMounted = false;
    };
  }, []);

  const handleReportIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/alerts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bin_id: reportBinId,
          alert_type: `CITIZEN_${reportIssueType}`,
          message: `Resident Report for ${reportBinId}: ${reportNotes || 'Overflow or sensor defect flagged by neighborhood resident'}`,
          severity: 'medium',
        }),
      });

      if (res.ok) {
        setReportFeedback('Issue report submitted to Municipal Sanitation Operations Center.');
        setShowReportModal(false);
        setReportNotes('');
        setTimeout(() => setReportFeedback(null), 4000);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const latestPrediction = predictions[0];
  const organicCountToday = 28;
  const recyclableCountToday = 19;
  const segregationScore = 96.4;

  return (
    <div className="space-y-6">
      {/* Header */}
      <PageHeader
        title="Welcome back"
        subtitle="Track your waste segregation and find the right bin."
        actions={
          <button
            type="button"
            onClick={() => setShowReportModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#DCE7DE] bg-white hover:bg-[#F7FAF7] text-[#1C2B22] text-xs font-semibold shadow-xs transition-all hover:border-[#8FC49A]"
          >
            <Flag className="w-3.5 h-3.5 text-[#C98922]" />
            <span>Report Bin Issue</span>
          </button>
        }
      />

      {reportFeedback && (
        <div className="p-3.5 rounded-xl bg-[#E5F1E7] border border-[#8FC49A]/50 text-xs text-[#173D2B] font-semibold flex items-center gap-2 animate-in fade-in shadow-xs">
          <CheckCircle className="w-4 h-4 text-[#2F6B4F] shrink-0" />
          <span>{reportFeedback}</span>
        </div>
      )}

      {/* TOP SUMMARY CARDS (4 Cards) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Segregation Score"
          value={`${segregationScore}%`}
          description="Consistent separation rate"
          icon={TrendingUp}
          iconColor="text-[#2F6B4F]"
          iconBg="bg-[#E5F1E7]"
          statusIndicator="normal"
        />

        <StatCard
          label="Organic Items Today"
          value={`${organicCountToday} Items`}
          description="59% of daily volume"
          icon={Apple}
          iconColor="text-[#2F6B4F]"
          iconBg="bg-[#E5F1E7]"
        />

        <StatCard
          label="Recyclable Items Today"
          value={`${recyclableCountToday} Items`}
          description="41% of daily volume"
          icon={Wine}
          iconColor="text-[#527A8A]"
          iconBg="bg-[#EAF2F5]"
        />

        <StatCard
          label="Latest Classification"
          value={latestPrediction?.predicted_class || 'ORGANIC'}
          description={latestPrediction ? `${(latestPrediction.confidence * 100).toFixed(0)}% confidence` : 'Ready to scan'}
          icon={Sparkles}
          iconColor="text-[#2F6B4F]"
          iconBg="bg-[#E5F1E7]"
        />
      </div>

      {/* MAIN CTA: "Scan Your Waste" Card (Elevated Nature-Inspired Panel) */}
      <div className="relative overflow-hidden rounded-2xl border border-[#8FC49A]/40 bg-gradient-to-br from-[#173D2B] via-[#245239] to-[#102C20] text-white p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 shadow-md">
        <div className="absolute top-0 right-0 w-96 h-96 bg-radial from-[#8FC49A]/20 via-transparent to-transparent pointer-events-none rounded-full blur-2xl" />
        <div className="relative z-10 max-w-xl">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold bg-white/10 backdrop-blur-md text-[#8FC49A] border border-[#8FC49A]/30 mb-3 shadow-xs">
            <Sparkles className="w-3.5 h-3.5 text-[#8FC49A]" />
            <span>AI Automated Sorting &bull; MobileNetV2 Active</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-serif text-white tracking-tight">
            Scan Your Waste Item
          </h2>
          <p className="text-xs sm:text-sm text-[#E5F1E7]/80 mt-1.5 leading-relaxed">
            Capture or upload an image to identify whether it belongs in the organic or recyclable bin. The system helps you deposit waste into the right lid.
          </p>
        </div>

        <Link
          href="/household/camera"
          className="relative z-10 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white text-[#173D2B] hover:bg-[#E5F1E7] text-xs font-semibold shadow-sm transition-all hover:scale-[1.02] shrink-0"
        >
          <Camera className="w-4 h-4 text-[#2F6B4F]" />
          <span>Open Waste Scanner</span>
        </Link>
      </div>

      {/* MAIN LAYOUT: Community Bin Status & Your Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Community Bin Status (5 cols) */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-[#DCE7DE] p-5 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3.5 border-b border-[#DCE7DE] mb-4">
              <div>
                <h3 className="text-base font-semibold text-[#1C2B22]">
                  Community Bin Status
                </h3>
                <p className="text-xs text-[#68766D] mt-0.5">
                  Capacity levels of neighborhood bins
                </p>
              </div>
              <span className="text-[11px] font-mono text-[#68766D] px-2 py-0.5 rounded-md bg-[#F7FAF7] border border-[#DCE7DE]">
                {bins.length} Nearby
              </span>
            </div>

            <div className="space-y-3.5">
              {bins.slice(0, 3).map((bin) => {
                const isFull = bin.status === 'full';

                return (
                  <div
                    key={bin.id}
                    className={`p-3.5 rounded-xl border transition-all ${
                      isFull
                        ? 'bg-[#FDECEC]/40 border-[#F9CDCD]'
                        : 'bg-[#F7FAF7] border-[#DCE7DE] hover:border-[#8FC49A]'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-[#1C2B22]">
                          {bin.bin_name}
                        </span>
                        <WasteTypeBadge type={bin.waste_type} className="scale-90 origin-left" />
                      </div>
                      <StatusBadge status={bin.status} />
                    </div>

                    <div className="flex items-center gap-1.5 text-xs text-[#68766D] mb-2">
                      <MapPin className="w-3.5 h-3.5 text-[#68766D]" />
                      <span>{bin.location_name}</span>
                    </div>

                    <FillLevelBar
                      fillPercentage={bin.fill_level}
                      status={bin.status}
                      compact
                      showDistance={false}
                    />

                    {isFull && (
                      <div className="mt-2 text-[11px] text-[#C94B4B] font-medium flex items-center gap-1">
                        <AlertTriangle className="w-3 h-3" />
                        <span>Bin is full — please use the next nearest unit</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="pt-3 mt-4 border-t border-[#DCE7DE] text-xs text-[#68766D]">
            <span>Sensors update capacity automatically every few seconds.</span>
          </div>
        </div>

        {/* Right Column: Your Recent Activity & Waste Segregation Tips (7 cols) */}
        <div className="lg:col-span-7 space-y-6">
          {/* Your Recent Activity */}
          <div className="bg-white rounded-2xl border border-[#DCE7DE] p-5 shadow-xs">
            <div className="flex items-center justify-between pb-3.5 border-b border-[#DCE7DE] mb-4">
              <div>
                <h3 className="text-base font-semibold text-[#1C2B22]">
                  Your Recent Activity
                </h3>
                <p className="text-xs text-[#68766D] mt-0.5">
                  Latest optical intake items and recommendations
                </p>
              </div>
              <Link
                href="/household/history"
                className="text-xs font-semibold text-[#2F6B4F] hover:text-[#173D2B] flex items-center gap-1 transition-colors"
              >
                <span>View All History</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="space-y-2.5">
              {predictions.slice(0, 3).map((pred) => (
                <div
                  key={pred.id}
                  className="p-3.5 rounded-xl border border-[#DCE7DE] bg-[#F7FAF7] text-xs flex items-center justify-between gap-3 hover:border-[#8FC49A] hover:bg-white transition-all shadow-2xs"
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
                    <p className="text-[11px] text-[#68766D] mt-0.5">
                      Target: {pred.selected_bin || 'Organic Unit'} &bull; {formatDateTime(pred.created_at)}
                    </p>
                  </div>

                  <div className="text-right shrink-0">
                    <span className="font-mono font-semibold text-xs text-[#2F6B4F]">
                      {(pred.confidence * 100).toFixed(0)}%
                    </span>
                    <span className="block text-[10px] text-[#68766D]">Accuracy</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Waste Segregation Tips */}
          <div className="bg-white rounded-2xl border border-[#DCE7DE] p-5 shadow-xs">
            <h3 className="text-base font-semibold text-[#1C2B22] flex items-center gap-2 mb-3 pb-3 border-b border-[#DCE7DE]">
              <Lightbulb className="w-4 h-4 text-[#C98922]" />
              <span>Waste Segregation Tips</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-[#68766D]">
              <div className="p-3.5 rounded-xl bg-[#E5F1E7]/60 border border-[#8FC49A]/50">
                <p className="font-semibold text-[#173D2B] mb-1">Organic Waste (Green)</p>
                <p className="text-[11px] text-[#2F6B4F] leading-relaxed">
                  Food scraps, vegetable peels, coffee grounds, and tea bags. Keep free of plastics and wrappers.
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-[#EAF2F5] border border-[#BFD5DE]">
                <p className="font-semibold text-[#1C3A4B] mb-1">Recyclable Waste (Blue)</p>
                <p className="text-[11px] text-[#3E6173] leading-relaxed">
                  Clean plastic bottles, cans, cardboard boxes, and paper. Lightly rinse bottles before disposal.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Modal: Report Bin Issue */}
      {showReportModal && (
        <div className="fixed inset-0 z-50 bg-[#102C20]/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full border border-[#DCE7DE] p-6 shadow-xl animate-in zoom-in-95">
            <div className="flex items-center justify-between pb-3.5 border-b border-[#DCE7DE]">
              <h3 className="font-semibold text-sm text-[#1C2B22] flex items-center gap-2">
                <Flag className="w-4 h-4 text-[#C98922]" />
                <span>Report Community Bin Issue</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowReportModal(false)}
                className="p-1 rounded-lg text-[#68766D] hover:bg-[#F7FAF7] hover:text-[#1C2B22] transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleReportIssue} className="mt-4 space-y-3.5 text-xs">
              <div>
                <label className="font-medium text-[#1C2B22] block mb-1">
                  Target Bin Unit:
                </label>
                <select
                  value={reportBinId}
                  onChange={(e) => setReportBinId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#DCE7DE] bg-[#F7FAF7] text-[#1C2B22] focus:ring-1 focus:ring-[#2F6B4F] focus:outline-hidden"
                >
                  <option value="BIN-ORGANIC">BIN-ORGANIC (A Block)</option>
                  <option value="BIN-RECYCLABLE">BIN-RECYCLABLE (B Block)</option>
                  <option value="BIN-AUDITORIUM">BIN-AUDITORIUM (C Block)</option>
                  <option value="BIN-SPORTS-COMPLEX">BIN-SPORTS-COMPLEX (CC Hall)</option>
                  <option value="BIN-LIBRARY">BIN-LIBRARY (Girls Hostel)</option>
                </select>
              </div>

              <div>
                <label className="font-medium text-[#1C2B22] block mb-1">
                  Issue Type:
                </label>
                <select
                  value={reportIssueType}
                  onChange={(e) => setReportIssueType(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#DCE7DE] bg-[#F7FAF7] text-[#1C2B22] focus:ring-1 focus:ring-[#2F6B4F] focus:outline-hidden"
                >
                  <option value="FULL_BIN">Bin is full or overflowing</option>
                  <option value="SERVO_DEFECT">Lid is jammed or not opening</option>
                  <option value="CONTAMINATION">Cross-contamination observed</option>
                  <option value="SENSOR_DEFECT">Sensor physical defect</option>
                </select>
              </div>

              <div>
                <label className="font-medium text-[#1C2B22] block mb-1">
                  Additional Details:
                </label>
                <textarea
                  rows={3}
                  value={reportNotes}
                  onChange={(e) => setReportNotes(e.target.value)}
                  placeholder="Describe what you observed for the municipal team..."
                  className="w-full px-3 py-2 rounded-xl border border-[#DCE7DE] bg-[#F7FAF7] text-[#1C2B22] focus:ring-1 focus:ring-[#2F6B4F] focus:outline-hidden"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-[#DCE7DE]">
                <button
                  type="button"
                  onClick={() => setShowReportModal(false)}
                  className="px-3.5 py-2 rounded-xl border border-[#DCE7DE] text-[#68766D] hover:bg-[#F7FAF7] font-medium transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#2F6B4F] hover:bg-[#173D2B] text-white font-semibold shadow-xs transition-colors"
                >
                  Submit Report
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
