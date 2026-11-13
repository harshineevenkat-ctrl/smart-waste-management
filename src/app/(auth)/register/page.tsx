'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Recycle,
  Eye,
  EyeOff,
  UserPlus,
  AlertCircle,
  Loader2,
  CheckCircle2,
  Info,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import DemoBanner from '@/components/common/DemoBanner';
import { registerSchema } from '@/lib/validations/auth';
import { createClient, isSupabaseConfigured, isDemoMode } from '@/lib/supabase/client';
import { setDemoSession } from '@/lib/auth';
import { UserRole } from '@/types';

export default function RegisterPage() {
  const router = useRouter();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<UserRole>('household');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [authError, setAuthError] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const demoActive = isDemoMode();
  const supabaseActive = isSupabaseConfigured();

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setFieldErrors({});
    setAuthError(null);

    const validation = registerSchema.safeParse({
      fullName,
      email,
      role,
      password,
      confirmPassword,
    });

    if (!validation.success) {
      const errors: Record<string, string> = {};
      validation.error.issues.forEach((err) => {
        if (err.path[0]) errors[String(err.path[0])] = err.message;
      });
      setFieldErrors(errors);
      return;
    }

    setIsLoading(true);

    try {
      if (supabaseActive) {
        const supabase = createClient();
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: {
              full_name: fullName,
              role,
            },
          },
        });

        if (error) {
          setAuthError(error.message);
          setIsLoading(false);
          return;
        }

        setIsSuccess(true);
        setTimeout(() => {
          router.push(role === 'corporation' ? '/corporation' : '/household');
          router.refresh();
        }, 1500);
      } else if (demoActive) {
        setDemoSession(role);
        setIsSuccess(true);
        setTimeout(() => {
          router.push(role === 'corporation' ? '/corporation' : '/household');
          router.refresh();
        }, 1200);
      } else {
        setAuthError('Supabase is not configured. Please check your environment variables.');
        setIsLoading(false);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Registration failed';
      setAuthError(msg);
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7FAF7] text-[#1C2B22] flex flex-col font-sans antialiased">
      <DemoBanner />

      <div className="flex-1 flex items-center justify-center p-4 sm:p-6 lg:p-8">
        <div className="w-full max-w-md bg-white rounded-3xl border border-[#DCE7DE] p-7 sm:p-9 shadow-md">
          {/* Header */}
          <div className="text-center mb-6">
            <Link href="/" className="inline-flex items-center gap-2 mb-3 group">
              <div className="w-12 h-12 rounded-2xl bg-[#E5F1E7] text-[#173D2B] flex items-center justify-center border border-[#8FC49A]/50 group-hover:bg-[#173D2B] group-hover:text-white transition-all shadow-xs">
                <Recycle className="w-6 h-6" />
              </div>
            </Link>
            <h1 className="text-2xl font-serif text-[#1C2B22] tracking-tight">
              Create an Account
            </h1>
            <p className="text-xs text-[#68766D] mt-1">
              Join the AI-Based Agentic Smart Waste Management System
            </p>
          </div>

          {/* Success Banner */}
          {isSuccess && (
            <div className="mb-4 p-3.5 rounded-xl bg-[#E5F1E7] border border-[#8FC49A]/50 flex items-center gap-2 text-xs text-[#173D2B] shadow-2xs">
              <CheckCircle2 className="w-4 h-4 text-[#2F6B4F] shrink-0" />
              <span>Registration successful! Redirecting to dashboard...</span>
            </div>
          )}

          {/* Error Banner */}
          {authError && (
            <div className="mb-4 p-3.5 rounded-xl bg-[#FDECEC] border border-[#F9CDCD] flex items-start gap-2 text-xs text-[#C94B4B] shadow-2xs">
              <AlertCircle className="w-4 h-4 text-[#C94B4B] shrink-0 mt-0.5" />
              <span>{authError}</span>
            </div>
          )}

          <form onSubmit={handleRegister} className="space-y-4">
            <div>
              <label htmlFor="fullName" className="block text-xs font-semibold text-[#1C2B22] mb-1.5">
                Full Name
              </label>
              <input
                id="fullName"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Ramesh Patel"
                required
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE7DE] bg-[#F7FAF7] text-xs text-[#1C2B22] placeholder:text-[#68766D] focus:outline-hidden focus:ring-1 focus:ring-[#2F6B4F] focus:border-[#2F6B4F] transition-all"
              />
              {fieldErrors.fullName && (
                <p className="text-[11px] text-[#C94B4B] mt-1">{fieldErrors.fullName}</p>
              )}
            </div>

            <div>
              <label htmlFor="email" className="block text-xs font-semibold text-[#1C2B22] mb-1.5">
                Email Address
              </label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="user@example.com"
                required
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE7DE] bg-[#F7FAF7] text-xs text-[#1C2B22] placeholder:text-[#68766D] focus:outline-hidden focus:ring-1 focus:ring-[#2F6B4F] focus:border-[#2F6B4F] transition-all"
              />
              {fieldErrors.email && (
                <p className="text-[11px] text-[#C94B4B] mt-1">{fieldErrors.email}</p>
              )}
            </div>

            {/* Role Selection */}
            <div>
              <span className="block text-xs font-semibold text-[#1C2B22] mb-1.5">
                Select Your Role
              </span>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setRole('household')}
                  className={`p-3.5 rounded-2xl border text-left flex items-start gap-2.5 transition-all ${
                    role === 'household'
                      ? 'border-[#2F6B4F] bg-[#E5F1E7] text-[#173D2B] shadow-2xs'
                      : 'border-[#DCE7DE] bg-[#F7FAF7] hover:border-[#8FC49A] text-[#68766D]'
                  }`}
                >
                  <UserCheck className={`w-4 h-4 mt-0.5 ${role === 'household' ? 'text-[#2F6B4F]' : 'text-[#68766D]'}`} />
                  <div>
                    <span className="font-semibold text-xs block">Household</span>
                    <span className="text-[10px] text-[#68766D] block">Resident portal</span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setRole('corporation')}
                  className={`p-3.5 rounded-2xl border text-left flex items-start gap-2.5 transition-all ${
                    role === 'corporation'
                      ? 'border-[#527A8A] bg-[#EAF2F5] text-[#1C3A4B] shadow-2xs'
                      : 'border-[#DCE7DE] bg-[#F7FAF7] hover:border-[#8FC49A] text-[#68766D]'
                  }`}
                >
                  <ShieldCheck className={`w-4 h-4 mt-0.5 ${role === 'corporation' ? 'text-[#527A8A]' : 'text-[#68766D]'}`} />
                  <div>
                    <span className="font-semibold text-xs block">Corporation</span>
                    <span className="text-[10px] text-[#68766D] block">Fleet operations</span>
                  </div>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="password" className="block text-xs font-semibold text-[#1C2B22] mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Min 6 chars"
                    required
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE7DE] bg-[#F7FAF7] text-xs text-[#1C2B22] pr-8 focus:outline-hidden focus:ring-1 focus:ring-[#2F6B4F]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#68766D]"
                  >
                    {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
                {fieldErrors.password && (
                  <p className="text-[11px] text-[#C94B4B] mt-1">{fieldErrors.password}</p>
                )}
              </div>

              <div>
                <label htmlFor="confirmPassword" className="block text-xs font-semibold text-[#1C2B22] mb-1.5">
                  Confirm Password
                </label>
                <input
                  id="confirmPassword"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repeat password"
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE7DE] bg-[#F7FAF7] text-xs text-[#1C2B22] focus:outline-hidden focus:ring-1 focus:ring-[#2F6B4F]"
                />
                {fieldErrors.confirmPassword && (
                  <p className="text-[11px] text-[#C94B4B] mt-1">{fieldErrors.confirmPassword}</p>
                )}
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading || isSuccess}
              className="w-full py-2.5 rounded-xl bg-[#2F6B4F] hover:bg-[#173D2B] disabled:opacity-60 text-white text-xs font-semibold flex items-center justify-center gap-2 shadow-xs transition-all cursor-pointer hover:scale-[1.01]"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Creating Account...</span>
                </>
              ) : (
                <>
                  <UserPlus className="w-4 h-4" />
                  <span>Register as {role === 'corporation' ? 'Corporation Officer' : 'Resident'}</span>
                </>
              )}
            </button>
          </form>

          <div className="mt-5 text-center text-xs text-[#68766D]">
            Already registered?{' '}
            <Link href="/login" className="font-semibold text-[#2F6B4F] hover:underline">
              Sign In
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
