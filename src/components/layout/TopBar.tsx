'use client';

import { useLiveHardware } from '@/lib/useLiveHardware';
import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  Menu,
  Bell,
  RefreshCw,
  Cpu,
  Clock,
  X,
  Volume2,
  CheckCircle,
  Sliders,
} from 'lucide-react';
import Link from 'next/link';
import { Profile } from '@/types';
import { isDemoMode } from '@/lib/supabase/client';
import { setDemoSession } from '@/lib/auth';
import { getHardwareStatus, toggleHardwareConnection, HardwareStatus, sendHardwareCommand } from '@/lib/hardware-service';
import { HardwareStatusBadge } from '@/components/common/StatusBadge';

interface TopBarProps {
  user: Profile | null;
  onOpenSidebar: () => void;
}

export function TopBar({ user, onOpenSidebar }: TopBarProps) {
  const router = useRouter();
  const [showNotificationToast, setShowNotificationToast] = useState(false);
  const [showHardwareModal, setShowHardwareModal] = useState(false);
  const [hwStatus, setHwStatus] = useState<HardwareStatus>(getHardwareStatus());
  const [currentTime, setCurrentTime] = useState<string>('');
  const [commandFeedback, setCommandFeedback] = useState<string | null>(null);

  // Clock ticker with cleanup
  useEffect(() => {
    let isMounted = true;
    const updateTime = () => {
      if (!isMounted) return;
      const now = new Date();
      setCurrentTime(
        now.toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        })
      );
    };
    updateTime();
    const interval = setInterval(updateTime, 1000 * 30);
    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, []);

  // Poll hardware status with cleanup
  useEffect(() => {
    let isMounted = true;
    const refreshHardware = () => {
      if (!isMounted) return;
      setHwStatus(getHardwareStatus());
    };
    const interval = setInterval(refreshHardware, 2000);
    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, []);

  const handleSwitchRoleInDemo = () => {
    if (!isDemoMode()) return;
    const nextRole = user?.role === 'corporation' ? 'household' : 'corporation';
    setDemoSession(nextRole);
    router.push(nextRole === 'corporation' ? '/corporation' : '/household');
    router.refresh();
  };

  const handleToggleHardware = () => {
    const next = toggleHardwareConnection();
    setHwStatus(next);
  };

  const handleManualCommand = async (cmd: 'ORGANIC' | 'RECYCLABLE' | 'MANUAL' | 'ALERT') => {
    const res = await sendHardwareCommand(cmd, {
      requireCorporationRole: true,
      user_role: user?.role,
      user_id: user?.id,
    });
    setHwStatus(getHardwareStatus());
    setCommandFeedback(res.message);
    setTimeout(() => setCommandFeedback(null), 4000);
  };

  const isConnected = hwStatus.connectionStatus === 'connected';
  const isDemo = isDemoMode();

  const initials = user?.full_name
    ? user.full_name
      .split(' ')
      .map((n) => n[0])
      .join('')
      .slice(0, 2)
      .toUpperCase()
    : 'U';

  return (
    <header className="sticky top-0 z-30 h-16 bg-white/85 backdrop-blur-md border-b border-[#DCE7DE] px-4 sm:px-6 flex items-center justify-between">
      {/* Left side: Hamburger button on mobile & Title */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onOpenSidebar}
          aria-label="Toggle navigation drawer"
          className="lg:hidden p-2 rounded-xl text-[#68766D] hover:bg-[#E5F1E7]/60 hover:text-[#173D2B] focus:outline-hidden focus:ring-2 focus:ring-[#2F6B4F]"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="hidden sm:flex items-center gap-2 text-xs text-[#68766D]">
          <span className="font-semibold text-[#173D2B]">
            {user?.role === 'corporation' ? 'Municipal Operations' : 'Household Dashboard'}
          </span>
          {currentTime && (
            <>
              <span className="text-[#DCE7DE]">&bull;</span>
              <div className="flex items-center gap-1.5 text-[#8F9E94] font-medium">
                <Clock className="w-3.5 h-3.5 text-[#2F6B4F]" />
                <span>{currentTime}</span>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Right side: Hardware Status Chip, Demo Switch, Notifications, Avatar */}
      <div className="flex items-center gap-2 sm:gap-3">
        {/* Hardware Status Chip */}
        <HardwareStatusBadge
          isConnected={isConnected}
          isMock={isDemo}
          onClick={() => setShowHardwareModal(true)}
        />

        {/* Demo role switch toggle */}
        {isDemo && (
          <button
            type="button"
            onClick={handleSwitchRoleInDemo}
            title="Switch demo role"
            className="hidden xl:inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded-full bg-[#E5F1E7] text-[#173D2B] border border-[#8FC49A]/50 hover:bg-[#8FC49A]/30 transition-all shadow-2xs"
          >
            <RefreshCw className="w-3 h-3 text-[#2F6B4F]" />
            <span>Switch to {user?.role === 'corporation' ? 'Household' : 'Corporation'}</span>
          </button>
        )}

        {/* Notifications button */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setShowNotificationToast(true);
              setTimeout(() => setShowNotificationToast(false), 3500);
            }}
            aria-label="View notifications"
            className="p-2 rounded-xl text-[#68766D] hover:bg-[#E5F1E7]/50 hover:text-[#173D2B] relative focus:outline-hidden focus:ring-2 focus:ring-[#2F6B4F] transition-colors"
          >
            <Bell className="w-4 h-4" />
            <span className="absolute top-2 right-2 w-1.5 h-1.5 rounded-full bg-[#2F6B4F]" />
          </button>

          {showNotificationToast && (
            <div className="absolute right-0 mt-2 w-80 p-4 bg-white rounded-2xl shadow-xl border border-[#DCE7DE] text-xs z-50 animate-in fade-in slide-in-from-top-2">
              <div className="flex items-start gap-2.5">
                <CheckCircle className="w-4 h-4 text-[#2F6B4F] shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-[#173D2B]">Telemetry Stream Nominal</p>
                  <p className="text-[#68766D] mt-0.5 leading-relaxed text-[11px]">
                    Heartbeat received: BIN1 (Organic) {hwStatus.sensorTelemetry.bin1DistanceCm} cm, BIN2 (Recyclable) {hwStatus.sensorTelemetry.bin2DistanceCm} cm.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* User Avatar */}
        <div className="flex items-center gap-2 pl-2 border-l border-[#DCE7DE]">
          <div className="w-8 h-8 rounded-full bg-[#E5F1E7] text-[#173D2B] flex items-center justify-center font-bold text-xs border border-[#8FC49A]/50 shadow-2xs">
            {initials}
          </div>
        </div>
      </div>

      {/* Hardware Telemetry & Diagnostics Modal */}
      {showHardwareModal && (
        <div className="fixed inset-0 z-50 bg-[#102C20]/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full border border-[#DCE7DE] p-6 shadow-2xl animate-in zoom-in-95">
            <div className="flex items-center justify-between pb-3.5 border-b border-[#DCE7DE]">
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-[#E5F1E7] text-[#2F6B4F] flex items-center justify-center">
                  <Cpu className="w-4 h-4" />
                </div>
                <h3 className="font-semibold text-sm text-[#173D2B]">
                  Hardware Interface &amp; Telemetry
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowHardwareModal(false)}
                className="p-1 rounded-lg text-[#8F9E94] hover:bg-[#F0F5F1] hover:text-[#173D2B]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-4 space-y-4 text-xs">
              {/* Connection Status Box */}
              <div className="flex items-center justify-between p-3.5 rounded-xl bg-[#F7FAF7] border border-[#DCE7DE]">
                <div>
                  <span className="font-semibold text-[#173D2B] block">
                    Connection: {isConnected ? (isDemo ? 'MOCK CONNECTED' : 'SERIAL CONNECTED') : 'OFFLINE'}
                  </span>
                  <span className="text-[11px] text-[#68766D]">
                    {isDemo ? 'Simulated UART Bus' : 'Serial USB @ 9600 Baud'} &bull; Last ping: {new Date(hwStatus.lastUpdated).toLocaleTimeString()}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleToggleHardware}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors ${isConnected
                    ? 'bg-[#FDEEEE] text-[#C34A4A] border border-[#F6C6C6] hover:bg-[#F6C6C6]'
                    : 'bg-[#E5F1E7] text-[#2F6B4F] border border-[#8FC49A] hover:bg-[#8FC49A]/30'
                    }`}
                >
                  {isConnected ? 'Simulate Disconnect' : 'Reconnect Arduino'}
                </button>
              </div>

              {/* Pin Map Summary */}
              <div>
                <span className="font-semibold text-[#173D2B] block mb-2">
                  Arduino Uno Pinout Contract:
                </span>
                <div className="grid grid-cols-2 gap-2 text-[11px] font-mono">
                  <div className="p-2.5 rounded-xl bg-[#F7FAF7] border border-[#DCE7DE] flex justify-between">
                    <span className="text-[#68766D]">D5: Servo Organic</span>
                    <span className="font-semibold text-[#2F6B4F]">{hwStatus.organicServo.toUpperCase()}</span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-[#F7FAF7] border border-[#DCE7DE] flex justify-between">
                    <span className="text-[#68766D]">D6: Servo Recycle</span>
                    <span className="font-semibold text-[#3C6E82]">{hwStatus.recyclableServo.toUpperCase()}</span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-[#F7FAF7] border border-[#DCE7DE] flex justify-between">
                    <span className="text-[#68766D]">D8/D9: Bin 1 Sensor</span>
                    <span className="font-semibold text-[#173D2B]">{hwStatus.sensorTelemetry.bin1DistanceCm} cm</span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-[#F7FAF7] border border-[#DCE7DE] flex justify-between">
                    <span className="text-[#68766D]">D10/D11: Bin 2 Sensor</span>
                    <span className="font-semibold text-[#173D2B]">{hwStatus.sensorTelemetry.bin2DistanceCm} cm</span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-[#F7FAF7] border border-[#DCE7DE] flex justify-between">
                    <span className="text-[#68766D]">D12: Green LED</span>
                    <span className={hwStatus.greenLed ? 'text-[#2F6B4F] font-semibold' : 'text-[#8F9E94]'}>
                      {hwStatus.greenLed ? 'ON' : 'OFF'}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-[#F7FAF7] border border-[#DCE7DE] flex justify-between">
                    <span className="text-[#68766D]">D13/A0: Red/Buzzer</span>
                    <span className={hwStatus.buzzer ? 'text-[#C34A4A] font-semibold' : 'text-[#8F9E94]'}>
                      {hwStatus.buzzer ? 'ACTIVE' : 'IDLE'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Raw Message Box */}
              <div className="p-3 rounded-xl bg-[#F7FAF7] border border-[#DCE7DE] font-mono text-[11px]">
                <span className="text-[#8F9E94] block text-[10px] uppercase tracking-wider mb-0.5">TELEMETRY STRING:</span>
                <span className="text-[#2F6B4F] font-semibold">{hwStatus.sensorTelemetry.rawMessage}</span>
              </div>

              {commandFeedback && (
                <div className="p-3 rounded-xl bg-[#E5F1E7] text-[#2F6B4F] border border-[#8FC49A]/50 text-xs font-semibold">
                  {commandFeedback}
                </div>
              )}

              {/* Diagnostic Test Actuations */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="font-semibold text-[#173D2B]">Actuator Controls:</span>
                  <Link
                    href="/corporation/calibration"
                    onClick={() => setShowHardwareModal(false)}
                    className="text-[11px] text-[#2F6B4F] hover:underline flex items-center gap-1 font-semibold"
                  >
                    <Sliders className="w-3 h-3" />
                    <span>Full Calibration Panel</span>
                  </Link>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <button
                    type="button"
                    disabled={!isConnected}
                    onClick={() => handleManualCommand('ORGANIC')}
                    className="p-2 rounded-xl bg-[#E5F1E7] hover:bg-[#8FC49A]/30 text-[#173D2B] font-semibold text-center border border-[#8FC49A]/40 disabled:opacity-40 transition-colors"
                  >
                    Open Organic (D5)
                  </button>
                  <button
                    type="button"
                    disabled={!isConnected}
                    onClick={() => handleManualCommand('RECYCLABLE')}
                    className="p-2 rounded-xl bg-[#E8F2F6] hover:bg-[#D0E0E8] text-[#3C6E82] font-semibold text-center border border-[#D0E0E8] disabled:opacity-40 transition-colors"
                  >
                    Open Recycle (D6)
                  </button>
                  <button
                    type="button"
                    disabled={!isConnected}
                    onClick={() => handleManualCommand('MANUAL')}
                    className="p-2 rounded-xl bg-[#FEF6E9] hover:bg-[#FDE3B5] text-[#C28424] font-semibold text-center border border-[#FDE3B5] disabled:opacity-40 transition-colors"
                  >
                    Open Both Lids
                  </button>
                  <button
                    type="button"
                    disabled={!isConnected}
                    onClick={() => handleManualCommand('ALERT')}
                    className="p-2 rounded-xl bg-[#FDEEEE] hover:bg-[#F9CDCD] text-[#C34A4A] font-semibold text-center border border-[#F9CDCD] disabled:opacity-40 flex items-center justify-center gap-1 transition-colors"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>Test Buzzer</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
