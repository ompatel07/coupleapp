# COMPLETE CURRENT STATE REPORT

## 1. src/services/auth.service.ts
```typescript
import { supabase } from '@/lib/supabase';
import { SignupRequest, LoginRequest, User, Partner } from '@/types/auth.types';

export const authService = {

  // ─────────────────────────────────────────────────────────
  // SIGNUP
  // ─────────────────────────────────────────────────────────
  signup: async (data: SignupRequest) => {
    // Step 1: Create Supabase auth user
    const { data: authData, error: authError } = await supabase.auth.signUp({
      email: data.email,
      password: data.password,
      options: {
        data: { name: data.name },
      },
    });
    if (authError) throw authError;
    if (!authData.user) throw new Error('Signup failed — no user returned.');

    // Step 2: Auto-confirm email via server-side API route
    // (keeps SERVICE_ROLE_KEY server-side only)
    try {
      await fetch('/api/auth/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: authData.user.id }),
      });
    } catch (e) {
      console.warn('Auto-confirm call failed (non-fatal):', e);
    }

    // Step 3: Create profile row in users table
    const { error: profileError } = await supabase
      .from('users')
      .upsert(
        { id: authData.user.id, name: data.name, email: data.email },
        { onConflict: 'id' }
      );
    if (profileError) {
      console.warn('Profile create warning (non-fatal):', profileError);
    }

    // Step 4: Sign in immediately so user has an active session
    const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
      email: data.email,
      password: data.password,
    });
    if (signInError) {
      // Auth account created, but couldn't sign in (email not confirmed yet)
      throw new Error('Account created! Check your email to confirm, then log in.');
    }

    return signInData;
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
    return data;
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
```

## 2. src/services/pairing.service.ts
```typescript
import { supabase } from '@/lib/supabase';
import { authService } from './auth.service';

export const pairingService = {
  generateInvite: async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error('Not authenticated');
    
    // Generate random 8-char code
    const code = Math.random().toString(36).substring(2, 10).toUpperCase();
    
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    
    // Insert into invites table
    // EXACT COLUMN NAMES FROM SCHEMA
    const { data, error } = await supabase
      .from('invites')
      .insert({
        code,
        sender_id: user.id, 
        status: 'pending',
        expires_at: expiresAt,
      })
      .select()
      .single();
      
    if (error) throw error;
    return { code: data.code };
  },

  acceptInvite: async (code: string) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error('Not authenticated');
    
    // Find the invite
    const { data: invite, error: inviteError } = await supabase
      .from('invites')
      .select('*')
      .eq('code', code)
      .eq('status', 'pending')
      .single();
      
    if (inviteError || !invite) {
      throw new Error('Invalid or expired code');
    }
    
    if (invite.sender_id === user.id) {
      throw new Error('Cannot pair with yourself');
    }
    
    // Create couple
    const { error: coupleError } = await supabase
      .from('couples')
      .insert({
        partner1_id: invite.sender_id,
        partner2_id: user.id,
      })
      .select()
      .single();
      
    if (coupleError) throw coupleError;
    
    // Mark invite as used
    await supabase
      .from('invites')
      .update({ status: 'used' })
      .eq('id', invite.id);
    
    // Refresh user profile to get new coupleId
    const profile = await authService.getMe();
    return { ...profile, user: profile }; // Return extra 'user' wrapper if UI expects it
  },
};
```

## 3. src/store/auth.store.ts
```typescript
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
            return;
          }

          const uid = session.user.id;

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

          // Step 4: Get couple — maybeSingle: null if not paired
          const { data: couple } = await supabase
            .from('couples')
            .select('*')
            .or(`partner1_id.eq.${uid},partner2_id.eq.${uid}`)
            .maybeSingle();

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
```

