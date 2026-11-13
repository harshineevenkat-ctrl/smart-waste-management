import {
  Database,
  UserRole,
  WasteType,
  BinStatus,
  AlertSeverity,
  CollectionStatus,
  FeedbackStatus,
  CorrectedClass,
} from './database';

export type Profile = Database['public']['Tables']['profiles']['Row'];
export type Bin = Database['public']['Tables']['bins']['Row'];
export type SensorReadingRow = Database['public']['Tables']['sensor_readings']['Row'];
export type WastePrediction = Database['public']['Tables']['waste_predictions']['Row'];
export type Alert = Database['public']['Tables']['alerts']['Row'];
export type CollectionTask = Database['public']['Tables']['collection_tasks']['Row'];
export type SystemEvent = Database['public']['Tables']['system_events']['Row'];
export type BinCalibration = Database['public']['Tables']['bin_calibrations']['Row'];
export type HardwareCommandRow = Database['public']['Tables']['hardware_commands']['Row'];
export type ModelFeedback = Database['public']['Tables']['model_feedback']['Row'];
export type ModelFeedbackRecord = ModelFeedback;

export {
  type UserRole,
  type WasteType,
  type BinStatus,
  type AlertSeverity,
  type CollectionStatus,
  type FeedbackStatus,
  type CorrectedClass,
};

// Prediction result shape specified in project requirements
export interface PredictionResult {
  predictedClass: 'ORGANIC' | 'RECYCLABLE' | 'UNKNOWN' | string;
  confidence: number;
  recommendedBin: string | null;
  action: 'OPEN_ORGANIC_BIN' | 'OPEN_RECYCLABLE_BIN' | 'MANUAL_CHECK' | 'NO_ACTION';
  requiresManualCheck: boolean;
  mode: 'mock' | 'real';
}

// Hardware command shape specified in project requirements
export interface HardwareCommandRecord {
  command: HardwareCommand;
  status: 'success' | 'failed' | 'mock';
  message: string;
  timestamp: string;
}

// Sensor reading shape specified in project requirements
export interface SensorReading {
  binId: string;
  deviceId: string | null;
  distanceCm: number | null;
  fillPercentage: number | null;
  status: 'normal' | 'warning' | 'full' | 'offline';
  recordedAt: string;
}

// Hardware Contract Specification
export const HARDWARE_PINS = {
  organicServo: 'D5',
  recyclableServo: 'D6',
  organicSensorTrig: 'D8',
  organicSensorEcho: 'D9',
  recyclableSensorTrig: 'D10',
  recyclableSensorEcho: 'D11',
  greenLed: 'D12',
  redLed: 'D13',
  buzzer: 'A0',
} as const;

export const HARDWARE_COMMANDS = [
  'ORGANIC',
  'RECYCLABLE',
  'MANUAL',
  'ALERT',
  'STATUS',
  'TEST_GREEN_LED',
  'TEST_RED_LED',
  'TEST_BUZZER',
] as const;

export type HardwareCommand = (typeof HARDWARE_COMMANDS)[number];
