import { NextRequest, NextResponse } from 'next/server';
import { binService } from '@/lib/bin-service';
import { alertService } from '@/lib/alert-service';
import { collectionService } from '@/lib/collection-service';

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const bin = binService.getBinById(id);

  if (!bin) {
    return NextResponse.json(
      { status: 'error', message: `Bin with id '${id}' not found` },
      { status: 404 }
    );
  }

  const readings = binService.getReadings(bin.id);
  const alerts = alertService.getAllAlerts().filter((a) => a.bin_id === bin.id);
  const tasks = collectionService.getAllTasks().filter((t) => t.bin_id === bin.id);

  return NextResponse.json({
    status: 'success',
    bin,
    readings,
    alerts,
    tasks,
  });
}