## 4. src/hooks/useAuth.ts
```typescript
"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { authService } from "@/services/auth.service";
import { pairingService } from "@/services/pairing.service";
import { LoginRequest, SignupRequest } from "@/types/auth.types";
import { useAuthStore } from "@/store/auth.store";
import { toast } from "sonner";

// ─────────────────────────────────────────────────────────────
// useAuth — umbrella hook used by pair page and profile page
// ─────────────────────────────────────────────────────────────
export const useAuth = () => {
  const queryClient = useQueryClient();
  const { setUser, setCoupleId, setPartner, initialize } = useAuthStore();

  const loginMutation = useMutation({
    mutationFn: (data: LoginRequest) => authService.login(data),
    onSuccess: async () => {
      await initialize();
    },
  });

  const signupMutation = useMutation({
    mutationFn: (data: SignupRequest) => authService.signup(data),
    onSuccess: async () => {
      await initialize();
    },
  });

  const getMeQuery = useQuery({
    queryKey: ["auth", "me"],
    queryFn: authService.getMe,
    enabled: useAuthStore.getState().isAuthenticated,
  });

  const generateInviteMutation = useMutation({
    mutationFn: pairingService.generateInvite,
  });

  const acceptInviteMutation = useMutation({
    mutationFn: (code: string) => pairingService.acceptInvite(code),
    onSuccess: async (profile) => {
      setUser(profile);
      setCoupleId(profile.coupleId || null);
      if (profile.partner) setPartner(profile.partner);
      queryClient.invalidateQueries({ queryKey: ["auth", "me"] });
    },
  });

  const updateProfileMutation = useMutation({
    mutationFn: (data: { name?: string; avatar?: string; relationshipStartDate?: string }) =>
      authService.updateProfile(data),
    onSuccess: async () => {
      await initialize();
      queryClient.invalidateQueries({ queryKey: ["auth", "me"] });
      toast.success("Profile updated");
    },
  });

  return {
    loginMutation,
    signupMutation,
    getMeQuery,
    generateInviteMutation,
    acceptInviteMutation,
    useUpdateProfile: () => updateProfileMutation,
  };
};

// ─────────────────────────────────────────────────────────────
// useLogin — standalone hook used by login/page.tsx
// Handles routing after successful login.
// ─────────────────────────────────────────────────────────────
export const useLogin = () => {
  const { initialize } = useAuthStore();
  const router = useRouter();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: authService.login,
    onSuccess: async () => {
      // Initialize store — fetches full profile + couple data
      await initialize();

      // Read fresh state after initialize()
      const { coupleId } = useAuthStore.getState();
      queryClient.invalidateQueries({ queryKey: ["auth", "me"] });

      if (coupleId) {
        router.push("/dashboard");
      } else {
        router.push("/pair");
      }
    },
    onError: (error: Error) => {
      toast.error(error.message || "Login failed. Check your credentials.");
    },
  });
};

// ─────────────────────────────────────────────────────────────
// useSignup — standalone hook used by signup/page.tsx
// Handles routing after successful signup.
// ─────────────────────────────────────────────────────────────
export const useSignup = () => {
  const { initialize } = useAuthStore();
  const router = useRouter();

  return useMutation({
    mutationFn: authService.signup,
    onSuccess: async () => {
      // Initialize store so profile + couple data is loaded
      await initialize();
      // New users never have a couple immediately — send to pair
      router.push("/pair");
    },
    onError: (error: Error) => {
      toast.error(error.message || "Signup failed. Please try again.");
    },
  });
};

// ─────────────────────────────────────────────────────────────
// Settings hooks
// ─────────────────────────────────────────────────────────────
export const useSettings = () => {
  return useQuery({
    queryKey: ["settings"],
    queryFn: authService.getUserSettings,
  });
};

export const useUpdateSettings = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: authService.updateSettings,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["settings"] });
    },
  });
};

// ─────────────────────────────────────────────────────────────
// Relationship score hook
// ─────────────────────────────────────────────────────────────
export const useRelationshipScore = () => {
  return useQuery({
    queryKey: ["relationship_score"],
    queryFn: authService.getRelationshipScore,
  });
};
```

