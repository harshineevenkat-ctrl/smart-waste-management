import { NextRequest, NextResponse } from 'next/server';
import { binService } from '@/lib/bin-service';

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const search = searchParams.get('search')?.toLowerCase() || '';
  const status = searchParams.get('status') || 'all';
  const wasteType = searchParams.get('type') || 'all';
  const sortBy = searchParams.get('sort') || '';

  let bins = binService.getAllBins();

  if (search) {
    bins = bins.filter(
      (b) =>
        b.bin_name.toLowerCase().includes(search) ||
        b.bin_code.toLowerCase().includes(search) ||
        b.location_name.toLowerCase().includes(search)
    );
  }

  if (status !== 'all') {
    bins = bins.filter((b) => b.status === status);
  }

  if (wasteType !== 'all') {
    bins = bins.filter((b) => b.waste_type === wasteType);
  }

  if (sortBy === 'fill_desc') {
    bins.sort((a, b) => b.fill_level - a.fill_level);
  } else if (sortBy === 'fill_asc') {
    bins.sort((a, b) => a.fill_level - b.fill_level);
  }

  return NextResponse.json({
    status: 'success',
    count: bins.length,
    bins,
  });
}
