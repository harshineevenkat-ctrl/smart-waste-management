import { Bin } from '@/types';

export interface RouteStop {
  stopOrder: number;
  bin: Bin;
  distanceFromPreviousKm: number;
  reason: 'CRITICAL_FULL' | 'WARNING_THRESHOLD';
}

export interface CollectionRouteResult {
  selectedBins: Bin[];
  stops: RouteStop[];
  suggestedOrder: string[];
  totalStops: number;
  totalDistanceKm: number;
  routePriority: 'URGENT' | 'HIGH' | 'NORMAL';
  routeStatus: string;
  algorithmNote: string;
}

// Approximate distance between two geo-coordinates using Haversine formula
function calculateDistanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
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
  return Number((R * c).toFixed(2));
}

/**
 * Basic Nearest-Neighbor heuristic routing for municipal collection trucks.
 * Targets bins with status 'full' or 'warning'.
 * Explicitly documented as a basic nearest-neighbor heuristic, not advanced global optimization.
 */
export function generateCollectionRoute(
  allBins: Bin[],
  depotCoords = { lat: 12.9700, lon: 77.5900 }
): CollectionRouteResult {
  // Filter for bins requiring collection: full or warning
  const eligibleBins = allBins.filter((b) => b.status === 'full' || b.status === 'warning');

  if (eligibleBins.length === 0) {
    return {
      selectedBins: [],
      stops: [],
      suggestedOrder: [],
      totalStops: 0,
      totalDistanceKm: 0,
      routePriority: 'NORMAL',
      routeStatus: 'No critical bins requiring collection today.',
      algorithmNote: 'Standard heuristic: Nearest-neighbor algorithm. No active collection needed.',
    };
  }

  // Determine overall route priority
  const hasCriticalFull = eligibleBins.some((b) => b.status === 'full');
  const routePriority = hasCriticalFull ? 'URGENT' : 'HIGH';

  // Run nearest-neighbor sequencing
  const unvisited = [...eligibleBins];
  const stops: RouteStop[] = [];
  let currentLat = depotCoords.lat;
  let currentLon = depotCoords.lon;
  let totalDistanceKm = 0;
  let order = 1;

  while (unvisited.length > 0) {
    // Find closest bin
    let closestIndex = 0;
    let minDistance = Infinity;

    for (let i = 0; i < unvisited.length; i++) {
      const b = unvisited[i];
      const dist = calculateDistanceKm(
        currentLat,
        currentLon,
        b.latitude ?? depotCoords.lat,
        b.longitude ?? depotCoords.lon
      );
      if (dist < minDistance) {
        minDistance = dist;
        closestIndex = i;
      }
    }

    const nextBin = unvisited.splice(closestIndex, 1)[0];
    totalDistanceKm += minDistance;

    stops.push({
      stopOrder: order++,
      bin: nextBin,
      distanceFromPreviousKm: minDistance,
      reason: nextBin.status === 'full' ? 'CRITICAL_FULL' : 'WARNING_THRESHOLD',
    });

    currentLat = nextBin.latitude ?? currentLat;
    currentLon = nextBin.longitude ?? currentLon;
  }

  return {
    selectedBins: eligibleBins,
    stops,
    suggestedOrder: stops.map((s) => `${s.stopOrder}. ${s.bin.bin_name} (${s.bin.bin_code})`),
    totalStops: stops.length,
    totalDistanceKm: Number(totalDistanceKm.toFixed(2)),
    routePriority,
    routeStatus: `${routePriority} Route Generated (${stops.length} stops)`,
    algorithmNote:
      'Basic Nearest-Neighbor Collection Route: Sequenced by greedy local shortest distance from depot node for bins with Warning or Full fill status.',
  };
}
