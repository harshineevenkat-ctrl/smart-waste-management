import { NextRequest, NextResponse } from 'next/server';
import { binService } from '@/lib/bin-service';
import { alertService } from '@/lib/alert-service';
import { sensorReadingInputSchema } from '@/lib/validations/api';
import { parseTelemetryMessage } from '@/lib/sensor-utils';

export async function GET(request: NextRequest) {
  const binId = request.nextUrl.searchParams.get('bin_id') || undefined;
  const readings = binService.getReadings(binId);

  return NextResponse.json({
    status: 'success',
    count: readings.length,
    readings,
  });
}

export async function POST(request: NextRequest) {
  try {
    const rawBody = await request.json();
    const parseResult = sensorReadingInputSchema.safeParse(rawBody);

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

    const { bin_id, device_id, raw_message } = parseResult.data;
    let distance_cm = parseResult.data.distance_cm;

    // Handle raw telemetry message if provided e.g. "BIN1:35,BIN2:12"
    if (raw_message) {
      const parsedMsg = parseTelemetryMessage(raw_message);
      if (!parsedMsg.valid) {
        // Log telemetry corruption alert
        alertService.createAlert({
          bin_id,
          alert_type: 'TELEMETRY_CORRUPTED',
          message: `Malformed telemetry payload: "${raw_message}". ${parsedMsg.error}`,
          severity: 'medium',
        });
        distance_cm = null; // Mark reading invalid / offline
      } else {
        const isBin1 = bin_id.includes('organic') || bin_id === 'bin-001-organic';
        distance_cm = isBin1 ? parsedMsg.bin1DistanceCm : parsedMsg.bin2DistanceCm;
      }
    }

    const { bin, reading } = binService.recordSensorReading(bin_id, distance_cm ?? null, device_id);

    // Auto-alert condition 1: Fill level > 80%
    if (bin.status === 'full') {
      alertService.checkAndTriggerFillAlert(bin.id, bin.fill_level, bin.bin_name);
    }

    // Auto-alert condition 2: Sensor is offline / invalid
    if (bin.status === 'offline') {
      alertService.checkAndTriggerOfflineAlert(bin.id, bin.bin_name);
    }

    return NextResponse.json({
      status: 'success',
      bin,
      reading,
    });
  } catch (err) {
    return NextResponse.json(
      { status: 'error', message: err instanceof Error ? err.message : 'Failed to record sensor reading' },
      { status: 500 }
    );
  }
}
