import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const isSupabaseConfigured = Boolean(
    url &&
    anonKey &&
    url.startsWith('https://') &&
    url !== 'https://your-project.supabase.co' &&
    anonKey !== 'your-anon-key-here'
  );

  const pathname = request.nextUrl.pathname;

  // 1. REAL SUPABASE AUTHENTICATION PIPELINE
  if (isSupabaseConfigured) {
    const supabase = createServerClient(
      url!,
      anonKey!,
      {
        cookies: {
          getAll() {
            return request.cookies.getAll();
          },
          setAll(cookiesToSet) {
            cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
            supabaseResponse = NextResponse.next({
              request,
            });
            cookiesToSet.forEach(({ name, value, options }) =>
              supabaseResponse.cookies.set(name, value, options)
            );
          },
        },
      }
    );

    const {
      data: { user },
    } = await supabase.auth.getUser();

    const isHouseholdRoute = pathname.startsWith('/household');
    const isCorporationRoute = pathname.startsWith('/corporation');
    const isAuthRoute = pathname === '/login' || pathname === '/register' || pathname === '/forgot-password' || pathname === '/reset-password';

    if (!user) {
      if (isHouseholdRoute || isCorporationRoute) {
        const redirectUrl = new URL('/login', request.url);
        redirectUrl.searchParams.set('redirect', pathname);
        return NextResponse.redirect(redirectUrl);
      }
      return supabaseResponse;
    }

    // Authenticated user role check
    const role = (user.user_metadata?.role as string) || 'household';

    if (isAuthRoute) {
      const target = role === 'corporation' ? '/corporation' : '/household';
      return NextResponse.redirect(new URL(target, request.url));
    }

    if (isHouseholdRoute && role !== 'household') {
      return NextResponse.redirect(new URL('/corporation', request.url));
    }

    if (isCorporationRoute && role !== 'corporation') {
      return NextResponse.redirect(new URL('/household', request.url));
    }

    return supabaseResponse;
  }

  // 2. DEMO / SIMULATION MODE PIPELINE
  const isDemo = process.env.NEXT_PUBLIC_DEMO_MODE === 'true' || !isSupabaseConfigured;
  if (isDemo) {
    const demoRole = request.cookies.get('demo_role')?.value;
    const isHouseholdRoute = pathname.startsWith('/household');
    const isCorporationRoute = pathname.startsWith('/corporation');
    const isAuthRoute = pathname === '/login' || pathname === '/register';

    if (!demoRole) {
      if (isHouseholdRoute || isCorporationRoute) {
        const redirectUrl = new URL('/login', request.url);
        redirectUrl.searchParams.set('redirect', pathname);
        return NextResponse.redirect(redirectUrl);
      }
      return supabaseResponse;
    }

    if (isAuthRoute) {
      const target = demoRole === 'corporation' ? '/corporation' : '/household';
      return NextResponse.redirect(new URL(target, request.url));
    }

    if (isHouseholdRoute && demoRole !== 'household') {
      return NextResponse.redirect(new URL('/corporation', request.url));
    }

    if (isCorporationRoute && demoRole !== 'corporation') {
      return NextResponse.redirect(new URL('/household', request.url));
    }

    return supabaseResponse;
  }

  return supabaseResponse;
}
