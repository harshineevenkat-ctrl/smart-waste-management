import { HARDWARE_PINS, UserRole, HardwareCommand } from '@/types';
import { serialManager } from './serial-manager';
import { evaluateCommandGuard } from './command-guard';
import { parseArduinoTelemetry, ParsedTelemetryResult } from './telemetry-parser';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';

export type ServoState = 'opened' | 'closed';
export type HardwareConnectionStatus = 'connected' | 'offline' | 'degraded' | 'error';

export interface HardwareStatus {
  connectionStatus: HardwareConnectionStatus;
  mode: 'mock' | 'serial';
  organicServo: ServoState;
  recyclableServo: ServoState;
  greenLed: boolean;
  redLed: boolean;
  buzzer: boolean;
  sensorTelemetry: {
    bin1DistanceCm: number;
    bin2DistanceCm: number;
    rawMessage: string;
  };
  lastCommand: string | null;
  lastUpdated: string;
  pins: typeof HARDWARE_PINS;
}

export interface HardwareCommandResponse {
  command: HardwareCommand;
  servo?: 'SERVO_ORG' | 'SERVO_REC' | 'SERVO_BOTH' | 'NONE';
  status: 'opened' | 'closed' | 'alert_triggered' | 'failed' | 'offline' | 'acknowledged';
  message: string;
  timestamp: string;
  mode: 'mock' | 'serial';
  logId?: string;
  error?: string | null;
}

export interface ExecuteCommandOptions {
  selected_bin?: string | null;
  user_id?: string | null;
  user_role?: UserRole | string | null;
  confidence?: number;
  predicted_class?: 'ORGANIC' | 'RECYCLABLE' | 'UNKNOWN';
  target_bin_status?: 'normal' | 'warning' | 'full' | 'offline' | null;
  target_bin_fill_level?: number;
  mode?: 'mock' | 'serial';
  requireCorporationRole?: boolean;
  isBackendWorkflow?: boolean;
}

export interface HardwareCommandLog {
  id: string;
  command: string;
  selected_bin: string | null;
  user_id: string | null;
  mode: 'mock' | 'serial';
  status: 'success' | 'failed';
  timestamp: string;
  error_message: string | null;
  servo?: string;
}

class UnifiedHardwareService {
  private inMemoryStatus: HardwareStatus = {
    connectionStatus: 'connected',
    mode: (process.env.HARDWARE_MODE as 'mock' | 'serial') || 'mock',
    organicServo: 'closed',
    recyclableServo: 'closed',
    greenLed: false,
    redLed: false,
    buzzer: false,
    sensorTelemetry: {
      bin1DistanceCm: 35.0,
      bin2DistanceCm: 12.0,
      rawMessage: 'BIN1:35.0,BIN2:12.0',
    },
    lastCommand: null,
    lastUpdated: new Date().toISOString(),
    pins: HARDWARE_PINS,
  };

  private commandLogs: HardwareCommandLog[] = [
    {
      id: 'cmd-init-01',
      command: 'ALERT',
      selected_bin: null,
      user_id: 'mock-user-corp-01',
      mode: 'mock',
      status: 'success',
      timestamp: new Date().toISOString(),
      error_message: null,
      servo: 'NONE',
    },
  ];

  public getHardwareStatus(): HardwareStatus {
    const isMock = serialManager.getMode() === 'mock';
    const connState = serialManager.getConnectionState();

    return {
      ...this.inMemoryStatus,
      mode: isMock ? 'mock' : 'serial',
      connectionStatus: connState === 'connected' ? 'connected' : 'offline',
    };
  }

  public getHardwareCommandLogs(): HardwareCommandLog[] {
    return [...this.commandLogs];
  }

  public setHardwareConnection(status: 'connected' | 'offline'): HardwareStatus {
    if (status === 'connected') {
      serialManager.connect();
      this.inMemoryStatus.connectionStatus = 'connected';
    } else {
      serialManager.disconnect();
      this.inMemoryStatus.connectionStatus = 'offline';
    }
    this.inMemoryStatus.lastUpdated = new Date().toISOString();
    return this.getHardwareStatus();
  }

  public toggleHardwareConnection(): HardwareStatus {
    const nextStatus = this.inMemoryStatus.connectionStatus === 'connected' ? 'offline' : 'connected';
    return this.setHardwareConnection(nextStatus);
  }

