'use client';

import React from 'react';
import { Cpu, Sliders, AlertTriangle } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { HARDWARE_PINS } from '@/types';

export default function CorporationSettingsPage() {
  return (
    <div className="space-y-6 max-w-4xl pb-8">
      {/* Header */}
      <PageHeader
        title="Settings &amp; Hardware Contracts"
        subtitle="Operational threshold matrices and read-only microcontroller hardware mapping."
      />

      {/* Engineering Matrix Info Callout */}
      <div className="p-4 rounded-xl bg-[#FFF6E5] border border-[#FDE3B5] text-xs text-[#8F5F11] flex items-start gap-3">
        <AlertTriangle className="w-4 h-4 text-[#C98922] shrink-0 mt-0.5" />
        <div>
          <span className="font-semibold text-[#1F2933]">
            Architectural Specification Matrix:
          </span>
          <p className="mt-0.5 leading-relaxed">
            These parameters represent baseline engineering thresholds. To update physical sensor depth thresholds or trigger diagnostic pulse sequences, visit the Calibration panel.
          </p>
        </div>
      </div>

      {/* Threshold Matrix Card */}
      <div className="bg-white rounded-xl border border-[#E4E7EC] p-5 shadow-2xs">
        <h2 className="text-base font-semibold text-[#1F2933] flex items-center gap-2 mb-4 pb-3 border-b border-[#E4E7EC]">
          <Sliders className="w-4 h-4 text-[#3F6B4F]" />
          <span>Ultrasonic Sensor Fill-Level Thresholds</span>
        </h2>

        <div className="space-y-3">
          <div className="p-3.5 rounded-xl border border-[#CDE0D0] bg-[#EAF5EC] flex items-start justify-between">
            <div>
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-[#4C8B5C]" />
                <span className="font-semibold text-xs text-[#1F2933]">
                  Normal Tier (0% &ndash; 50%)
                </span>
              </div>
              <p className="text-xs text-[#667085] mt-1">
                Bin operates normally. Green LED illuminated on Arduino pin D12. Telemetry polling stream active.
              </p>
            </div>
            <span className="text-xs font-mono font-semibold bg-white px-2 py-0.5 rounded border border-[#CDE0D0] text-[#4C8B5C]">
              0 &ndash; 50%
            </span>
          </div>

          <div className="p-3.5 rounded-xl border border-[#FDE3B5] bg-[#FFF6E5] flex items-start justify-between">
            <div>
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-[#C98922]" />
                <span className="font-semibold text-xs text-[#1F2933]">
                  Warning Tier (51% &ndash; 79%)
                </span>
              </div>
              <p className="text-xs text-[#667085] mt-1">
                Generates a MEDIUM severity alert on corporation dashboard. Signals upcoming collection route dispatch.
              </p>
            </div>
            <span className="text-xs font-mono font-semibold bg-white px-2 py-0.5 rounded border border-[#FDE3B5] text-[#C98922]">
              51 &ndash; 79%
            </span>
          </div>

          <div className="p-3.5 rounded-xl border border-[#F9CDCD] bg-[#FDECEC] flex items-start justify-between">
            <div>
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-[#C94B4B]" />
                <span className="font-semibold text-xs text-[#1F2933]">
                  Critical Full Tier (80% &ndash; 100%)
                </span>
              </div>
              <p className="text-xs text-[#667085] mt-1">
                Generates HIGH severity alert. Flashes Red LED on D13, sounds buzzer on A0, and blocks further servo lid actuation.
              </p>
            </div>
            <span className="text-xs font-mono font-semibold bg-white px-2 py-0.5 rounded border border-[#F9CDCD] text-[#C94B4B]">
              80 &ndash; 100%
            </span>
          </div>
        </div>
      </div>

      {/* Microcontroller Pinout Matrix */}
      <div className="bg-white rounded-xl border border-[#E4E7EC] p-5 shadow-2xs">
        <h2 className="text-base font-semibold text-[#1F2933] flex items-center gap-2 mb-4 pb-3 border-b border-[#E4E7EC]">
          <Cpu className="w-4 h-4 text-[#527A8A]" />
          <span>Physical Arduino Uno Hardware Pin Map (Read-Only)</span>
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="p-3 rounded-lg border border-[#E4E7EC] bg-[#F7F8F6]">
            <span className="text-[11px] font-mono text-[#98A2B3] block">SERVO ACTUATORS</span>
            <div className="font-semibold text-[#1F2933] mt-1">
              Organic: {HARDWARE_PINS.organicServo} &bull; Recyclable: {HARDWARE_PINS.recyclableServo}
            </div>
            <p className="text-[#667085] text-[11px] mt-0.5">PWM angle modulation 0&deg; closed, 90&deg; open</p>
          </div>

          <div className="p-3 rounded-lg border border-[#E4E7EC] bg-[#F7F8F6]">
            <span className="text-[11px] font-mono text-[#98A2B3] block">ULTRASONIC BIN 1 (ORGANIC)</span>
            <div className="font-semibold text-[#1F2933] mt-1">
              Trigger: {HARDWARE_PINS.organicSensorTrig} &bull; Echo: {HARDWARE_PINS.organicSensorEcho}
            </div>
            <p className="text-[#667085] text-[11px] mt-0.5">HC-SR04 sonar pulse width in cm</p>
          </div>

          <div className="p-3 rounded-lg border border-[#E4E7EC] bg-[#F7F8F6]">
            <span className="text-[11px] font-mono text-[#98A2B3] block">ULTRASONIC BIN 2 (RECYCLABLE)</span>
            <div className="font-semibold text-[#1F2933] mt-1">
              Trigger: {HARDWARE_PINS.recyclableSensorTrig} &bull; Echo: {HARDWARE_PINS.recyclableSensorEcho}
            </div>
            <p className="text-[#667085] text-[11px] mt-0.5">HC-SR04 sonar pulse width in cm</p>
          </div>

          <div className="p-3 rounded-lg border border-[#E4E7EC] bg-[#F7F8F6]">
            <span className="text-[11px] font-mono text-[#98A2B3] block">INDICATORS &amp; ALARM</span>
            <div className="font-semibold text-[#1F2933] mt-1">
              Green: {HARDWARE_PINS.greenLed} &bull; Red: {HARDWARE_PINS.redLed} &bull; Buzzer: {HARDWARE_PINS.buzzer}
            </div>
            <p className="text-[#667085] text-[11px] mt-0.5">Physical alert signals and operating status</p>
          </div>
        </div>
      </div>
    </div>
  );
}
