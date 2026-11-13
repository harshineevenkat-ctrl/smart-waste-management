import { NextRequest, NextResponse } from 'next/server';
import { collectionService } from '@/lib/collection-service';
import { binService } from '@/lib/bin-service';
import { verifyServerAuth } from '@/lib/server-auth';
import { updateCollectionTaskInputSchema } from '@/lib/validations/api';

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  // Corporation-only route
  const auth = await verifyServerAuth(request, 'corporation');
  if (!auth.authorized) {
    return auth.errorResponse!;
  }

  try {
    const { id } = await params;
    const rawBody = await request.json();
    const parseResult = updateCollectionTaskInputSchema.safeParse(rawBody);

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

    const { status, assigned_to } = parseResult.data;
    const task = collectionService.updateTaskStatus(id, status, assigned_to);

    // If marked collected, reset target bin fill level
    if (status === 'collected' && task.bin_id) {
      try {
        binService.resetBin(task.bin_id);
      } catch {
        // Bin may not exist in in-memory list, ignore
      }
    }

    return NextResponse.json({
      status: 'success',
      message: `Task ${id} updated to ${status}`,
      task,
    });
  } catch (err) {
    return NextResponse.json(
      { status: 'error', message: err instanceof Error ? err.message : 'Failed to update task' },
      { status: 404 }
    );
  }
}
