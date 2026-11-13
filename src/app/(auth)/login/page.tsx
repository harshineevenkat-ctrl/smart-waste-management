'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Recycle,
  Eye,
  EyeOff,
  LogIn,
  AlertCircle,
  Loader2,
  Sparkles,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import DemoBanner from '@/components/common/DemoBanner';
import { loginSchema } from '@/lib/validations/auth';
import { createClient, isSupabaseConfigured, isDemoMode } from '@/lib/supabase/client';
import { setDemoSession } from '@/lib/auth';
import { UserRole } from '@/types';

export default function LoginPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectTarget = searchParams.get('redirect');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [authError, setAuthError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const demoActive = isDemoMode();
  const supabaseActive = isSupabaseConfigured();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setFieldErrors({});
    setAuthError(null);

    // Validate inputs with Zod
    const validation = loginSchema.safeParse({ email, password });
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
        const { data, error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });

        if (error) {
          setAuthError(error.message);
          setIsLoading(false);
          return;
        }

        const role = (data.user?.user_metadata?.role as UserRole) || 'household';
        const target = redirectTarget || (role === 'corporation' ? '/corporation' : '/household');
        router.push(target);
        router.refresh();
      } else if (demoActive) {
        const role: UserRole = email.toLowerCase().includes('corp') || email.toLowerCase().includes('officer')
          ? 'corporation'
          : 'household';
        setDemoSession(role);
        const target = redirectTarget || (role === 'corporation' ? '/corporation' : '/household');
        router.push(target);
        router.refresh();
      } else {
        setAuthError('Supabase is not configured. Please set NEXT_PUBLIC_SUPABASE_URL or enable NEXT_PUBLIC_DEMO_MODE=true.');
        setIsLoading(false);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'An unexpected error occurred during sign in';
      setAuthError(msg);
      setIsLoading(false);
    }
  };

  const handleQuickDemoLogin = (role: UserRole) => {
    setDemoSession(role);
    const target = role === 'corporation' ? '/corporation' : '/household';
    router.push(target);
    router.refresh();
  };

  return (
    <div className="min-h-screen bg-[#F7FAF7] text-[#1C2B22] flex flex-col font-sans antialiased">
      <DemoBanner />

      <div className="flex-1 flex items-center justify-center p-4 sm:p-6 lg:p-8">
        <div className="w-full max-w-md bg-white rounded-3xl border border-[#DCE7DE] p-7 sm:p-9 shadow-md">
          {/* Brand Header */}
          <div className="text-center mb-6">
            <Link href="/" className="inline-flex items-center gap-2 mb-3 group">
              <div className="w-12 h-12 rounded-2xl bg-[#E5F1E7] text-[#173D2B] flex items-center justify-center border border-[#8FC49A]/50 group-hover:bg-[#173D2B] group-hover:text-white transition-all shadow-xs">
                <Recycle className="w-6 h-6" />
              </div>
            </Link>
            <h1 className="text-2xl font-serif text-[#1C2B22] tracking-tight">
              Sign In
            </h1>
            <p className="text-xs text-[#68766D] mt-1">
              AI-Based Agentic Smart Waste Management System
            </p>
          </div>

          {/* Error Banner */}
          {authError && (
            <div className="mb-4 p-3.5 rounded-xl bg-[#FDECEC] border border-[#F9CDCD] flex items-start gap-2 text-xs text-[#C94B4B] shadow-2xs">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{authError}</span>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label htmlFor="email" className="block text-xs font-semibold text-[#1C2B22] mb-1.5">
                Email Address
              </label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                required
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE7DE] bg-[#F7FAF7] text-xs text-[#1C2B22] placeholder:text-[#68766D] focus:outline-hidden focus:ring-1 focus:ring-[#2F6B4F] focus:border-[#2F6B4F] transition-all"
              />
              {fieldErrors.email && (
                <p className="text-[11px] text-[#C94B4B] mt-1">{fieldErrors.email}</p>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="password" className="text-xs font-semibold text-[#1C2B22]">
                  Password
                </label>
                <Link
                  href="/forgot-password"
                  className="text-xs text-[#2F6B4F] hover:underline font-medium"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE7DE] bg-[#F7FAF7] text-xs text-[#1C2B22] placeholder:text-[#68766D] pr-10 focus:outline-hidden focus:ring-1 focus:ring-[#2F6B4F] focus:border-[#2F6B4F] transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#68766D] hover:text-[#1C2B22]"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {fieldErrors.password && (
                <p className="text-[11px] text-[#C94B4B] mt-1">{fieldErrors.password}</p>
              )}
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-2.5 rounded-xl bg-[#2F6B4F] hover:bg-[#173D2B] disabled:opacity-60 text-white text-xs font-semibold flex items-center justify-center gap-2 shadow-xs transition-all cursor-pointer hover:scale-[1.01]"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Signing in...</span>
                </>
              ) : (
                <>
                  <LogIn className="w-4 h-4" />
                  <span>Sign In</span>
                </>
              )}
            </button>
          </form>

          {/* Quick Demo Access Switcher */}
          {demoActive && (
            <div className="mt-6 pt-5 border-t border-[#DCE7DE]">
              <div className="p-3.5 rounded-2xl bg-[#F7FAF7] border border-[#DCE7DE]">
                <div className="flex items-center gap-1.5 mb-2.5 text-xs font-semibold text-[#1C2B22]">
                  <Sparkles className="w-3.5 h-3.5 text-[#2F6B4F]" />
                  <span>Demo access &mdash; simulated roles</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleQuickDemoLogin('household')}
                    className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-[#8FC49A]/50 bg-[#E5F1E7] hover:bg-[#8FC49A]/30 text-[#173D2B] text-xs font-semibold transition-all shadow-2xs"
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    <span>Resident</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleQuickDemoLogin('corporation')}
                    className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-[#BFD5DE] bg-[#EAF2F5] hover:bg-[#BFD5DE]/40 text-[#1C3A4B] text-xs font-semibold transition-all shadow-2xs"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Corporation</span>
                  </button>
                </div>
                <p className="text-[10px] text-[#68766D] text-center mt-2.5">
                  Pre-authenticates demo user role without requiring credentials.
                </p>
              </div>
            </div>
          )}

          {/* Registration Link */}
          <div className="mt-5 text-center text-xs text-[#68766D]">
            Don&apos;t have an account?{' '}
            <Link href="/register" className="font-semibold text-[#2F6B4F] hover:underline">
              Create an account
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
