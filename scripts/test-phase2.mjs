import assert from 'assert';

console.log('====================================================');
console.log('   PHASE 2.5 REAL-INTEGRATION READINESS AUDIT TEST   ');
console.log('====================================================\n');

// 1. Test Sensor Fill Clamping and Invalid Telemetry Handling
import { calculateFillPercentage, parseTelemetryMessage } from '../src/lib/sensor-utils.ts';

console.log('1. Testing Fill Percentage Clamping (0 - 100%)...');
const extremeHighFill = calculateFillPercentage(2.0); // Depth 2cm (overflowing past 8cm)
assert.strictEqual(extremeHighFill.fillPercentage, 100, 'Must clamp to 100% maximum');
assert.strictEqual(extremeHighFill.status, 'full');

const extremeLowFill = calculateFillPercentage(120.0); // Depth 120cm (far past empty 38cm)
assert.strictEqual(extremeLowFill.fillPercentage, 0, 'Must clamp to 0% minimum');
assert.strictEqual(extremeLowFill.status, 'normal');
console.log('   ✓ Fill percentage strictly clamped to [0, 100]% on boundary excursions');

console.log('2. Testing Invalid Sensor Reading Handlers...');
// Null
const nullReading = calculateFillPercentage(null);
assert.strictEqual(nullReading.status, 'offline');
assert.strictEqual(nullReading.distanceCm, null);

// Negative value
const negativeReading = calculateFillPercentage(-10.5);
assert.strictEqual(negativeReading.status, 'offline');
assert.strictEqual(negativeReading.distanceCm, null);
assert(negativeReading.anomaly?.includes('Negative'));

// Zero echo timeout
const zeroReading = calculateFillPercentage(0);
assert.strictEqual(zeroReading.status, 'offline');
assert.strictEqual(zeroReading.distanceCm, null);
assert(zeroReading.anomaly?.includes('Zero echo timeout'));

// Non-numeric telemetry
const nonNumericReading = calculateFillPercentage('NOT_A_NUMBER');
assert.strictEqual(nonNumericReading.status, 'offline');
assert.strictEqual(nonNumericReading.distanceCm, null);

// Malformed telemetry strings
const malformedMsg = parseTelemetryMessage('CORRUPTED:PAYLOAD;;;');
assert.strictEqual(malformedMsg.valid, false);
assert(malformedMsg.error !== null);

const validMsg = parseTelemetryMessage('BIN1:35,BIN2:12');
assert.strictEqual(validMsg.valid, true);
assert.strictEqual(validMsg.bin1DistanceCm, 35);
assert.strictEqual(validMsg.bin2DistanceCm, 12);
console.log('   ✓ Handled null, negative, zero-echo timeout, non-numeric, and malformed strings');

// 3. Test Prediction Store & Authenticated User Storage
import { predictWasteType, predictionStore } from '../src/lib/prediction-service.ts';

console.log('3. Testing Prediction Storage with Authenticated user_id...');
const testAuthUserId = 'auth-user-resident-99';
const mockPred = await predictWasteType(null, 'organic');
const stored = await predictionStore.savePrediction(mockPred, testAuthUserId, 'bin-001-organic');
assert.strictEqual(stored.user_id, testAuthUserId, 'user_id must match authenticated user ID');
assert(stored.id.startsWith('pred-'));
const userPredictions = predictionStore.getByUserId(testAuthUserId);
assert(userPredictions.some((p) => p.id === stored.id));
console.log('   ✓ Prediction stored with user_id = authenticated user ID');

// 4. Test 5 Hardware Rejection Conditions & Audit Command Logs
import {
  sendHardwareCommand,
  setHardwareConnection,
  getHardwareCommandLogs,
} from '../src/lib/hardware-service.ts';

console.log('4. Testing Hardware Command Rejection Rules & Audit Logs...');

// Rejection 1: Hardware is offline
setHardwareConnection('offline');
const offlineRes = await sendHardwareCommand('ORGANIC', {
  user_id: 'corp-user-01',
  user_role: 'corporation',
});
assert.strictEqual(offlineRes.status, 'offline');
assert(offlineRes.error?.includes('offline'));
console.log('   ✓ Rejected: Hardware is offline');
setHardwareConnection('connected'); // Restore

