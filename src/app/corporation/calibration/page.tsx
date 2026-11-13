'use client';

import React, { useState, useEffect } from 'react';
import {
  Sliders,
  Cpu,
  CheckCircle,
  AlertTriangle,
  RefreshCw,
  Play,
  Volume2,
  Lightbulb,
  Radio,
  Save,
  Check,
  X,
} from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { BinCalibrationConfig } from '@/lib/sensors/fill-level';

interface TestResult {
  command: string;
  expectedOutcome: string;
  targetPin: string;
  status: string;
  isSimulated: boolean;
  mode: string;
  timestamp: string;
  rawResponse?: string;
  error?: string;
}

export default function CalibrationPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Calibration Form State
  const [organicEmpty, setOrganicEmpty] = useState<number>(40.0);
  const [organicFull, setOrganicFull] = useState<number>(5.0);
  const [recycleEmpty, setRecycleEmpty] = useState<number>(40.0);
  const [recycleFull, setRecycleFull] = useState<number>(5.0);
  const [thresholdPercentage, setThresholdPercentage] = useState<number>(80);
  const [timeoutSeconds, setTimeoutSeconds] = useState<number>(15);

  // Diagnostic hardware info
  const [hardwareInfo, setHardwareInfo] = useState<{
    mode: string;
    connectionState: string;
    baudRate: number;
    ports: Array<{ path: string; friendlyName?: string }>;
  } | null>(null);

  // Modal Confirmation Dialog State
  const [activeModalTest, setActiveModalTest] = useState<{
    testType: string;
    title: string;
    pin: string;
    expectedOutcome: string;
  } | null>(null);

  const [testExecuting, setTestExecuting] = useState(false);
  const [lastTestResult, setLastTestResult] = useState<TestResult | null>(null);

  // Fetch calibrations and port diagnostics
  const fetchData = async () => {
    try {
      setLoading(true);
      setErrorMessage(null);

      const [calRes, portsRes] = await Promise.all([
        fetch('/api/calibration'),
        fetch('/api/hardware/ports'),
      ]);

      if (calRes.ok) {
        const calData = await calRes.json();
        const calList: BinCalibrationConfig[] = calData.calibrations || [];

        const org = calList.find(c => c.binId.includes('organic') || c.binId === 'BIN-ORG-001');
        if (org) {
          setOrganicEmpty(org.emptyDistanceCm);
          setOrganicFull(org.fullDistanceCm);
          setThresholdPercentage(org.fullThresholdPercentage);
          setTimeoutSeconds(org.sensorOfflineTimeoutSeconds);
        }

        const rec = calList.find(c => c.binId.includes('recycle') || c.binId === 'BIN-REC-002');
        if (rec) {
          setRecycleEmpty(rec.emptyDistanceCm);
          setRecycleFull(rec.fullDistanceCm);
        }
      }

      if (portsRes.ok) {
        const pData = await portsRes.json();
        setHardwareInfo(pData);
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Error loading calibration data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let isMounted = true;
    const run = async () => {
      try {
        const [calRes, portsRes] = await Promise.all([
          fetch('/api/calibration'),
          fetch('/api/hardware/ports'),
        ]);

        if (!isMounted) return;

        if (calRes.ok) {
          const calData = await calRes.json();
          const calList: BinCalibrationConfig[] = calData.calibrations || [];
          const org = calList.find(c => c.binId.includes('organic') || c.binId === 'BIN-ORG-001');
          if (org) {
            setOrganicEmpty(org.emptyDistanceCm);
            setOrganicFull(org.fullDistanceCm);
            setThresholdPercentage(org.fullThresholdPercentage);
            setTimeoutSeconds(org.sensorOfflineTimeoutSeconds);
          }
          const rec = calList.find(c => c.binId.includes('recycle') || c.binId === 'BIN-REC-002');
          if (rec) {
            setRecycleEmpty(rec.emptyDistanceCm);
            setRecycleFull(rec.fullDistanceCm);
          }
        }

        if (portsRes.ok) {
          const pData = await portsRes.json();
          if (isMounted) setHardwareInfo(pData);
        }
      } catch (err) {
        if (isMounted) setErrorMessage(err instanceof Error ? err.message : 'Error loading diagnostics');
      } finally {
        if (isMounted) setLoading(false);
      }
    };
    run();

    return () => {
      isMounted = false;
    };
  }, []);

  const handleSaveCalibration = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaveSuccess(false);
    setErrorMessage(null);

    // Client-side sanity validation
    if (organicEmpty <= organicFull) {
      setErrorMessage(`Organic empty distance (${organicEmpty} cm) must be greater than full distance (${organicFull} cm).`);
      setSaving(false);
      return;
    }

    if (recycleEmpty <= recycleFull) {
      setErrorMessage(`Recyclable empty distance (${recycleEmpty} cm) must be greater than full distance (${recycleFull} cm).`);
      setSaving(false);
      return;
    }

    try {
      const orgRes = await fetch('/api/calibration', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bin_id: 'bin-001-organic',
          empty_distance_cm: organicEmpty,
          full_distance_cm: organicFull,
          full_threshold_percentage: thresholdPercentage,
          sensor_offline_timeout_seconds: timeoutSeconds,
        }),
      });

      const recRes = await fetch('/api/calibration', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bin_id: 'bin-002-recycle',
          empty_distance_cm: recycleEmpty,
          full_distance_cm: recycleFull,
          full_threshold_percentage: thresholdPercentage,
          sensor_offline_timeout_seconds: timeoutSeconds,
        }),
      });

      if (!orgRes.ok || !recRes.ok) {
        const errJson = await (orgRes.ok ? recRes : orgRes).json();
        throw new Error(errJson.error || 'Failed to save calibration values.');
      }

      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 4000);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Error saving calibration');
    } finally {
      setSaving(false);
    }
  };

  const executeConfirmedTest = async () => {
    if (!activeModalTest) return;

    setTestExecuting(true);
    try {
      const res = await fetch('/api/hardware/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          test_type: activeModalTest.testType,
          confirmed: true,
        }),
      });

      const data = await res.json();
      setLastTestResult({
        command: data.command,
        expectedOutcome: data.expectedPhysicalOutcome,
        targetPin: data.targetPin,
        status: data.status,
        isSimulated: data.isSimulated,
        mode: data.mode,
        timestamp: data.timestamp,
        rawResponse: data.result?.message || data.result?.command,
        error: data.error || data.result?.error,
      });

      setActiveModalTest(null);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Actuator test failed');
    } finally {
      setTestExecuting(false);
    }
  };

  const isSerial = hardwareInfo?.mode === 'serial';

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-8">
      {/* Page Header */}
      <PageHeader
        title="Hardware Calibration"
        subtitle="Configure bin depth thresholds and test connected Arduino components."
        actions={
          <button
            type="button"
            onClick={fetchData}
            disabled={loading}
            className="px-3.5 py-2 rounded-lg border border-[#E4E7EC] bg-white hover:bg-[#F1F4EF] text-[#1F2933] text-xs font-semibold flex items-center gap-1.5 shadow-2xs transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#7A8594] ${loading ? 'animate-spin' : ''}`} />
            <span>Sync Hardware</span>
          </button>
        }
      />

      {/* SECTION 1: CONNECTION STATUS BANNER */}
      <div className="p-4 rounded-xl border border-[#E4E7EC] bg-white shadow-2xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#F1F4EF] text-[#3F6B4F] flex items-center justify-center border border-[#E4E7EC]">
            <Cpu className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-[#1F2933]">
                {isSerial ? 'Serial Hardware Mode' : 'Mock Hardware Mode'}
              </span>
              <span
                className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider border ${
                  isSerial
                    ? 'bg-[#EAF5EC] text-[#4C8B5C] border-[#CDE0D0]'
                    : 'bg-[#EAF2F5] text-[#527A8A] border-[#D0E0E8]'
                }`}
              >
                {isSerial ? 'Serial (Real COM)' : 'Simulation Mode'}
              </span>
            </div>
            <p className="text-xs text-[#667085] mt-0.5">
              Connection: <strong className="text-[#1F2933] capitalize">{hardwareInfo?.connectionState || 'Connected'}</strong> &bull; Baud Rate: {hardwareInfo?.baudRate || 9600} 8N1
            </p>
          </div>
        </div>

        <div className="text-xs bg-[#F7F8F6] px-3 py-2 rounded-lg border border-[#E4E7EC]">
          <span className="text-[#98A2B3] block text-[10px] font-medium uppercase tracking-wider">Device Port</span>
          <span className="font-mono text-[#1F2933] font-semibold">
            {hardwareInfo?.ports?.[0]?.path || 'COM3'} ({hardwareInfo?.ports?.[0]?.friendlyName || 'Arduino Uno'})
          </span>
        </div>
      </div>

      {/* Notifications */}
      {errorMessage && (
        <div className="p-3.5 rounded-xl bg-[#FDECEC] border border-[#F9CDCD] text-[#C94B4B] text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
          <button type="button" onClick={() => setErrorMessage(null)} className="p-1 hover:bg-[#F9CDCD] rounded">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {saveSuccess && (
        <div className="p-3.5 rounded-xl bg-[#EAF5EC] border border-[#CDE0D0] text-[#4C8B5C] text-xs flex items-center gap-2">
          <CheckCircle className="w-4 h-4 shrink-0" />
          <span>Calibration values validated and saved successfully.</span>
        </div>
      )}

      {/* SECTION 2 & 3: SENSOR CALIBRATION + DIAGNOSTIC CONTROLS */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* SECTION 2: SENSOR CALIBRATION CARDS */}
        <div className="bg-white rounded-xl border border-[#E4E7EC] p-5 shadow-2xs">
          <div className="flex items-center gap-2 pb-3.5 border-b border-[#E4E7EC] mb-4">
            <Sliders className="w-4 h-4 text-[#3F6B4F]" />
            <h2 className="text-base font-semibold text-[#1F2933]">
              Sensor Calibration
            </h2>
          </div>

          <form onSubmit={handleSaveCalibration} className="space-y-4">
            {/* Organic Bin Calibration Card */}
            <div className="p-4 rounded-xl bg-[#F7F8F6] border border-[#E4E7EC] space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#3F6B4F] flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#3F6B4F]" />
                  Organic Bin (D8 TRIG / D9 ECHO)
                </span>
                <span className="text-[11px] font-mono text-[#98A2B3]">BIN-ORG-001</span>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block font-medium text-[#1F2933] mb-1">
                    Empty Distance (cm)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="1"
                    max="400"
                    value={organicEmpty}
                    onChange={(e) => setOrganicEmpty(parseFloat(e.target.value) || 0)}
                    className="w-full px-3 py-1.5 rounded-lg border border-[#E4E7EC] bg-white text-[#1F2933] focus:outline-hidden focus:ring-1 focus:ring-[#3F6B4F]"
                    required
                  />
                  <span className="text-[10px] text-[#98A2B3] mt-0.5 block">Sensor to bin bottom</span>
                </div>

                <div>
                  <label className="block font-medium text-[#1F2933] mb-1">
                    Full Distance (cm)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    max="400"
                    value={organicFull}
                    onChange={(e) => setOrganicFull(parseFloat(e.target.value) || 0)}
                    className="w-full px-3 py-1.5 rounded-lg border border-[#E4E7EC] bg-white text-[#1F2933] focus:outline-hidden focus:ring-1 focus:ring-[#3F6B4F]"
                    required
                  />
                  <span className="text-[10px] text-[#98A2B3] mt-0.5 block">Sensor to full line</span>
                </div>
              </div>
            </div>

            {/* Recyclable Bin Calibration Card */}
            <div className="p-4 rounded-xl bg-[#F7F8F6] border border-[#E4E7EC] space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#527A8A] flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#527A8A]" />
                  Recyclable Bin (D10 TRIG / D11 ECHO)
                </span>
                <span className="text-[11px] font-mono text-[#98A2B3]">BIN-REC-002</span>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block font-medium text-[#1F2933] mb-1">
                    Empty Distance (cm)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="1"
                    max="400"
                    value={recycleEmpty}
                    onChange={(e) => setRecycleEmpty(parseFloat(e.target.value) || 0)}
                    className="w-full px-3 py-1.5 rounded-lg border border-[#E4E7EC] bg-white text-[#1F2933] focus:outline-hidden focus:ring-1 focus:ring-[#3F6B4F]"
                    required
                  />
                  <span className="text-[10px] text-[#98A2B3] mt-0.5 block">Sensor to bin bottom</span>
                </div>

                <div>
                  <label className="block font-medium text-[#1F2933] mb-1">
                    Full Distance (cm)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    max="400"
                    value={recycleFull}
                    onChange={(e) => setRecycleFull(parseFloat(e.target.value) || 0)}
                    className="w-full px-3 py-1.5 rounded-lg border border-[#E4E7EC] bg-white text-[#1F2933] focus:outline-hidden focus:ring-1 focus:ring-[#3F6B4F]"
                    required
                  />
                  <span className="text-[10px] text-[#98A2B3] mt-0.5 block">Sensor to full line</span>
                </div>
              </div>
            </div>

            {/* Common Threshold Parameters */}
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-medium text-[#1F2933] mb-1">
                  Full Threshold (%)
                </label>
                <input
                  type="number"
                  min="1"
                  max="100"
                  value={thresholdPercentage}
                  onChange={(e) => setThresholdPercentage(parseInt(e.target.value, 10) || 80)}
                  className="w-full px-3 py-1.5 rounded-lg border border-[#E4E7EC] bg-[#F7F8F6] text-[#1F2933] focus:outline-hidden focus:ring-1 focus:ring-[#3F6B4F]"
                  required
                />
                <span className="text-[10px] text-[#98A2B3] mt-0.5 block">Full alert at &ge; 80%</span>
              </div>

              <div>
                <label className="block font-medium text-[#1F2933] mb-1">
                  Offline Timeout (s)
                </label>
                <input
                  type="number"
                  min="3"
                  max="300"
                  value={timeoutSeconds}
                  onChange={(e) => setTimeoutSeconds(parseInt(e.target.value, 10) || 15)}
                  className="w-full px-3 py-1.5 rounded-lg border border-[#E4E7EC] bg-[#F7F8F6] text-[#1F2933] focus:outline-hidden focus:ring-1 focus:ring-[#3F6B4F]"
                  required
                />
                <span className="text-[10px] text-[#98A2B3] mt-0.5 block">Timeout threshold</span>
              </div>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full py-2.5 px-4 rounded-lg bg-[#3F6B4F] hover:bg-[#31563E] text-white font-semibold text-xs flex items-center justify-center gap-2 shadow-2xs disabled:opacity-50 transition-colors mt-2"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Validating & Saving...' : 'Save Calibration Settings'}</span>
            </button>
          </form>
        </div>

        {/* SECTION 3: DIAGNOSTIC CONTROLS */}
        <div className="bg-white rounded-xl border border-[#E4E7EC] p-5 shadow-2xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3.5 border-b border-[#E4E7EC] mb-3">
              <div className="flex items-center gap-2">
                <Play className="w-4 h-4 text-[#3F6B4F]" />
                <h2 className="text-base font-semibold text-[#1F2933]">
                  Diagnostic Controls
                </h2>
              </div>
              <span className="text-[10px] font-semibold text-[#C98922] bg-[#FFF6E5] px-2 py-0.5 rounded border border-[#FDE3B5]">
                Requires Confirmation
              </span>
            </div>

            <p className="text-xs text-[#667085] mb-4">
              Diagnostic actuations verify physical wiring on the test bench.
            </p>

            {/* Diagnostic Buttons Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setActiveModalTest({
                  testType: 'TEST_SERVO_ORGANIC',
                  title: 'Test Organic Servo (SG90)',
                  pin: 'Pin D5 (Servo) & D12 (Green LED)',
                  expectedOutcome: 'Actuate Organic Lid Servo to 90°, hold 4s, return to 0°.',
                })}
                className="p-3 text-left rounded-lg border border-[#E4E7EC] hover:border-[#3F6B4F] hover:bg-[#E7F0E8]/40 transition-all text-xs"
              >
                <div className="flex items-center gap-2 font-semibold text-[#1F2933]">
                  <Play className="w-3.5 h-3.5 text-[#3F6B4F]" />
                  <span>Test Organic Servo</span>
                </div>
                <span className="text-[11px] text-[#98A2B3] block mt-0.5">Pin D5 &bull; 90° Actuation</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveModalTest({
                  testType: 'TEST_SERVO_RECYCLABLE',
                  title: 'Test Recyclable Servo (SG90)',
                  pin: 'Pin D6 (Servo) & D12 (Green LED)',
                  expectedOutcome: 'Actuate Recyclable Lid Servo to 90°, hold 4s, return to 0°.',
                })}
                className="p-3 text-left rounded-lg border border-[#E4E7EC] hover:border-[#3F6B4F] hover:bg-[#E7F0E8]/40 transition-all text-xs"
              >
                <div className="flex items-center gap-2 font-semibold text-[#1F2933]">
                  <Play className="w-3.5 h-3.5 text-[#527A8A]" />
                  <span>Test Recyclable Servo</span>
                </div>
                <span className="text-[11px] text-[#98A2B3] block mt-0.5">Pin D6 &bull; 90° Actuation</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveModalTest({
                  testType: 'TEST_GREEN_LED',
                  title: 'Test Green Status LED',
                  pin: 'Pin D12 (Digital Out)',
                  expectedOutcome: 'Illuminate Green Status LED on Pin D12 for 2s.',
                })}
                className="p-3 text-left rounded-lg border border-[#E4E7EC] hover:border-[#3F6B4F] hover:bg-[#E7F0E8]/40 transition-all text-xs"
              >
                <div className="flex items-center gap-2 font-semibold text-[#1F2933]">
                  <Lightbulb className="w-3.5 h-3.5 text-[#4C8B5C]" />
                  <span>Test Green LED</span>
                </div>
                <span className="text-[11px] text-[#98A2B3] block mt-0.5">Pin D12 &bull; Normal Indicator</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveModalTest({
                  testType: 'TEST_RED_LED',
                  title: 'Test Red Alert LED',
                  pin: 'Pin D13 (Digital Out)',
                  expectedOutcome: 'Illuminate Red Alert LED on Pin D13 for 2s.',
                })}
                className="p-3 text-left rounded-lg border border-[#E4E7EC] hover:border-[#3F6B4F] hover:bg-[#E7F0E8]/40 transition-all text-xs"
              >
                <div className="flex items-center gap-2 font-semibold text-[#1F2933]">
                  <Lightbulb className="w-3.5 h-3.5 text-[#C94B4B]" />
                  <span>Test Red Alert LED</span>
                </div>
                <span className="text-[11px] text-[#98A2B3] block mt-0.5">Pin D13 &bull; Strobe Alert</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveModalTest({
                  testType: 'TEST_BUZZER',
                  title: 'Test Active Buzzer',
                  pin: 'Pin A0 (Analog Out)',
                  expectedOutcome: 'Sound Active Buzzer on Pin A0 with 500ms chirp.',
                })}
                className="p-3 text-left rounded-lg border border-[#E4E7EC] hover:border-[#3F6B4F] hover:bg-[#E7F0E8]/40 transition-all text-xs"
              >
                <div className="flex items-center gap-2 font-semibold text-[#1F2933]">
                  <Volume2 className="w-3.5 h-3.5 text-[#C98922]" />
                  <span>Test Buzzer</span>
                </div>
                <span className="text-[11px] text-[#98A2B3] block mt-0.5">Pin A0 &bull; Audible Chirp</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveModalTest({
                  testType: 'READ_SENSORS',
                  title: 'Read Both Sensors',
                  pin: 'Pins D8/D9 & D10/D11',
                  expectedOutcome: 'Trigger Organic and Recyclable HC-SR04 distance ping.',
                })}
                className="p-3 text-left rounded-lg border border-[#E4E7EC] hover:border-[#3F6B4F] hover:bg-[#E7F0E8]/40 transition-all text-xs"
              >
                <div className="flex items-center gap-2 font-semibold text-[#1F2933]">
                  <Radio className="w-3.5 h-3.5 text-[#527A8A]" />
                  <span>Read Sensors</span>
                </div>
                <span className="text-[11px] text-[#98A2B3] block mt-0.5">Pins D8-D11 &bull; Distance Ping</span>
              </button>
            </div>
          </div>

          {/* SECTION 4: RECENT COMMAND LOG */}
          {lastTestResult && (
            <div className="mt-4 p-3.5 rounded-lg bg-[#F7F8F6] border border-[#E4E7EC] space-y-1.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-[#1F2933] flex items-center gap-1.5">
                  <CheckCircle className="w-3.5 h-3.5 text-[#4C8B5C]" />
                  <span>Command: {lastTestResult.command}</span>
                </span>
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider border ${
                    lastTestResult.isSimulated
                      ? 'bg-[#EAF2F5] text-[#527A8A] border-[#D0E0E8]'
                      : 'bg-[#EAF5EC] text-[#4C8B5C] border-[#CDE0D0]'
                  }`}
                >
                  {lastTestResult.isSimulated ? 'Simulated' : 'Acknowledged'}
                </span>
              </div>
              <p className="text-[11px] text-[#667085]">
                {lastTestResult.expectedOutcome}
              </p>
              <div className="font-mono text-[11px] text-[#3F6B4F]">
                Response: {lastTestResult.rawResponse || 'ACK Received'}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* SECTION 5: SAFETY NOTES */}
      <div className="p-4 rounded-xl border border-[#FDE3B5] bg-[#FFF6E5] text-xs text-[#8F5F11] space-y-1">
        <div className="flex items-center gap-2 font-semibold">
          <AlertTriangle className="w-4 h-4 text-[#C98922]" />
          <span>Safety &amp; Hardware Electrical Architecture Notes:</span>
        </div>
        <p className="text-[11px] leading-relaxed">
          Ensure servo external 5V supply shares ground with Arduino GND. SG90 servos require up to 500mA peak during movement; operating servos directly from Arduino 5V pin without shared ground can reset the microcontroller.
        </p>
      </div>

      {/* CONFIRMATION DIALOG MODAL */}
      {activeModalTest && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F2933]/40 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl border border-[#E4E7EC] max-w-md w-full p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#E4E7EC]">
              <div className="flex items-center gap-2 text-[#C98922] font-semibold text-sm">
                <AlertTriangle className="w-4 h-4" />
                <span>Confirm Diagnostic Action</span>
              </div>
              <button
                type="button"
                onClick={() => setActiveModalTest(null)}
                className="p-1 hover:bg-[#F1F4EF] rounded text-[#98A2B3]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs text-[#667085]">
              <h4 className="font-semibold text-[#1F2933] text-sm">
                {activeModalTest.title}
              </h4>
              <div className="p-3 rounded-lg bg-[#F7F8F6] border border-[#E4E7EC] space-y-1">
                <div><strong>Pin Mapping:</strong> {activeModalTest.pin}</div>
                <div><strong>Physical Action:</strong> {activeModalTest.expectedOutcome}</div>
                <div>
                  <strong>Execution Mode:</strong>{' '}
                  <span className={isSerial ? 'text-[#4C8B5C] font-semibold' : 'text-[#527A8A]'}>
                    {isSerial ? 'Real Hardware (Serial ACK)' : 'Simulated (Mock Telemetry)'}
                  </span>
                </div>
              </div>
              <p className="text-[11px] text-[#98A2B3]">
                Verify test-bench is clear of obstruction before confirming.
              </p>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#E4E7EC]">
              <button
                type="button"
                onClick={() => setActiveModalTest(null)}
                className="px-3.5 py-2 rounded-lg text-xs font-semibold text-[#667085] hover:bg-[#F1F4EF]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={executeConfirmedTest}
                disabled={testExecuting}
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#3F6B4F] hover:bg-[#31563E] text-white flex items-center gap-1.5 shadow-2xs disabled:opacity-50"
              >
                <Check className="w-3.5 h-3.5" />
                <span>{testExecuting ? 'Executing...' : 'Confirm & Execute'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
