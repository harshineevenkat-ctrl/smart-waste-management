import { NextRequest, NextResponse } from 'next/server';
import { collectionService } from '@/lib/collection-service';
import { verifyServerAuth } from '@/lib/server-auth';
import { createCollectionTaskInputSchema } from '@/lib/validations/api';

export async function GET(request: NextRequest) {
  // Corporation-only route
  const auth = await verifyServerAuth(request, 'corporation');
  if (!auth.authorized) {
    return auth.errorResponse!;
  }

  const status = request.nextUrl.searchParams.get('status') || 'all';
  let tasks = collectionService.getAllTasks();

  if (status !== 'all') {
    tasks = tasks.filter((t) => t.status === status);
  }

  return NextResponse.json({
    status: 'success',
    count: tasks.length,
    tasks,
  });
}

export async function POST(request: NextRequest) {
  // Corporation-only route
  const auth = await verifyServerAuth(request, 'corporation');
  if (!auth.authorized) {
    return auth.errorResponse!;
  }

  try {
    const rawBody = await request.json();
    const parseResult = createCollectionTaskInputSchema.safeParse(rawBody);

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

    const { bin_id, priority, assigned_to } = parseResult.data;
    const task = collectionService.createTask({ bin_id, priority, assigned_to });

    return NextResponse.json(
      { status: 'success', message: 'Collection task created', task },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { status: 'error', message: err instanceof Error ? err.message : 'Failed to create collection task' },
      { status: 500 }
    );
  }
}
