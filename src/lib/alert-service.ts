import { Alert, AlertSeverity } from '@/types';

const INITIAL_ALERTS: Alert[] = [
  {
    id: 'alt-001',
    bin_id: 'bin-003-auditorium',
    alert_type: 'CRITICAL_OVERFLOW',
    message: 'C Block Recyclable Bin exceeded critical 80% capacity (Currently at 88%). Urgent collection required.',
    severity: 'high',
    is_resolved: false,
    created_at: new Date(Date.now() - 1000 * 60 * 20).toISOString(),
    resolved_at: null,
    updated_at: new Date().toISOString(),
  },
  {
    id: 'alt-002',
    bin_id: 'bin-002-recyclable',
    alert_type: 'THRESHOLD_WARNING',
    message: 'B Block Recyclable Bin reached 70% capacity. Schedule pickup before evening peak.',
    severity: 'medium',
    is_resolved: false,
    created_at: new Date(Date.now() - 1000 * 60 * 35).toISOString(),
    resolved_at: null,
    updated_at: new Date().toISOString(),
  },
  {
    id: 'alt-003',
    bin_id: 'bin-004-sports',
    alert_type: 'SENSOR_OFFLINE',
    message: 'HC-SR04 telemetry offline for CC Hall Bin. Check Arduino power and serial bus.',
    severity: 'high',
    is_resolved: false,
    created_at: new Date(Date.now() - 1000 * 60 * 180).toISOString(),
    resolved_at: null,
    updated_at: new Date().toISOString(),
  },
  {
    id: 'alt-004',
    bin_id: 'bin-001-organic',
    alert_type: 'NORMAL_HEARTBEAT',
    message: 'A Block Organic Bin sensor ping successful (35% fill level).',
    severity: 'low',
    is_resolved: true,
    created_at: new Date(Date.now() - 1000 * 60 * 240).toISOString(),
    resolved_at: new Date(Date.now() - 1000 * 60 * 120).toISOString(),
    updated_at: new Date().toISOString(),
  },
];

class AlertRepository {
  private alerts: Alert[] = [...INITIAL_ALERTS];

  public getAllAlerts(): Alert[] {
    return [...this.alerts];
  }

  public getAlertById(id: string): Alert | undefined {
    return this.alerts.find((a) => a.id === id);
  }

  public createAlert(params: {
    bin_id?: string | null;
    alert_type: string;
    message: string;
    severity?: AlertSeverity;
  }): Alert {
    const newAlert: Alert = {
      id: `alt-${Date.now()}`,
      bin_id: params.bin_id ?? null,
      alert_type: params.alert_type,
      message: params.message,
      severity: params.severity || 'medium',
      is_resolved: false,
      created_at: new Date().toISOString(),
      resolved_at: null,
      updated_at: new Date().toISOString(),
    };

    this.alerts.unshift(newAlert);
    return newAlert;
  }

  public resolveAlert(alertId: string): Alert {
    const index = this.alerts.findIndex((a) => a.id === alertId);
    if (index === -1) {
      throw new Error(`Alert ${alertId} not found`);
    }

    this.alerts[index] = {
      ...this.alerts[index],
      is_resolved: true,
      resolved_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    return this.alerts[index];
  }

  /**
   * Automatic alert checks mandated by Phase 2:
   * 1. Fill level > 80%
   * 2. Sensor is offline
   * 3. Prediction confidence < 70%
   * 4. Selected bin is already full
   */
  public checkAndTriggerFillAlert(binId: string, fillPercentage: number, binName: string): Alert | null {
    if (fillPercentage > 80) {
      return this.createAlert({
        bin_id: binId,
        alert_type: 'CRITICAL_OVERFLOW',
        message: `${binName} has surpassed 80% fill capacity (${fillPercentage}%). Immediate municipal dispatch required.`,
        severity: 'high',
      });
    }
    return null;
  }

  public checkAndTriggerOfflineAlert(binId: string, binName: string): Alert {
    return this.createAlert({
      bin_id: binId,
      alert_type: 'SENSOR_OFFLINE',
      message: `Ultrasonic telemetry offline for ${binName}. Check Arduino serial connection and power wiring.`,
      severity: 'high',
    });
  }

  public checkAndTriggerLowConfidenceAlert(
    predictedClass: string,
    confidence: number,
    recommendedBin: string | null
  ): Alert {
    return this.createAlert({
      bin_id: recommendedBin,
      alert_type: 'LOW_PREDICTION_CONFIDENCE',
      message: `Intake camera flagged low confidence classification (${(confidence * 100).toFixed(1)}% for ${predictedClass}). Manual resident verification required — bin servos held closed.`,
      severity: 'medium',
    });
  }

  public checkAndTriggerFullBinAttemptAlert(binId: string, binName: string): Alert {
    return this.createAlert({
      bin_id: binId,
      alert_type: 'BIN_FULL_REFUSAL',
      message: `Disposal attempted on ${binName}, but bin is already full (>80%). Lid kept closed to prevent overflow.`,
      severity: 'high',
    });
  }
}

export const alertService = new AlertRepository();
