import { Bin, SensorReadingRow } from '@/types';
import { calculateFillPercentage, BIN_HEIGHT_CM } from './sensor-utils';

export interface BinExtended extends Bin {
  distance_cm?: number | null;
  bin_height_cm?: number;
}

// Initial smart bins dataset representing the campus / municipal prototype fleet
const INITIAL_BINS: BinExtended[] = [
  {
    id: 'bin-001-organic',
    bin_code: 'BIN-ORGANIC',
    bin_name: 'Organic Bin (A Block)',
    waste_type: 'organic',
    location_name: 'A Block',
    latitude: 10.65655,
    longitude: 77.03635,
    fill_level: 35,
    distance_cm: 27.5,
    bin_height_cm: BIN_HEIGHT_CM,
    status: 'normal',
    last_updated: new Date(Date.now() - 1000 * 60 * 12).toISOString(),
    created_at: new Date(Date.now() - 86400000 * 10).toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 'bin-002-recyclable',
    bin_code: 'BIN-RECYCLABLE',
    bin_name: 'Recyclable Bin (B Block)',
    waste_type: 'recyclable',
    location_name: 'B Block',
    latitude: 10.65545,
    longitude: 77.03655,
    fill_level: 70,
    distance_cm: 17.0,
    bin_height_cm: BIN_HEIGHT_CM,
    status: 'warning',
    last_updated: new Date(Date.now() - 1000 * 60 * 5).toISOString(),
    created_at: new Date(Date.now() - 86400000 * 10).toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 'bin-003-auditorium',
    bin_code: 'BIN-AUDITORIUM',
    bin_name: 'Recyclable Bin (C Block)',
    waste_type: 'recyclable',
    location_name: 'C Block',
    latitude: 10.65520,
    longitude: 77.03545,
    fill_level: 88,
    distance_cm: 11.6,
    bin_height_cm: BIN_HEIGHT_CM,
    status: 'full',
    last_updated: new Date(Date.now() - 1000 * 60 * 2).toISOString(),
    created_at: new Date(Date.now() - 86400000 * 5).toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 'bin-004-sports',
    bin_code: 'BIN-SPORTS-COMPLEX',
    bin_name: 'Organic Bin (CC Hall)',
    waste_type: 'organic',
    location_name: 'CC Hall',
    latitude: 10.65430,
    longitude: 77.03660,
    fill_level: 0,
    distance_cm: null,
    bin_height_cm: BIN_HEIGHT_CM,
    status: 'offline',
    last_updated: new Date(Date.now() - 1000 * 60 * 60 * 4).toISOString(),
    created_at: new Date(Date.now() - 86400000 * 15).toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 'bin-005-library',
    bin_code: 'BIN-LIBRARY',
    bin_name: 'Recyclable Bin (Girls Hostel)',
    waste_type: 'recyclable',
    location_name: 'Girls Hostel',
    latitude: 10.65500,
    longitude: 77.03435,
    fill_level: 42,
    distance_cm: 25.4,
    bin_height_cm: BIN_HEIGHT_CM,
    status: 'normal',
    last_updated: new Date(Date.now() - 1000 * 60 * 18).toISOString(),
    created_at: new Date(Date.now() - 86400000 * 8).toISOString(),
    updated_at: new Date().toISOString(),
  },
];

// Historical sensor telemetry records
const INITIAL_READINGS: SensorReadingRow[] = [
  {
    id: 'sens-1',
    bin_id: 'bin-002-recyclable',
    device_id: 'HC-SR04-DEV-02',
    distance_cm: 28.0,
    fill_percentage: 45,
    recorded_at: new Date(Date.now() - 1000 * 60 * 180).toISOString(),
  },
  {
    id: 'sens-2',
    bin_id: 'bin-002-recyclable',
    device_id: 'HC-SR04-DEV-02',
    distance_cm: 22.0,
    fill_percentage: 58,
    recorded_at: new Date(Date.now() - 1000 * 60 * 120).toISOString(),
  },
  {
    id: 'sens-3',
    bin_id: 'bin-002-recyclable',
    device_id: 'HC-SR04-DEV-02',
    distance_cm: 18.0,
    fill_percentage: 65,
    recorded_at: new Date(Date.now() - 1000 * 60 * 60).toISOString(),
  },
  {
    id: 'sens-4',
    bin_id: 'bin-002-recyclable',
    device_id: 'HC-SR04-DEV-02',
    distance_cm: 17.0,
    fill_percentage: 70,
    recorded_at: new Date(Date.now() - 1000 * 60 * 5).toISOString(),
  },
  {
    id: 'sens-5',
    bin_id: 'bin-003-auditorium',
    device_id: 'HC-SR04-DEV-03',
    distance_cm: 11.6,
    fill_percentage: 88,
    recorded_at: new Date(Date.now() - 1000 * 60 * 2).toISOString(),
  },
  {
    id: 'sens-6',
    bin_id: 'bin-001-organic',
    device_id: 'HC-SR04-DEV-01',
    distance_cm: 27.5,
    fill_percentage: 35,
    recorded_at: new Date(Date.now() - 1000 * 60 * 12).toISOString(),
  },
];

class BinRepository {
  private bins: BinExtended[] = [...INITIAL_BINS];
  private readings: SensorReadingRow[] = [...INITIAL_READINGS];

  public getAllBins(): BinExtended[] {
    return [...this.bins];
  }

  public getBinById(id: string): BinExtended | undefined {
    return this.bins.find((b) => b.id === id || b.bin_code.toLowerCase() === id.toLowerCase());
  }

  public getReadings(binId?: string): SensorReadingRow[] {
    if (!binId) return [...this.readings];
    return this.readings.filter((r) => r.bin_id === binId);
  }

  public recordSensorReading(binId: string, distanceCm: number | null, deviceId = 'HC-SR04'): {
    bin: BinExtended;
    reading: SensorReadingRow;
  } {
    const calc = calculateFillPercentage(distanceCm);
    const reading: SensorReadingRow = {
      id: `sens-${Date.now()}`,
      bin_id: binId,
      device_id: deviceId,
      distance_cm: calc.distanceCm ?? 0,
      fill_percentage: calc.fillPercentage,
      recorded_at: calc.lastUpdated,
    };

    this.readings.unshift(reading);

    const binIndex = this.bins.findIndex((b) => b.id === binId || b.bin_code === binId);
    if (binIndex !== -1) {
      this.bins[binIndex] = {
        ...this.bins[binIndex],
        fill_level: calc.fillPercentage,
        status: calc.status,
        distance_cm: calc.distanceCm,
        last_updated: calc.lastUpdated,
        updated_at: calc.lastUpdated,
      };
      return { bin: this.bins[binIndex], reading };
    }

    throw new Error(`Bin with ID ${binId} not found`);
  }

  public resetBin(binId: string): BinExtended {
    const binIndex = this.bins.findIndex((b) => b.id === binId || b.bin_code === binId);
    if (binIndex !== -1) {
      const emptyDistance = 38.0;
      const calc = calculateFillPercentage(emptyDistance);
      this.bins[binIndex] = {
        ...this.bins[binIndex],
        fill_level: calc.fillPercentage,
        status: calc.status,
        distance_cm: emptyDistance,
        last_updated: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      return this.bins[binIndex];
    }
    throw new Error(`Bin with ID ${binId} not found`);
  }
}

export const binService = new BinRepository();
