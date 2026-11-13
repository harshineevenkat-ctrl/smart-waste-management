import { z } from 'zod';

export const predictInputSchema = z.object({
  scenario: z.enum(['random', 'organic', 'recyclable', 'low_confidence', 'unknown']).optional(),
  image_url: z.string().optional(),
});

export const sensorReadingInputSchema = z.object({
  bin_id: z.string().min(1, 'bin_id is required'),
  distance_cm: z.union([
    z.number(),
    z.string().regex(/^-?\d+(\.\d+)?$/, 'Must be numeric string').transform((val) => parseFloat(val)),
    z.null(),
    z.undefined(),
  ]),
  device_id: z.string().optional(),
  raw_message: z.string().optional(),
});

export const createAlertInputSchema = z.object({
  bin_id: z.string().nullable().optional(),
  alert_type: z.string().min(1, 'alert_type is required'),
  message: z.string().min(1, 'message is required'),
  severity: z.enum(['low', 'medium', 'high']).optional(),
});

export const createCollectionTaskInputSchema = z.object({
  bin_id: z.string().min(1, 'bin_id is required'),
  priority: z.enum(['low', 'medium', 'high']).optional(),
  assigned_to: z.string().nullable().optional(),
});

export const updateCollectionTaskInputSchema = z.object({
  status: z.enum(['pending', 'assigned', 'collected']),
  assigned_to: z.string().nullable().optional(),
});

export const hardwareCommandInputSchema = z.object({
  command: z.enum(['ORGANIC', 'RECYCLABLE', 'MANUAL', 'ALERT']),
  target_bin: z.string().optional(),
  confidence: z.number().min(0).max(1).optional(),
  predicted_class: z.enum(['ORGANIC', 'RECYCLABLE', 'UNKNOWN']).optional(),
});

export const CORRECTED_CLASSES = [
  'Bouteille_plastique',
  'Brique_en_carton',
  'Emballage_metallique',
  'Ordure_ménagère',
  'Papier_Carton',
  'Verre',
  'organic',
] as const;

export const createModelFeedbackSchema = z.object({
  prediction_id: z.string().nullable().optional(),
  image_url: z.string().nullable().optional(),
  raw_model_class: z.string().nullable().optional(),
  model_confidence: z.number().min(0).max(1).nullable().optional(),
  corrected_class: z.enum(CORRECTED_CLASSES),
  notes: z.string().max(500).nullable().optional(),
  feedback_source: z.string().default('household_user').optional(),
});

export const updateModelFeedbackSchema = z.object({
  status: z.enum(['pending_review', 'approved', 'rejected', 'exported_for_training']),
  notes: z.string().max(500).nullable().optional(),
});

