import { NextRequest, NextResponse } from 'next/server';
import { verifyServerAuth } from '@/lib/server-auth';
import { serialManager } from '@/lib/hardware/serial-manager';

export async function GET(request: NextRequest) {
  // Corporation-only diagnostic check
  const auth = await verifyServerAuth(request, 'corporation');
  if (!auth.authorized) {
    return auth.errorResponse!;
  }

  const ports = await serialManager.listAvailablePorts();
  const diagnostics = serialManager.getDiagnosticStatus();

  return NextResponse.json({
    status: 'success',
    mode: diagnostics.mode,
    connectionState: diagnostics.connectionState,
    ports,
    baudRate: diagnostics.configuredBaudRate,
  });
}
