import { NextRequest, NextResponse } from 'next/server';
import { binService } from '@/lib/bin-service';
import { alertService } from '@/lib/alert-service';
import { collectionService } from '@/lib/collection-service';
import { getHardwareStatus } from '@/lib/hardware-service';
import { predictionStore } from '@/lib/prediction-service';
import { verifyServerAuth } from '@/lib/server-auth';

export async function GET(request: NextRequest) {
  // Corporation-only server authentication & role check
  const auth = await verifyServerAuth(request, 'corporation');
  if (!auth.authorized) {
    return auth.errorResponse!;
  }

  const bins = binService.getAllBins();
  const alerts = alertService.getAllAlerts();
  const tasks = collectionService.getAllTasks();
  const hardware = getHardwareStatus();

  const totalBins = bins.length;
  const normalBins = bins.filter((b) => b.status === 'normal').length;
  const warningBins = bins.filter((b) => b.status === 'warning').length;
  const fullBins = bins.filter((b) => b.status === 'full').length;
  const offlineBins = bins.filter((b) => b.status === 'offline').length;

  const openAlerts = alerts.filter((a) => !a.is_resolved).length;
  const completedCollectionsToday = tasks.filter((t) => t.status === 'collected').length;
  const pendingCollections = tasks.filter((t) => t.status !== 'collected').length;

  const organicCount = bins.filter((b) => b.waste_type === 'organic').length;
  const recyclableCount = bins.filter((b) => b.waste_type === 'recyclable').length;

  // Average fill level (excluding offline bins)
  const onlineBins = bins.filter((b) => b.status !== 'offline');
  const avgFillPercentage = onlineBins.length > 0
    ? Math.round(onlineBins.reduce((acc, b) => acc + b.fill_level, 0) / onlineBins.length)
    : 0;

  return NextResponse.json({
    status: 'success',
    timestamp: new Date().toISOString(),
    user: {
      id: auth.user?.id,
      role: auth.user?.role,
    },
    summary: {
      totalBins,
      normalBins,
      warningBins,
      fullBins,
      offlineBins,
      openAlerts,
      completedCollectionsToday,
      pendingCollections,
      organicCount,
      recyclableCount,
      avgFillPercentage,
    },
    bins,
    recentAlerts: alerts.slice(0, 5),
    recentPredictions: predictionStore.getAll().slice(0, 5),
    recentTasks: tasks.slice(0, 5),
    hardware,
  });
}
