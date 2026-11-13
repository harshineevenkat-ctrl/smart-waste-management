import {
  modelResponseSchema,
  ModelPredictionClientResult,
  MAX_IMAGE_FILE_SIZE_BYTES,
  ALLOWED_IMAGE_MIME_TYPES,
} from './model-contract';

export type MockScenario =
  | 'random'
  | 'high_confidence_organic'
  | 'high_confidence_recyclable'
  | 'low_confidence'
  | 'unknown_item';

export class ModelClient {
  private mode: 'mock' | 'http';
  private apiUrl: string;
  private timeoutMs: number;

  constructor() {
    this.mode = (process.env.MODEL_MODE as 'mock' | 'http') || 'mock';
    this.apiUrl = process.env.MODEL_API_URL || 'http://127.0.0.1:8000';
    this.timeoutMs = 6000;
  }

  public getMode(): 'mock' | 'http' {
    return this.mode;
  }

  /**
   * Dispatches an image file to either real local HTTP model or mock simulator
   */
  public async classifyImage(
    imageBuffer: Buffer | Blob | Uint8Array,
    mimeType: string,
    fileSizeBytes: number,
    scenarioOverride?: MockScenario
  ): Promise<ModelPredictionClientResult> {
    const startTime = Date.now();

    // Validate size and MIME
    if (fileSizeBytes > MAX_IMAGE_FILE_SIZE_BYTES) {
      return {
        success: false,
        predicted_class: 'UNKNOWN',
        confidence: 0,
        model_version: 'input_validation_v1',
        processing_time_ms: 0,
        mode: this.mode,
        error: `Image exceeds maximum allowed size of 5 MB (${(fileSizeBytes / (1024 * 1024)).toFixed(2)} MB)`,
        recommendedBin: null,
        action: 'NO_ACTION',
      };
    }

    if (!ALLOWED_IMAGE_MIME_TYPES.includes(mimeType as (typeof ALLOWED_IMAGE_MIME_TYPES)[number])) {
      return {
        success: false,
        predicted_class: 'UNKNOWN',
        confidence: 0,
        model_version: 'input_validation_v1',
        processing_time_ms: 0,
        mode: this.mode,
        error: `Unsupported image MIME type: "${mimeType}". Allowed types: JPEG, PNG, WEBP.`,
        recommendedBin: null,
        action: 'NO_ACTION',
      };
    }

    // 1. MOCK MODE
    if (this.mode === 'mock' || scenarioOverride) {
      return this.runMockPrediction(scenarioOverride || 'random');
    }

    // 2. HTTP REAL MODEL MODE
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), this.timeoutMs);

      const blobPart: BlobPart = imageBuffer instanceof Blob
        ? imageBuffer
        : new Uint8Array(imageBuffer as unknown as ArrayBuffer);
      const blob = new Blob([blobPart], { type: mimeType });
      const formData = new FormData();
      formData.append('image', blob, 'capture.jpg');

      const endpoint = `${this.apiUrl.replace(/\/+$/, '')}/predict`;

      const response = await fetch(endpoint, {
        method: 'POST',
        body: formData,
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const errorText = await response.text().catch(() => '');
        return {
          success: false,
          predicted_class: 'UNKNOWN',
          confidence: 0,
          model_version: 'error_response',
          processing_time_ms: Date.now() - startTime,
          mode: 'http',
          error: `Model service HTTP error (${response.status} ${response.statusText}): ${errorText.slice(0, 150)}`,
          recommendedBin: null,
          action: 'MANUAL_CHECK',
        };
      }

      const rawJson = await response.json();
      const parseResult = modelResponseSchema.safeParse(rawJson);

      if (!parseResult.success) {
        return {
          success: false,
          predicted_class: 'UNKNOWN',
          confidence: 0,
          model_version: 'contract_validation_error',
          processing_time_ms: Date.now() - startTime,
          mode: 'http',
          error: `Model response failed API contract validation: ${JSON.stringify(parseResult.error.flatten().fieldErrors)}`,
          recommendedBin: null,
          action: 'MANUAL_CHECK',
        };
      }

      const data = parseResult.data;
      const { recommendedBin, action } = this.deriveBinAndAction(data.predicted_class, data.confidence);

      return {
        success: true,
        predicted_class: data.predicted_class,
        raw_class: data.predicted_class,
        confidence: data.confidence,
        model_version: data.model_version,
        processing_time_ms: data.processing_time_ms || (Date.now() - startTime),
        mode: 'http',
        recommendedBin,
        action,
      };
    } catch (err: unknown) {
      const isTimeout = err instanceof Error && err.name === 'AbortError';
      const errorMessage = isTimeout
        ? `Model inference timed out after ${this.timeoutMs}ms at ${this.apiUrl}`
        : `Model service unreachable at ${this.apiUrl}: ${err instanceof Error ? err.message : String(err)}`;

      return {
        success: false,
        predicted_class: 'UNKNOWN',
        confidence: 0,
        model_version: 'offline_fallback',
        processing_time_ms: Date.now() - startTime,
        mode: 'http',
        error: errorMessage,
        recommendedBin: null,
        action: 'MANUAL_CHECK',
      };
    }
  }

  public deriveBinAndAction(
    predictedClass: string,
    confidence: number
  ): {
    recommendedBin: 'bin-001-organic' | 'bin-002-recycle' | null;
    action: 'OPEN_ORGANIC_BIN' | 'OPEN_RECYCLABLE_BIN' | 'MANUAL_CHECK' | 'NO_ACTION';
  } {
    // Safety Rule 1: Confidence below 0.70 requires manual verification; no servo action
    if (confidence < 0.70) {
      return {
        recommendedBin: null,
        action: 'MANUAL_CHECK',
      };
    }

    // Safety Rule 2: Ordure_ménagère is mixed household waste; requires manual sorting; no servo action
    if (predictedClass === 'Ordure_ménagère') {
      return {
        recommendedBin: null,
        action: 'NO_ACTION',
      };
    }

    // Prototype compartment 1: Organic
    const normalized = predictedClass.toLowerCase();
    if (normalized === 'organic') {
      return {
        recommendedBin: 'bin-001-organic',
        action: 'OPEN_ORGANIC_BIN',
      };
    }

    // Prototype compartment 2: Recyclable
    // 5 recyclable classes + legacy 'RECYCLABLE'
    if (
      predictedClass === 'Bouteille_plastique' ||
      predictedClass === 'Brique_en_carton' ||
      predictedClass === 'Emballage_metallique' ||
      predictedClass === 'Papier_Carton' ||
      predictedClass === 'Verre' ||
      normalized === 'recyclable'
    ) {
      return {
        recommendedBin: 'bin-002-recycle',
        action: 'OPEN_RECYCLABLE_BIN',
      };
    }

    // Unknown or invalid class
    return {
      recommendedBin: null,
      action: 'NO_ACTION',
    };
  }


  private runMockPrediction(scenario: MockScenario): ModelPredictionClientResult {
    let predicted_class: 'ORGANIC' | 'RECYCLABLE' | 'UNKNOWN' = 'ORGANIC';
    let confidence = 0.94;

    switch (scenario) {
      case 'high_confidence_organic':
        predicted_class = 'ORGANIC';
        confidence = 0.96;
        break;
      case 'high_confidence_recyclable':
        predicted_class = 'RECYCLABLE';
        confidence = 0.92;
        break;
      case 'low_confidence':
        predicted_class = Math.random() > 0.5 ? 'ORGANIC' : 'RECYCLABLE';
        confidence = 0.52; // Below 0.70 threshold
        break;
      case 'unknown_item':
        predicted_class = 'UNKNOWN';
        confidence = 0.35;
        break;
      case 'random':
      default: {
        const roll = Math.random();
        if (roll < 0.45) {
          predicted_class = 'ORGANIC';
          confidence = +(0.78 + Math.random() * 0.18).toFixed(2);
        } else if (roll < 0.85) {
          predicted_class = 'RECYCLABLE';
          confidence = +(0.75 + Math.random() * 0.2).toFixed(2);
        } else if (roll < 0.95) {
          predicted_class = 'ORGANIC';
          confidence = +(0.45 + Math.random() * 0.2).toFixed(2);
        } else {
          predicted_class = 'UNKNOWN';
          confidence = +(0.3 + Math.random() * 0.25).toFixed(2);
        }
        break;
      }
    }

    const { recommendedBin, action } = this.deriveBinAndAction(predicted_class, confidence);

    return {
      success: true,
      predicted_class,
      confidence,
      model_version: 'mock_classifier_mobilenet_v2',
      processing_time_ms: 180 + Math.floor(Math.random() * 80),
      mode: 'mock',
      recommendedBin,
      action,
    };
  }
}

export const modelClient = new ModelClient();
