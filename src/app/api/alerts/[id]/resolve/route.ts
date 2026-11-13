import { NextRequest, NextResponse } from 'next/server';
import { alertService } from '@/lib/alert-service';
import { verifyServerAuth } from '@/lib/server-auth';

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  // Corporation-only server check
  const auth = await verifyServerAuth(request, 'corporation');
  if (!auth.authorized) {
    return auth.errorResponse!;
  }

  try {
    const { id } = await params;
    const alert = alertService.resolveAlert(id);

    return NextResponse.json({
      status: 'success',
      message: `Alert ${id} resolved successfully`,
      alert,
    });
  } catch (err) {
    return NextResponse.json(
      { status: 'error', message: err instanceof Error ? err.message : 'Failed to resolve alert' },
      { status: 404 }
    );
  }
}
