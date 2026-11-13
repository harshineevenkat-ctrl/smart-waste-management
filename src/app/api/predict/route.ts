import { NextRequest, NextResponse } from 'next/server';
import { predictWasteType, PredictionScenario, predictionStore } from '@/lib/prediction-service';
import { alertService } from '@/lib/alert-service';
import { binService } from '@/lib/bin-service';
import { hardwareService } from '@/lib/hardware/hardware-service';
import { modelClient } from '@/lib/ml/model-client';
import { verifyServerAuth } from '@/lib/server-auth';
import { predictInputSchema } from '@/lib/validations/api';

export async function POST(request: NextRequest) {
  try {
    // 1. Authenticate caller (household or corporation)
    const auth = await verifyServerAuth(request);
    const userId = auth.user?.id || 'mock-user-household-01';

    const contentType = request.headers.get('content-type') || '';
    let scenario: PredictionScenario =
      (request.nextUrl.searchParams.get('scenario') as PredictionScenario) || 'random';
    let imageUrl: string | undefined;

    let predictedClass: string = 'ORGANIC';
    let rawClass: string = 'ORGANIC';
    let confidence = 0.94;
    let modelVersion = 'mobilenet_v2_waste_v1.0';
    let processingTimeMs = 120;
    let recommendedBin: string | null = 'bin-001-organic';
    let action: 'OPEN_ORGANIC_BIN' | 'OPEN_RECYCLABLE_BIN' | 'MANUAL_CHECK' | 'NO_ACTION' = 'OPEN_ORGANIC_BIN';
    let requiresManualCheck = false;
    let message = 'Waste classified successfully.';
    const modelMode = modelClient.getMode();

    // 2. MULTIPART FORM-DATA (Real image upload or camera capture)
    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData();
      const file = formData.get('image') as File | null;

      if (!file) {
        return NextResponse.json(
          {
            predicted_class: 'UNKNOWN',
            raw_class: 'UNKNOWN',
            confidence: 0,
            recommended_bin: null,
            action: 'NO_ACTION',
            requires_manual_check: true,
            message: 'No image file provided in multipart payload.',
          },
          { status: 400 }
        );
      }

      const fileBuffer = Buffer.from(await file.arrayBuffer());
      const mockScenarioMap = scenario === 'organic'
        ? 'high_confidence_organic'
        : scenario === 'recyclable'
        ? 'high_confidence_recyclable'
        : scenario === 'unknown'
        ? 'unknown_item'
        : scenario;

      const result = await modelClient.classifyImage(
        fileBuffer,
        file.type,
        file.size,
        modelMode === 'mock' ? mockScenarioMap : undefined
      );

      predictedClass = result.predicted_class;
      rawClass = result.raw_class || result.predicted_class;
      confidence = result.confidence;
      modelVersion = result.model_version;
      processingTimeMs = result.processing_time_ms;
      recommendedBin = result.recommendedBin;
      action = result.action;
      requiresManualCheck = action === 'MANUAL_CHECK' || action === 'NO_ACTION';
      if (result.error) {
        message = result.error;
      }
    } else {
      // 3. JSON PAYLOAD (Mock / Simulated Evaluation)
      try {
        const rawBody = await request.json();
        const parseResult = predictInputSchema.safeParse(rawBody);
        if (parseResult.success) {
          if (parseResult.data.scenario) {
            scenario = parseResult.data.scenario;
          }
          imageUrl = parseResult.data.image_url;
        }
      } catch {
        // Query param scenario fallback
      }

      const mockPred = await predictWasteType(undefined, scenario);
      predictedClass = mockPred.predicted_class;
      rawClass = mockPred.predicted_class;
      confidence = mockPred.confidence;
      recommendedBin = mockPred.recommended_bin;
      action = mockPred.action;
      requiresManualCheck = mockPred.requires_manual_check;
      message = mockPred.message || 'Waste classified successfully.';
      modelVersion = 'mock_classifier_mobilenet_v2';
      processingTimeMs = 150;
    }

    // 4. LOW CONFIDENCE, ORDURE MÉNAGÈRE, OR UNKNOWN AUTO-ALERT
    if (confidence < 0.70 || predictedClass === 'UNKNOWN' || predictedClass === 'Ordure_ménagère') {
      alertService.checkAndTriggerLowConfidenceAlert(predictedClass, confidence, recommendedBin);
      requiresManualCheck = true;
      if (predictedClass === 'Ordure_ménagère') {
        action = 'NO_ACTION';
        recommendedBin = null;
        message = 'Ordure ménagère (mixed household waste) requires manual sorting. Servos held closed.';
      } else {
        action = 'MANUAL_CHECK';
        message = 'Confidence below 70% or item unknown. Manual verification required.';
      }
    }

    // 5. TARGET BIN VALIDATION & SAFETY COMMAND GUARD
    let targetBinStatus: 'normal' | 'warning' | 'full' | 'offline' | null = null;
    let targetBinId: string | null = null;
    let targetBinFillLevel = 0;

    if (recommendedBin) {
      const targetBin = binService.getBinById(recommendedBin);
      if (targetBin) {
        targetBinStatus = targetBin.status;
        targetBinId = targetBin.id;
        targetBinFillLevel = targetBin.fill_level;
      }

      // If target bin full (>=80%), refuse actuation
      if (targetBin && (targetBin.status === 'full' || targetBin.fill_level >= 80)) {
        alertService.checkAndTriggerFullBinAttemptAlert(targetBin.id, targetBin.bin_name);
        action = 'NO_ACTION';
        requiresManualCheck = true;
        message = `Target bin ${targetBin.bin_name} is full (${targetBin.fill_level}%). Lid held closed to prevent overflow.`;
      } else if (
        confidence >= 0.70 &&
        predictedClass !== 'UNKNOWN' &&
        predictedClass !== 'Ordure_ménagère' &&
        action.startsWith('OPEN_')
      ) {
        // Safe backend-authorized actuator dispatch
        const cmd = action === 'OPEN_ORGANIC_BIN' ? 'ORGANIC' : 'RECYCLABLE';
        await hardwareService.sendCommand(cmd, {
          user_id: userId,
          user_role: auth.user?.role,
          confidence,
          predicted_class: cmd,
          selected_bin: recommendedBin,
          target_bin_status: targetBinStatus,
          target_bin_fill_level: targetBinFillLevel,
          isBackendWorkflow: true,
        });
      }
    }

    // 6. PERSIST PREDICTION (With user_id = authenticated user ID)
    const savedRecord = await predictionStore.savePrediction(
      {
        predicted_class: predictedClass,
        confidence,
        recommended_bin: recommendedBin,
        action,
        requires_manual_check: requiresManualCheck,
        mode: modelMode === 'http' ? 'real' : 'mock',
        message,
      },
      userId,
      targetBinId,
      imageUrl
    );

    return NextResponse.json({
      predicted_class: predictedClass,
      raw_class: rawClass,
      confidence,
      recommended_bin: recommendedBin,
      action,
      requires_manual_check: requiresManualCheck,
      mode: modelMode === 'http' ? 'real' : 'mock',
      model_version: modelVersion,
      processing_time_ms: processingTimeMs,
      message,
      user_id: userId,
      prediction_id: savedRecord.id,
    });
  } catch (error) {
    return NextResponse.json(
      {
        predicted_class: 'UNKNOWN',
        confidence: 0,
        recommended_bin: null,
        action: 'NO_ACTION',
        requires_manual_check: true,
        message: error instanceof Error ? error.message : 'Prediction inference failed',
      },
      { status: 500 }
    );
  }
}
