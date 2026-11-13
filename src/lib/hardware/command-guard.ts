import { UserRole, HardwareCommand } from '@/types';

export interface CommandGuardInput {
  command: HardwareCommand;
  predictedClass?: 'ORGANIC' | 'RECYCLABLE' | 'UNKNOWN';
  confidence?: number;
  targetBinStatus?: 'normal' | 'warning' | 'full' | 'offline';
  targetBinFillLevel?: number;
  hardwareConnected: boolean;
  userRole?: UserRole;
  isBackendWorkflow?: boolean;
}

export interface CommandGuardDecision {
  allowed: boolean;
  safeCommand: HardwareCommand | 'NONE';
  shouldActuateServo: boolean;
  reason?: string;
  recommendedUiState: 'NORMAL' | 'MANUAL_VERIFICATION' | 'BIN_FULL_REFUSAL' | 'HARDWARE_OFFLINE' | 'FORBIDDEN';
}

const LOW_CONFIDENCE_THRESHOLD = 0.70;
const FULL_BIN_FILL_THRESHOLD = 80;

/**
 * Non-Negotiable Safety Command Guard
 * Evaluates physical actuation safety prior to any dispatch to serial hardware or simulation.
 */
export function evaluateCommandGuard(input: CommandGuardInput): CommandGuardDecision {
  const {
    command,
    predictedClass,
    confidence,
    targetBinStatus,
    targetBinFillLevel,
    hardwareConnected,
    userRole,
    isBackendWorkflow = false,
  } = input;

  // RULE 6: Role Verification
  // Household users must never directly trigger physical actuator controls
  if (userRole === 'household' && !isBackendWorkflow) {
    return {
      allowed: false,
      safeCommand: 'NONE',
      shouldActuateServo: false,
      reason: 'User does not have corporation permission to dispatch hardware commands.',
      recommendedUiState: 'FORBIDDEN',
    };
  }

  // RULE 4: Hardware Connectivity
  if (!hardwareConnected) {
    return {
      allowed: false,
      safeCommand: 'NONE',
      shouldActuateServo: false,
      reason: 'Hardware offline; no physical action performed.',
      recommendedUiState: 'HARDWARE_OFFLINE',
    };
  }

  // Non-actuating diagnostic / alert / test commands pass connectivity check
  if (
    command === 'ALERT' ||
    command === 'STATUS' ||
    command === 'TEST_GREEN_LED' ||
    command === 'TEST_RED_LED' ||
    command === 'TEST_BUZZER'
  ) {
    return {
      allowed: true,
      safeCommand: command,
      shouldActuateServo: false,
      recommendedUiState: 'NORMAL',
    };
  }

  // RULE 1: Unknown Predicted Class
  if (predictedClass === 'UNKNOWN') {
    return {
      allowed: false,
      safeCommand: 'MANUAL',
      shouldActuateServo: false,
      reason: 'Predicted class is UNKNOWN. Manual verification required.',
      recommendedUiState: 'MANUAL_VERIFICATION',
    };
  }

  // RULE 2: Low Prediction Confidence (< 0.70)
  if (confidence !== undefined && confidence < LOW_CONFIDENCE_THRESHOLD) {
    return {
      allowed: false,
      safeCommand: 'MANUAL',
      shouldActuateServo: false,
      reason: `Classification confidence (${(confidence * 100).toFixed(1)}%) is below 70% safety threshold. Manual verification required.`,
      recommendedUiState: 'MANUAL_VERIFICATION',
    };
  }

  // RULE 3: Target Bin Full or Offline
  if (targetBinStatus === 'full' || (targetBinFillLevel !== undefined && targetBinFillLevel >= FULL_BIN_FILL_THRESHOLD)) {
    return {
      allowed: false,
      safeCommand: 'NONE',
      shouldActuateServo: false,
      reason: 'Selected bin is already full (>=80%); refusal to actuate lid.',
      recommendedUiState: 'BIN_FULL_REFUSAL',
    };
  }

  if (targetBinStatus === 'offline') {
    return {
      allowed: false,
      safeCommand: 'NONE',
      shouldActuateServo: false,
      reason: 'Target bin sensor is offline. Lid cannot be safely actuated.',
      recommendedUiState: 'HARDWARE_OFFLINE',
    };
  }

  // MANUAL command for maintenance: does not actuate servo in production safety rule
  if (command === 'MANUAL') {
    return {
      allowed: true,
      safeCommand: 'MANUAL',
      shouldActuateServo: false,
      reason: 'Manual mode active. Physical servos remain stationary for safety.',
      recommendedUiState: 'MANUAL_VERIFICATION',
    };
  }

  // Safe to actuate target servo (ORGANIC or RECYCLABLE)
  return {
    allowed: true,
    safeCommand: command,
    shouldActuateServo: true,
    recommendedUiState: 'NORMAL',
  };
}
