'use client';

import React, { useMemo } from 'react';
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  Tooltip,
  Polyline,
} from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

export interface CampusSmartBin {
  id: string;
  bin_code: string;
  bin_name: string;
  location_name: string; // Exactly: "A Block", "B Block", "C Block", "CC Hall", "Girls Hostel"
  waste_type: 'organic' | 'recyclable';
  fill_level: number;
  status: 'normal' | 'warning' | 'full' | 'offline';
  latitude: number;
  longitude: number;
  distance_cm?: number | null;
  isSimulatedTelemetry?: boolean;
}

interface CampusMapProps {
  center: [number, number];
  zoom: number;
  bins: CampusSmartBin[];
  selectedBinId: string | null;
  onSelectBin: (bin: CampusSmartBin) => void;
  onUpdateBinPosition: (binId: string, lat: number, lng: number) => void;
  routeStops?: Array<{ bin: CampusSmartBin }>;
}

// Custom Leaflet DivIcon for MCET Campus smart bins
function createCampusBinDivIcon(
  bin: CampusSmartBin,
  stopNumber?: number,
  isSelected?: boolean
) {
  let bgColor = '#4C8B5C'; // Normal (<=50%)
  if (bin.status === 'warning') bgColor = '#C98922'; // Warning (51-79%)
  else if (bin.status === 'full') bgColor = '#C94B4B'; // Full (>=80%)
  else if (bin.status === 'offline') bgColor = '#7A8594'; // Offline

  const isFull = bin.status === 'full';
  const pulseHtml = isFull
    ? `<span style="position:absolute;inset:-5px;border-radius:9999px;background:#C94B4B;opacity:0.35;animation:pulse 1.5s cubic-bezier(0.4,0,0.6,1) infinite;"></span>`
    : '';

  const borderStyle = isSelected
    ? 'border: 3px solid #1F2933; box-shadow: 0 0 0 3px #CDE0D0, 0 4px 10px rgba(0,0,0,0.3);'
    : 'border: 2.5px solid #FFFFFF; box-shadow: 0 2px 7px rgba(0,0,0,0.22);';

  // Short label for the marker
  let badgeLabel = bin.location_name;
  if (bin.location_name === 'A Block') badgeLabel = 'A';
  else if (bin.location_name === 'B Block') badgeLabel = 'B';
  else if (bin.location_name === 'C Block') badgeLabel = 'C';
  else if (bin.location_name === 'CC Hall') badgeLabel = 'CC';
  else if (bin.location_name === 'Girls Hostel') badgeLabel = 'GH';

  const content =
    stopNumber !== undefined ? `#${stopNumber}` : badgeLabel;

  return L.divIcon({
    className: 'mcet-campus-bin-marker',
    html: `
      <div style="position:relative;width:34px;height:34px;cursor:grab;">
        ${pulseHtml}
        <div style="width:34px;height:34px;border-radius:9999px;background:${bgColor};color:white;display:flex;align-items:center;justify-content:center;${borderStyle}font-weight:700;font-size:11px;font-family:ui-monospace,monospace;transition:transform 0.15s ease;">
          ${content}
        </div>
      </div>
    `,
    iconSize: [34, 34],
    iconAnchor: [17, 17],
    popupAnchor: [0, -20],
  });
}

function createDepotDivIcon() {
  return L.divIcon({
    className: 'mcet-depot-marker',
    html: `
      <div style="width:32px;height:32px;border-radius:8px;background:#FFFFFF;color:#1F2933;display:flex;align-items:center;justify-content:center;border:2px solid #7A8594;box-shadow:0 2px 6px rgba(0,0,0,0.2);">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#527A8A" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.62l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/></svg>
      </div>
    `,
    iconSize: [32, 32],
    iconAnchor: [16, 16],
    popupAnchor: [0, -18],
  });
}

