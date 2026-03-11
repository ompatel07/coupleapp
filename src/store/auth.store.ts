import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { supabase } from '@/lib/supabase';
import { authService } from '@/services/auth.service';
import { User, Partner } from '@/types/auth.types';

interface AuthState {
  user: User | null;
  coupleId: string | null;
  partner: Partner | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  setUser: (user: User | null) => void;
  setCoupleId: (id: string | null) => void;
  setPartner: (partner: Partner | null) => void;
  logout: () => Promise<void>;
  initialize: () => Promise<void>;
  setAuth: (token: string, user: User) => void; // legacy compat
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      coupleId: null,
      partner: null,
      isAuthenticated: false,
      isLoading: true,

      setUser: (user) => set({ user, isAuthenticated: !!user }),
      setCoupleId: (coupleId) => set({ coupleId }),
      setPartner: (partner) => set({ partner }),

      logout: async () => {
        try {
          await authService.logout();
        } catch (e) {
          console.error('Logout error:', e);
        }
        set({
          user: null,
          coupleId: null,
          partner: null,
          isAuthenticated: false,
        });
        if (typeof window !== 'undefined') {
          localStorage.removeItem('token');
          localStorage.removeItem('auth-store');
        }
      },

      // ───────────────────────────────────────────────────
      // INITIALIZE — bulletproof, never throws, always sets
      // isLoading: false so the UI never hangs.
      // Uses direct Supabase queries (no authService.getMe)
      // so we control every query precisely.
      // ───────────────────────────────────────────────────
      initialize: async () => {
        set({ isLoading: true });
        try {
          // Step 1: Check Supabase session
          const { data: { session }, error: sessionError } = await supabase.auth.getSession();

          if (sessionError) {
            console.error('Session error:', sessionError);
            set({ isAuthenticated: false, user: null, coupleId: null, partner: null, isLoading: false });
            return;
          }

          if (!session?.user) {
            // No session — user is not logged in, perfectly normal
            set({ isAuthenticated: false, user: null, coupleId: null, partner: null, isLoading: false });
            if (typeof window !== 'undefined') localStorage.removeItem('auth-store');
            return;
          }

          const uid = session.user.id;

          // Ensure profile exists for this user
          const { data: existingProfile } = await supabase
            .from('users')
            .select('id')
            .eq('id', uid)
            .maybeSingle()

          if (!existingProfile) {
            await supabase
              .from('users')
              .upsert({
                id: uid,
                name: session.user.user_metadata?.name
                  || session.user.email?.split('@')[0]
                  || 'User',
                email: session.user.email || '',
              }, { onConflict: 'id' })
          }

          // Step 2: Get profile from users table
          // maybeSingle() returns null if row missing — no throw
          const { data: profile } = await supabase
            .from('users')
            .select('*')
            .eq('id', uid)
            .maybeSingle();

          // Step 3: Auto-create profile if it doesn't exist yet
          let resolvedProfile = profile;
          if (!profile) {
            const fallbackName =
              session.user.user_metadata?.name ??
              session.user.email?.split('@')[0] ??
              'User';
            const { data: created } = await supabase
              .from('users')
              .upsert(
                { id: uid, name: fallbackName, email: session.user.email ?? '' },
                { onConflict: 'id' }
              )
              .select()
              .maybeSingle();
            resolvedProfile = created;
          }

          // Step 4: Try to get couple — retry once if first attempt
          // returns null (handles race condition after pairing)
          let couple = null;
          let coupleAttempts = 0;

          while (!couple && coupleAttempts < 2) {
            const { data } = await supabase
              .from('couples')
              .select('*')
              .or(`partner1_id.eq.${uid},partner2_id.eq.${uid}`)
              .maybeSingle();

            couple = data;
            coupleAttempts++;

            if (!couple && coupleAttempts < 2) {
              // Wait 500ms before retry
              await new Promise(resolve => setTimeout(resolve, 500));
            }
          }

          // Step 5: Get partner profile if coupled
          let partner: Partner | null = null;
          if (couple) {
            const partnerId =
              couple.partner1_id === uid ? couple.partner2_id : couple.partner1_id;
            const { data: partnerProfile } = await supabase
              .from('users')
              .select('id, name, email, avatar_url')
              .eq('id', partnerId)
              .maybeSingle();
            if (partnerProfile) {
              partner = {
                id: partnerProfile.id,
                name: partnerProfile.name,
                email: partnerProfile.email,
                avatar: partnerProfile.avatar_url,
              };
            }
          }

          const user: User = {
            id: uid,
            email: session.user.email ?? '',
            name:
              resolvedProfile?.name ??
              session.user.user_metadata?.name ??
              session.user.email?.split('@')[0] ??
              'User',
            avatar: resolvedProfile?.avatar_url ?? undefined,
            coupleId: couple?.id ?? null,
            relationshipStartDate: couple?.relationship_start_date ?? undefined,
            partner: partner ?? undefined,
          };

          set({
            user,
            coupleId: couple?.id ?? null,
            partner,
            isAuthenticated: true,
            isLoading: false,
          });
        } catch (error) {
          // Log full error detail so we can debug
          console.error(
            'Store init failed — full error:',
            JSON.stringify(error, null, 2),
            error
          );
          set({
            isAuthenticated: false,
            user: null,
            coupleId: null,
            partner: null,
            isLoading: false,
          });
        }
      },

      setAuth: (_, user) => set({ user, isAuthenticated: true }),
    }),
    {
      name: 'auth-store',
      partialize: (state) => ({
        user: state.user,
        partner: state.partner,
        coupleId: state.coupleId,
        isAuthenticated: state.isAuthenticated,
      }),
    }
  )
);

// ─────────────────────────────────────────────────────────────
// Global auth state listener — runs client-side only
// ─────────────────────────────────────────────────────────────
if (typeof window !== 'undefined') {
  supabase.auth.onAuthStateChange(async (event, session) => {
    if (event === 'SIGNED_OUT') {
      useAuthStore.setState({
        user: null,
        coupleId: null,
        partner: null,
        isAuthenticated: false,
      });
    } else if ((event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') && session) {
      // Re-initialize if we don't have user data yet
      if (!useAuthStore.getState().user) {
        useAuthStore.getState().initialize();
      }
    }
  });
}
