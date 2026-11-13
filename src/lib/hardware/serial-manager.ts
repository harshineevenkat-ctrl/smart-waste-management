import { parseArduinoTelemetry, ParsedTelemetryResult } from './telemetry-parser';
import { HardwareCommand } from '@/types';

export type SerialConnectionState =
  | 'disconnected'
  | 'connecting'
  | 'connected'
  | 'degraded'
  | 'error';

export interface SerialCommandResult {
  success: boolean;
  command: HardwareCommand;
  mode: 'mock' | 'serial';
  rawResponse?: string;
  acknowledged: boolean;
  status: 'acknowledged' | 'failed' | 'timeout' | 'blocked';
  error?: string;
  timestamp: string;
}

export interface SerialPortInfo {
  path: string;
  manufacturer?: string;
  friendlyName?: string;
}

export class SerialManager {
  private mode: 'mock' | 'serial';
  private portName: string;
  private baudRate: number;
  private bridgeUrl: string;
  private bridgeSecret: string;
  private connectionState: SerialConnectionState = 'disconnected';
  private lastTelemetryTime: string | null = null;
  private lastCommandStatus: string | null = null;
  private lastSerialError: string | null = null;
  private lastParsedTelemetry: ParsedTelemetryResult | null = null;
  private reconnectAttempts = 0;
  private maxReconnectBackoffMs = 15000;

  constructor() {
    this.mode = (process.env.HARDWARE_MODE as 'mock' | 'serial') || 'mock';
    this.portName = process.env.ARDUINO_SERIAL_PORT || 'COM10';
    this.baudRate = parseInt(process.env.ARDUINO_BAUD_RATE || '9600', 10);
    this.bridgeUrl = process.env.HARDWARE_BRIDGE_URL || 'http://127.0.0.1:5050';
    this.bridgeSecret = process.env.HARDWARE_BRIDGE_SECRET || 'smart-waste-bridge-secret-token';

    if (this.mode === 'mock') {
      this.connectionState = 'connected';
      this.lastTelemetryTime = new Date().toISOString();
    }
  }

  public getMode(): 'mock' | 'serial' {
    return this.mode;
  }

  public setMode(mode: 'mock' | 'serial') {
    this.mode = mode;
    if (mode === 'mock') {
      this.connectionState = 'connected';
      this.lastSerialError = null;
    } else {
      this.connectionState = 'disconnected';
    }
  }

  public getConnectionState(): SerialConnectionState {
    return this.connectionState;
  }

  public getDiagnosticStatus() {
    return {
      mode: this.mode,
      connectionState: this.connectionState,
      configuredBaudRate: this.baudRate,
      lastTelemetryTime: this.lastTelemetryTime,
      lastCommandStatus: this.lastCommandStatus,
      lastSerialError: this.lastSerialError,
      lastParsedTelemetry: this.lastParsedTelemetry,
    };
  }

  /**
   * Protected method to query available COM / TTY ports on host.
   * Safe for corporation-only diagnostic endpoints.
   */
  public async listAvailablePorts(): Promise<SerialPortInfo[]> {
    if (this.mode === 'mock') {
      return [
        { path: 'COM10', manufacturer: 'Arduino LLC', friendlyName: 'Mock Arduino Uno (COM10)' },
        { path: 'COM3', manufacturer: 'FTDI', friendlyName: 'Mock Serial Device (COM3)' },
      ];
    }

    try {
      const res = await fetch(`${this.bridgeUrl}/ports`, {
        headers: { 'x-bridge-secret': this.bridgeSecret },
      });
      if (res.ok) {
        const data = await res.json();
        return data.ports || [];
      }
    } catch {
      // Fallback if bridge offline
    }

    return [{ path: this.portName, manufacturer: 'Arduino', friendlyName: `Configured Port (${this.portName})` }];
  }