## 5. src/app/(auth)/signup/page.tsx
```tsx
"use client";

import { useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useSignup } from "@/hooks/useAuth";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, Heart } from "lucide-react";

const signupSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  email: z.string().email("Please enter a valid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  confirmPassword: z.string(),
  relationshipStartDate: z.string().optional(),
}).refine((data) => data.password === data.confirmPassword, {
  message: "Passwords do not match",
  path: ["confirmPassword"],
});

type SignupFormValues = z.infer<typeof signupSchema>;

export default function SignupPage() {
  const signupMutation = useSignup();
  const [errorInfo, setErrorInfo] = useState<string | null>(null);

  const form = useForm<SignupFormValues>({
    resolver: zodResolver(signupSchema),
    defaultValues: { name: "", email: "", password: "", confirmPassword: "", relationshipStartDate: "" },
  });

  const onSubmit = async (data: SignupFormValues) => {
    setErrorInfo(null);
    try {
      await signupMutation.mutateAsync({
        name: data.name,
        email: data.email,
        password: data.password,
        relationshipStartDate: data.relationshipStartDate || undefined,
      });
      // Routing to /pair handled by useSignup onSuccess
    } catch (err: any) {
      const message = err?.message || "Failed to create account. Please try again.";
      setErrorInfo(message);
    }
  };

  return (
    <div className="w-full animate-in fade-in zoom-in-95 duration-500 py-8">
      <div className="flex justify-center mb-6">
        <div className="h-12 w-12 bg-primary rounded-2xl flex items-center justify-center shadow-lg shadow-primary/20">
          <Heart className="text-white h-6 w-6" />
        </div>
      </div>

      <Card className="border-0 shadow-xl bg-white/80 dark:bg-card/80 backdrop-blur-xl">
        <CardHeader className="space-y-1 text-center pb-6">
          <CardTitle className="text-3xl font-serif text-foreground">Begin your journey</CardTitle>
          <CardDescription className="text-muted-foreground text-sm">
            Create an account to connect with your partner
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">Your Name</Label>
              <Input
                id="name"
                placeholder="Your Name"
                {...form.register("name")}
                className="bg-background/50"
              />
              {form.formState.errors.name && (
                <p className="text-xs text-destructive">{form.formState.errors.name.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="you@example.com"
                {...form.register("email")}
                className="bg-background/50"
              />
              {form.formState.errors.email && (
                <p className="text-xs text-destructive">{form.formState.errors.email.message}</p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  {...form.register("password")}
                  className="bg-background/50"
                />
                {form.formState.errors.password && (
                  <p className="text-xs text-destructive">{form.formState.errors.password.message}</p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="confirmPassword">Confirm</Label>
                <Input
                  id="confirmPassword"
                  type="password"
                  {...form.register("confirmPassword")}
                  className="bg-background/50"
                />
                {form.formState.errors.confirmPassword && (
                  <p className="text-xs text-destructive">{form.formState.errors.confirmPassword.message}</p>
                )}
              </div>
            </div>

            <div className="space-y-2 pt-2">
              <Label htmlFor="relationshipStartDate" className="text-muted-foreground text-xs font-normal uppercase tracking-wider">
                Relationship Start Date (Optional)
              </Label>
              <Input
                id="relationshipStartDate"
                type="date"
                {...form.register("relationshipStartDate")}
                className="bg-background/50 text-foreground cursor-pointer"
              />
            </div>

            {errorInfo && (
              <div className="p-3 rounded-lg bg-destructive/10 text-destructive text-sm border border-destructive/20 text-center">
                {errorInfo}
              </div>
            )}

            <Button
              type="submit"
              className="w-full h-11 text-base shadow-md transition-all hover:shadow-lg mt-4"
              disabled={signupMutation.isPending}
            >
              {signupMutation.isPending ? <Loader2 className="animate-spin h-5 w-5" /> : "Create Account"}
            </Button>
          </form>
        </CardContent>
        <CardFooter className="justify-center border-t border-border/40 pt-6">
          <p className="text-sm text-muted-foreground">
            Already have an account?{" "}
            <Link href="/login" className="text-primary font-semibold hover:underline transition-all">
              Sign in
            </Link>
          </p>
        </CardFooter>
      </Card>
    </div>
  );
}
```

