'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Trash2,
  Search,
  MapPin,
  ArrowRight,
  Clock,
  ArrowUpDown,
  Filter,
  RefreshCw,
  Sliders,
  CheckCircle,
  X,
  Plus,
} from 'lucide-react';
import { StatusBadge, WasteTypeBadge } from '@/components/common/StatusBadge';
import { FillLevelBar } from '@/components/common/FillLevelBar';
import { BinCard } from '@/components/bins/BinCard';
import { EmptyState } from '@/components/common/EmptyState';
import { PageHeader } from '@/components/common/PageHeader';
import { formatDateTime } from '@/lib/utils';
import { BinExtended } from '@/lib/bin-service';
import { isDemoMode } from '@/lib/supabase/client';

export default function CorporationBinsPage() {
  const [bins, setBins] = useState<BinExtended[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc' | 'none'>('desc');

  // Simulation modal state (for mock testing)
  const [simulatingBin, setSimulatingBin] = useState<BinExtended | null>(null);
  const [simDistance, setSimDistance] = useState<number>(15);
  const [simFeedback, setSimFeedback] = useState<string | null>(null);

  const fetchBins = async () => {
    try {
      const res = await fetch('/api/bins');
      if (res.ok) {
        const data = await res.json();
        setBins(data.bins || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBins();
  }, []);

  const handleSimulateReading = async () => {
    if (!simulatingBin) return;
    try {
      const res = await fetch('/api/sensor-readings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bin_id: simulatingBin.id,
          distance_cm: simDistance,
          device_id: 'HC-SR04-MANUAL-SIM',
        }),
      });

      if (res.ok) {
        const data = await res.json();
        setSimFeedback(`Sensor reading recorded: ${data.bin.fill_level}% (${data.bin.status.toUpperCase()})`);
        fetchBins();
        setTimeout(() => {
          setSimFeedback(null);
          setSimulatingBin(null);
        }, 1800);
      }
    } catch (err) {
      setSimFeedback('Failed to post reading: ' + err);
    }
  };

  const filteredBins = bins
    .filter((bin) => {
      const matchesSearch =
        bin.bin_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        bin.bin_code.toLowerCase().includes(searchQuery.toLowerCase()) ||
        bin.location_name.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesStatus = statusFilter === 'all' || bin.status === statusFilter;
      const matchesType = typeFilter === 'all' || bin.waste_type === typeFilter;

      return matchesSearch && matchesStatus && matchesType;
    })
    .sort((a, b) => {
      if (sortOrder === 'desc') return b.fill_level - a.fill_level;
      if (sortOrder === 'asc') return a.fill_level - b.fill_level;
      return 0;
    });

  const isDemo = isDemoMode();

  return (
    <div className="space-y-6">
      {/* Header */}
      <PageHeader
        title="Smart Bins"
        subtitle="Monitor capacity, sensor telemetry, and collection readiness."
        actions={
          <button
            type="button"
            onClick={fetchBins}
            className="px-3.5 py-2 rounded-lg border border-[#E4E7EC] bg-white hover:bg-[#F1F4EF] text-[#1F2933] text-xs font-semibold flex items-center gap-1.5 transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5 text-[#7A8594]" />
            <span>Refresh</span>
          </button>
        }
      />

      {/* QUIET TOOLBAR: Search on Left, Filters on Right */}
      <div className="bg-white rounded-2xl border border-[#DCE7DE] p-3.5 shadow-xs flex flex-col md:flex-row items-center justify-between gap-3">
        {/* Search input */}
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-[#68766D] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by bin name, code, location..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3.5 py-1.5 rounded-xl border border-[#DCE7DE] bg-[#F7FAF7] text-xs text-[#1C2B22] placeholder:text-[#68766D] focus:outline-hidden focus:ring-1 focus:ring-[#2F6B4F] focus:border-[#2F6B4F] transition-all"
          />
        </div>

        {/* Filters and sorting on right */}
        <div className="flex items-center gap-2.5 w-full md:w-auto flex-wrap justify-end">
          <div className="flex items-center gap-1.5 text-xs">
            <span className="text-[#68766D] hidden sm:inline">Status:</span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-[#DCE7DE] bg-[#F7FAF7] text-xs text-[#1C2B22] focus:outline-hidden focus:ring-1 focus:ring-[#2F6B4F]"
            >
              <option value="all">All Statuses</option>
              <option value="normal">Normal (0–50%)</option>
              <option value="warning">Warning (51–79%)</option>
              <option value="full">Full (80–100%)</option>
              <option value="offline">Offline</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5 text-xs">
            <span className="text-[#68766D] hidden sm:inline">Type:</span>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-[#DCE7DE] bg-[#F7FAF7] text-xs text-[#1C2B22] focus:outline-hidden focus:ring-1 focus:ring-[#2F6B4F]"
            >
              <option value="all">All Streams</option>
              <option value="organic">Organic</option>
              <option value="recyclable">Recyclable</option>
            </select>
          </div>

          <button
            type="button"
            onClick={() => setSortOrder(sortOrder === 'desc' ? 'asc' : 'desc')}
            className="px-3 py-1.5 rounded-xl border border-[#DCE7DE] bg-[#F7FAF7] hover:bg-[#E5F1E7] text-xs text-[#68766D] hover:text-[#1C2B22] flex items-center gap-1.5 transition-all"
            title="Sort by fill percentage"
          >
            <ArrowUpDown className="w-3.5 h-3.5 text-[#68766D]" />
            <span>{sortOrder === 'desc' ? 'Highest Fill' : 'Lowest Fill'}</span>
          </button>
        </div>
      </div>

      {/* DESKTOP TABLE VIEW */}
      <div className="hidden md:block bg-white rounded-2xl border border-[#DCE7DE] overflow-hidden shadow-xs">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#F7FAF7] border-b border-[#DCE7DE] text-[#68766D] font-semibold text-[11px] uppercase tracking-wider">
            <tr>
              <th className="px-5 py-3.5">Bin</th>
              <th className="px-4 py-3.5">Stream</th>
              <th className="px-4 py-3.5">Location</th>
              <th className="px-5 py-3.5 w-60">Fill Level</th>
              <th className="px-4 py-3.5">Status</th>
              <th className="px-4 py-3.5">Last Updated</th>
              <th className="px-5 py-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#DCE7DE]/70">
            {filteredBins.length > 0 ? (
              filteredBins.map((bin) => {
                const isFull = bin.status === 'full';

                return (
                  <tr
                    key={bin.id}
                    className={`transition-colors ${
                      isFull
                        ? 'bg-[#FDECEC]/40 hover:bg-[#FDECEC]/60'
                        : 'hover:bg-[#F7FAF7]'
                    }`}
                  >
                    {/* Bin Name & Code */}
                    <td className="px-5 py-4">
                      <div>
                        <span className="font-semibold text-sm text-[#1C2B22] block">
                          {bin.bin_name}
                        </span>
                        <span className="font-mono text-[11px] text-[#68766D]">
                          {bin.bin_code}
                        </span>
                      </div>
                    </td>

                    {/* Waste Type */}
                    <td className="px-4 py-4 whitespace-nowrap">
                      <WasteTypeBadge type={bin.waste_type} />
                    </td>

                    {/* Location */}
                    <td className="px-4 py-4 text-[#68766D]">
                      <div className="flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-[#68766D] shrink-0" />
                        <span className="truncate max-w-[140px]">{bin.location_name}</span>
                      </div>
                    </td>

                    {/* Fill Level Horizontal Bar */}
                    <td className="px-5 py-4">
                      <FillLevelBar
                        fillPercentage={bin.fill_level}
                        status={bin.status}
                        distanceCm={bin.distance_cm}
                        compact
                        showDistance={true}
                      />
                    </td>

                    {/* Status Pill */}
                    <td className="px-4 py-4 whitespace-nowrap">
                      <StatusBadge status={bin.status} />
                    </td>

                    {/* Last Updated */}
                    <td className="px-4 py-4 text-[11px] text-[#68766D] whitespace-nowrap">
                      {formatDateTime(bin.last_updated)}
                    </td>

                    {/* Actions: View button + optional simulation in mock mode */}
                    <td className="px-5 py-4 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-2">
                        {isDemo && (
                          <button
                            type="button"
                            onClick={() => {
                              setSimulatingBin(bin);
                              setSimDistance(bin.distance_cm || 15);
                            }}
                            className="p-1.5 rounded-xl border border-[#DCE7DE] text-[#68766D] hover:text-[#1C2B22] hover:bg-[#F7FAF7] transition-all"
                            title="Simulate sensor distance reading"
                          >
                            <Sliders className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <Link
                          href={`/corporation/bins/${bin.id}`}
                          className="px-3 py-1.5 rounded-xl border border-[#8FC49A]/50 bg-[#E5F1E7] text-[#173D2B] hover:bg-[#8FC49A]/30 font-semibold text-xs transition-all inline-flex items-center gap-1 shadow-2xs"
                        >
                          <span>View</span>
                          <ArrowRight className="w-3 h-3" />
                        </Link>
                      </div>
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan={7} className="px-5 py-10 text-center">
                  <EmptyState
                    title="No Matching Bins"
                    description="No units found matching your search and filter criteria."
                  />
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* MOBILE CARD VIEW */}
      <div className="md:hidden grid grid-cols-1 sm:grid-cols-2 gap-4">
        {filteredBins.length > 0 ? (
          filteredBins.map((bin) => (
            <BinCard key={bin.id} bin={bin} />
          ))
        ) : (
          <div className="col-span-full">
            <EmptyState
              title="No Matching Bins"
              description="No units found matching your search and filter criteria."
            />
          </div>
        )}
      </div>

      {/* Secondary Simulation Dialog (Mock Mode Only) */}
      {simulatingBin && (
        <div className="fixed inset-0 z-50 bg-[#102C20]/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full border border-[#DCE7DE] p-6 shadow-xl animate-in zoom-in-95">
            <div className="flex items-center justify-between pb-3.5 border-b border-[#DCE7DE]">
              <div>
                <h3 className="font-semibold text-sm text-[#1C2B22]">
                  Simulate Sensor Reading
                </h3>
                <p className="text-[11px] text-[#68766D]">{simulatingBin.bin_name}</p>
              </div>
              <button
                type="button"
                onClick={() => setSimulatingBin(null)}
                className="p-1 rounded-xl text-[#68766D] hover:bg-[#F7FAF7] hover:text-[#1C2B22] transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="py-4 space-y-4">
              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="text-[#68766D]">Distance (HC-SR04):</span>
                  <span className="font-mono font-bold text-[#1C2B22]">{simDistance} cm</span>
                </div>
                <input
                  type="range"
                  min="4"
                  max="45"
                  step="1"
                  value={simDistance}
                  onChange={(e) => setSimDistance(Number(e.target.value))}
                  className="w-full accent-[#2F6B4F]"
                />
                <div className="flex justify-between text-[10px] text-[#68766D] mt-1 font-mono">
                  <span>5 cm (Full)</span>
                  <span>20 cm (Mid)</span>
                  <span>40 cm (Empty)</span>
                </div>
              </div>

              {simFeedback && (
                <div className="p-2.5 rounded-xl bg-[#E5F1E7] text-[#173D2B] border border-[#8FC49A]/50 text-xs font-semibold">
                  {simFeedback}
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#DCE7DE]">
              <button
                type="button"
                onClick={() => setSimulatingBin(null)}
                className="px-3.5 py-1.5 rounded-xl border border-[#DCE7DE] text-xs font-medium text-[#68766D] hover:bg-[#F7FAF7] transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSimulateReading}
                className="px-4 py-1.5 rounded-xl bg-[#2F6B4F] text-white text-xs font-semibold hover:bg-[#173D2B] transition-colors shadow-2xs"
              >
                Post Telemetry
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
