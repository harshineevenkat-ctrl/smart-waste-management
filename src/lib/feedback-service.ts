import { ModelFeedback, FeedbackStatus, CorrectedClass } from '@/types';
import { MOCK_MODEL_FEEDBACK } from './mock-data';
import { createClient } from './supabase/server';
import { isSupabaseConfigured } from './supabase/client';

export interface CreateFeedbackInput {
  prediction_id?: string | null;
  image_url?: string | null;
  raw_model_class?: string | null;
  model_confidence?: number | null;
  corrected_class: CorrectedClass;
  notes?: string | null;
  feedback_source?: string;
}

export interface FeedbackFilterOptions {
  status?: FeedbackStatus | 'all';
  corrected_class?: string;
  startDate?: string;
  endDate?: string;
  source?: string;
  search?: string;
}

export interface FeedbackSummaryMetrics {
  total: number;
  pendingReview: number;
  approved: number;
  rejected: number;
  readyForRetraining: number;
}

export interface AuditLogEntry {
  id: string;
  event_type: 'feedback_submitted' | 'feedback_approved' | 'feedback_rejected' | 'feedback_exported';
  message: string;
  metadata: Record<string, unknown>;
  created_at: string;
}

class FeedbackService {
  private feedbackList: ModelFeedback[] = [...MOCK_MODEL_FEEDBACK];
  private auditLogs: AuditLogEntry[] = [];

  /**
   * Log an audit event without storing raw images in metadata
   */
  public async logAuditEvent(
    eventType: AuditLogEntry['event_type'],
    message: string,
    metadata: Record<string, unknown>
  ): Promise<void> {
    // Sanitize metadata to never include image data or blobs
    const sanitizedMetadata = { ...metadata };
    delete sanitizedMetadata.image;
    delete sanitizedMetadata.image_blob;
    delete sanitizedMetadata.image_base64;

    const entry: AuditLogEntry = {
      id: `audit-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      event_type: eventType,
      message,
      metadata: sanitizedMetadata,
      created_at: new Date().toISOString(),
    };

    this.auditLogs.unshift(entry);

    if (isSupabaseConfigured()) {
      try {
        const supabase = await createClient();
        const db = supabase as unknown as {
          from: (table: string) => { insert: (record: Record<string, unknown>) => Promise<unknown> };
        };
        await db.from('system_events').insert({
          event_type: entry.event_type,
          message: entry.message,
          metadata: entry.metadata,
          success: true,
          created_at: entry.created_at,
        });
      } catch (err) {
        console.warn('Failed to insert system_events audit row in Supabase:', err);
      }
    }
  }

  public getAuditLogs(): AuditLogEntry[] {
    return [...this.auditLogs];
  }

  /**
   * Submit new model feedback from an authenticated household or corporation user
   */
  public async createFeedback(
    input: CreateFeedbackInput,
    submittedByUserId: string
  ): Promise<ModelFeedback> {
    const now = new Date().toISOString();
    const newRecord: ModelFeedback = {
      id: `fb-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      prediction_id: input.prediction_id || null,
      submitted_by: submittedByUserId,
      image_url: input.image_url || null,
      raw_model_class: input.raw_model_class || null,
      model_confidence:
        typeof input.model_confidence === 'number'
          ? Math.max(0, Math.min(1, input.model_confidence))
          : null,
      corrected_class: input.corrected_class,
      feedback_source: input.feedback_source || 'household_user',
      status: 'pending_review',
      notes: input.notes?.trim() || null,
      reviewed_by: null,
      reviewed_at: null,
      created_at: now,
      updated_at: now,
    };

    this.feedbackList.unshift(newRecord);

    if (isSupabaseConfigured()) {
      try {
        const supabase = await createClient();
        const db = supabase as unknown as {
          from: (table: string) => { insert: (record: Record<string, unknown>) => Promise<unknown> };
        };
        await db.from('model_feedback').insert({
          id: newRecord.id,
          prediction_id: newRecord.prediction_id,
          submitted_by: newRecord.submitted_by,
          image_url: newRecord.image_url,
          raw_model_class: newRecord.raw_model_class,
          model_confidence: newRecord.model_confidence,
          corrected_class: newRecord.corrected_class,
          feedback_source: newRecord.feedback_source,
          status: newRecord.status,
          notes: newRecord.notes,
          created_at: newRecord.created_at,
          updated_at: newRecord.updated_at,
        });
      } catch (err) {
        console.warn('Supabase model_feedback insert fallback to in-memory:', err);
      }
    }

    await this.logAuditEvent(
      'feedback_submitted',
      `User feedback submitted for correction to "${newRecord.corrected_class}"`,
      {
        feedback_id: newRecord.id,
        prediction_id: newRecord.prediction_id,
        raw_model_class: newRecord.raw_model_class,
        corrected_class: newRecord.corrected_class,
        confidence: newRecord.model_confidence,
        submitted_by: submittedByUserId,
      }
    );

    return newRecord;
  }

