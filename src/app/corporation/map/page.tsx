'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import {
  Truck,
  RefreshCw,
  X,
  Compass,
  Save,
  RotateCcw,
  Check,
  MapPin,
  Sliders,
} from 'lucide-react';
import { StatusBadge, WasteTypeBadge } from '@/components/common/StatusBadge';
import { FillLevelBar } from '@/components/common/FillLevelBar';
import { PageHeader } from '@/components/common/PageHeader';
import { CampusSmartBin } from '@/components/map/CampusMap';
import { BinExtended } from '@/lib/bin-service';

// Dynamically import Leaflet Map to ensure zero SSR window reference errors
const CampusMap = dynamic(() => import('@/components/map/CampusMap'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full min-h-[480px] rounded-xl bg-[#F1F4EF] border border-[#E4E7EC] flex flex-col items-center justify-center text-xs text-[#667085] gap-2">
      <RefreshCw className="w-5 h-5 text-[#3F6B4F] animate-spin" />
      <span>Loading interactive MCET campus map...</span>
    </div>
  ),
});

// MCET Pollachi Campus Center Coordinates
const MCET_CENTER: [number, number] = [10.655989, 77.036386];
const INITIAL_ZOOM = 17;
const STORAGE_KEY = 'mcet_smart_bin_coordinates_v1';

// Initial default positions based on user's MCET campus building references
const DEFAULT_MCET_BINS: CampusSmartBin[] = [
  {
    id: 'bin-001-organic',
    bin_code: 'BIN-ORGANIC',
    bin_name: 'Organic Bin (A Block)',
    location_name: 'A Block',
    waste_type: 'organic',
    fill_level: 35,
    status: 'normal',
    latitude: 10.65655,
    longitude: 77.03635,
    distance_cm: 27.5,
    isSimulatedTelemetry: false,
  },
  {
    id: 'bin-002-recyclable',
    bin_code: 'BIN-RECYCLABLE',
    bin_name: 'Recyclable Bin (B Block)',
    location_name: 'B Block',
    waste_type: 'recyclable',
    fill_level: 70,
    status: 'warning',
    latitude: 10.65545,
    longitude: 77.03655,
    distance_cm: 17.0,
    isSimulatedTelemetry: false,
  },
  {
    id: 'bin-003-auditorium',
    bin_code: 'BIN-AUDITORIUM',
    bin_name: 'Recyclable Bin (C Block)',
    location_name: 'C Block',
    waste_type: 'recyclable',
    fill_level: 88,
    status: 'full',
    latitude: 10.65520,
    longitude: 77.03545,
    distance_cm: 11.6,
    isSimulatedTelemetry: false,
  },
  {
    id: 'bin-004-sports',
    bin_code: 'BIN-SPORTS-COMPLEX',
    bin_name: 'Organic Bin (CC Hall)',
    location_name: 'CC Hall',
    waste_type: 'organic',
    fill_level: 0,
    status: 'offline',
    latitude: 10.65430,
    longitude: 77.03660,
    distance_cm: null,
    isSimulatedTelemetry: false,
  },
  {
    id: 'bin-005-library',
    bin_code: 'BIN-LIBRARY',
    bin_name: 'Recyclable Bin (Girls Hostel)',
    location_name: 'Girls Hostel',
    waste_type: 'recyclable',
    fill_level: 42,
    status: 'normal',
    latitude: 10.65500,
    longitude: 77.03435,
    distance_cm: 25.4,
    isSimulatedTelemetry: false,
  },
];

// Haversine straight-line distance calculation between campus coordinates in km
function calculateDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371; // Earth radius in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(3));
}

