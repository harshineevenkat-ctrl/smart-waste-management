import { NextRequest, NextResponse } from 'next/server';
import { verifyServerAuth } from '@/lib/server-auth';
import { createModelFeedbackSchema } from '@/lib/validations/api';
import { feedbackService } from '@/lib/feedback-service';
import { FeedbackStatus } from '@/types';

/**
 * GET /api/model-feedback
 * Fetches feedback records scoped by user role:
 * - Household users: Own feedback records only
 * - Corporation users: All feedback records with query filters
 */
export async function GET(request: NextRequest) {
  try {
    const auth = await verifyServerAuth(request);
    if (!auth.authorized || !auth.user) {
      return (
        auth.errorResponse ||
        NextResponse.json({ status: 'error', error: 'Authentication required' }, { status: 401 })
      );
    }

    const { searchParams } = new URL(request.url);
    const statusParam = searchParams.get('status') as FeedbackStatus | 'all' | null;
    const correctedClassParam = searchParams.get('corrected_class');
    const sourceParam = searchParams.get('source');
    const startDateParam = searchParams.get('startDate');
    const endDateParam = searchParams.get('endDate');
    const searchParam = searchParams.get('search');
    const exportParam = searchParams.get('export') === 'true';

    // Corporation Export action via GET /api/model-feedback?export=true
    if (exportParam) {
      if (auth.user.role !== 'corporation') {
        return NextResponse.json(
          { status: 'error', error: 'Forbidden: Only corporation role can export feedback manifests' },
          { status: 403 }
        );
      }

      const { csvContent, count, exportedIds } = await feedbackService.exportApprovedFeedback(
        auth.user.id
      );

      return new NextResponse(csvContent, {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="model_retraining_manifest_${Date.now()}.csv"`,
          'X-Export-Count': String(count),
          'X-Exported-Ids': exportedIds.join(','),
        },
      });
    }

    const feedback = await feedbackService.getFeedback(auth.user.id, auth.user.role, {
      status: statusParam || undefined,
      corrected_class: correctedClassParam || undefined,
      source: sourceParam || undefined,
      startDate: startDateParam || undefined,
      endDate: endDateParam || undefined,
      search: searchParam || undefined,
    });

    const metrics = auth.user.role === 'corporation' ? feedbackService.getSummaryMetrics() : null;

    return NextResponse.json({
      success: true,
      data: feedback,
      metrics,
    });
  } catch (error) {
    return NextResponse.json(
      {
        status: 'error',
        error: error instanceof Error ? error.message : 'Failed to retrieve feedback records',
      },
      { status: 500 }
    );
  }
}

/**
 * POST /api/model-feedback
 * Submits user active learning correction feedback.
 * - Enforces authentication.
 * - Validates payload with Zod.
 * - Always binds submitted_by to authenticated user ID (never trusts client).
 * - Never triggers any hardware or servo action.
 */
export async function POST(request: NextRequest) {
  try {
    const auth = await verifyServerAuth(request);
    if (!auth.authorized || !auth.user) {
      return (
        auth.errorResponse ||
        NextResponse.json({ status: 'error', error: 'Authentication required' }, { status: 401 })
      );
    }

    const rawBody = await request.json().catch(() => ({}));
    const parseResult = createModelFeedbackSchema.safeParse(rawBody);

    if (!parseResult.success) {
      return NextResponse.json(
        {
          status: 'error',
          error: 'Validation failed',
          details: parseResult.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const data = parseResult.data;

    // Strictly bind submitted_by to authenticated user
    const savedRecord = await feedbackService.createFeedback(
      {
        prediction_id: data.prediction_id,
        image_url: data.image_url,
        raw_model_class: data.raw_model_class,
        model_confidence: data.model_confidence,
        corrected_class: data.corrected_class,
        notes: data.notes,
        feedback_source: data.feedback_source || (auth.user.role === 'corporation' ? 'corporation_staff' : 'household_user'),
      },
      auth.user.id
    );

    return NextResponse.json(
      {
        success: true,
        message: 'Feedback submitted successfully. Saved for review; model will not be retrained automatically.',
        data: savedRecord,
      },
      { status: 201 }
    );
  } catch (error) {
    return NextResponse.json(
      {
        status: 'error',
        error: error instanceof Error ? error.message : 'Failed to record feedback',
      },
      { status: 500 }
    );
  }
}