// Rejection 2: Confidence is below 0.70
const lowConfRes = await sendHardwareCommand('ORGANIC', {
  confidence: 0.58,
  user_id: 'corp-user-01',
  user_role: 'corporation',
});
assert.strictEqual(lowConfRes.status, 'failed');
assert(lowConfRes.error?.includes('below 70%'));
console.log('   ✓ Rejected: Confidence < 70% threshold');

// Rejection 3: Predicted class is UNKNOWN
const unknownRes = await sendHardwareCommand('ORGANIC', {
  confidence: 0.95,
  predicted_class: 'UNKNOWN',
  user_id: 'corp-user-01',
  user_role: 'corporation',
});
assert.strictEqual(unknownRes.status, 'failed');
assert(unknownRes.error?.includes('UNKNOWN'));
console.log('   ✓ Rejected: Predicted class is UNKNOWN');

// Rejection 4: Selected bin is full (>=80%)
const fullBinRes = await sendHardwareCommand('ORGANIC', {
  confidence: 0.95,
  predicted_class: 'ORGANIC',
  target_bin_status: 'full',
  selected_bin: 'BIN-AUDITORIUM',
  user_id: 'corp-user-01',
  user_role: 'corporation',
});
assert.strictEqual(fullBinRes.status, 'failed');
assert(fullBinRes.error?.includes('already full'));
console.log('   ✓ Rejected: Selected bin is already full (>=80%)');

// Rejection 5: User does not have corporation permission
const permDeniedRes = await sendHardwareCommand('MANUAL', {
  user_role: 'household',
  requireCorporationRole: true,
  user_id: 'household-intruder-01',
});
assert.strictEqual(permDeniedRes.status, 'failed');
assert(permDeniedRes.error?.includes('corporation permission'));
console.log('   ✓ Rejected: User does not have corporation permission');

// Test Command Log Audit fields
const logs = getHardwareCommandLogs();
assert(logs.length >= 5, 'Must record command logs');
const latestLog = logs[0];
assert(typeof latestLog.command === 'string');
assert('selected_bin' in latestLog);
assert('user_id' in latestLog);
assert(latestLog.mode === 'mock' || latestLog.mode === 'real');
assert(latestLog.status === 'success' || latestLog.status === 'failed');
assert(typeof latestLog.timestamp === 'string');
assert('error_message' in latestLog);
console.log('   ✓ Verified audit command log structure (command, selected bin, user ID, mode, status, timestamp, error message)');

// 5. Test Zod Validation Schemas
import {
  predictInputSchema,
  sensorReadingInputSchema,
  createAlertInputSchema,
  createCollectionTaskInputSchema,
  updateCollectionTaskInputSchema,
  hardwareCommandInputSchema,
} from '../src/lib/validations/api.ts';

console.log('5. Testing Zod Input Validation Schemas...');
assert(predictInputSchema.safeParse({ scenario: 'organic' }).success);
assert(!predictInputSchema.safeParse({ scenario: 'invalid_scenario' }).success);

assert(sensorReadingInputSchema.safeParse({ bin_id: 'bin-01', distance_cm: 25.5 }).success);
assert(!sensorReadingInputSchema.safeParse({ distance_cm: 25.5 }).success); // Missing bin_id

assert(createAlertInputSchema.safeParse({ alert_type: 'OVERFLOW', message: 'Bin full' }).success);
assert(!createAlertInputSchema.safeParse({}).success);

assert(createCollectionTaskInputSchema.safeParse({ bin_id: 'bin-02', priority: 'high' }).success);
assert(updateCollectionTaskInputSchema.safeParse({ status: 'collected' }).success);
assert(!updateCollectionTaskInputSchema.safeParse({ status: 'invalid_status' }).success);

assert(hardwareCommandInputSchema.safeParse({ command: 'ORGANIC' }).success);
assert(!hardwareCommandInputSchema.safeParse({ command: 'INVALID_CMD' }).success);
console.log('   ✓ All Zod schemas successfully validate payloads and reject malformed inputs');

console.log('\n====================================================');
console.log('   PHASE 2.5 READINESS AUDIT: 100% OF TESTS PASSED! ');
console.log('====================================================');
