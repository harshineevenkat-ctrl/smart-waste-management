import { NextRequest, NextResponse } from 'next/server';
import { verifyServerAuth } from '@/lib/server-auth';
import { updateModelFeedbackSchema } from '@/lib/validations/api';
import { feedbackService } from '@/lib/feedback-service';

/**
 * PATCH /api/model-feedback/[id]
 * Reviews and updates feedback status (Corporation only).
 * Valid transitions:
 * - pending_review -> approved | rejected
 * - approved -> exported_for_training
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await verifyServerAuth(request, 'corporation');
    if (!auth.authorized || !auth.user) {
      return (
        auth.errorResponse ||
        NextResponse.json(
          { status: 'error', error: 'Forbidden: Corporation role required for review actions' },
          { status: 403 }
        )
      );
    }

    const { id } = await params;
    const rawBody = await request.json().catch(() => ({}));
    const parseResult = updateModelFeedbackSchema.safeParse(rawBody);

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

    const { status: newStatus, notes } = parseResult.data;

    const result = await feedbackService.updateFeedbackStatus(
      id,
      newStatus,
      auth.user.id,
      notes
    );

    if (!result.success) {
      return NextResponse.json(
        {
          status: 'error',
          error: result.error || 'Failed to update feedback status',
        },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      message: `Feedback status successfully updated to "${newStatus}"`,
      data: result.feedback,
    });
  } catch (error) {
    return NextResponse.json(
      {
        status: 'error',
        error: error instanceof Error ? error.message : 'Failed to update feedback record',
      },
      { status: 500 }
    );
  }
}
