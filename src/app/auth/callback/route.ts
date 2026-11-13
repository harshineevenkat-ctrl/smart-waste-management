import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const next = searchParams.get('next') || '/household';

  if (code) {
    const supabase = await createClient();
    const { error, data } = await supabase.auth.exchangeCodeForSession(code);
    if (!error && data.user) {
      const role = data.user.user_metadata?.role || 'household';
      const target = next === '/household' && role === 'corporation' ? '/corporation' : next;
      return NextResponse.redirect(`${origin}${target}`);
    }
  }

  // Return to login with error param if code exchange failed
  return NextResponse.redirect(`${origin}/login?error=auth_callback_failed`);
}