## 6. src/app/(app)/pair/page.tsx
```tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import { motion } from "framer-motion";
import { Copy, CheckCircle2, QrCode, HeartHandshake, Link as LinkIcon, Sparkles } from "lucide-react";
import { toast } from "sonner";

import { useAuthStore } from "@/store/auth.store";
import { useAuth } from "@/hooks/useAuth";
import { AnimatedPage } from "@/components/shared/AnimatedPage";
import { ConfettiCelebration } from "@/components/shared/ConfettiCelebration";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function PairPage() {
  const router = useRouter();
  const { setCoupleId } = useAuthStore();
  const { generateInviteMutation, acceptInviteMutation } = useAuth();

  const [inviteCode, setInviteCode] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [partnerCodeInput, setPartnerCodeInput] = useState("");
  const [showConfetti, setShowConfetti] = useState(false);

  // Generate a code
  const handleGenerate = async () => {
    try {
      const res = await generateInviteMutation.mutateAsync();
      setInviteCode(res.code);
      toast.success("Invite code generated!");
    } catch {
      toast.error("Failed to generate code.");
    }
  };

  // Copy code
  const copyToClipboard = () => {
    if (!inviteCode) return;
    navigator.clipboard.writeText(inviteCode);
    setCopied(true);
    toast.success("Code copied to clipboard!");
    setTimeout(() => setCopied(false), 2000);
  };

  // Submit partner's code
  const handleConnect = async () => {
    if (partnerCodeInput.length < 5) return;
    try {
      const res = await acceptInviteMutation.mutateAsync(partnerCodeInput.toUpperCase());
      setCoupleId(res.user.coupleId || null);
      setShowConfetti(true);
      toast.success("You're connected! 💕");
      
      // Delay redirect to see confetti
      setTimeout(() => {
        router.push("/dashboard");
      }, 2500);

    } catch (err: any) {
      toast.error(err.response?.data?.message || "Invalid or expired code.");
    }
  };

  return (
    <AnimatedPage className="min-h-[80vh] flex flex-col justify-center max-w-5xl mx-auto py-8">
      <ConfettiCelebration trigger={showConfetti} />
      
      <div className="text-center mb-12 space-y-4">
        <div className="inline-flex items-center justify-center p-3 bg-rose-100 dark:bg-rose-900/30 rounded-full mb-2">
          <HeartHandshake className="w-8 h-8 text-rose-500" />
        </div>
        <h1 className="text-4xl md:text-5xl font-serif font-bold text-foreground">Connect with your partner</h1>
        <p className="text-muted-foreground text-lg max-w-xl mx-auto">
          Share your unique code or enter the one they gave you to link your accounts together.
        </p>
      </div>

      <div className="grid md:grid-cols-2 gap-8 lg:gap-12 relative">
        <div className="hidden md:flex absolute left-1/2 top-[10%] bottom-[10%] w-px bg-border/60 -translate-x-1/2 flex-col items-center justify-center">
          <div className="bg-background border border-border/60 rounded-full px-3 py-1 text-xs font-medium text-muted-foreground">OR</div>
        </div>

        {/* LEFT: Generate Code */}
        <Card className="border-border/40 shadow-xl bg-card/60 backdrop-blur-sm relative overflow-hidden group">
          <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-rose-400 to-orange-400" />
          <CardHeader>
            <CardTitle className="text-2xl font-serif flex items-center gap-2">
              <QrCode className="w-5 h-5 text-rose-500" /> Generate Your Code
            </CardTitle>
            <CardDescription>Create a secure invite link to send to your partner.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6 flex flex-col items-center justify-center min-h-[250px]">
            {!inviteCode ? (
              <Button 
                onClick={handleGenerate} 
                disabled={generateInviteMutation.isPending}
                size="lg"
                className="rounded-full px-8 shadow-md hover:scale-105 transition-transform"
              >
                {generateInviteMutation.isPending ? "Generating..." : "Generate Invite Code"}
              </Button>
            ) : (
              <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="space-y-6 flex flex-col items-center w-full">
                <div className="p-4 bg-white rounded-2xl shadow-sm border border-border/50">
                  <QRCodeSVG 
                    value={`https://couple.app/join?code=${inviteCode}`} 
                    size={160}
                    bgColor={"#ffffff"}
                    fgColor={"#000000"}
                    level={"Q"}
                  />
                </div>
                
                <div className="w-full relative">
                  <div className="font-mono text-3xl font-bold tracking-widest text-center py-4 bg-muted/40 rounded-xl border border-border/50 w-full">
                    {inviteCode}
                  </div>
                  <Button 
                    onClick={copyToClipboard}
                    variant="outline"
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full px-4 border-muted-foreground/20 hover:bg-background"
                  >
                    {copied ? <CheckCircle2 className="w-4 h-4 text-green-500 mr-2" /> : <Copy className="w-4 h-4 mr-2" />}
                    {copied ? "Copied!" : "Copy"}
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground text-center animate-pulse">
                  This code expires in 24 hours.
                </p>
              </motion.div>
            )}
          </CardContent>
        </Card>

        {/* RIGHT: Enter Code */}
        <Card className="border-border/40 shadow-xl bg-card/60 backdrop-blur-sm relative overflow-hidden">
          <div className="absolute top-0 right-0 w-full h-1 bg-gradient-to-l from-purple-400 to-indigo-400" />
          <CardHeader>
            <CardTitle className="text-2xl font-serif flex items-center gap-2">
              <LinkIcon className="w-5 h-5 text-purple-500" /> Have a code?
            </CardTitle>
            <CardDescription>Enter the code your partner shared with you.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6 flex flex-col justify-center min-h-[250px]">
            <div className="space-y-4">
              <label className="text-sm font-semibold text-muted-foreground uppercase tracking-wider pl-2">Partner Code</label>
              <Input
                placeholder="e.g. A1B2-C3D4"
                className="h-16 text-center text-2xl tracking-[0.2em] font-mono uppercase bg-background/50 border-2 focus-visible:ring-purple-500/30 rounded-2xl"
                value={partnerCodeInput}
                onChange={(e) => setPartnerCodeInput(e.target.value.toUpperCase())}
                maxLength={9}
              />
            </div>
            <Button 
              size="lg"
              disabled={partnerCodeInput.length < 5 || acceptInviteMutation.isPending}
              onClick={handleConnect}
              className="w-full rounded-full h-14 text-lg bg-purple-600 hover:bg-purple-700 text-white shadow-xl shadow-purple-500/20"
            >
              {acceptInviteMutation.isPending ? "Connecting..." : "Connect Accounts"}
            </Button>
            {acceptInviteMutation.isError && (
              <p className="text-sm text-red-500 text-center font-medium">
                Hmm, that code is invalid or expired.
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* How Pairing Works */}
      <div className="mt-20 pt-12 border-t border-border/40 max-w-3xl mx-auto text-center space-y-8">
        <h3 className="text-2xl font-serif font-medium">How Pairing Works</h3>
        <div className="grid sm:grid-cols-3 gap-6">
          <div className="flex flex-col items-center p-4">
            <div className="w-12 h-12 rounded-full bg-muted/50 flex items-center justify-center mb-4 text-foreground/70 ring-1 ring-border/50">1</div>
            <h4 className="font-semibold mb-2">Generate</h4>
            <p className="text-sm text-muted-foreground">One of you generates a secure, temporary code.</p>
          </div>
          <div className="flex flex-col items-center p-4">
             <div className="w-12 h-12 rounded-full bg-muted/50 flex items-center justify-center mb-4 text-foreground/70 ring-1 ring-border/50">2</div>
            <h4 className="font-semibold mb-2">Share</h4>
            <p className="text-sm text-muted-foreground">Send the code via text, or scan the QR screen-to-screen.</p>
          </div>
          <div className="flex flex-col items-center p-4">
             <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center mb-4 text-primary ring-1 ring-primary/20">
               <Sparkles className="w-5 h-5" />
             </div>
            <h4 className="font-semibold mb-2">Connect</h4>
            <p className="text-sm text-muted-foreground">Enter the code and start your journey together.</p>
          </div>
        </div>
      </div>

    </AnimatedPage>
  );
}
```

## 7. src/app/api/auth/confirm/route.ts
```typescript
import { supabaseAdmin } from '@/lib/supabase-admin';
import { NextRequest, NextResponse } from 'next/server';

