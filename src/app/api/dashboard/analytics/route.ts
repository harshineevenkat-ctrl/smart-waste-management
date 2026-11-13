import { NextRequest, NextResponse } from 'next/server';
import { binService } from '@/lib/bin-service';
import { alertService } from '@/lib/alert-service';
import { collectionService } from '@/lib/collection-service';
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

  const totalTasks = tasks.length;
  const completedTasks = tasks.filter((t) => t.status === 'collected').length;
  const collectionCompletionRate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 100;

  const onlineBins = bins.filter((b) => b.status !== 'offline');
  const avgFillPercentage = onlineBins.length > 0
    ? Math.round(onlineBins.reduce((a, b) => a + b.fill_level, 0) / onlineBins.length)
    : 0;

  const dailyFillTrend = [
    { day: 'Mon', organicAvg: 32, recyclableAvg: 48, overallAvg: 40 },
    { day: 'Tue', organicAvg: 44, recyclableAvg: 54, overallAvg: 49 },
    { day: 'Wed', organicAvg: 38, recyclableAvg: 62, overallAvg: 50 },
    { day: 'Thu', organicAvg: 51, recyclableAvg: 67, overallAvg: 59 },
    { day: 'Fri', organicAvg: 46, recyclableAvg: 74, overallAvg: 60 },
    { day: 'Sat', organicAvg: 62, recyclableAvg: 86, overallAvg: 74 },
    { day: 'Sun', organicAvg: 35, recyclableAvg: 70, overallAvg: 52 },
  ];

  const alertsByDay = [
    { day: 'Mon', critical: 1, warning: 2, offline: 0 },
    { day: 'Tue', critical: 0, warning: 3, offline: 1 },
    { day: 'Wed', critical: 2, warning: 1, offline: 0 },
    { day: 'Thu', critical: 1, warning: 4, offline: 0 },
    { day: 'Fri', critical: 3, warning: 5, offline: 1 },
    { day: 'Sat', critical: 4, warning: 6, offline: 0 },
    { day: 'Sun', critical: 1, warning: 2, offline: 1 },
  ];

  const organicCount = bins.filter((b) => b.waste_type === 'organic').length;
  const recyclableCount = bins.filter((b) => b.waste_type === 'recyclable').length;

  return NextResponse.json({
    status: 'success',
    user: {
      id: auth.user?.id,
      role: auth.user?.role,
    },
    analytics: {
      dailyFillTrend,
      organicCount,
      recyclableCount,
      alertsByDay,
      totalAlerts: alerts.length,
      collectionCompletionRate,
      completedTasks,
      totalTasks,
      avgFillPercentage,
      segregationScore: 94.6,
    },
  });
}
