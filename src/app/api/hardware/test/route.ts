import { NextRequest, NextResponse } from 'next/server';
import { verifyServerAuth } from '@/lib/server-auth';
import { hardwareService } from '@/lib/hardware/hardware-service';
import { serialManager } from '@/lib/hardware/serial-manager';
import { HardwareCommand } from '@/types';
import { z } from 'zod';

const testInputSchema = z.object({
  test_type: z.enum([
    'TEST_SERVO_ORGANIC',
    'TEST_SERVO_RECYCLABLE',
    'TEST_GREEN_LED',
    'TEST_RED_LED',
    'TEST_BUZZER',
    'READ_SENSORS',
    'STATUS',
  ]),
  confirmed: z.boolean().refine(val => val === true, {
    message: 'Actuator tests require explicit operator confirmation.',
  }),
});

export async function POST(request: NextRequest) {
  const auth = await verifyServerAuth(request, 'corporation');
  if (!auth.authorized) {
    return auth.errorResponse!;
  }

  try {
    const rawBody = await request.json();
    const parseResult = testInputSchema.safeParse(rawBody);

    if (!parseResult.success) {
      return NextResponse.json(
        {
          status: 'error',
          error: 'Validation failed',
          issues: parseResult.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const { test_type } = parseResult.data;
    const mode = serialManager.getMode();
    const timestamp = new Date().toISOString();

    let command: HardwareCommand = 'STATUS';
    let expectedOutcome = '';
    let targetPin = '';

    switch (test_type) {
      case 'TEST_SERVO_ORGANIC':
        command = 'ORGANIC';
        expectedOutcome = 'Organic Lid Servo actuates from 0° to 90°, holds 4 seconds, returns to 0°. Green LED (D12) illuminates.';
        targetPin = 'Pin D5 (Servo Signal)';
        break;

      case 'TEST_SERVO_RECYCLABLE':
        command = 'RECYCLABLE';
        expectedOutcome = 'Recyclable Lid Servo actuates from 0° to 90°, holds 4 seconds, returns to 0°. Green LED (D12) illuminates.';
        targetPin = 'Pin D6 (Servo Signal)';
        break;

      case 'TEST_GREEN_LED':
        command = 'TEST_GREEN_LED';
        expectedOutcome = 'Green Status LED (D12) illuminates for 2 seconds. Servos remain stationary.';
        targetPin = 'Pin D12 (Green LED)';
        break;

      case 'TEST_RED_LED':
        command = 'TEST_RED_LED';
        expectedOutcome = 'Red Alert LED (D13) illuminates for 2 seconds. Servos remain stationary.';
        targetPin = 'Pin D13 (Red LED)';
        break;

      case 'TEST_BUZZER':
        command = 'TEST_BUZZER';
        expectedOutcome = 'Active Buzzer (A0) sounds short 500ms diagnostic chirp. Servos remain stationary.';
        targetPin = 'Pin A0 (Active Buzzer)';
        break;

      case 'READ_SENSORS':
      case 'STATUS':
      default:
        command = 'STATUS';
        expectedOutcome = 'Sequentially triggers Organic HC-SR04 (D8/D9) and Recyclable HC-SR04 (D10/D11) with 50ms inter-sensor interval and transmits distance telemetry.';
        targetPin = 'Pins D8/D9 & D10/D11 (Ultrasonic)';
        break;
    }

    const result = await hardwareService.sendCommand(command, {
      user_id: auth.user?.id,
      user_role: auth.user?.role,
      requireCorporationRole: true,
      isBackendWorkflow: true,
    });

    // If reading sensors, fetch latest telemetry
    let telemetrySnapshot = null;
    if (command === 'STATUS') {
      telemetrySnapshot = await serialManager.fetchTelemetry();
    }

    return NextResponse.json({
      status: result.status === 'failed' ? 'failed' : 'success',
      testType: test_type,
      command,
      targetPin,
      expectedPhysicalOutcome: expectedOutcome,
      mode,
      isSimulated: mode === 'mock',
      result,
      telemetry: telemetrySnapshot,
      timestamp,
    });
  } catch (err) {
    return NextResponse.json(
      {
        status: 'error',
        error: err instanceof Error ? err.message : 'Actuator test failed.',
      },
      { status: 500 }
    );
  }
}
