import { NextRequest, NextResponse } from 'next/server';
import { sendHardwareCommand, getHardwareCommandLogs } from '@/lib/hardware-service';
import { verifyServerAuth } from '@/lib/server-auth';
import { hardwareCommandInputSchema } from '@/lib/validations/api';
import { binService } from '@/lib/bin-service';

export async function POST(request: NextRequest) {
  // Corporation permission check
  const auth = await verifyServerAuth(request, 'corporation');
  if (!auth.authorized) {
    return auth.errorResponse!;
  }

  try {
    let command: 'ORGANIC' | 'RECYCLABLE' | 'MANUAL' | 'ALERT' | null =
      request.nextUrl.searchParams.get('command') as
        | 'ORGANIC'
        | 'RECYCLABLE'
        | 'MANUAL'
        | 'ALERT'
        | null;

    let targetBin: string | undefined;
    let confidence: number | undefined;
    let predictedClass: 'ORGANIC' | 'RECYCLABLE' | 'UNKNOWN' | undefined;

    try {
      const rawBody = await request.json();
      const parseResult = hardwareCommandInputSchema.safeParse(rawBody);

      if (!parseResult.success && !command) {
        return NextResponse.json(
          {
            status: 'failed',
            error: 'Validation failed',
            issues: parseResult.error.flatten().fieldErrors,
          },
          { status: 400 }
        );
      }

      if (parseResult.success) {
        command = parseResult.data.command;
        targetBin = parseResult.data.target_bin;
        confidence = parseResult.data.confidence;
        predictedClass = parseResult.data.predicted_class;
      }
    } catch {
      // Body may be empty, query parameter used
    }

    if (!command || !['ORGANIC', 'RECYCLABLE', 'MANUAL', 'ALERT'].includes(command)) {
      return NextResponse.json(
        {
          status: 'failed',
          message: "Invalid command. Must be 'ORGANIC', 'RECYCLABLE', 'MANUAL', or 'ALERT'",
        },
        { status: 400 }
      );
    }

    // Check target bin status if specified
    let targetBinStatus: string | null = null;
    const resolvedBinCode = targetBin || (command === 'ORGANIC' ? 'BIN-ORGANIC' : command === 'RECYCLABLE' ? 'BIN-RECYCLABLE' : null);
    if (resolvedBinCode) {
      const b = binService.getBinById(resolvedBinCode);
      if (b) targetBinStatus = b.status;
    }

    const result = await sendHardwareCommand(command, {
      selected_bin: resolvedBinCode,
      user_id: auth.user?.id,
      user_role: auth.user?.role,
      confidence,
      predicted_class: predictedClass,
      target_bin_status: targetBinStatus as 'normal' | 'warning' | 'full' | 'offline' | null,
      requireCorporationRole: true,
    });

    if (result.status === 'failed' || result.status === 'offline') {
      return NextResponse.json(result, { status: 400 });
    }

    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      {
        status: 'failed',
        message: err instanceof Error ? err.message : 'Hardware command execution failed',
      },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  const auth = await verifyServerAuth(request, 'corporation');
  if (!auth.authorized) {
    return auth.errorResponse!;
  }
  return NextResponse.json({
    status: 'success',
    commandLogs: getHardwareCommandLogs(),
  });
}
