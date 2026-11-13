import { BinStatus } from '@/types';

export interface BinCalibrationConfig {
  binId: string;
  emptyDistanceCm: number;
  fullDistanceCm: number;
  fullThresholdPercentage: number;
  sensorOfflineTimeoutSeconds: number;
  updatedAt?: string;
  updatedBy?: string | null;
}

export interface CalibrationValidationResult {
  valid: boolean;
  errors: string[];
}

export const DEFAULT_CALIBRATION_ORGANIC: BinCalibrationConfig = {
  binId: 'bin-001-organic',
  emptyDistanceCm: 40.0,
  fullDistanceCm: 5.0,
  fullThresholdPercentage: 80,
  sensorOfflineTimeoutSeconds: 15,
};

export const DEFAULT_CALIBRATION_RECYCLABLE: BinCalibrationConfig = {
  binId: 'bin-002-recycle',
  emptyDistanceCm: 40.0,
  fullDistanceCm: 5.0,
  fullThresholdPercentage: 80,
  sensorOfflineTimeoutSeconds: 15,
};

// In-memory store for bin calibrations (acts as cache or fallback)
class CalibrationStore {
  private calibrations: Map<string, BinCalibrationConfig> = new Map([
    ['bin-001-organic', { ...DEFAULT_CALIBRATION_ORGANIC }],
    ['bin-002-recycle', { ...DEFAULT_CALIBRATION_RECYCLABLE }],
    ['BIN-ORG-001', { ...DEFAULT_CALIBRATION_ORGANIC, binId: 'BIN-ORG-001' }],
    ['BIN-REC-002', { ...DEFAULT_CALIBRATION_RECYCLABLE, binId: 'BIN-REC-002' }],
  ]);

  /**
   * Validates calibration parameters against physical sensor constraints.
   * - emptyDistanceCm must be strictly greater than fullDistanceCm
   * - distances must be within valid HC-SR04 range (2cm to 400cm)
   * - fullDistanceCm must be >= 0
   * - fullThresholdPercentage must be between 1 and 100
   * - sensorOfflineTimeoutSeconds must be >= 3
   */
  public validate(config: Partial<BinCalibrationConfig>): CalibrationValidationResult {
    const errors: string[] = [];

    if (config.emptyDistanceCm === undefined || isNaN(config.emptyDistanceCm)) {
      errors.push('Empty distance is required and must be a valid number.');
    } else if (config.emptyDistanceCm <= 0) {
      errors.push('Empty distance must be greater than 0 cm.');
    } else if (config.emptyDistanceCm > 400) {
      errors.push('Empty distance exceeds maximum HC-SR04 range of 400 cm.');
    }

    if (config.fullDistanceCm === undefined || isNaN(config.fullDistanceCm)) {
      errors.push('Full distance is required and must be a valid number.');
    } else if (config.fullDistanceCm < 0) {
      errors.push('Full distance cannot be negative.');
    } else if (config.fullDistanceCm > 400) {
      errors.push('Full distance exceeds maximum HC-SR04 range of 400 cm.');
    }

    if (
      config.emptyDistanceCm !== undefined &&
      config.fullDistanceCm !== undefined &&
      config.emptyDistanceCm <= config.fullDistanceCm
    ) {
      errors.push(
        `Empty distance (${config.emptyDistanceCm} cm) must be strictly greater than full distance (${config.fullDistanceCm} cm).`
      );
    }

    if (config.fullThresholdPercentage !== undefined) {
      if (config.fullThresholdPercentage < 1 || config.fullThresholdPercentage > 100) {
        errors.push('Full alert threshold percentage must be between 1 and 100.');
      }
    }

    if (config.sensorOfflineTimeoutSeconds !== undefined) {
      if (config.sensorOfflineTimeoutSeconds < 3) {
        errors.push('Sensor offline timeout must be at least 3 seconds.');
      }
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }

  /**
   * Retrieves calibration for a specific bin, with default fallback
   */
  public getCalibration(binId: string): BinCalibrationConfig {
    const existing = this.calibrations.get(binId);
    if (existing) {
      return { ...existing };
    }

    // Default based on type
    if (binId.toLowerCase().includes('recycle')) {
      return { ...DEFAULT_CALIBRATION_RECYCLABLE, binId };
    }
    return { ...DEFAULT_CALIBRATION_ORGANIC, binId };
  }

  /**
   * Updates calibration for a bin after validating parameters.
   * Throws if validation fails so invalid calibration never overwrites valid state.
   */
  public setCalibration(config: BinCalibrationConfig): BinCalibrationConfig {
    const validation = this.validate(config);
    if (!validation.valid) {
      throw new Error(`Invalid calibration configuration: ${validation.errors.join('; ')}`);
    }

    const updated: BinCalibrationConfig = {
      ...config,
      updatedAt: new Date().toISOString(),
    };
    this.calibrations.set(config.binId, updated);
    return { ...updated };
  }

  /**
   * Calculates fill percentage strictly clamped to [0, 100] using calibrated thresholds:
   * fillPercentage = round(clamp(((emptyDistanceCm - measuredDistanceCm) / (emptyDistanceCm - fullDistanceCm)) * 100, 0, 100))
   */
  public calculateFillPercentage(
    binId: string,
    measuredDistanceCm: number | null
  ): number | null {
    if (measuredDistanceCm === null || isNaN(measuredDistanceCm) || measuredDistanceCm < 0) {
      return null;
    }

    const cal = this.getCalibration(binId);
    const span = cal.emptyDistanceCm - cal.fullDistanceCm;

    if (span <= 0) {
      return 0;
    }

    const rawPercentage = ((cal.emptyDistanceCm - measuredDistanceCm) / span) * 100;
    const clamped = Math.max(0, Math.min(100, rawPercentage));
    return Math.round(clamped);
  }

  /**
   * Determines bin operational status based on fill percentage and last telemetry timestamp
   */
  public determineStatus(
    binId: string,
    fillPercentage: number | null,
    lastUpdatedIso?: string
  ): BinStatus {
    const cal = this.getCalibration(binId);

    // Timeout check
    if (lastUpdatedIso) {
      const elapsedSeconds = (Date.now() - new Date(lastUpdatedIso).getTime()) / 1000;
      if (elapsedSeconds > cal.sensorOfflineTimeoutSeconds) {
        return 'offline';
      }
    }

    if (fillPercentage === null) {
      return 'offline';
    }

    if (fillPercentage >= cal.fullThresholdPercentage) {
      return 'full';
    }

    if (fillPercentage >= 51) {
      return 'warning';
    }

    return 'normal';
  }

  /**
   * Returns all current calibrations
   */
  public getAllCalibrations(): BinCalibrationConfig[] {
    return Array.from(this.calibrations.values());
  }
}

export const calibrationStore = new CalibrationStore();