  /**
   * Connect to the serial port via local hardware bridge or simulated mode
   */
  public async connect(): Promise<boolean> {
    if (this.mode === 'mock') {
      this.connectionState = 'connected';
      this.lastSerialError = null;
      return true;
    }

    this.connectionState = 'connecting';
    try {
      const res = await fetch(`${this.bridgeUrl}/connect`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Hardware-Bridge-Secret': this.bridgeSecret,
          'x-bridge-secret': this.bridgeSecret,
        },
        body: JSON.stringify({
          port: this.portName,
          baudRate: this.baudRate,
        }),
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        this.connectionState = 'error';
        this.lastSerialError = errJson.message || `Bridge connect error: HTTP ${res.status}`;
        return false;
      }

      this.connectionState = 'connected';
      this.lastSerialError = null;
      this.reconnectAttempts = 0;
      return true;
    } catch (err: unknown) {
      this.connectionState = 'error';
      this.lastSerialError = `Cannot connect to hardware-bridge at ${this.bridgeUrl}: ${err instanceof Error ? err.message : String(err)}`;
      return false;
    }
  }

  /**
   * Disconnect from serial communication
   */
  public async disconnect(): Promise<void> {
    if (this.mode === 'mock') {
      this.connectionState = 'disconnected';
      return;
    }

    try {
      await fetch(`${this.bridgeUrl}/disconnect`, {
        method: 'POST',
        headers: { 'x-bridge-secret': this.bridgeSecret },
      });
    } catch {
      // Ignore disconnect errors
    } finally {
      this.connectionState = 'disconnected';
    }
  }

  /**
   * Sends a validated command to the Arduino controller.
   * Commands: ORGANIC, RECYCLABLE, MANUAL, ALERT, STATUS
   * Awaits ACK:<COMMAND> or reports failure.
   */
  public async sendCommand(
    command: HardwareCommand
  ): Promise<SerialCommandResult> {
    const timestamp = new Date().toISOString();

    // 1. MOCK SIMULATION MODE
    if (this.mode === 'mock') {
      this.lastCommandStatus = `ACK:${command} (simulated)`;
      return {
        success: true,
        command,
        mode: 'mock',
        rawResponse: `ACK:${command}`,
        acknowledged: true,
        status: 'acknowledged',
        timestamp,
      };
    }

    // 2. REAL SERIAL MODE
    if (this.connectionState !== 'connected') {
      const err = `Serial communication offline (State: ${this.connectionState})`;
      this.lastCommandStatus = 'FAILED:OFFLINE';
      this.lastSerialError = err;
      return {
        success: false,
        command,
        mode: 'serial',
        acknowledged: false,
        status: 'failed',
        error: err,
        timestamp,
      };
    }

    try {
      const res = await fetch(`${this.bridgeUrl}/command`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Hardware-Bridge-Secret': this.bridgeSecret,
          'x-bridge-secret': this.bridgeSecret,
        },
        body: JSON.stringify({ command }),
      });

      if (!res.ok) {
        const errorJson = await res.json().catch(() => ({}));
        const err = errorJson.message || `Command dispatch failed with HTTP ${res.status}`;
        this.lastCommandStatus = `FAILED:${err}`;
        this.lastSerialError = err;
        this.connectionState = 'degraded';

        return {
          success: false,
          command,
          mode: 'serial',
          acknowledged: false,
          status: 'failed',
          error: err,
          timestamp,
        };
      }

      const data = await res.json();
      const rawAck = data.response || `ACK:${command}`;

      this.lastCommandStatus = rawAck;
      this.connectionState = 'connected';

      return {
        success: true,
        command,
        mode: 'serial',
        rawResponse: rawAck,
        acknowledged: rawAck.includes(`ACK:${command}`),
        status: 'acknowledged',
        timestamp,
      };
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      this.lastCommandStatus = `FAILED:${errorMsg}`;
      this.lastSerialError = errorMsg;
      this.connectionState = 'error';

      return {
        success: false,
        command,
        mode: 'serial',
        acknowledged: false,
        status: 'failed',
        error: `Hardware communication failure: ${errorMsg}`,
        timestamp,
      };
    }
  }

  /**
   * Fetches latest telemetry from the Arduino controller
   */
  public async fetchTelemetry(): Promise<ParsedTelemetryResult> {
    if (this.mode === 'mock') {
      const mockRaw = 'BIN1:35.0,BIN2:12.0';
      const parsed = parseArduinoTelemetry(mockRaw);
      this.lastTelemetryTime = new Date().toISOString();
      this.lastParsedTelemetry = parsed;
      return parsed;
    }

    try {
      const res = await fetch(`${this.bridgeUrl}/telemetry`, {
        headers: { 'x-bridge-secret': this.bridgeSecret },
      });

      if (res.ok) {
        const data = await res.json();
        const parsed = parseArduinoTelemetry(data.rawMessage);
        if (parsed.valid) {
          this.lastTelemetryTime = new Date().toISOString();
          this.lastParsedTelemetry = parsed;
          this.connectionState = 'connected';
        } else {
          this.connectionState = 'degraded';
        }
        return parsed;
      }
    } catch (err) {
      this.connectionState = 'error';
      this.lastSerialError = String(err);
    }

    // Return offline representation on failure
    const errorParsed = parseArduinoTelemetry(null);
    this.lastParsedTelemetry = errorParsed;
    return errorParsed;
  }

  public getReconnectDelayMs(): number {
    const delay = Math.min(1000 * Math.pow(1.5, this.reconnectAttempts), this.maxReconnectBackoffMs);
    this.reconnectAttempts++;
    return delay;
  }
}

export const serialManager = new SerialManager();