  /**
   * Applies safety guard, sends command to serialManager or mock simulator,
   * updates state, creates audit logs in memory and database.
   */
  public async sendCommand(
    command: HardwareCommand,
    options?: ExecuteCommandOptions
  ): Promise<HardwareCommandResponse> {
    const timestamp = new Date().toISOString();
    const mode = serialManager.getMode();
    const logId = `cmd-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;

    const isConnected = this.inMemoryStatus.connectionStatus === 'connected';

    // 1. SAFETY COMMAND GUARD
    const guardDecision = evaluateCommandGuard({
      command,
      predictedClass: options?.predicted_class,
      confidence: options?.confidence,
      targetBinStatus: options?.target_bin_status || undefined,
      targetBinFillLevel: options?.target_bin_fill_level,
      hardwareConnected: isConnected,
      userRole: (options?.user_role as UserRole) || undefined,
      isBackendWorkflow: options?.isBackendWorkflow ?? false,
    });

    if (!guardDecision.allowed) {
      const refusalLog: HardwareCommandLog = {
        id: logId,
        command,
        selected_bin: options?.selected_bin || null,
        user_id: options?.user_id || null,
        mode,
        status: 'failed',
        timestamp,
        error_message: guardDecision.reason || 'Safety guard refused command dispatch',
        servo: 'NONE',
      };
      this.commandLogs.unshift(refusalLog);
      this.persistCommandToDb(refusalLog, 'blocked');

      const isOffline = guardDecision.recommendedUiState === 'HARDWARE_OFFLINE';
      return {
        command,
        servo: 'NONE',
        status: isOffline ? 'offline' : 'failed',
        message: guardDecision.reason || 'Command blocked by safety rules',
        timestamp,
        mode,
        logId,
        error: guardDecision.reason,
      };
    }

    // 2. DISPATCH COMMAND VIA SERIAL MANAGER
    const dispatchResult = await serialManager.sendCommand(
      guardDecision.safeCommand as 'ORGANIC' | 'RECYCLABLE' | 'MANUAL' | 'ALERT' | 'STATUS'
    );

    if (!dispatchResult.success) {
      const failLog: HardwareCommandLog = {
        id: logId,
        command,
        selected_bin: options?.selected_bin || null,
        user_id: options?.user_id || null,
        mode,
        status: 'failed',
        timestamp,
        error_message: dispatchResult.error || 'Serial communication failure',
        servo: 'NONE',
      };
      this.commandLogs.unshift(failLog);
      this.persistCommandToDb(failLog, 'failed');

      return {
        command,
        servo: 'NONE',
        status: 'failed',
        message: dispatchResult.error || 'Hardware command dispatch failed',
        timestamp,
        mode,
        logId,
        error: dispatchResult.error,
      };
    }

    // 3. SUCCESS / ACKNOWLEDGEMENT HANDLING
    const isMock = mode === 'mock';
    let servoTag: 'SERVO_ORG' | 'SERVO_REC' | 'SERVO_BOTH' | 'NONE' = 'NONE';
    let statusText: 'opened' | 'closed' | 'alert_triggered' | 'acknowledged' = 'acknowledged';
    let message = '';

    switch (command) {
      case 'ORGANIC':
        servoTag = 'SERVO_ORG';
        statusText = 'opened';
        this.inMemoryStatus.organicServo = 'opened';
        this.inMemoryStatus.greenLed = true;
        message = isMock
          ? 'Mock command simulated: Organic bin opened successfully (D5 Servo active)'
          : 'Physical command acknowledged: Organic bin opened (D5 Servo 90°)';

        setTimeout(() => {
          this.inMemoryStatus.organicServo = 'closed';
          this.inMemoryStatus.greenLed = false;
        }, 3000);
        break;

      case 'RECYCLABLE':
        servoTag = 'SERVO_REC';
        statusText = 'opened';
        this.inMemoryStatus.recyclableServo = 'opened';
        this.inMemoryStatus.greenLed = true;
        message = isMock
          ? 'Mock command simulated: Recyclable bin opened successfully (D6 Servo active)'
          : 'Physical command acknowledged: Recyclable bin opened (D6 Servo 90°)';

        setTimeout(() => {
          this.inMemoryStatus.recyclableServo = 'closed';
          this.inMemoryStatus.greenLed = false;
        }, 3000);
        break;

      case 'MANUAL':
        servoTag = 'NONE';
        statusText = 'acknowledged';
        message = isMock
          ? 'Mock command simulated: Manual servicing verification active (Servos stationary)'
          : 'Physical command acknowledged: Manual servicing mode (Servos stationary)';
        break;

      case 'ALERT':
        servoTag = 'NONE';
        statusText = 'alert_triggered';
        this.inMemoryStatus.redLed = true;
        this.inMemoryStatus.buzzer = true;
        message = isMock
          ? 'Mock command simulated: Alert strobe & buzzer triggered (A0 Buzzer, D13 LED)'
          : 'Physical command acknowledged: Alert siren activated (A0 Buzzer, D13 LED)';

        setTimeout(() => {
          this.inMemoryStatus.redLed = false;
          this.inMemoryStatus.buzzer = false;
        }, 1500);
        break;

      case 'STATUS':
        servoTag = 'NONE';
        statusText = 'acknowledged';
        message = isMock
          ? 'Mock command simulated: Telemetry snapshot requested'
          : 'Physical command acknowledged: Telemetry stream requested';
        break;

      case 'TEST_GREEN_LED':
        servoTag = 'NONE';
        statusText = 'acknowledged';
        this.inMemoryStatus.greenLed = true;
        message = isMock
          ? 'Mock command simulated: Green Status LED diagnostic test active (Pin D12)'
          : 'Physical command acknowledged: Green Status LED illuminated (Pin D12)';
        setTimeout(() => {
          this.inMemoryStatus.greenLed = false;
        }, 2000);
        break;

      case 'TEST_RED_LED':
        servoTag = 'NONE';
        statusText = 'acknowledged';
        this.inMemoryStatus.redLed = true;
        message = isMock
          ? 'Mock command simulated: Red Alert LED diagnostic test active (Pin D13)'
          : 'Physical command acknowledged: Red Alert LED illuminated (Pin D13)';
        setTimeout(() => {
          this.inMemoryStatus.redLed = false;
        }, 2000);
        break;

      case 'TEST_BUZZER':
        servoTag = 'NONE';
        statusText = 'acknowledged';
        this.inMemoryStatus.buzzer = true;
        message = isMock
          ? 'Mock command simulated: Buzzer chirp diagnostic test active (Pin A0)'
          : 'Physical command acknowledged: Buzzer chirp sounded (Pin A0)';
        setTimeout(() => {
          this.inMemoryStatus.buzzer = false;
        }, 500);
        break;
    }

    this.inMemoryStatus.lastCommand = command;
    this.inMemoryStatus.lastUpdated = timestamp;

    const successLog: HardwareCommandLog = {
      id: logId,
      command,
      selected_bin: options?.selected_bin || null,
      user_id: options?.user_id || null,
      mode,
      status: 'success',
      timestamp,
      error_message: null,
      servo: servoTag,
    };
    this.commandLogs.unshift(successLog);
    this.persistCommandToDb(successLog, 'acknowledged');

    return {
      command,
      servo: servoTag,
      status: statusText,
      message,
      timestamp,
      mode,
      logId,
    };
  }

  /**
   * Updates sensor telemetry and evaluates calibration
   */
  public updateSensors(bin1DistanceCm: number, bin2DistanceCm: number): ParsedTelemetryResult {
    const rawMsg = `BIN1:${bin1DistanceCm.toFixed(1)},BIN2:${bin2DistanceCm.toFixed(1)}`;
    const parsed = parseArduinoTelemetry(rawMsg);

    if (parsed.valid) {
      this.inMemoryStatus.sensorTelemetry = {
        bin1DistanceCm,
        bin2DistanceCm,
        rawMessage: rawMsg,
      };
      this.inMemoryStatus.lastUpdated = new Date().toISOString();
    }

    return parsed;
  }

  private async persistCommandToDb(
    log: HardwareCommandLog,
    status: 'queued' | 'sent' | 'acknowledged' | 'failed' | 'blocked'
  ) {
    if (isSupabaseConfigured()) {
      try {
        const supabase = await createClient();
        const db = supabase as unknown as {
          from: (table: string) => { insert: (row: Record<string, unknown>) => Promise<unknown> };
        };
        await db.from('hardware_commands').insert({
          command: log.command,
          bin_id: log.selected_bin,
          requested_by: log.user_id,
          hardware_mode: log.mode,
          status,
          response_message: log.status === 'success' ? `Acknowledged on ${log.servo || 'actuator'}` : null,
          error_message: log.error_message,
          created_at: log.timestamp,
          completed_at: new Date().toISOString(),
        });
      } catch {
        // Fallback silently to memory log
      }
    }
  }
}

export const hardwareService = new UnifiedHardwareService();

// Re-exports for backward compatibility
export const getHardwareStatus = () => hardwareService.getHardwareStatus();
export const getHardwareCommandLogs = () => hardwareService.getHardwareCommandLogs();
export const sendHardwareCommand = (
  command: 'ORGANIC' | 'RECYCLABLE' | 'MANUAL' | 'ALERT' | 'STATUS',
  options?: ExecuteCommandOptions
) => hardwareService.sendCommand(command, options);
export const toggleHardwareConnection = () => hardwareService.toggleHardwareConnection();
export const setHardwareConnection = (status: 'connected' | 'offline') =>
  hardwareService.setHardwareConnection(status);
export const updateHardwareSensors = (d1: number, d2: number) => hardwareService.updateSensors(d1, d2);
