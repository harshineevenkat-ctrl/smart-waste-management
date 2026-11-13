'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Recycle, Lock, Eye, EyeOff, AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import DemoBanner from '@/components/common/DemoBanner';
import { resetPasswordSchema } from '@/lib/validations/auth';
import { createClient, isSupabaseConfigured, isDemoMode } from '@/lib/supabase/client';

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const validation = resetPasswordSchema.safeParse({ password, confirmPassword });
    if (!validation.success) {
      setErrorMsg(validation.error.issues[0]?.message || 'Please verify password fields');
      return;
    }

    setIsLoading(true);

    try {
      if (isSupabaseConfigured()) {
        const supabase = createClient();
        const { error } = await supabase.auth.updateUser({ password });

        if (error) {
          setErrorMsg(error.message);
        } else {
          setSuccessMsg('Your password has been successfully updated! Redirecting to login...');
          setTimeout(() => router.push('/login'), 2000);
        }
      } else if (isDemoMode()) {
        await new Promise((r) => setTimeout(r, 600));
        setSuccessMsg('[MOCK MODE] Password successfully updated in simulation. Redirecting...');
        setTimeout(() => router.push('/login'), 1500);
      } else {
        setErrorMsg('Supabase is not configured.');
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error updating password';
      setErrorMsg(msg);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F8F6] text-[#1F2933] flex flex-col font-sans antialiased">
      <DemoBanner />

      <div className="flex-1 flex items-center justify-center p-4 sm:p-6 lg:p-8">
        <div className="w-full max-w-md bg-white rounded-2xl border border-[#E4E7EC] p-7 sm:p-8 shadow-xs">
          <div className="text-center mb-6">
            <Link href="/" className="inline-flex items-center gap-2 mb-3 group">
              <div className="w-10 h-10 rounded-xl bg-[#E7F0E8] text-[#3F6B4F] flex items-center justify-center border border-[#CDE0D0] group-hover:bg-[#3F6B4F] group-hover:text-white transition-colors">
                <Recycle className="w-5 h-5" />
              </div>
            </Link>
            <h1 className="text-2xl font-semibold text-[#1F2933] tracking-tight">
              Set New Password
            </h1>
            <p className="text-xs text-[#667085] mt-1">
              Enter your new credentials below
            </p>
          </div>

          {successMsg && (
            <div className="mb-4 p-3 rounded-xl bg-[#EAF5EC] border border-[#CDE0D0] flex items-start gap-2 text-xs text-[#3F6B4F]">
              <CheckCircle2 className="w-4 h-4 text-[#4C8B5C] shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

          {errorMsg && (
            <div className="mb-4 p-3 rounded-xl bg-[#FDECEC] border border-[#F9CDCD] flex items-start gap-2 text-xs text-[#C94B4B]">
              <AlertCircle className="w-4 h-4 text-[#C94B4B] shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="newPassword" className="block text-xs font-medium text-[#1F2933] mb-1">
                New Password
              </label>
              <div className="relative">
                <input
                  id="newPassword"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Min 6 characters"
                  required
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#E4E7EC] bg-white text-[#1F2933] text-xs pr-10 placeholder-[#98A2B3] focus:outline-hidden focus:ring-2 focus:ring-[#3F6B4F] focus:border-[#3F6B4F] transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#98A2B3] hover:text-[#1F2933] transition-colors"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="confirmNewPassword" className="block text-xs font-medium text-[#1F2933] mb-1">
                Confirm New Password
              </label>
              <input
                id="confirmNewPassword"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Repeat new password"
                required
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E4E7EC] bg-white text-[#1F2933] text-xs placeholder-[#98A2B3] focus:outline-hidden focus:ring-2 focus:ring-[#3F6B4F] focus:border-[#3F6B4F] transition-colors"
              />
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-2.5 rounded-lg bg-[#3F6B4F] hover:bg-[#31563E] disabled:opacity-60 text-white text-xs font-medium flex items-center justify-center gap-2 shadow-xs transition-colors"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Updating Password...</span>
                </>
              ) : (
                <>
                  <Lock className="w-4 h-4" />
                  <span>Update Password</span>
                </>
              )}
            </button>
          </form>

          <div className="mt-6 text-center text-xs text-[#667085]">
            <Link href="/login" className="text-[#3F6B4F] font-medium hover:underline">
              Return to Sign In
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
