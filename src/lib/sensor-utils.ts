// Sensor telemetry calculations and status thresholds
// Configurable prototype constants
export const BIN_HEIGHT_CM = 40;
export const EMPTY_DISTANCE_CM = 38;
export const FULL_DISTANCE_CM = 8;

export type BinFillStatus = 'normal' | 'warning' | 'full' | 'offline';

export interface FillCalculationResult {
  fillPercentage: number;
  distanceCm: number | null;
  status: BinFillStatus;
  lastUpdated: string;
  anomaly?: string | null;
}

/**
 * Calculates bin fill percentage based on ultrasonic distance reading.
 * Thresholds:
 * - 0–50%: normal
 * - 51–79%: warning
 * - 80–100%: full
 * - Invalid readings (null, negative, zero echo timeout, NaN, non-numeric): offline
 * Fill percentage is strictly clamped between 0 and 100.
 */
export function calculateFillPercentage(
  distanceCm: unknown,
  emptyDistanceCm = EMPTY_DISTANCE_CM,
  fullDistanceCm = FULL_DISTANCE_CM
): FillCalculationResult {
  const now = new Date().toISOString();

  // 1. Check for null or undefined
  if (distanceCm === null || distanceCm === undefined) {
    return {
      fillPercentage: 0,
      distanceCm: null,
      status: 'offline',
      lastUpdated: now,
      anomaly: 'No reading received (null/undefined)',
    };
  }

  // 2. Parse numeric value if passed as string or object
  let numericDistance: number;
  if (typeof distanceCm === 'number') {
    numericDistance = distanceCm;
  } else if (typeof distanceCm === 'string' && distanceCm.trim() !== '') {
    numericDistance = Number(distanceCm.trim());
  } else {
    return {
      fillPercentage: 0,
      distanceCm: null,
      status: 'offline',
      lastUpdated: now,
      anomaly: 'Non-numeric telemetry received',
    };
  }

  // 3. Check for NaN or Infinite
  if (isNaN(numericDistance) || !isFinite(numericDistance)) {
    return {
      fillPercentage: 0,
      distanceCm: null,
      status: 'offline',
      lastUpdated: now,
      anomaly: 'Malformed non-numeric telemetry (NaN or Infinite)',
    };
  }

  // 4. Check for negative distance values
  if (numericDistance < 0) {
    return {
      fillPercentage: 0,
      distanceCm: null,
      status: 'offline',
      lastUpdated: now,
      anomaly: `Negative ultrasonic value invalid (${numericDistance} cm)`,
    };
  }

  // 5. Check for zero echo timeout (HC-SR04 pulseIn timeout returns 0)
  if (numericDistance === 0) {
    return {
      fillPercentage: 0,
      distanceCm: null,
      status: 'offline',
      lastUpdated: now,
      anomaly: 'Zero echo timeout (no reflection detected or sensor unplugged)',
    };
  }

  // Calculate percentage: closer to sensor = higher fill percentage
  // At emptyDistanceCm, fill = 0%. At fullDistanceCm, fill = 100%.
  const effectiveRange = emptyDistanceCm - fullDistanceCm;
  const clampedDistance = Math.min(Math.max(numericDistance, fullDistanceCm), emptyDistanceCm);
  const rawPercentage = ((emptyDistanceCm - clampedDistance) / effectiveRange) * 100;

  // Strict clamp from 0 to 100
  const fillPercentage = Math.max(0, Math.min(100, Math.round(rawPercentage)));

  let status: BinFillStatus = 'normal';
  if (fillPercentage >= 80) {
    status = 'full';
  } else if (fillPercentage >= 51) {
    status = 'warning';
  } else {
    status = 'normal';
  }

  return {
    fillPercentage,
    distanceCm: Number(numericDistance.toFixed(1)),
    status,
    lastUpdated: now,
    anomaly: null,
  };
}

export interface ParsedTelemetryMessage {
  valid: boolean;
  bin1DistanceCm: number | null;
  bin2DistanceCm: number | null;
  rawMessage: string;
  error?: string | null;
}

/**
 * Parses Arduino telemetry message: "BIN1:<distance>,BIN2:<distance>"
 * Example: "BIN1:35,BIN2:12"
 * Handles malformed strings, corrupted segments, missing delimiters, etc.
 */
export function parseTelemetryMessage(raw: unknown): ParsedTelemetryMessage {
  if (typeof raw !== 'string' || !raw.trim()) {
    return {
      valid: false,
      bin1DistanceCm: null,
      bin2DistanceCm: null,
      rawMessage: String(raw ?? ''),
      error: 'Empty or non-string telemetry payload',
    };
  }

  const clean = raw.trim();
  // Match format BIN1:<num>,BIN2:<num>
  const match = clean.match(/^BIN1\s*:\s*(-?\d+(?:\.\d+)?)\s*,\s*BIN2\s*:\s*(-?\d+(?:\.\d+)?)$/i);

  if (!match) {
    return {
      valid: false,
      bin1DistanceCm: null,
      bin2DistanceCm: null,
      rawMessage: clean,
      error: 'Malformed telemetry string format (expected BIN1:<distance>,BIN2:<distance>)',
    };
  }

  const bin1 = parseFloat(match[1]);
  const bin2 = parseFloat(match[2]);

  if (isNaN(bin1) || isNaN(bin2)) {
    return {
      valid: false,
      bin1DistanceCm: null,
      bin2DistanceCm: null,
      rawMessage: clean,
      error: 'Non-numeric telemetry in parsed segments',
    };
  }

  return {
    valid: true,
    bin1DistanceCm: bin1,
    bin2DistanceCm: bin2,
    rawMessage: clean,
    error: null,
  };
}