  /**
   * Fetch feedback items scoped by role and filters
   */
  public async getFeedback(
    userId: string,
    userRole: 'household' | 'corporation',
    filters?: FeedbackFilterOptions
  ): Promise<ModelFeedback[]> {
    let results = [...this.feedbackList];

    // Household users can only read their own feedback
    if (userRole === 'household') {
      results = results.filter((fb) => fb.submitted_by === userId);
    }

    if (!filters) return results;

    if (filters.status && filters.status !== 'all') {
      results = results.filter((fb) => fb.status === filters.status);
    }

    if (filters.corrected_class && filters.corrected_class !== 'all') {
      results = results.filter((fb) => fb.corrected_class === filters.corrected_class);
    }

    if (filters.source && filters.source !== 'all') {
      results = results.filter((fb) => fb.feedback_source === filters.source);
    }

    if (filters.startDate) {
      const start = new Date(filters.startDate).getTime();
      if (!isNaN(start)) {
        results = results.filter((fb) => new Date(fb.created_at).getTime() >= start);
      }
    }

    if (filters.endDate) {
      const end = new Date(filters.endDate).getTime();
      if (!isNaN(end)) {
        results = results.filter((fb) => new Date(fb.created_at).getTime() <= end);
      }
    }

    if (filters.search && filters.search.trim()) {
      const q = filters.search.toLowerCase().trim();
      results = results.filter(
        (fb) =>
          fb.corrected_class.toLowerCase().includes(q) ||
          (fb.raw_model_class && fb.raw_model_class.toLowerCase().includes(q)) ||
          (fb.notes && fb.notes.toLowerCase().includes(q)) ||
          fb.id.toLowerCase().includes(q)
      );
    }

    return results;
  }

  public getById(id: string): ModelFeedback | undefined {
    return this.feedbackList.find((fb) => fb.id === id);
  }

  public getFeedbackById(id: string): ModelFeedback | undefined {
    return this.getById(id);
  }

  /**
   * Corporation-only review action: validate state transitions and update status
   */
  public async updateFeedbackStatus(
    id: string,
    newStatus: FeedbackStatus,
    reviewerId: string,
    notes?: string | null
  ): Promise<{ success: boolean; feedback?: ModelFeedback; error?: string }> {
    const item = this.feedbackList.find((fb) => fb.id === id);
    if (!item) {
      return { success: false, error: 'Feedback record not found' };
    }

    // State transition rules:
    // pending_review -> approved or rejected
    // approved -> exported_for_training
    const currentStatus = item.status;
    const isValidTransition =
      (currentStatus === 'pending_review' && (newStatus === 'approved' || newStatus === 'rejected')) ||
      (currentStatus === 'approved' && newStatus === 'exported_for_training');

    if (!isValidTransition) {
      return {
        success: false,
        error: `Invalid status transition from "${currentStatus}" to "${newStatus}". Allowed transitions: pending_review -> approved | rejected, or approved -> exported_for_training.`,
      };
    }

    const now = new Date().toISOString();
    item.status = newStatus;
    item.reviewed_by = reviewerId;
    item.reviewed_at = now;
    item.updated_at = now;
    if (notes !== undefined && notes !== null) {
      item.notes = notes.trim() || item.notes;
    }

    if (isSupabaseConfigured()) {
      try {
        const supabase = await createClient();
        const db = supabase as unknown as {
          from: (table: string) => {
            update: (record: Record<string, unknown>) => {
              eq: (col: string, val: string) => Promise<unknown>;
            };
          };
        };
        await db
          .from('model_feedback')
          .update({
            status: item.status,
            reviewed_by: item.reviewed_by,
            reviewed_at: item.reviewed_at,
            notes: item.notes,
            updated_at: item.updated_at,
          })
          .eq('id', item.id);
      } catch (err) {
        console.warn('Supabase model_feedback update fallback to in-memory:', err);
      }
    }

    const eventType =
      newStatus === 'approved'
        ? 'feedback_approved'
        : newStatus === 'rejected'
        ? 'feedback_rejected'
        : 'feedback_exported';

    await this.logAuditEvent(
      eventType,
      `Feedback ${item.id} status transitioned from ${currentStatus} to ${newStatus}`,
      {
        feedback_id: item.id,
        old_status: currentStatus,
        new_status: newStatus,
        reviewed_by: reviewerId,
        corrected_class: item.corrected_class,
      }
    );

    return { success: true, feedback: item };
  }

