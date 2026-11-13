import { NextRequest, NextResponse } from 'next/server';
import { alertService } from '@/lib/alert-service';
import { verifyServerAuth } from '@/lib/server-auth';
import { createAlertInputSchema } from '@/lib/validations/api';

export async function GET(request: NextRequest) {
  // Corporation-only route
  const auth = await verifyServerAuth(request, 'corporation');
  if (!auth.authorized) {
    return auth.errorResponse!;
  }

  const searchParams = request.nextUrl.searchParams;
  const severity = searchParams.get('severity') || 'all';
  const resolved = searchParams.get('resolved') || 'all';
  const search = searchParams.get('search')?.toLowerCase() || '';

  let alerts = alertService.getAllAlerts();

  if (severity !== 'all') {
    alerts = alerts.filter((a) => a.severity === severity);
  }

  if (resolved === 'true') {
    alerts = alerts.filter((a) => a.is_resolved);
  } else if (resolved === 'false') {
    alerts = alerts.filter((a) => !a.is_resolved);
  }

  if (search) {
    alerts = alerts.filter(
      (a) =>
        a.message.toLowerCase().includes(search) ||
        a.alert_type.toLowerCase().includes(search) ||
        (a.bin_id && a.bin_id.toLowerCase().includes(search))
    );
  }

  return NextResponse.json({
    status: 'success',
    count: alerts.length,
    alerts,
  });
}

export async function POST(request: NextRequest) {
  try {
    const rawBody = await request.json();
    const parseResult = createAlertInputSchema.safeParse(rawBody);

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

    const alert = alertService.createAlert(parseResult.data);
    return NextResponse.json({ status: 'success', alert }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { status: 'error', message: err instanceof Error ? err.message : 'Failed to create alert' },
      { status: 400 }
    );
  }
}
