import { NextRequest, NextResponse } from 'next/server';
import { verifyServerAuth } from '@/lib/server-auth';
import { calibrationStore, BinCalibrationConfig } from '@/lib/sensors/fill-level';
import { isSupabaseConfigured } from '@/lib/supabase/client';
import { createClient } from '@/lib/supabase/server';
import { z } from 'zod';

const calibrationInputSchema = z.object({
  bin_id: z.string().min(1),
  empty_distance_cm: z.number().positive(),
  full_distance_cm: z.number().nonnegative(),
  full_threshold_percentage: z.number().int().min(1).max(100).default(80),
  sensor_offline_timeout_seconds: z.number().int().min(3).default(15),
});

export async function GET(request: NextRequest) {
  const auth = await verifyServerAuth(request, 'corporation');
  if (!auth.authorized) {
    return auth.errorResponse!;
  }

  const calibrations = calibrationStore.getAllCalibrations();
  return NextResponse.json({
    status: 'success',
    calibrations,
  });
}

export async function POST(request: NextRequest) {
  const auth = await verifyServerAuth(request, 'corporation');
  if (!auth.authorized) {
    return auth.errorResponse!;
  }

  try {
    const rawBody = await request.json();
    const parseResult = calibrationInputSchema.safeParse(rawBody);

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

    const data = parseResult.data;

    // Validate physical constraint: empty > full
    if (data.empty_distance_cm <= data.full_distance_cm) {
      return NextResponse.json(
        {
          status: 'error',
          error: `Empty distance (${data.empty_distance_cm} cm) must be strictly greater than full distance (${data.full_distance_cm} cm).`,
        },
        { status: 400 }
      );
    }

    const config: BinCalibrationConfig = {
      binId: data.bin_id,
      emptyDistanceCm: data.empty_distance_cm,
      fullDistanceCm: data.full_distance_cm,
      fullThresholdPercentage: data.full_threshold_percentage,
      sensorOfflineTimeoutSeconds: data.sensor_offline_timeout_seconds,
      updatedBy: auth.user?.id,
    };

    const updated = calibrationStore.setCalibration(config);

    // Persist to Supabase if available
    if (isSupabaseConfigured()) {
      try {
        const supabase = await createClient();
        const db = supabase as unknown as {
          from: (table: string) => {
            upsert: (record: Record<string, unknown>, opts: { onConflict: string }) => Promise<unknown>;
          };
        };
        await db.from('bin_calibrations').upsert(
          {
            bin_id: data.bin_id,
            empty_distance_cm: data.empty_distance_cm,
            full_distance_cm: data.full_distance_cm,
            full_threshold_percentage: data.full_threshold_percentage,
            sensor_offline_timeout_seconds: data.sensor_offline_timeout_seconds,
            updated_by: auth.user?.id,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'bin_id' }
        );
      } catch {
        // Fallback silently to in-memory store
      }
    }

    return NextResponse.json({
      status: 'success',
      message: 'Calibration saved successfully.',
      calibration: updated,
    });
  } catch (err) {
    return NextResponse.json(
      {
        status: 'error',
        error: err instanceof Error ? err.message : 'Failed to update calibration.',
      },
      { status: 500 }
    );
  }
}
