import { NextRequest, NextResponse } from 'next/server';
import { createClient } from './supabase/server';
import { isSupabaseConfigured, isDemoMode } from './supabase/client';
import { MOCK_CORPORATION_USER, MOCK_HOUSEHOLD_USER } from './mock-data';
import { Profile, UserRole } from '@/types';

export interface AuthVerificationResult {
  authorized: boolean;
  user: Profile | null;
  errorResponse?: NextResponse;
}

/**
 * Server-side session and role validator for API routes.
 * Strictly verifies valid Supabase session and role.
 * In demo mode, validates demo session cookie/headers.
 */
export async function verifyServerAuth(
  request: NextRequest,
  requiredRole?: UserRole
): Promise<AuthVerificationResult> {
  // 1. REAL SUPABASE SESSION CHECK
  if (isSupabaseConfigured()) {
    try {
      const supabase = await createClient();
      const {
        data: { user },
        error,
      } = await supabase.auth.getUser();

      if (error || !user) {
        return {
          authorized: false,
          user: null,
          errorResponse: NextResponse.json(
            { status: 'error', error: 'Unauthorized: Valid Supabase session required' },
            { status: 401 }
          ),
        };
      }

      // Query profile role
      let role: UserRole = (user.user_metadata?.role as UserRole) || 'household';
      try {
        const db = supabase as unknown as {
          from: (table: string) => {
            select: (cols: string) => {
              eq: (col: string, val: string) => {
                single: () => Promise<{ data: { role?: UserRole } | null }>;
              };
            };
          };
        };
        const { data: profile } = await db
          .from('profiles')
          .select('*')
          .eq('id', user.id)
          .single();
        const profileData = profile as { role?: UserRole } | null;
        if (profileData?.role) {
          role = profileData.role;
        }
      } catch {
        // Fallback to user_metadata
      }

      const userProfile: Profile = {
        id: user.id,
        full_name: user.user_metadata?.full_name || user.email?.split('@')[0] || 'User',
        email: user.email || '',
        role,
        created_at: user.created_at,
        updated_at: user.created_at,
      };

      if (requiredRole && role !== requiredRole) {
        return {
          authorized: false,
          user: userProfile,
          errorResponse: NextResponse.json(
            {
              status: 'error',
              error: `Forbidden: ${requiredRole.toUpperCase()} role required on the server`,
            },
            { status: 403 }
          ),
        };
      }

      return {
        authorized: true,
        user: userProfile,
      };
    } catch {
      return {
        authorized: false,
        user: null,
        errorResponse: NextResponse.json(
          { status: 'error', error: 'Authentication verification failure' },
          { status: 401 }
        ),
      };
    }
  }

  // 2. DEMO MODE VALIDATION
  if (isDemoMode()) {
    const demoCookieRole = request.cookies.get('demo_role')?.value as UserRole | undefined;
    const headerRole = (request.headers.get('x-user-role') ||
      request.headers.get('x-demo-role')) as UserRole | undefined;
    const activeRole = demoCookieRole || headerRole;

    if (!activeRole) {
      return {
        authorized: false,
        user: null,
        errorResponse: NextResponse.json(
          { status: 'error', error: 'Unauthorized: Active session required in demo mode' },
          { status: 401 }
        ),
      };
    }

    const mockUser: Profile =
      activeRole === 'corporation' ? MOCK_CORPORATION_USER : MOCK_HOUSEHOLD_USER;

    if (requiredRole && activeRole !== requiredRole) {
      return {
        authorized: false,
        user: mockUser,
        errorResponse: NextResponse.json(
          {
            status: 'error',
            error: `Forbidden: ${requiredRole.toUpperCase()} role required on the server`,
          },
          { status: 403 }
        ),
      };
    }

    return {
      authorized: true,
      user: mockUser,
    };
  }

  return {
    authorized: false,
    user: null,
    errorResponse: NextResponse.json(
      { status: 'error', error: 'Unauthorized: No authentication provider configured' },
      { status: 401 }
    ),
  };
}