export default function CampusMap({
  center,
  zoom,
  bins,
  selectedBinId,
  onSelectBin,
  onUpdateBinPosition,
  routeStops,
}: CampusMapProps) {
  // MCET Campus Depot Station position
  const depotPosition: [number, number] = useMemo(() => [10.65525, 77.03575], []);

  // Compute route coordinates for Polyline
  const routePolylinePoints: [number, number][] = useMemo(() => {
    if (!routeStops || routeStops.length === 0) return [];
    const points: [number, number][] = [depotPosition];
    routeStops.forEach((stop) => {
      points.push([stop.bin.latitude, stop.bin.longitude]);
    });
    return points;
  }, [routeStops, depotPosition]);

  return (
    <div className="relative w-full h-full min-h-[480px] rounded-xl overflow-hidden isolate">
      <MapContainer
        center={center}
        zoom={zoom}
        scrollWheelZoom={true}
        className="w-full h-full min-h-[480px] z-0"
        style={{ width: '100%', height: '100%', minHeight: '480px' }}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          maxZoom={19}
        />

        {/* Collection Route Polyline in theme primary green */}
        {routePolylinePoints.length > 1 && (
          <Polyline
            positions={routePolylinePoints}
            pathOptions={{
              color: '#3F6B4F',
              weight: 3.5,
              dashArray: '6, 6',
              opacity: 0.85,
            }}
          />
        )}

        {/* MCET Depot Base Station Marker */}
        <Marker position={depotPosition} icon={createDepotDivIcon()}>
          <Popup>
            <div className="text-xs font-sans p-1">
              <span className="font-bold text-[#1F2933] block">MCET Sanitation Depot Base</span>
              <span className="text-[11px] text-[#667085] block mt-0.5">Central Fleet Operations Point</span>
              <span className="font-mono text-[10px] text-[#98A2B3] block mt-1">
                {depotPosition[0].toFixed(5)}, {depotPosition[1].toFixed(5)}
              </span>
            </div>
          </Popup>
        </Marker>

        {/* Five MCET Proposed Smart Bins */}
        {bins.map((bin) => {
          const isSelected = selectedBinId === bin.id;
          const stopIndex = routeStops?.findIndex((s) => s.bin.id === bin.id);
          const stopNumber = stopIndex !== undefined && stopIndex >= 0 ? stopIndex + 1 : undefined;
          const icon = createCampusBinDivIcon(bin, stopNumber, isSelected);

          return (
            <Marker
              key={bin.id}
              position={[bin.latitude, bin.longitude]}
              icon={icon}
              draggable={true}
              eventHandlers={{
                click: () => onSelectBin(bin),
                dragend: (e) => {
                  const marker = e.target;
                  const newLatLng = marker.getLatLng();
                  onUpdateBinPosition(bin.id, newLatLng.lat, newLatLng.lng);
                },
              }}
            >
              <Tooltip direction="top" offset={[0, -16]} opacity={0.95}>
                <span className="font-semibold">{bin.location_name}</span> &bull;{' '}
                <span>{bin.fill_level}%</span>
              </Tooltip>

              <Popup>
                <div className="text-xs font-sans min-w-[210px] p-1.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[#E4E7EC]">
                    <span className="font-bold text-[#1F2933] text-sm">{bin.location_name}</span>
                    <span className="font-mono text-[10px] bg-[#F1F4EF] text-[#667085] px-1.5 py-0.5 rounded font-semibold">
                      {bin.bin_code}
                    </span>
                  </div>

                  <div className="space-y-1 text-[11px]">
                    <div className="flex justify-between">
                      <span className="text-[#667085]">Location Name:</span>
                      <strong className="text-[#1F2933]">{bin.location_name}</strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#667085]">Bin ID:</span>
                      <span className="font-mono text-[#1F2933]">{bin.id}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#667085]">Waste Type:</span>
                      <span className="font-semibold capitalize text-[#3F6B4F]">{bin.waste_type}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#667085]">Fill Percentage:</span>
                      <span
                        className={`font-bold font-mono ${
                          bin.status === 'full'
                            ? 'text-[#C94B4B]'
                            : bin.status === 'warning'
                            ? 'text-[#C98922]'
                            : 'text-[#4C8B5C]'
                        }`}
                      >
                        {bin.fill_level}%
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#667085]">Bin Status:</span>
                      <span className="font-semibold capitalize text-[#1F2933]">{bin.status}</span>
                    </div>
                    <div className="flex justify-between font-mono text-[10px] pt-1 border-t border-[#E4E7EC]">
                      <span className="text-[#667085]">Latitude:</span>
                      <span className="text-[#1F2933]">{bin.latitude.toFixed(6)}</span>
                    </div>
                    <div className="flex justify-between font-mono text-[10px]">
                      <span className="text-[#667085]">Longitude:</span>
                      <span className="text-[#1F2933]">{bin.longitude.toFixed(6)}</span>
                    </div>
                  </div>

                  <div className="text-[10px] text-[#98A2B3] italic pt-1 border-t border-[#E4E7EC]">
                    Drag marker anywhere on campus to reposition.
                  </div>
                </div>
              </Popup>
            </Marker>
          );
        })}
      </MapContainer>
    </div>
  );
}
