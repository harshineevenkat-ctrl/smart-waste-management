'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Recycle, ArrowLeft, Mail, AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import DemoBanner from '@/components/common/DemoBanner';
import { forgotPasswordSchema } from '@/lib/validations/auth';
import { createClient, isSupabaseConfigured, isDemoMode } from '@/lib/supabase/client';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const validation = forgotPasswordSchema.safeParse({ email });
    if (!validation.success) {
      setErrorMsg(validation.error.issues[0]?.message || 'Please provide a valid email');
      return;
    }

    setIsLoading(true);

    try {
      if (isSupabaseConfigured()) {
        const supabase = createClient();
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/reset-password`,
        });

        if (error) {
          setErrorMsg(error.message);
        } else {
          setSuccessMsg(`A password reset link has been dispatched to ${email}`);
        }
      } else if (isDemoMode()) {
        // Mock simulation
        await new Promise((r) => setTimeout(r, 600));
        setSuccessMsg(`[MOCK MODE] Password recovery dispatched for ${email}. (Simulated email flow)`);
      } else {
        setErrorMsg('Supabase is not configured.');
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error requesting password reset';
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
              Recover Password
            </h1>
            <p className="text-xs text-[#667085] mt-1">
              Enter your registered email to receive a password reset link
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
              <label htmlFor="email" className="block text-xs font-medium text-[#1F2933] mb-1">
                Registered Email
              </label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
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
                  <span>Dispatching Link...</span>
                </>
              ) : (
                <>
                  <Mail className="w-4 h-4" />
                  <span>Send Reset Instructions</span>
                </>
              )}
            </button>
          </form>

          <div className="mt-6 text-center">
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#667085] hover:text-[#3F6B4F] transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Sign In</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