  /**
   * Export approved feedback records for offline active learning retraining
   */
  public async exportApprovedFeedback(
    reviewerId: string,
    specificIds?: string[]
  ): Promise<{ csvContent: string; count: number; exportedIds: string[] }> {
    let approvedItems = this.feedbackList.filter((fb) => fb.status === 'approved');

    if (specificIds && specificIds.length > 0) {
      approvedItems = approvedItems.filter((fb) => specificIds.includes(fb.id));
    }

    // Exclude any corrupt or missing entries
    approvedItems = approvedItems.filter((fb) => Boolean(fb.corrected_class));

    // Generate CSV Manifest header and rows
    // Clearly labeled: "For offline retraining only."
    const headers = [
      'feedback_id',
      'image_url',
      'corrected_class',
      'raw_model_class',
      'confidence',
      'approved_at',
      'offline_retraining_label',
    ];

    const rows = approvedItems.map((fb) => {
      const escapeCsv = (val: string | number | null | undefined) => {
        if (val === null || val === undefined) return '""';
        const s = String(val).replace(/"/g, '""');
        return `"${s}"`;
      };

      return [
        escapeCsv(fb.id),
        escapeCsv(fb.image_url || 'local_intake_capture'),
        escapeCsv(fb.corrected_class),
        escapeCsv(fb.raw_model_class || 'UNKNOWN'),
        escapeCsv(fb.model_confidence !== null ? fb.model_confidence.toFixed(4) : ''),
        escapeCsv(fb.reviewed_at || fb.updated_at),
        escapeCsv('FOR_OFFLINE_RETRAINING_ONLY'),
      ].join(',');
    });

    const csvContent = [headers.join(','), ...rows].join('\n');
    const exportedIds = approvedItems.map((fb) => fb.id);

    // Update exported records to exported_for_training
    for (const id of exportedIds) {
      await this.updateFeedbackStatus(id, 'exported_for_training', reviewerId);
    }

    await this.logAuditEvent(
      'feedback_exported',
      `Exported ${approvedItems.length} approved feedback records for offline retraining manifest`,
      {
        exported_count: approvedItems.length,
        exported_ids: exportedIds,
        exported_by: reviewerId,
      }
    );

    return {
      csvContent,
      count: approvedItems.length,
      exportedIds,
    };
  }

  /**
   * Calculate summary metrics for the Corporation dashboard
   */
  public getSummaryMetrics(): FeedbackSummaryMetrics {
    const list = this.feedbackList;
    return {
      total: list.length,
      pendingReview: list.filter((fb) => fb.status === 'pending_review').length,
      approved: list.filter((fb) => fb.status === 'approved').length,
      rejected: list.filter((fb) => fb.status === 'rejected').length,
      readyForRetraining: list.filter((fb) => fb.status === 'approved' || fb.status === 'exported_for_training').length,
    };
  }
}

export const feedbackService = new FeedbackService();
