import { NextRequest, NextResponse } from 'next/server';
import {
  getHardwareStatus,
  setHardwareConnection,
  toggleHardwareConnection,
  updateHardwareSensors,
  getHardwareCommandLogs,
} from '@/lib/hardware-service';
import { isDemoMode } from '@/lib/supabase/client';

export async function GET() {
  const status = getHardwareStatus();
  const logs = getHardwareCommandLogs();
  return NextResponse.json({
    status: 'success',
    mode: isDemoMode() ? 'mock' : 'real',
    hardware: status,
    commandLogs: logs,
  });
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    if (body?.action === 'toggle') {
      const updated = toggleHardwareConnection();
      return NextResponse.json({
        status: 'success',
        mode: isDemoMode() ? 'mock' : 'real',
        hardware: updated,
      });
    }

    if (body?.connectionStatus) {
      const updated = setHardwareConnection(body.connectionStatus);
      return NextResponse.json({
        status: 'success',
        mode: isDemoMode() ? 'mock' : 'real',
        hardware: updated,
      });
    }

    if (body?.bin1DistanceCm !== undefined && body?.bin2DistanceCm !== undefined) {
      const updated = updateHardwareSensors(body.bin1DistanceCm, body.bin2DistanceCm);
      return NextResponse.json({
        status: 'success',
        mode: isDemoMode() ? 'mock' : 'real',
        hardware: updated,
      });
    }

    return NextResponse.json({
      status: 'success',
      mode: isDemoMode() ? 'mock' : 'real',
      hardware: getHardwareStatus(),
      commandLogs: getHardwareCommandLogs(),
    });
  } catch (err) {
    return NextResponse.json(
      { status: 'error', message: err instanceof Error ? err.message : 'Failed to update hardware' },
      { status: 400 }
    );
  }
}
