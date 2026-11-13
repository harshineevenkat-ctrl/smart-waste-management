import { calibrationStore } from '../sensors/fill-level';

export interface ParsedTelemetryResult {
  valid: boolean;
  raw: string;
  bin1DistanceCm: number | null;
  bin2DistanceCm: number | null;
  bin1FillPercentage: number | null;
  bin2FillPercentage: number | null;
  bin1Status: 'normal' | 'warning' | 'full' | 'offline';
  bin2Status: 'normal' | 'warning' | 'full' | 'offline';
  error?: string;
  timestamp: string;
}

const HC_SR04_MIN_RANGE_CM = 2.0;
const HC_SR04_MAX_RANGE_CM = 400.0;

/**
 * Strict parser for Arduino telemetry protocol:
 * BIN1:<number>,BIN2:<number>
 * Accepts integer or decimal values.
 * Rejects empty, missing tags, extra fields, negatives, timeouts (-1), or out of bounds.
 */
export function parseArduinoTelemetry(rawMessage: string | null | undefined): ParsedTelemetryResult {
  const timestamp = new Date().toISOString();

  if (!rawMessage || typeof rawMessage !== 'string') {
    return {
      valid: false,
      raw: String(rawMessage || ''),
      bin1DistanceCm: null,
      bin2DistanceCm: null,
      bin1FillPercentage: null,
      bin2FillPercentage: null,
      bin1Status: 'offline',
      bin2Status: 'offline',
      error: 'Telemetry message is empty or non-string',
      timestamp,
    };
  }

  const trimmed = rawMessage.trim();

  // Strict regex match: exactly BIN1:<number>,BIN2:<number>
  // No extra parts, whitespace or unknown fields allowed
  const telemetryRegex = /^BIN1:([0-9]+(?:\.[0-9]+)?),BIN2:([0-9]+(?:\.[0-9]+)?)$/;
  const match = trimmed.match(telemetryRegex);

  if (!match) {
    // Check specific rejection reasons for rich error reporting
    if (trimmed.includes('ERR:')) {
      return {
        valid: false,
        raw: trimmed,
        bin1DistanceCm: null,
        bin2DistanceCm: null,
        bin1FillPercentage: null,
        bin2FillPercentage: null,
        bin1Status: 'offline',
        bin2Status: 'offline',
        error: `Hardware error frame received: ${trimmed}`,
        timestamp,
      };
    }

    if (!trimmed.startsWith('BIN1:') || !trimmed.includes('BIN2:')) {
      return {
        valid: false,
        raw: trimmed,
        bin1DistanceCm: null,
        bin2DistanceCm: null,
        bin1FillPercentage: null,
        bin2FillPercentage: null,
        bin1Status: 'offline',
        bin2Status: 'offline',
        error: 'Malformed telemetry format: Missing BIN1: or BIN2: identifiers',
        timestamp,
      };
    }

    // Check for negative or timeout indicator -1
    if (trimmed.includes(':-') || trimmed.includes(':0,') || trimmed.endsWith(':0')) {
      return {
        valid: false,
        raw: trimmed,
        bin1DistanceCm: null,
        bin2DistanceCm: null,
        bin1FillPercentage: null,
        bin2FillPercentage: null,
        bin1Status: 'offline',
        bin2Status: 'offline',
        error: 'Sensor echo timeout or negative distance detected in telemetry',
        timestamp,
      };
    }

    // Check for extra segments (e.g. BIN1:35,BIN2:12,BIN3:9)
    const parts = trimmed.split(',');
    if (parts.length !== 2) {
      return {
        valid: false,
        raw: trimmed,
        bin1DistanceCm: null,
        bin2DistanceCm: null,
        bin1FillPercentage: null,
        bin2FillPercentage: null,
        bin1Status: 'offline',
        bin2Status: 'offline',
        error: `Telemetry payload contains unexpected field count (${parts.length})`,
        timestamp,
      };
    }

    return {
      valid: false,
      raw: trimmed,
      bin1DistanceCm: null,
      bin2DistanceCm: null,
      bin1FillPercentage: null,
      bin2FillPercentage: null,
      bin1Status: 'offline',
      bin2Status: 'offline',
      error: 'Invalid telemetry structure or non-numeric values',
      timestamp,
    };
  }

  const dist1 = parseFloat(match[1]);
  const dist2 = parseFloat(match[2]);

  // Validate range against HC-SR04 specifications
  if (isNaN(dist1) || dist1 < HC_SR04_MIN_RANGE_CM || dist1 > HC_SR04_MAX_RANGE_CM) {
    return {
      valid: false,
      raw: trimmed,
      bin1DistanceCm: null,
      bin2DistanceCm: dist2,
      bin1FillPercentage: null,
      bin2FillPercentage: null,
      bin1Status: 'offline',
      bin2Status: 'offline',
      error: `BIN1 distance (${dist1} cm) is outside valid physical ultrasonic sensor range [${HC_SR04_MIN_RANGE_CM}, ${HC_SR04_MAX_RANGE_CM}] cm`,
      timestamp,
    };
  }

  if (isNaN(dist2) || dist2 < HC_SR04_MIN_RANGE_CM || dist2 > HC_SR04_MAX_RANGE_CM) {
    return {
      valid: false,
      raw: trimmed,
      bin1DistanceCm: dist1,
      bin2DistanceCm: null,
      bin1FillPercentage: null,
      bin2FillPercentage: null,
      bin1Status: 'offline',
      bin2Status: 'offline',
      error: `BIN2 distance (${dist2} cm) is outside valid physical ultrasonic sensor range [${HC_SR04_MIN_RANGE_CM}, ${HC_SR04_MAX_RANGE_CM}] cm`,
      timestamp,
    };
  }

  // Calculate calibrated fill percentages
  const bin1Fill = calibrationStore.calculateFillPercentage('bin-001-organic', dist1);
  const bin2Fill = calibrationStore.calculateFillPercentage('bin-002-recycle', dist2);

  const bin1Status = calibrationStore.determineStatus('bin-001-organic', bin1Fill);
  const bin2Status = calibrationStore.determineStatus('bin-002-recycle', bin2Fill);

  return {
    valid: true,
    raw: trimmed,
    bin1DistanceCm: dist1,
    bin2DistanceCm: dist2,
    bin1FillPercentage: bin1Fill,
    bin2FillPercentage: bin2Fill,
    bin1Status,
    bin2Status,
    timestamp,
  };
}