// Server-only route — SERVICE_ROLE_KEY never sent to client
export async function POST(req: NextRequest) {
    try {
        const { userId } = await req.json();
        if (!userId) {
            return NextResponse.json({ error: 'userId required' }, { status: 400 });
        }

        const { error } = await supabaseAdmin.auth.admin.updateUserById(userId, {
            email_confirm: true,
        });

        if (error) {
            return NextResponse.json({ error: error.message }, { status: 400 });
        }

        return NextResponse.json({ success: true });
    } catch (err: any) {
        return NextResponse.json(
            { error: err?.message || 'Failed to confirm user' },
            { status: 500 }
        );
    }
}
```

## 8. src/lib/supabase.ts
```typescript
import { createClient } from '@supabase/supabase-js'

export const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)
```

## 9. src/lib/supabase-admin.ts
```typescript
import { createClient } from '@supabase/supabase-js'

// Server-side only client — uses SERVICE_ROLE_KEY.
// DO NOT import this in client components.
export const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  }
)
```

## 10. src/middleware.ts
```typescript
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// Middleware is a passthrough here — route protection is handled
// client-side by the (app)/layout.tsx AuthGuard.
// This file's primary purpose is the matcher config which
// tells Next.js which routes to process through middleware.
export function middleware(request: NextRequest) {
  return NextResponse.next();
}

