import { NextRequest, NextResponse } from 'next/server';
import { predictionStore } from '@/lib/prediction-service';
import { verifyServerAuth } from '@/lib/server-auth';

export async function GET(request: NextRequest) {
  const auth = await verifyServerAuth(request);
  const userId = request.nextUrl.searchParams.get('user_id') || auth.user?.id;

  let records = predictionStore.getAll();
  if (userId) {
    records = predictionStore.getByUserId(userId);
    // If empty for this user, fallback to fleet predictions
    if (records.length === 0) {
      records = predictionStore.getAll();
    }
  }

  return NextResponse.json({
    status: 'success',
    count: records.length,
    predictions: records,
  });
}
