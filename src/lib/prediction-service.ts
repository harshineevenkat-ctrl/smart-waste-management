import { WastePrediction } from '@/types';
import { MOCK_PREDICTIONS } from './mock-data';
import { createClient } from './supabase/server';
import { isSupabaseConfigured } from './supabase/client';

export interface MockPredictionResponse {
  predicted_class: string;
  confidence: number;
  recommended_bin: string | null;
  action: 'OPEN_ORGANIC_BIN' | 'OPEN_RECYCLABLE_BIN' | 'NO_ACTION' | 'MANUAL_CHECK';
  requires_manual_check: boolean;
  message?: string;
  user_id?: string | null;
  prediction_id?: string;
  mode?: 'mock' | 'real';
  model_version?: string | null;
  processing_time_ms?: number | null;
}

export type PredictionScenario = 'random' | 'organic' | 'recyclable' | 'low_confidence' | 'unknown';

class PredictionStore {
  private predictions: WastePrediction[] = [...MOCK_PREDICTIONS];

  public async savePrediction(
    result: MockPredictionResponse,
    userId: string,
    binId?: string | null,
    imageUrl?: string | null
  ): Promise<WastePrediction> {
    const newRecord: WastePrediction = {
      id: `pred-${Date.now()}`,
      user_id: userId,
      bin_id: binId ?? (result.recommended_bin || 'bin-001-organic'),
      predicted_class: result.predicted_class,
      confidence: result.confidence,
      selected_bin: result.recommended_bin,
      action_taken: result.action,
      image_url: imageUrl || null,
      model_version: result.model_version ?? 'mobilenet_v2_waste_v1.0',
      processing_time_ms: result.processing_time_ms ?? 120,
      created_at: new Date().toISOString(),
    };

    this.predictions.unshift(newRecord);

    // If Supabase is configured, also persist into database table
    if (isSupabaseConfigured()) {
      try {
        const supabase = await createClient();
        const db = supabase as unknown as {
          from: (table: string) => { insert: (record: Record<string, unknown>) => Promise<unknown> };
        };
        await db.from('waste_predictions').insert({
          id: newRecord.id,
          user_id: userId,
          bin_id: newRecord.bin_id,
          predicted_class: newRecord.predicted_class,
          confidence: newRecord.confidence,
          selected_bin: newRecord.selected_bin,
          action_taken: newRecord.action_taken,
          image_url: newRecord.image_url,
          created_at: newRecord.created_at,
        });
      } catch (err) {
        console.warn('Supabase prediction insert fallback to in-memory:', err);
      }
    }

    return newRecord;
  }

  public getAll(): WastePrediction[] {
    return [...this.predictions];
  }

  public getByUserId(userId: string): WastePrediction[] {
    return this.predictions.filter((p) => p.user_id === userId);
  }
}

export const predictionStore = new PredictionStore();

export async function predictWasteType(
  _imageDataOrFile?: unknown,
  scenario: PredictionScenario = 'random'
): Promise<MockPredictionResponse> {
  // Simulate network inference latency
  await new Promise((resolve) => setTimeout(resolve, 250));

  let picked = scenario;
  if (picked === 'random') {
    const roll = Math.random();
    if (roll < 0.45) picked = 'organic';
    else if (roll < 0.85) picked = 'recyclable';
    else if (roll < 0.95) picked = 'low_confidence';
    else picked = 'unknown';
  }

  if (picked === 'organic') {
    return {
      predicted_class: 'ORGANIC',
      confidence: 0.94,
      recommended_bin: 'BIN-ORGANIC',
      action: 'OPEN_ORGANIC_BIN',
      requires_manual_check: false,
      message: 'Organic compostable item detected with high confidence',
    };
  }

  if (picked === 'recyclable') {
    return {
      predicted_class: 'RECYCLABLE',
      confidence: 0.91,
      recommended_bin: 'BIN-RECYCLABLE',
      action: 'OPEN_RECYCLABLE_BIN',
      requires_manual_check: false,
      message: 'Recyclable container/dry item detected with high confidence',
    };
  }

  if (picked === 'low_confidence') {
    return {
      predicted_class: 'ORGANIC',
      confidence: 0.58, // Less than 70%
      recommended_bin: 'BIN-ORGANIC',
      action: 'NO_ACTION',
      requires_manual_check: true,
      message: 'Confidence is below 70%. Manual verification required — servo locked.',
    };
  }

  // Unknown case
  return {
    predicted_class: 'UNKNOWN',
    confidence: 0.32,
    recommended_bin: null,
    action: 'NO_ACTION',
    requires_manual_check: true,
    message: 'Unknown object classification. Manual sorting required — both lids remain closed.',
  };
}
