import { createClient, isSupabaseConfigured, isDemoMode } from './supabase/client';
import { MOCK_HOUSEHOLD_USER, MOCK_CORPORATION_USER } from './mock-data';
import { Profile, UserRole } from '@/types';

export { isSupabaseConfigured, isDemoMode };

export async function getCurrentUser(): Promise<Profile | null> {
  if (typeof window === 'undefined') return null;

  // Real Supabase Auth Flow
  if (isSupabaseConfigured()) {
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) return null;

      const { data: profile } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .single();

      if (profile) return profile as Profile;

      return {
        id: user.id,
        full_name: user.user_metadata?.full_name || user.email?.split('@')[0] || 'User',
        email: user.email || '',
        role: (user.user_metadata?.role as UserRole) || 'household',
        created_at: user.created_at,
        updated_at: user.created_at,
      };
    } catch {
      return null;
    }
  }

  // Demo Mode Flow
  if (isDemoMode()) {
    const cookies = document.cookie.split('; ');
    const demoRoleCookie = cookies.find((c) => c.startsWith('demo_role='));
    if (!demoRoleCookie) return null;

    const role = demoRoleCookie.split('=')[1];
    return role === 'corporation' ? MOCK_CORPORATION_USER : MOCK_HOUSEHOLD_USER;
  }

  return null;
}

export function setDemoSession(role: UserRole) {
  // Store session in cookie with 7 days expiry
  document.cookie = `demo_role=${role}; path=/; max-age=604800; SameSite=Lax`;
}

export function clearDemoSession() {
  document.cookie = 'demo_role=; path=/; max-age=0; SameSite=Lax';
}
