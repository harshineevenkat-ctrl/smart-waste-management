import { SensorReading, BinStatus } from '@/types';

/**
 * Placeholder service contract for Ultrasonic Sensor Telemetry.
 *
 * SENSOR HARDWARE CONTRACT:
 * - Two HC-SR04 ultrasonic distance sensors.
 * - Standard prototype bin total depth: 40 cm.
 * - Fill calculation: ((Total Depth - Distance) / Total Depth) * 100.
 *
 * ARDUINO OUTPUT TELEMETRY FORMAT:
 * "BIN1:<distance_cm>,BIN2:<distance_cm>\n"
 * Example: "BIN1:35,BIN2:12"
 */
export async function getBinSensorReading(
  binId: string,
  totalBinDepthCm = 40
): Promise<SensorReading> {
  // Simulate sensor acquisition
  await new Promise((resolve) => setTimeout(resolve, 300));

  // Determine mock values based on binId
  const isOrganic = binId.includes('organic') || binId === 'bin-001-organic';
  const distanceCm = isOrganic ? 26.0 : 12.0;
  const rawFill = Math.round(((totalBinDepthCm - distanceCm) / totalBinDepthCm) * 100);
  const fillPercentage = Math.max(0, Math.min(100, rawFill));

  let status: BinStatus = 'normal';
  if (fillPercentage > 80) {
    status = 'full';
  } else if (fillPercentage > 50) {
    status = 'warning';
  }

  return {
    binId,
    deviceId: isOrganic ? 'HC-SR04-D8-D9' : 'HC-SR04-D10-D11',
    distanceCm,
    fillPercentage,
    status,
    recordedAt: new Date().toISOString(),
  };
}
