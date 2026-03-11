import { supabase } from '@/lib/supabase';
import { SignupRequest, LoginRequest, User, Partner } from '@/types/auth.types';

export const authService = {

  // ─────────────────────────────────────────────────────────
  // SIGNUP
  // ─────────────────────────────────────────────────────────
  signup: async (data: SignupRequest) => {
    // Step 1: Create Supabase auth user
    const { data: authData, error: authError } =
      await supabase.auth.signUp({
        email: data.email,
        password: data.password,
        options: {
          data: { name: data.name },
          // Do not set emailRedirectTo — 
          // reduces chance of email being sent
        },
      })

    if (authError) {
      // Handle rate limit specifically
      if (authError.message?.toLowerCase().includes('rate limit') ||
        authError.message?.toLowerCase().includes('email') ||
        authError.status === 429) {
        throw new Error(
          'Too many signups attempted. ' +
          'Please wait a few minutes and try again.'
        )
      }
      throw authError
    }

    if (!authData.user) {
      throw new Error('Signup failed. Please try again.')
    }

    // Step 2: Create profile row immediately
    // Do this BEFORE trying to sign in
    const { error: profileError } = await supabase
      .from('users')
      .upsert({
        id: authData.user.id,
        name: data.name,
        email: data.email,
      }, { onConflict: 'id' })

    if (profileError) {
      console.warn('Profile upsert warning:', profileError.message)
    }

    await supabase
      .from('settings')
      .upsert({
        user_id: authData.user.id,
        spicy_mode: false,
        notifications_enabled: true,
      }, { onConflict: 'user_id', ignoreDuplicates: true });

    // Step 3: Check if user is already confirmed
    // (happens when email confirmation is disabled in Supabase)
    if (authData.session) {
      // Already has session — email confirmation is disabled
      // Return the session directly
      return authData
    }

    // Step 4: If no session, try to sign in anyway
    // This works if Supabase project has autoconfirm ON
    const { data: signInData, error: signInError } =
      await supabase.auth.signInWithPassword({
        email: data.email,
        password: data.password,
      })

    if (signInError) {
      // User was created but needs email confirmation
      // Show helpful message instead of crashing
      throw new Error(
        'Account created! Please check your email ' +
        'to confirm your account, then sign in.'
      )
    }

    return signInData
  },

  // ─────────────────────────────────────────────────────────
  // LOGIN
  // ─────────────────────────────────────────────────────────
  login: async (data: LoginRequest) => {
    const { data: authData, error } = await supabase.auth.signInWithPassword({
      email: data.email,
      password: data.password,
    });
    if (error) throw error;
    return authData;
  },

  // ─────────────────────────────────────────────────────────
  // LOGOUT
  // ─────────────────────────────────────────────────────────
  logout: async () => {
    await supabase.auth.signOut();
  },

  // ─────────────────────────────────────────────────────────
  // GET ME — bulletproof version
  // Uses maybeSingle() everywhere so missing rows return null
  // instead of throwing PGRST116 errors.
  // ─────────────────────────────────────────────────────────
  getMe: async (): Promise<User> => {
    const { data: { user }, error } = await supabase.auth.getUser();
    if (error || !user) throw new Error('No authenticated user');

    // Profile — maybeSingle: returns null if no row, no throw
    const { data: profile } = await supabase
      .from('users')
      .select('*')
      .eq('id', user.id)
      .maybeSingle();

    // Couple — maybeSingle: null if not paired yet  
    const { data: couple } = await supabase
      .from('couples')
      .select('*')
      .or(`partner1_id.eq.${user.id},partner2_id.eq.${user.id}`)
      .maybeSingle();

    // Partner — only fetch if in a couple
    let partner: Partner | null = null;
    if (couple) {
      const partnerId =
        couple.partner1_id === user.id ? couple.partner2_id : couple.partner1_id;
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

    return {
      id: user.id,
      email: user.email ?? '',
      name: profile?.name ?? user.user_metadata?.name ?? user.email?.split('@')[0] ?? 'User',
      avatar: profile?.avatar_url ?? undefined,
      coupleId: couple?.id ?? null,
      relationshipStartDate: couple?.relationship_start_date ?? undefined,
      partner: partner ?? undefined,
    } as User;
  },

  // ─────────────────────────────────────────────────────────
  // UPDATE PROFILE
  // ─────────────────────────────────────────────────────────
  updateProfile: async (updates: Partial<User>) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error('Not authenticated');

    const dbUpdates: Record<string, unknown> = {};
    if (updates.name) dbUpdates.name = updates.name;
    if (updates.avatar !== undefined) dbUpdates.avatar_url = updates.avatar;
    if (updates.photoUrl !== undefined) dbUpdates.avatar_url = updates.photoUrl;

    const { data, error } = await supabase
      .from('users')
      .update(dbUpdates)
      .eq('id', user.id)
      .select()
      .single();
    if (error) throw error;

    const profile = await authService.getMe();
    if (updates.relationshipStartDate && profile.coupleId) {
      await supabase
        .from('couples')
        .update({ relationship_start_date: updates.relationshipStartDate })
        .eq('id', profile.coupleId);
    }

    return data;
  },

  // ─────────────────────────────────────────────────────────
  // FORGOT PASSWORD
  // ─────────────────────────────────────────────────────────
  forgotPassword: async (email: string) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (error) throw error;
  },

  // ─────────────────────────────────────────────────────────
  // UPLOAD AVATAR
  // ─────────────────────────────────────────────────────────
  uploadAvatar: async (file: File) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error('Not authenticated');

    const fileExt = file.name.split('.').pop();
    const filePath = `${user.id}/avatar.${fileExt}`;

    const { error: uploadError } = await supabase.storage
      .from('avatars')
      .upload(filePath, file, { upsert: true });
    if (uploadError) throw uploadError;

    const { data: { publicUrl } } = supabase.storage
      .from('avatars')
      .getPublicUrl(filePath);

    await authService.updateProfile({ avatar: publicUrl });
    return publicUrl;
  },

  // ─────────────────────────────────────────────────────────
  // USER SETTINGS
  // ─────────────────────────────────────────────────────────
  getUserSettings: async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return null;
    const { data } = await supabase
      .from('settings')
      .select('*')
      .eq('user_id', user.id)
      .maybeSingle();

    if (data) return data;

    // Create default settings
    const { data: created } = await supabase
      .from('settings')
      .upsert({
        user_id: user.id,
        spicy_mode: false,
        notifications_enabled: true,
      }, { onConflict: 'user_id' })
      .select()
      .maybeSingle()

    return created;
  },

  updateSettings: async (
    settings: { notifications_enabled?: boolean; spicy_mode?: boolean }
  ) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error('Not authenticated');
    const { error } = await supabase
      .from('settings')
      .upsert({ user_id: user.id, ...settings }, { onConflict: 'user_id' });
    if (error) throw error;
  },

  // ─────────────────────────────────────────────────────────
  // RELATIONSHIP SCORE
  // ─────────────────────────────────────────────────────────
  getRelationshipScore: async () => {
    const profile = await authService.getMe();
    if (!profile.coupleId) return null;
    const { data } = await supabase
      .from('relationship_scores')
      .select('*')
      .eq('couple_id', profile.coupleId)
      .order('updated_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    return data;
  },
};