// Protected app routes — no /app/ prefix (routes live at root level)
export const config = {
  matcher: [
    "/dashboard/:path*",
    "/questions/:path*",
    "/mood/:path*",
    "/challenges/:path*",
    "/ai/:path*",
    "/profile/:path*",
    "/pair/:path*",
  ],
};
```

## Invites Check Script Output
```
Invites table data: [{"id":"c52a0caa-fdf9-42fc-8e93-26ac3f05e15f","sender_id":"18068732-6c43-40c7-b602-8c6a8b69d40b","code":"D9A62D7B","status":"accepted","created_at":"2026-03-01T12:08:41.629969+00:00","expires_at":"2026-03-08T12:08:40.152+00:00"},{"id":"25f49e45-b173-493f-97f9-8dd280584e09","sender_id":"e00135db-707d-4874-abfc-2046927e8bba","code":"22092769","status":"accepted","created_at":"2026-03-01T13:40:01.855892+00:00","expires_at":"2026-03-08T13:40:00.66+00:00"},{"id":"521aaaa5-dd73-4799-bd3c-d1d2c61ad8f8","sender_id":"02c459fa-2008-4c53-8be5-18fd90b272b9","code":"B6A9B4C8","status":"accepted","created_at":"2026-03-01T13:53:21.047204+00:00","expires_at":"2026-03-08T13:53:20.348+00:00"},{"id":"42c7466c-c93b-4200-b9ed-4b5e6bee83a4","sender_id":"a43dcdcd-6117-492a-b7a6-1f29373f7f85","code":"726B6094","status":"accepted","created_at":"2026-03-01T14:15:53.29118+00:00","expires_at":"2026-03-08T14:15:51.708+00:00"},{"id":"54c91a3d-d367-48df-a020-f3338e9f3c3d","sender_id":"5125af34-983e-4187-9e68-29bc02e31de0","code":"A136F218","status":"accepted","created_at":"2026-03-01T14:30:49.327018+00:00","expires_at":"2026-03-08T14:30:47.7+00:00"}]
Invites error: null
Recent invites count: 5
Test insert result: null
Test insert error: {"code":"23502","details":"Failing row contains (ca743cb8-c2f6-4f0e-a2b7-18c8d6ee524d, 00000000-0000-0000-0000-000000000000, TEST1234, pending, 2026-03-10 07:01:32.951579+00, null).","hint":null,"message":"null value in column \"expires_at\" of relation \"invites\" violates not-null constraint"}
```
