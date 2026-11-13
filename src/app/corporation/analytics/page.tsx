'use client';

import React, { useState, useEffect } from 'react';
import {
  BarChart3,
  TrendingUp,
  Download,
  CheckCircle,
  RefreshCw,
  ShieldAlert,
  Award,
  Layers,
  Activity,
  CheckCheck,
} from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { StatCard } from '@/components/common/StatCard';

export default function CorporationAnalyticsPage() {
  const [loading, setLoading] = useState(true);
  const [downloadToast, setDownloadToast] = useState(false);
  const [analytics, setAnalytics] = useState<{
    dailyFillTrend: Array<{ day: string; organicAvg: number; recyclableAvg: number; overallAvg: number }>;
    organicCount: number;
    recyclableCount: number;
    alertsByDay: Array<{ day: string; critical: number; warning: number; offline: number }>;
    totalAlerts: number;
    collectionCompletionRate: number;
    completedTasks: number;
    totalTasks: number;
    avgFillPercentage: number;
    segregationScore: number;
  }>({
    dailyFillTrend: [],
    organicCount: 0,
    recyclableCount: 0,
    alertsByDay: [],
    totalAlerts: 0,
    collectionCompletionRate: 0,
    completedTasks: 0,
    totalTasks: 0,
    avgFillPercentage: 0,
    segregationScore: 94.6,
  });

  const fetchAnalytics = async () => {
    try {
      const res = await fetch('/api/dashboard/analytics');
      if (res.ok) {
        const data = await res.json();
        setAnalytics(data.analytics);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAnalytics();
  }, []);

  const handleExportCSV = () => {
    // Generate real CSV from daily trend data & fleet metrics
    const headers = 'Day,Organic_Avg_Fill_Pct,Recyclable_Avg_Fill_Pct,Overall_Avg_Pct,Critical_Alerts,Warning_Alerts,Offline_Sensors\n';
    const rows = analytics.dailyFillTrend.map((d, i) => {
      const alt = analytics.alertsByDay[i] || { critical: 0, warning: 0, offline: 0 };
      return `${d.day},${d.organicAvg},${d.recyclableAvg},${d.overallAvg},${alt.critical},${alt.warning},${alt.offline}`;
    }).join('\n');

    const csvContent = 'data:text/csv;charset=utf-8,' + encodeURIComponent(headers + rows);
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', csvContent);
    downloadAnchor.setAttribute('download', `smart_waste_analytics_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();

    setDownloadToast(true);
    setTimeout(() => setDownloadToast(false), 4000);
  };

  return (
    <div className="space-y-6">
      {/* Header & Export CTA */}
      <PageHeader
        title="Analytics"
        subtitle="Waste trends, operational response, and segregation performance."
        actions={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={fetchAnalytics}
              disabled={loading}
              className="px-3 py-2 rounded-lg border border-[#E4E7EC] bg-white hover:bg-[#F1F4EF] text-[#1F2933] text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50 transition-colors shadow-2xs"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-[#7A8594] ${loading ? 'animate-spin' : ''}`} />
              <span>Sync</span>
            </button>
            <button
              type="button"
              onClick={handleExportCSV}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[#E4E7EC] bg-white hover:bg-[#F1F4EF] text-[#1F2933] text-xs font-semibold shadow-2xs transition-colors"
            >
              <Download className="w-3.5 h-3.5 text-[#3F6B4F]" />
              <span>Export CSV</span>
            </button>
          </div>
        }
      />

      {downloadToast && (
        <div className="p-3.5 rounded-xl bg-[#EAF5EC] border border-[#CDE0D0] text-xs text-[#4C8B5C] font-semibold flex items-center gap-2 animate-in fade-in">
          <CheckCircle className="w-4 h-4 text-[#4C8B5C] shrink-0" />
          <span>CSV dataset downloaded successfully to your computer.</span>
        </div>
      )}

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Average Fill Level"
          value={`${analytics.avgFillPercentage}%`}
          description="Active online units"
          icon={Layers}
          iconColor="text-[#3F6B4F]"
          iconBg="bg-[#E7F0E8]"
        />

        <StatCard
          label="Segregation Accuracy"
          value={`${analytics.segregationScore}%`}
          description="+1.8% vs last month"
          icon={Award}
          iconColor="text-[#4C8B5C]"
          iconBg="bg-[#EAF5EC]"
          statusIndicator="normal"
        />

        <StatCard
          label="Alert Count"
          value={analytics.totalAlerts}
          description="Total anomaly triggers"
          icon={ShieldAlert}
          iconColor="text-[#C98922]"
          iconBg="bg-[#FFF6E5]"
          statusIndicator="warning"
        />

        <StatCard
          label="Collection Completion Rate"
          value={`${analytics.collectionCompletionRate}%`}
          description={`${analytics.completedTasks} of ${analytics.totalTasks} pick-ups completed`}
          icon={CheckCheck}
          iconColor="text-[#527A8A]"
          iconBg="bg-[#EAF2F5]"
        />
      </div>

      {/* Main Charts: 7-Day Fill Trend & Organic vs Recyclable Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 7-Day Fill-level Line/Bar Chart */}
        <div className="bg-white rounded-xl border border-[#E4E7EC] p-5 shadow-2xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3.5 border-b border-[#E4E7EC] mb-4">
              <div>
                <h2 className="text-base font-semibold text-[#1F2933] flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-[#3F6B4F]" />
                  <span>7-Day Fill-Level Trend</span>
                </h2>
                <p className="text-xs text-[#667085] mt-0.5">Average % by waste stream</p>
              </div>
              <span className="text-[11px] font-mono text-[#98A2B3]">Last 7 Days</span>
            </div>

            {/* Restrained Bar Chart with horizontal guide */}
            <div className="h-52 flex items-end justify-between gap-3 pt-6 px-3 border-b border-[#E4E7EC] relative">
              {/* 50% & 80% subtle guides */}
              <div className="absolute left-0 right-0 top-12 border-b border-dashed border-[#F9CDCD]/70 pointer-events-none" />
              <div className="absolute left-0 right-0 top-26 border-b border-dashed border-[#E4E7EC] pointer-events-none" />

              {analytics.dailyFillTrend.map((d) => (
                <div key={d.day} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end z-10">
                  <div className="w-full flex items-end justify-center gap-1.5 h-38">
                    <div
                      className="w-3.5 sm:w-4 bg-[#3F6B4F] rounded-t-sm transition-all hover:opacity-85"
                      style={{ height: `${d.organicAvg}%` }}
                      title={`Organic: ${d.organicAvg}%`}
                    />
                    <div
                      className="w-3.5 sm:w-4 bg-[#7A8594] rounded-t-sm transition-all hover:opacity-85"
                      style={{ height: `${d.recyclableAvg}%` }}
                      title={`Recyclable: ${d.recyclableAvg}%`}
                    />
                  </div>
                  <span className="text-[11px] text-[#667085] font-medium mt-1">{d.day}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-center gap-6 mt-4 pt-3 border-t border-[#E4E7EC] text-xs">
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-xs bg-[#3F6B4F] inline-block" />
              <span className="text-[#667085] font-medium">Organic Waste</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-xs bg-[#7A8594] inline-block" />
              <span className="text-[#667085] font-medium">Recyclable Waste</span>
            </div>
          </div>
        </div>

        {/* Threshold Alerts by Day */}
        <div className="bg-white rounded-xl border border-[#E4E7EC] p-5 shadow-2xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3.5 border-b border-[#E4E7EC] mb-4">
              <div>
                <h2 className="text-base font-semibold text-[#1F2933] flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-[#C98922]" />
                  <span>Alert Distribution Trend</span>
                </h2>
                <p className="text-xs text-[#667085] mt-0.5">Threshold triggers categorized by severity</p>
              </div>
              <span className="text-xs font-semibold px-2 py-0.5 rounded bg-[#FFF6E5] text-[#C98922] border border-[#FDE3B5]">
                {analytics.totalAlerts} Total
              </span>
            </div>

            <div className="h-52 flex items-end justify-between gap-3 pt-6 px-3 border-b border-[#E4E7EC]">
              {analytics.alertsByDay.map((item) => {
                const totalAlertsDay = item.critical + item.warning + item.offline;
                const barHeightPct = Math.min(totalAlertsDay * 18, 100);
                return (
                  <div key={item.day} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                    <span className="text-[10px] font-mono text-[#98A2B3]">
                      {totalAlertsDay > 0 ? totalAlertsDay : ''}
                    </span>
                    <div className="w-full max-w-[32px] flex flex-col justify-end items-center h-38">
                      <div
                        className="w-full bg-[#FFF6E5] border border-[#FDE3B5] rounded-t-sm flex flex-col justify-end overflow-hidden"
                        style={{ height: `${Math.max(barHeightPct, 6)}%` }}
                      >
                        {item.critical > 0 && (
                          <div
                            className="w-full bg-[#C94B4B]"
                            style={{ height: `${(item.critical / Math.max(totalAlertsDay, 1)) * 100}%` }}
                          />
                        )}
                        {item.warning > 0 && (
                          <div
                            className="w-full bg-[#C98922]"
                            style={{ height: `${(item.warning / Math.max(totalAlertsDay, 1)) * 100}%` }}
                          />
                        )}
                      </div>
                    </div>
                    <span className="text-[11px] text-[#667085] font-medium mt-1">{item.day}</span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-center gap-6 mt-4 pt-3 border-t border-[#E4E7EC] text-xs">
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-xs bg-[#C94B4B] inline-block" />
              <span className="text-[#667085]">Critical Overflow (&ge;80%)</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-xs bg-[#C98922] inline-block" />
              <span className="text-[#667085]">Warning (51–79%)</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