export default function CorporationMapPage() {
  const [bins, setBins] = useState<CampusSmartBin[]>(DEFAULT_MCET_BINS);
  const [loading, setLoading] = useState(false);
  const [selectedBin, setSelectedBin] = useState<CampusSmartBin | null>(DEFAULT_MCET_BINS[0]);
  const [saveSuccess, setSaveSuccess] = useState(false);

  // Manual coordinate input states for the currently selected bin
  const [editLat, setEditLat] = useState<string>(DEFAULT_MCET_BINS[0].latitude.toFixed(6));
  const [editLng, setEditLng] = useState<string>(DEFAULT_MCET_BINS[0].longitude.toFixed(6));

  // Load saved custom coordinates from localStorage on initial mount
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed: Record<string, { lat: number; lng: number }> = JSON.parse(saved);
        setBins((prev) =>
          prev.map((bin) => {
            if (parsed[bin.id]) {
              return {
                ...bin,
                latitude: parsed[bin.id].lat,
                longitude: parsed[bin.id].lng,
              };
            }
            return bin;
          })
        );
      }
    } catch {
      // LocalStorage unavailable, use defaults
    }
  }, []);

  // Sync with existing backend bins to preserve live telemetry from Arduino/Mock
  const syncWithBackendTelemetry = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/bins');
      if (res.ok) {
        const data = await res.json();
        const apiBins: BinExtended[] = data.bins || [];

        // Apply live telemetry values to MCET units where applicable
        setBins((prev) =>
          prev.map((bin, index) => {
            const live = apiBins.find((b) => b.id === bin.id) || apiBins[index];
            if (live) {
              return {
                ...bin,
                location_name: live.location_name || bin.location_name,
                bin_name: live.bin_name || bin.bin_name,
                bin_code: live.bin_code || bin.bin_code,
                waste_type: live.waste_type || bin.waste_type,
                fill_level: live.fill_level,
                status: live.status,
                distance_cm: live.distance_cm ?? bin.distance_cm,
                isSimulatedTelemetry: false,
              };
            }
            return bin;
          })
        );
      }
    } catch (err) {
      console.error('Error fetching live telemetry for map:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    syncWithBackendTelemetry();
  }, [syncWithBackendTelemetry]);

  // Keep manual edit fields in sync when a different bin is selected
  useEffect(() => {
    if (selectedBin) {
      setEditLat(selectedBin.latitude.toFixed(6));
      setEditLng(selectedBin.longitude.toFixed(6));
    }
  }, [selectedBin]);

  // Handle marker drag on the map
  const handleUpdateBinPosition = (binId: string, lat: number, lng: number) => {
    setBins((prev) =>
      prev.map((bin) => (bin.id === binId ? { ...bin, latitude: lat, longitude: lng } : bin))
    );
    setSelectedBin((curr) => {
      if (curr && curr.id === binId) {
        return { ...curr, latitude: lat, longitude: lng };
      }
      return curr;
    });
  };

  // Save coordinates permanently to localStorage
  const handleSaveCoordinates = () => {
    try {
      const coordsMap: Record<string, { lat: number; lng: number }> = {};
      bins.forEach((b) => {
        coordsMap[b.id] = { lat: b.latitude, lng: b.longitude };
      });
      localStorage.setItem(STORAGE_KEY, JSON.stringify(coordsMap));
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 2500);
    } catch (err) {
      console.error('Failed to save coordinates to localStorage:', err);
    }
  };

  // Reset to default campus positions
  const handleResetDefaults = () => {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignored
    }
    setBins(DEFAULT_MCET_BINS);
    if (selectedBin) {
      const match = DEFAULT_MCET_BINS.find((b) => b.id === selectedBin.id) || DEFAULT_MCET_BINS[0];
      setSelectedBin(match);
    }
    setSaveSuccess(false);
  };

  // Apply manual input coordinate changes
  const handleApplyManualCoords = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBin) return;
    const lat = parseFloat(editLat);
    const lng = parseFloat(editLng);
    if (!isNaN(lat) && !isNaN(lng)) {
      handleUpdateBinPosition(selectedBin.id, lat, lng);
    }
  };

  // Nearest-Neighbor Collection Route calculation for bins that require collection (>= 50% fill)
  const routeStops = useMemo(() => {
    const depotCoords: [number, number] = [10.65525, 77.03575];
    const candidateBins = bins.filter((b) => b.fill_level >= 50);

    if (candidateBins.length === 0) return [];

    const unvisited = [...candidateBins];
    const orderedStops: Array<{
      bin: CampusSmartBin;
      distanceFromPreviousKm: number;
    }> = [];

    let currentLat = depotCoords[0];
    let currentLon = depotCoords[1];

    while (unvisited.length > 0) {
      let nearestIndex = 0;
      let minDistance = Infinity;

      for (let i = 0; i < unvisited.length; i++) {
        const d = calculateDistanceKm(
          currentLat,
          currentLon,
          unvisited[i].latitude,
          unvisited[i].longitude
        );
        if (d < minDistance) {
          minDistance = d;
          nearestIndex = i;
        }
      }

      const nextBin = unvisited.splice(nearestIndex, 1)[0];
      orderedStops.push({
        bin: nextBin,
        distanceFromPreviousKm: minDistance,
      });

      currentLat = nextBin.latitude;
      currentLon = nextBin.longitude;
    }

    return orderedStops;
  }, [bins]);

  const totalRouteDistanceKm = useMemo(() => {
    return routeStops.reduce((sum, s) => sum + s.distanceFromPreviousKm, 0).toFixed(2);
  }, [routeStops]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <PageHeader
        title="Fleet Map &amp; Routing"
        subtitle="Dr. Mahalingam College of Engineering &amp; Technology (MCET) &bull; Smart Bin Deployment"
        badge={
          <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded bg-[#EAF5EC] text-[#3F6B4F] border border-[#CDE0D0]">
            MCET Campus, Pollachi
          </span>
        }
        actions={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleSaveCoordinates}
              className="px-3.5 py-2 rounded-lg bg-[#3F6B4F] hover:bg-[#31563E] text-white text-xs font-semibold flex items-center gap-1.5 shadow-2xs transition-colors"
            >
              {saveSuccess ? (
                <>
                  <Check className="w-3.5 h-3.5 text-white" />
                  <span>Saved!</span>
                </>
              ) : (
                <>
                  <Save className="w-3.5 h-3.5" />
                  <span>Save Coordinates</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleResetDefaults}
              title="Reset to default campus layout"
              className="p-2 rounded-lg border border-[#E4E7EC] bg-white hover:bg-[#F1F4EF] text-[#667085] hover:text-[#1F2933] text-xs font-semibold shadow-2xs transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={syncWithBackendTelemetry}
              disabled={loading}
              title="Sync live telemetry"
              className="px-3 py-2 rounded-lg border border-[#E4E7EC] bg-white hover:bg-[#F1F4EF] text-[#1F2933] text-xs font-semibold flex items-center gap-1.5 shadow-2xs transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-[#7A8594] ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Sync Telemetry</span>
            </button>
          </div>
        }
      />

      {/* Main Grid: Interactive MCET Leaflet Map (Left 8 cols) + Bin Details & Route Panel (Right 4 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Real Leaflet Map Container (8 cols) */}
        <div className="lg:col-span-8 bg-white rounded-xl border border-[#E4E7EC] p-5 shadow-2xs flex flex-col justify-between relative overflow-hidden min-h-[600px]">
          {/* Top Info Bar of Map */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 z-10 pb-3 border-b border-[#E4E7EC]">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold text-[#1F2933]">
                <Compass className="w-4 h-4 text-[#3F6B4F]" />
                <span>Dr. Mahalingam College of Engineering and Technology (MCET)</span>
              </div>
              <span className="text-[11px] font-mono text-[#667085] mt-0.5 block">
                Center: 10.655989&deg; N, 77.036386&deg; E &bull; Zoom 17 &bull; OpenStreetMap
              </span>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[11px] font-medium text-[#3F6B4F] bg-[#EAF5EC] px-2.5 py-1 rounded-full border border-[#CDE0D0]">
                5 Deployment Nodes
              </span>
            </div>
          </div>

          {/* Interactive OpenStreetMap Leaflet Canvas */}
          <div className="relative w-full flex-1 my-3 rounded-xl border border-[#E4E7EC] overflow-hidden min-h-[480px]">
            <CampusMap
              center={MCET_CENTER}
              zoom={INITIAL_ZOOM}
              bins={bins}
              selectedBinId={selectedBin?.id || null}
              onSelectBin={setSelectedBin}
              onUpdateBinPosition={handleUpdateBinPosition}
              routeStops={routeStops}
            />
          </div>

          {/* Map Footer: Legend & Reposition Instructions */}
          <div className="pt-3 border-t border-[#E4E7EC] text-xs text-[#667085] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3 text-[11px] flex-wrap">
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#4C8B5C]" />
                <span>Normal (&le;50%)</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#C98922]" />
                <span>Warning (51–79%)</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#C94B4B]" />
                <span>Full (&ge;80%)</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#7A8594]" />
                <span>Offline</span>
              </div>
            </div>

            <span className="text-[11px] text-[#98A2B3]">
              Tip: Drag any marker directly on the campus map to reposition.
            </span>
          </div>
        </div>

        {/* Right Column: Selected Bin Details Card & Suggested Collection Route (4 cols) */}
        <div className="lg:col-span-4 space-y-5">
          {/* Selected Bin Details Panel */}
          {selectedBin ? (
            <div className="bg-white rounded-xl border border-[#E4E7EC] p-5 shadow-2xs relative">
              <button
                type="button"
                onClick={() => setSelectedBin(null)}
                className="absolute top-4 right-4 p-1 rounded-lg text-[#98A2B3] hover:bg-[#F1F4EF]"
                aria-label="Close details"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="flex items-center gap-2 mb-1">
                <span className="text-[11px] font-semibold text-[#98A2B3] uppercase tracking-wider">
                  Campus Smart Bin Details
                </span>
                {selectedBin.isSimulatedTelemetry && (
                  <span className="text-[10px] font-medium bg-[#FFF6E5] text-[#C98922] px-1.5 py-0.2 rounded border border-[#FDE3B5]">
                    Simulated
                  </span>
                )}
              </div>

              {/* Exact Location Name & Bin ID */}
              <div className="flex items-center gap-2 mb-2">
                <h3 className="text-lg font-bold text-[#1F2933]">
                  {selectedBin.location_name}
                </h3>
                <span className="text-xs font-mono text-[#667085] bg-[#F1F4EF] px-1.5 py-0.5 rounded">
                  {selectedBin.bin_code}
                </span>
              </div>

              {/* Status and Waste Type */}
              <div className="flex items-center gap-2 mb-3">
                <WasteTypeBadge type={selectedBin.waste_type} />
                <StatusBadge status={selectedBin.status} />
              </div>

              {/* Fill Level Progress Bar */}
              <div className="my-3">
                <FillLevelBar
                  fillPercentage={selectedBin.fill_level}
                  status={selectedBin.status}
                  distanceCm={selectedBin.distance_cm}
                  label="Fill Capacity"
                />
              </div>

              {/* Complete 7-Point Details Grid */}
              <div className="text-xs text-[#667085] space-y-1.5 pt-3 border-t border-[#E4E7EC]">
                <div className="flex justify-between">
                  <span>Location Name:</span>
                  <strong className="text-[#1F2933]">{selectedBin.location_name}</strong>
                </div>
                <div className="flex justify-between">
                  <span>Bin ID:</span>
                  <span className="font-mono text-[#1F2933]">{selectedBin.id}</span>
                </div>
                <div className="flex justify-between">
                  <span>Waste Type:</span>
                  <span className="font-semibold capitalize text-[#3F6B4F]">{selectedBin.waste_type}</span>
                </div>
                <div className="flex justify-between">
                  <span>Fill Percentage:</span>
                  <span className="font-bold text-[#1F2933]">{selectedBin.fill_level}%</span>
                </div>
                <div className="flex justify-between">
                  <span>Bin Status:</span>
                  <span className="font-semibold capitalize text-[#1F2933]">{selectedBin.status}</span>
                </div>
                <div className="flex justify-between font-mono text-[11px] pt-1 border-t border-[#E4E7EC]">
                  <span>Latitude:</span>
                  <span className="text-[#1F2933] font-semibold">{selectedBin.latitude.toFixed(6)}</span>
                </div>
                <div className="flex justify-between font-mono text-[11px]">
                  <span>Longitude:</span>
                  <span className="text-[#1F2933] font-semibold">{selectedBin.longitude.toFixed(6)}</span>
                </div>
              </div>

              {/* Manual Coordinate Editing Form */}
              <form onSubmit={handleApplyManualCoords} className="mt-4 pt-3 border-t border-[#E4E7EC] space-y-2">
                <div className="flex items-center justify-between text-[11px] font-semibold text-[#1F2933]">
                  <span className="flex items-center gap-1">
                    <Sliders className="w-3.5 h-3.5 text-[#527A8A]" />
                    <span>Reposition Coordinates</span>
                  </span>
                  <span className="text-[10px] text-[#98A2B3]">Or drag marker</span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <label className="text-[10px] text-[#667085] block mb-0.5">Lat</label>
                    <input
                      type="number"
                      step="0.000001"
                      value={editLat}
                      onChange={(e) => setEditLat(e.target.value)}
                      className="w-full px-2 py-1 text-xs font-mono rounded border border-[#E4E7EC] bg-white focus:outline-hidden focus:ring-1 focus:ring-[#3F6B4F]"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-[#667085] block mb-0.5">Lng</label>
                    <input
                      type="number"
                      step="0.000001"
                      value={editLng}
                      onChange={(e) => setEditLng(e.target.value)}
                      className="w-full px-2 py-1 text-xs font-mono rounded border border-[#E4E7EC] bg-white focus:outline-hidden focus:ring-1 focus:ring-[#3F6B4F]"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full py-1.5 rounded-lg bg-[#F1F4EF] hover:bg-[#E7F0E8] text-[#3F6B4F] text-xs font-semibold transition-colors"
                >
                  Apply Coordinates
                </button>
              </form>
            </div>
          ) : (
            <div className="bg-white rounded-xl border border-[#E4E7EC] p-6 shadow-2xs text-center text-xs text-[#667085]">
              <MapPin className="w-8 h-8 text-[#98A2B3] mx-auto mb-2 opacity-50" />
              <p className="font-semibold text-[#1F2933]">Select a Campus Smart Bin</p>
              <p className="text-[11px] text-[#98A2B3] mt-1">
                Click any of the five markers to inspect its full deployment parameters.
              </p>
            </div>
          )}

          {/* SUGGESTED COLLECTION ROUTE PANEL */}
          <div className="bg-white rounded-xl border border-[#E4E7EC] p-5 shadow-2xs">
            <div className="pb-3 border-b border-[#E4E7EC] mb-3">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-sm text-[#1F2933]">
                  Suggested Collection Route
                </h3>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-[#EAF5EC] text-[#4C8B5C] border border-[#CDE0D0]">
                  Active
                </span>
              </div>
              <p className="text-xs text-[#667085] mt-1">
                Campus route via Nearest-neighbor heuristic
              </p>
            </div>

            {routeStops.length > 0 ? (
              <div className="space-y-3">
                {/* Route Summary Metrics */}
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="p-2.5 rounded-lg bg-[#F7F8F6] border border-[#E4E7EC]">
                    <span className="text-[#98A2B3] text-[10px] uppercase font-semibold block">Total Stops</span>
                    <span className="text-base font-bold text-[#1F2933]">{routeStops.length} Bins</span>
                  </div>
                  <div className="p-2.5 rounded-lg bg-[#F7F8F6] border border-[#E4E7EC]">
                    <span className="text-[#98A2B3] text-[10px] uppercase font-semibold block">Est. Distance</span>
                    <span className="text-base font-bold text-[#1F2933]">{totalRouteDistanceKm} km</span>
                  </div>
                </div>

                {/* Ordered Stop List */}
                <div className="space-y-2 mt-2 max-h-64 overflow-y-auto pr-1">
                  {routeStops.map((stop, index) => {
                    const isFull = stop.bin.status === 'full';

                    return (
                      <div
                        key={stop.bin.id}
                        className={`p-2.5 rounded-lg border text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer hover:border-[#3F6B4F] ${
                          isFull
                            ? 'bg-[#FDECEC]/30 border-[#F9CDCD]'
                            : 'bg-[#F7F8F6] border-[#E4E7EC]'
                        }`}
                        onClick={() => setSelectedBin(stop.bin)}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="w-5 h-5 rounded-full bg-[#3F6B4F] text-white flex items-center justify-center font-bold text-[11px] shrink-0">
                            {index + 1}
                          </span>
                          <div className="min-w-0">
                            <span className="font-semibold text-[#1F2933] block truncate">
                              {stop.bin.location_name}
                            </span>
                            <span className="text-[11px] text-[#667085] truncate block">
                              {stop.bin.bin_code} &bull; {stop.bin.waste_type}
                            </span>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <span className={`font-mono font-bold text-xs ${isFull ? 'text-[#C94B4B]' : 'text-[#C98922]'}`}>
                            {stop.bin.fill_level}%
                          </span>
                          <span className="text-[10px] text-[#98A2B3] block">
                            +{stop.distanceFromPreviousKm} km
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="pt-3 border-t border-[#E4E7EC]">
                  <Link
                    href="/corporation/collections"
                    className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-lg bg-[#3F6B4F] hover:bg-[#31563E] text-white text-xs font-semibold transition-colors"
                  >
                    <Truck className="w-3.5 h-3.5" />
                    <span>Dispatch Route Vehicle</span>
                  </Link>
                </div>
              </div>
            ) : (
              <div className="py-6 text-center text-xs text-[#667085]">
                No bins currently require collection (all below 50% capacity).
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
