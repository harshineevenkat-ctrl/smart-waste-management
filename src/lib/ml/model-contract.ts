import { z } from 'zod';

export const RAW_SEVEN_CLASSES = [
  'Bouteille_plastique',
  'Brique_en_carton',
  'Emballage_metallique',
  'Ordure_ménagère',
  'Papier_Carton',
  'Verre',
  'organic',
] as const;

export type RawSevenClass = (typeof RAW_SEVEN_CLASSES)[number];

export const MOCK_MODEL_CLASSES = ['ORGANIC', 'RECYCLABLE', 'UNKNOWN'] as const;

export type WasteClass = RawSevenClass | (typeof MOCK_MODEL_CLASSES)[number] | string;

export const modelResponseSchema = z.object({
  predicted_class: z.string().min(1),
  confidence: z.number().min(0.0).max(1.0),
  model_version: z.string().min(1),
  processing_time_ms: z.number().nonnegative(),
});

export type ModelResponse = z.infer<typeof modelResponseSchema>;

export interface ModelPredictionClientResult {
  success: boolean;
  predicted_class: string;
  raw_class?: string;
  confidence: number;
  model_version: string;
  processing_time_ms: number;
  mode: 'mock' | 'http';
  error?: string;
  recommendedBin: 'bin-001-organic' | 'bin-002-recycle' | null;
  action: 'OPEN_ORGANIC_BIN' | 'OPEN_RECYCLABLE_BIN' | 'MANUAL_CHECK' | 'NO_ACTION';
}

export const MAX_IMAGE_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
export const ALLOWED_IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

