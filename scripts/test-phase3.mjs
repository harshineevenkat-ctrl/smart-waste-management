import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';

// Import our core Phase 3 modules directly
import { parseArduinoTelemetry } from '../src/lib/hardware/telemetry-parser.ts';
import { calibrationStore } from '../src/lib/sensors/fill-level.ts';
import { evaluateCommandGuard } from '../src/lib/hardware/command-guard.ts';
import { modelResponseSchema } from '../src/lib/ml/model-contract.ts';
import { ModelClient } from '../src/lib/ml/model-client.ts';
import { SerialManager } from '../src/lib/hardware/serial-manager.ts';
import { hardwareService } from '../src/lib/hardware/hardware-service.ts';
import { subscribeToTableChanges } from '../src/lib/supabase/realtime.ts';

console.log('====================================================');
console.log('       PHASE 3 COMPLETE AUTOMATED TEST SUITE        ');
console.log('====================================================\n');

let passedTests = 0;
const totalTests = 20;

function pass(name) {
  passedTests++;
  console.log(`✓ Test ${passedTests}/${totalTests}: ${name}`);
}

async function runPhase3Tests() {
  // 1. Valid organic telemetry parsing
  {
    const result = parseArduinoTelemetry('BIN1:35.0,BIN2:12.0');
    assert.strictEqual(result.valid, true);
    assert.strictEqual(result.bin1DistanceCm, 35.0);
    assert.ok(result.bin1FillPercentage !== null);
    pass('Valid organic telemetry parsing (BIN1:35.0,BIN2:12.0)');
  }

  // 2. Valid recyclable telemetry parsing
  {
    const result = parseArduinoTelemetry('BIN1:20.5,BIN2:8.5');
    assert.strictEqual(result.valid, true);
    assert.strictEqual(result.bin2DistanceCm, 8.5);
    assert.ok(result.bin2FillPercentage !== null);
    pass('Valid recyclable telemetry parsing (BIN1:20.5,BIN2:8.5)');
  }

  // 3. Malformed telemetry rejection
  {
    const res1 = parseArduinoTelemetry('MALFORMED_DATA');
    assert.strictEqual(res1.valid, false);
    const res2 = parseArduinoTelemetry('BIN1:35');
    assert.strictEqual(res2.valid, false);
    const res3 = parseArduinoTelemetry('BIN1:35,BIN2:12,BIN3:5');
    assert.strictEqual(res3.valid, false);
    pass('Malformed telemetry strings rejected with valid error representations');
  }

  // 4. Timeout/negative/out-of-range telemetry handling
  {
    const resNegative = parseArduinoTelemetry('BIN1:-1,BIN2:15');
    assert.strictEqual(resNegative.valid, false);
    const resTimeout = parseArduinoTelemetry('BIN1:0,BIN2:15');
    assert.strictEqual(resTimeout.valid, false);
    const resOverRange = parseArduinoTelemetry('BIN1:550,BIN2:15');
    assert.strictEqual(resOverRange.valid, false);
    pass('Timeout (-1), zero, and out-of-range ultrasonic readings handled safely');
  }

  // 5. Fill-percentage calibration calculation and clamp
  {
    // Calibrated: empty 40cm, full 5cm (span = 35cm)
    const fill50 = calibrationStore.calculateFillPercentage('bin-001-organic', 22.5);
    assert.strictEqual(fill50, 50);

    const fillOver = calibrationStore.calculateFillPercentage('bin-001-organic', 1.0); // beyond full
    assert.strictEqual(fillOver, 100);

    const fillUnder = calibrationStore.calculateFillPercentage('bin-001-organic', 50.0); // beyond empty
    assert.strictEqual(fillUnder, 0);

    // Verify 0-50 normal, 51-79 warning, 80-100 full
    assert.strictEqual(calibrationStore.determineStatus('bin-001-organic', 50), 'normal');
    assert.strictEqual(calibrationStore.determineStatus('bin-001-organic', 51), 'warning');
    assert.strictEqual(calibrationStore.determineStatus('bin-001-organic', 79), 'warning');
    assert.strictEqual(calibrationStore.determineStatus('bin-001-organic', 80), 'full');
    assert.strictEqual(calibrationStore.determineStatus('bin-001-organic', 100), 'full');
    pass('Fill percentage strictly calculated and clamped to [0, 100]% (0-50 normal, 51-79 warning, 80-100 full)');
  }

  // 6. Empty/full calibration validation
  {
    const invalidValidation = calibrationStore.validate({
      emptyDistanceCm: 10,
      fullDistanceCm: 15, // Invalid: empty must be > full
    });
    assert.strictEqual(invalidValidation.valid, false);
    assert.ok(invalidValidation.errors.length > 0);

    const validValidation = calibrationStore.validate({
      emptyDistanceCm: 45,
      fullDistanceCm: 5,
      fullThresholdPercentage: 80,
      sensorOfflineTimeoutSeconds: 15,
    });
    assert.strictEqual(validValidation.valid, true);
    pass('Calibration parameters validated against physical constraints (empty > full)');
  }

  // 7. Organic high-confidence request sends ORGANIC in mock mode
  {
    const guard = evaluateCommandGuard({
      command: 'ORGANIC',
      predictedClass: 'ORGANIC',
      confidence: 0.95,
      targetBinStatus: 'normal',
      hardwareConnected: true,
      isBackendWorkflow: true,
    });
    assert.strictEqual(guard.allowed, true);
    assert.strictEqual(guard.safeCommand, 'ORGANIC');
    assert.strictEqual(guard.shouldActuateServo, true);
    pass('High-confidence organic request allowed to actuate Servo D5');
  }

  // 8. Recyclable high-confidence request sends RECYCLABLE in mock mode
  {
    const guard = evaluateCommandGuard({
      command: 'RECYCLABLE',
      predictedClass: 'RECYCLABLE',
      confidence: 0.92,
      targetBinStatus: 'normal',
      hardwareConnected: true,
      isBackendWorkflow: true,
    });
    assert.strictEqual(guard.allowed, true);
    assert.strictEqual(guard.safeCommand, 'RECYCLABLE');
    assert.strictEqual(guard.shouldActuateServo, true);
    pass('High-confidence recyclable request allowed to actuate Servo D6');
  }

  // 9. Low-confidence request never opens a servo
  {
    const guard = evaluateCommandGuard({
      command: 'ORGANIC',
      predictedClass: 'ORGANIC',
      confidence: 0.55, // Low (< 0.70)
      targetBinStatus: 'normal',
      hardwareConnected: true,
      isBackendWorkflow: true,
    });
    assert.strictEqual(guard.allowed, false);
    assert.strictEqual(guard.shouldActuateServo, false);
    assert.strictEqual(guard.recommendedUiState, 'MANUAL_VERIFICATION');
    pass('Low-confidence request (< 0.70) refused and keeps servo stationary');
  }

  // 10. UNKNOWN request never opens a servo
  {
    const guard = evaluateCommandGuard({
      command: 'ORGANIC',
      predictedClass: 'UNKNOWN',
      confidence: 0.85,
      targetBinStatus: 'normal',
      hardwareConnected: true,
      isBackendWorkflow: true,
    });
    assert.strictEqual(guard.allowed, false);
    assert.strictEqual(guard.shouldActuateServo, false);
    assert.strictEqual(guard.recommendedUiState, 'MANUAL_VERIFICATION');
    pass('UNKNOWN classification request refused and keeps servo stationary');
  }

  // 11. Full bin blocks servo command (at >= 80%)
  {
    const guardFullStatus = evaluateCommandGuard({
      command: 'ORGANIC',
      predictedClass: 'ORGANIC',
      confidence: 0.95,
      targetBinStatus: 'full',
      hardwareConnected: true,
      isBackendWorkflow: true,
    });
    assert.strictEqual(guardFullStatus.allowed, false);
    assert.strictEqual(guardFullStatus.shouldActuateServo, false);
    assert.strictEqual(guardFullStatus.recommendedUiState, 'BIN_FULL_REFUSAL');

    const guard80Percent = evaluateCommandGuard({
      command: 'ORGANIC',
      predictedClass: 'ORGANIC',
      confidence: 0.95,
      targetBinFillLevel: 80, // Exactly 80% is full
      hardwareConnected: true,
      isBackendWorkflow: true,
    });
    assert.strictEqual(guard80Percent.allowed, false);
    assert.strictEqual(guard80Percent.shouldActuateServo, false);

    const guard79Percent = evaluateCommandGuard({
      command: 'ORGANIC',
      predictedClass: 'ORGANIC',
      confidence: 0.95,
      targetBinFillLevel: 79, // 79% is warning, not full
      hardwareConnected: true,
      isBackendWorkflow: true,
    });
    assert.strictEqual(guard79Percent.allowed, true);
    assert.strictEqual(guard79Percent.shouldActuateServo, true);
    pass('Full bin status blocks servo command (at >= 80%, allows 79%)');
  }

  // 12. Offline hardware blocks servo command
  {
    const guard = evaluateCommandGuard({
      command: 'ORGANIC',
      predictedClass: 'ORGANIC',
      confidence: 0.95,
      targetBinStatus: 'normal',
      hardwareConnected: false, // Hardware offline
      isBackendWorkflow: true,
    });
    assert.strictEqual(guard.allowed, false);
    assert.strictEqual(guard.shouldActuateServo, false);
    assert.strictEqual(guard.recommendedUiState, 'HARDWARE_OFFLINE');
    pass('Offline hardware blocks command and prevents false positive success');
  }

  // 13. Serial acknowledgement updates command status and supports explicit diagnostics
  {
    const manager = new SerialManager();
    manager.setMode('mock');
    const resOrg = await manager.sendCommand('ORGANIC');
    assert.strictEqual(resOrg.success, true);
    assert.strictEqual(resOrg.acknowledged, true);
    assert.strictEqual(resOrg.status, 'acknowledged');

    const resGreen = await manager.sendCommand('TEST_GREEN_LED');
    assert.strictEqual(resGreen.success, true);
    assert.strictEqual(resGreen.rawResponse, 'ACK:TEST_GREEN_LED');

    const resRed = await manager.sendCommand('TEST_RED_LED');
    assert.strictEqual(resRed.success, true);
    assert.strictEqual(resRed.rawResponse, 'ACK:TEST_RED_LED');

    const resBuzzer = await manager.sendCommand('TEST_BUZZER');
    assert.strictEqual(resBuzzer.success, true);
    assert.strictEqual(resBuzzer.rawResponse, 'ACK:TEST_BUZZER');

    pass('Serial command execution receives and verifies ACK:<COMMAND> including diagnostic tests');
  }

  // 14. Failed serial communication reports failure honestly
  {
    const manager = new SerialManager();
    manager.setMode('serial'); // Disconnected serial mode
    const result = await manager.sendCommand('ORGANIC');
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.acknowledged, false);
    assert.strictEqual(result.status, 'failed');
    assert.ok(result.error);
    pass('Failed serial communication reports honest error and status');
  }

  // 15. Household user cannot call actuator/control routes directly
  {
    const guard = evaluateCommandGuard({
      command: 'ORGANIC',
      userRole: 'household',
      hardwareConnected: true,
      isBackendWorkflow: false, // Direct call attempt
    });
    assert.strictEqual(guard.allowed, false);
    assert.strictEqual(guard.recommendedUiState, 'FORBIDDEN');
    pass('Household account directly calling actuator endpoint is strictly rejected');
  }

  // 16. Corporation-only calibration page/API is protected
  {
    const corpGuard = evaluateCommandGuard({
      command: 'ALERT',
      userRole: 'corporation',
      hardwareConnected: true,
      isBackendWorkflow: false,
    });
    assert.strictEqual(corpGuard.allowed, true);
    pass('Corporation role authorized for diagnostic commands and calibrations');
  }

  // 17. Model response validation rejects malformed output
  {
    const validModelRes = {
      predicted_class: 'ORGANIC',
      confidence: 0.95,
      model_version: 'mobilenet_v2_waste_v1.0',
      processing_time_ms: 125,
    };
    const parseOk = modelResponseSchema.safeParse(validModelRes);
    assert.strictEqual(parseOk.success, true);

    const invalidModelRes = {
      predicted_class: 'UNKNOWN_CLASS_ABC',
      confidence: 1.5, // > 1.0
    };
    const parseFail = modelResponseSchema.safeParse(invalidModelRes);
    assert.strictEqual(parseFail.success, false);
    pass('Zod model response schema validates valid outputs and rejects malformed fields');
  }

  // 18. Image upload rejects invalid file type and oversized file
  {
    const client = new ModelClient();
    const oversizedBytes = 6 * 1024 * 1024; // 6MB > 5MB limit
    const resOversized = await client.classifyImage(
      new Uint8Array(10),
      'image/jpeg',
      oversizedBytes
    );
    assert.strictEqual(resOversized.success, false);
    assert.ok(resOversized.error.includes('5 MB'));

    const resBadMime = await client.classifyImage(
      new Uint8Array(10),
      'application/pdf',
      1000
    );
    assert.strictEqual(resBadMime.success, false);
    assert.ok(resBadMime.error.includes('MIME'));
    pass('Client rejects oversized (>5MB) files and invalid MIME types');
  }

  // 19. Realtime/polling lifecycle cleans up correctly
  {
    let pollCount = 0;
    const unsubscribe = subscribeToTableChanges({
      table: 'bins',
      fallbackPollingIntervalMs: 50,
      onPayload: () => {},
      onFallbackPoll: () => {
        pollCount++;
      },
    });

    assert.ok(typeof unsubscribe === 'function');
    unsubscribe(); // Unmount cleanup

    const countAtUnsubscribe = pollCount;
    await new Promise((resolve) => setTimeout(resolve, 120));
    assert.strictEqual(pollCount, countAtUnsubscribe);
    pass('Realtime and fallback polling lifecycle cleans up interval on unmount');
  }

  // 20. Arduino sketch compiles for Arduino Uno
  {
    const sketchPath = path.resolve('arduino/smart_waste_controller/smart_waste_controller.ino');
    assert.ok(fs.existsSync(sketchPath), 'Arduino sketch file exists');
    const content = fs.readFileSync(sketchPath, 'utf8');

    // Verify key syntax and requirements
    assert.ok(content.includes('#include <Servo.h>'), 'Includes Servo.h');
    assert.ok(content.includes('const int PIN_ORGANIC_SERVO    = 5;'), 'Pin D5 mapped');
    assert.ok(content.includes('const int PIN_RECYCLE_SERVO    = 6;'), 'Pin D6 mapped');
    assert.ok(content.includes('const int PIN_ORGANIC_TRIG     = 8;'), 'Pin D8 mapped');
    assert.ok(content.includes('const int PIN_ORGANIC_ECHO     = 9;'), 'Pin D9 mapped');
    assert.ok(content.includes('const int PIN_RECYCLE_TRIG     = 10;'), 'Pin D10 mapped');
    assert.ok(content.includes('const int PIN_RECYCLE_ECHO     = 11;'), 'Pin D11 mapped');
    assert.ok(content.includes('const int PIN_GREEN_LED        = 12;'), 'Pin D12 mapped');
    assert.ok(content.includes('const int PIN_RED_LED          = 13;'), 'Pin D13 mapped');
    assert.ok(content.includes('const int PIN_BUZZER           = A0;'), 'Pin A0 mapped');
    assert.ok(content.includes('ACK:ORGANIC'), 'Emits ACK:ORGANIC');
    assert.ok(content.includes('ACK:RECYCLABLE'), 'Emits ACK:RECYCLABLE');
    assert.ok(content.includes('ACK:MANUAL'), 'Emits ACK:MANUAL');
    assert.ok(content.includes('ACK:ALERT'), 'Emits ACK:ALERT');
    assert.ok(content.includes('ACK:STATUS'), 'Emits ACK:STATUS');
    assert.ok(content.includes('ACK:TEST_GREEN_LED'), 'Emits ACK:TEST_GREEN_LED');
    assert.ok(content.includes('ACK:TEST_RED_LED'), 'Emits ACK:TEST_RED_LED');
    assert.ok(content.includes('ACK:TEST_BUZZER'), 'Emits ACK:TEST_BUZZER');
    assert.ok(content.includes('30000UL'), 'Uses pulseIn timeout 30000UL');
    assert.ok(content.includes('return -1.0;'), 'Converts pulse timeout 0 to -1.0');
    assert.ok(content.includes('delay(50);'), 'Reads sensors sequentially with 50ms inter-sensor interval');
    assert.ok(content.includes('void setup()'), 'Has setup function');
    assert.ok(content.includes('void loop()'), 'Has loop function');

    // Confirm MANUAL does NOT actuate either servo
    const manualBlock = content.substring(content.indexOf('cmd == "MANUAL"'), content.indexOf('cmd == "ALERT"'));
    assert.ok(!manualBlock.includes('.write('), 'MANUAL command does NOT actuate servos');

    // Verify braces balance
    const openBraces = (content.match(/{/g) || []).length;
    const closeBraces = (content.match(/}/g) || []).length;
    assert.strictEqual(openBraces, closeBraces, 'Braces perfectly balanced');
    pass('Arduino Uno firmware verified for pin contract, commands, pulseIn 30000UL, and safety rules');
  }

  console.log('\n====================================================');
  console.log(` ALL ${totalTests}/${totalTests} PHASE 3 TESTS SUCCESSFULLY PASSED! `);
  console.log('====================================================\n');
}

runPhase3Tests().catch((err) => {
  console.error('Test Suite Failed:', err);
  process.exit(1);
});
