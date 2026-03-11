# System Audit Part 1


## FILE: src/lib/utils.ts
```ts
import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"
import { format, differenceInDays } from "date-fns"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function calculateMoodStreak(history: any[]): number {
  if (!history?.length) return 0

  const sorted = [...history].sort((a, b) => {
    const dateA = new Date(a.loggedAt || a.date || 0).getTime()
    const dateB = new Date(b.loggedAt || b.date || 0).getTime()
    return dateB - dateA
  })

  let streak = 0
  let current = new Date()
  current.setHours(0, 0, 0, 0)

  for (const entry of sorted) {
    const entryDate = new Date(entry.loggedAt || entry.date || 0)
    entryDate.setHours(0, 0, 0, 0)
    const diff = differenceInDays(current, entryDate)
    if (diff === 0) {
      if (streak === 0) streak++
      continue
    }
    if (diff === 1) {
      streak++
      current = entryDate
    } else {
      break
    }
  }

  return streak
}

export function formatRelationshipDate(dateStr: string): string {
  try {
    return `Since ${format(new Date(dateStr), 'MMMM yyyy')}`
  } catch (e) {
    return dateStr
  }
}

export const moodToText = (n: number): string => {
  const map: Record<number, string> = {
    1: 'stressed',
    2: 'sad',
    3: 'okay',
    4: 'happy',
    5: 'happy',
  }
  return map[n] ?? 'okay'
}

export const textToMood = (s: string): number => {
  const map: Record<string, number> = {
    stressed: 1,
    sad: 2,
    okay: 3,
    happy: 4,
  }
  return map[s] ?? 3
}

```


## FILE: src/services/mood.service.ts
```ts
import { supabase } from '@/lib/supabase';
import { authService } from './auth.service';

export const moodService = {
  logMood: async (moodValue: number, note?: string) => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) throw new Error('Not authenticated')

    const { data: couple } = await supabase
      .from('couples')
      .select('id')
      .or(
        `partner1_id.eq.${user.id},` +
        `partner2_id.eq.${user.id}`
      )
      .maybeSingle()

    if (!couple) throw new Error(
      'Please pair with a partner first.'
    )

    const today = new Date().toISOString().split('T')[0]

    // Map 5 UI scores to 4 DB values
    // Encode original score in note prefix so we 
    // can restore it on read
    const dbMoodMap: Record<number, string> = {
      1: 'stressed',
      2: 'sad',
      3: 'okay',
      4: 'happy',
      5: 'happy',
    }
    const dbMood = dbMoodMap[moodValue] ?? 'okay'

    // Store original score as prefix in note
    // Format: "__score:5__|User note here"
    const encodedNote = note
      ? `__score:${moodValue}__|${note}`
      : `__score:${moodValue}__`

    const { error } = await supabase
      .from('moods')
      .upsert({
        user_id: user.id,
        couple_id: couple.id,
        mood: dbMood,
        note: encodedNote,
        logged_date: today,
      }, {
        onConflict: 'user_id,logged_date',
        ignoreDuplicates: false,
      })

    if (error) {
      console.error('Mood log error:', error)
      throw new Error('Failed to save mood: ' + error.message)
    }

    // Update relationship score (non-fatal)
    try {
      const { data: recentMoods } = await supabase
        .from('moods')
        .select('note')
        .eq('couple_id', couple.id)
        .limit(10)

      const vals = (recentMoods || []).map((m: any) => {
        const match = m.note?.match(/__score:(\d+)__/)
        return match ? parseInt(match[1]) : 3
      })

      const avg = vals.length > 0
        ? vals.reduce((a: number, b: number) => a + b, 0)
        / vals.length
        : 3

      await supabase
        .from('relationship_scores')
        .upsert({
          couple_id: couple.id,
          score: Math.round((avg / 5) * 100),
          updated_at: new Date().toISOString(),
        }, { onConflict: 'couple_id' })
    } catch (e) {
      console.warn('Score update non-fatal:', e)
    }
  },

  getMoodHistory: async () => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) throw new Error('Not authenticated')

    const { data: couple } = await supabase
      .from('couples')
      .select('id')
      .or(
        `partner1_id.eq.${user.id},` +
        `partner2_id.eq.${user.id}`
      )
      .maybeSingle()

    if (!couple) return { history: [], partnerHistory: [] }

    const { data, error } = await supabase
      .from('moods')
      .select('*')
      .eq('couple_id', couple.id)
      .order('created_at', { ascending: false })
      .limit(60)

    if (error) throw error
    if (!data) return { history: [], partnerHistory: [] }

    const parseEntry = (d: any) => {
      // Extract original score from note prefix
      const scoreMatch = d.note?.match(/__score:(\d+)__/)
      const originalScore = scoreMatch
        ? parseInt(scoreMatch[1]) : null

      // Extract clean note (remove prefix)
      const cleanNote = d.note
        ? d.note.replace(/__score:\d+__\|?/, '').trim()
        : null

      // textToMood fallback if no encoded score
      const moodTextMap: Record<string, number> = {
        stressed: 1, sad: 2, okay: 3, happy: 4
      }
      const fallbackScore = moodTextMap[d.mood] ?? 3
      const finalScore = originalScore ?? fallbackScore

      return {
        id: d.id,
        userId: d.user_id,
        moodValue: finalScore,
        moodText: d.mood,
        mood: finalScore,
        date: d.created_at,
        loggedAt: d.created_at,
        note: cleanNote || null,
      }
    }

    const parsedData = data.map(parseEntry)
    const me = parsedData.filter(
      (d: any) => d.userId === user.id
    )
    const partner = parsedData.filter(
      (d: any) => d.userId !== user.id
    )

    return { history: me, partnerHistory: partner }
  },
};

```


## FILE: src/services/challenges.service.ts
```ts
import { supabase } from '@/lib/supabase';

export const challengeService = {

  getChallenges: async () => {
    const { data: { user } } =
      await supabase.auth.getUser()
    if (!user) throw new Error('Not authenticated')

    const { data: couple } = await supabase
      .from('couples')
      .select('id')
      .or(
        `partner1_id.eq.${user.id},` +
        `partner2_id.eq.${user.id}`
      )
      .maybeSingle()

    const { data: challenges } = await supabase
      .from('challenges')
      .select('*')
      .eq('active', true)

    if (!couple) {
      return (challenges || []).map((c: any) => ({
        id: c.id,
        name: c.title,
        description: c.description,
        duration: c.duration_days,
        difficulty: c.level,
        category: c.category || 'Connection',
        status: undefined,
        progress: null,
        isMyTurn: false,
      }))
    }

    const { data: progress } = await supabase
      .from('challenge_progress')
      .select('*')
      .eq('couple_id', couple.id)

    // Get couple partner info
    const { data: coupleData } = await supabase
      .from('couples')
      .select('partner1_id, partner2_id')
      .eq('id', couple.id)
      .single()

    const partnerId = coupleData?.partner1_id === user.id
      ? coupleData?.partner2_id
      : coupleData?.partner1_id

    return (challenges || []).map((c: any) => {
      const prog = progress?.find(
        (p: any) => p.challenge_id === c.id
      )

      // Determine if current user has approved today's day
      const isPartner1 = coupleData?.partner1_id === user.id
      const iApproved = prog
        ? Boolean(isPartner1
          ? prog.user_approved
          : prog.partner_approved)
        : false
      const partnerApproved = prog
        ? Boolean(isPartner1
          ? prog.partner_approved
          : prog.user_approved)
        : false

      return {
        id: c.id,
        name: c.title,
        description: c.description,
        duration: c.duration_days,
        difficulty: c.level,
        category: c.category || 'Connection',
        status: prog?.completed
          ? 'completed'
          : prog
            ? 'active'
            : undefined,
        progress: prog || null,
        iApproved,
        partnerApproved,
        partnerId,
        coupleId: couple.id,
        isPartner1,
      }
    })
  },

  startChallenge: async (challengeId: string) => {
    const { data: { user } } =
      await supabase.auth.getUser()
    if (!user) throw new Error('Not authenticated')

    const { data: couple } = await supabase
      .from('couples')
      .select('id')
      .or(
        `partner1_id.eq.${user.id},` +
        `partner2_id.eq.${user.id}`
      )
      .maybeSingle()

    if (!couple) throw new Error('Not paired')

    // Check if there's already an active challenge
    const { data: existing } = await supabase
      .from('challenge_progress')
      .select('id, completed, challenge_id')
      .eq('couple_id', couple.id)
      .eq('completed', false)
      .maybeSingle()

    if (existing && existing.challenge_id !== challengeId) {
      throw new Error(
        'Finish your current challenge before starting a new one!'
      )
    }

    if (existing && existing.challenge_id === challengeId) {
      return // Already started this one
    }

    const { error } = await supabase
      .from('challenge_progress')
      .upsert({
        challenge_id: challengeId,
        couple_id: couple.id,
        current_day: 0,
        completed: false,
        user_approved: false,
        partner_approved: false,
        day_unlocked_at: new Date().toISOString(),
        missed_days: 0,
        last_activity: new Date().toISOString(),
      }, { onConflict: 'couple_id,challenge_id' })

    if (error) throw error
  },

  approveDay: async (challengeId: string) => {
    const { data: { user } } =
      await supabase.auth.getUser()
    if (!user) throw new Error('Not authenticated')

    const { data: couple } = await supabase
      .from('couples')
      .select('id, partner1_id')
      .or(
        `partner1_id.eq.${user.id},` +
        `partner2_id.eq.${user.id}`
      )
      .maybeSingle()

    if (!couple) throw new Error('Not paired')

    const isPartner1 = couple.partner1_id === user.id
    const approvalField = isPartner1
      ? 'user_approved'
      : 'partner_approved'

    // Mark my approval
    const { data: prog, error: updateError } = await supabase
      .from('challenge_progress')
      .update({
        [approvalField]: true,
        last_activity: new Date().toISOString(),
      })
      .eq('challenge_id', challengeId)
      .eq('couple_id', couple.id)
      .select()
      .maybeSingle()

    if (updateError) {
      console.error('approveDay update error:', updateError)
      throw new Error(
        'Failed to approve: ' + updateError.message
      )
    }
    if (!prog) {
      throw new Error(
        'Challenge not found. Try refreshing the page.'
      )
    }

    // Check if BOTH approved now
    const bothApproved = Boolean(prog.user_approved)
      && Boolean(prog.partner_approved)

    if (bothApproved) {
      // Get challenge duration
      const { data: challenge } = await supabase
        .from('challenges')
        .select('duration_days')
        .eq('id', challengeId)
        .single()

      const nextDay = prog.current_day + 1
      const isComplete = nextDay >=
        (challenge?.duration_days || 999)

      await supabase
        .from('challenge_progress')
        .update({
          current_day: nextDay,
          completed: isComplete,
          user_approved: false,   // Reset for next day
          partner_approved: false,
          day_unlocked_at: new Date().toISOString(),
          last_activity: new Date().toISOString(),
        })
        .eq('challenge_id', challengeId)
        .eq('couple_id', couple.id)
    }

    return { bothApproved, progress: prog }
  },

  checkMissedDays: async (challengeId: string) => {
    const { data: { user } } =
      await supabase.auth.getUser()
    if (!user) return null

    const { data: couple } = await supabase
      .from('couples')
      .select('id')
      .or(
        `partner1_id.eq.${user.id},` +
        `partner2_id.eq.${user.id}`
      )
      .maybeSingle()

    if (!couple) return null

    const { data: prog } = await supabase
      .from('challenge_progress')
      .select('*')
      .eq('challenge_id', challengeId)
      .eq('couple_id', couple.id)
      .maybeSingle()

    if (!prog || prog.completed) return null

    // Check if more than 36 hours have passed since
    // day was unlocked (give grace period)
    const unlocked = prog.day_unlocked_at
      ? new Date(prog.day_unlocked_at)
      : new Date(prog.last_activity || Date.now())
    const now = new Date()
    const hoursElapsed =
      (now.getTime() - unlocked.getTime()) / (1000 * 60 * 60)

    // If > 36 hours and day not completed by both
    const dayMissed = hoursElapsed > 36
      && (!prog.user_approved || !prog.partner_approved)

    return { dayMissed, hoursElapsed, progress: prog }
  },

  abandonChallenge: async (challengeId: string) => {
    const { data: { user } } =
      await supabase.auth.getUser()
    if (!user) throw new Error('Not authenticated')

    const { data: couple } = await supabase
      .from('couples')
      .select('id')
      .or(
        `partner1_id.eq.${user.id},` +
        `partner2_id.eq.${user.id}`
      )
      .maybeSingle()

    if (!couple) throw new Error('Not paired')

    const { error } = await supabase
      .from('challenge_progress')
      .delete()
      .eq('challenge_id', challengeId)
      .eq('couple_id', couple.id)

    if (error) throw error
  },
}

```


## FILE: src/services/auth.service.ts
```ts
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

```


## FILE: src/services/ai.service.ts
```ts
import axios from 'axios';
import { v4 as uuidv4 } from 'uuid';
import { supabase } from '@/lib/supabase';
import { ConflictRequest, AdviceRequest, AIResponse, GenerateQuestionRequest, GeneratedQuestionResponse } from "@/types/ai.types";

const api = axios.create({ baseURL: '' });

const saveConversation = async (userMessage: string, aiResponse: string) => {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return
  
  const sessionId = uuidv4()
  await supabase.from('ai_messages').insert([
    { session_id: sessionId, sender: 'user', message: userMessage },
    { session_id: sessionId, sender: 'ai', message: aiResponse },
  ])
}

export const aiService = {
  analyzeConflict: async (data: ConflictRequest): Promise<AIResponse> => {
    const res = await api.post<AIResponse>("/api/ai/conflict", data);
    if (res.data.rootCause) {
      await saveConversation(data.situation, `Root Cause: ${res.data.rootCause}\nYour Perspective: ${res.data.yourPerspective}\nPartner's Perspective: ${res.data.partnerPerspective}`);
    }
    return res.data;
  },

  getAdvice: async (data: AdviceRequest): Promise<AIResponse> => {
    const res = await api.post<AIResponse>("/api/ai/advice", data);
    if (res.data.advice) {
      await saveConversation(`Topic: ${data.topic} - ${data.context || ""}`, res.data.advice);
    }
    return res.data;
  },

  generateQuestion: async (data: GenerateQuestionRequest): Promise<GeneratedQuestionResponse> => {
    const res = await api.post<GeneratedQuestionResponse>("/api/ai/question", data);
    if (res.data.question) {
      await saveConversation(`Generate question about ${data.theme}`, res.data.question);
    }
    return res.data;
  },

  getAIHistory: async () => {
    const { data: { user } } = await supabase.auth.getUser()
    const { data } = await supabase
      .from('ai_messages')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(50)
    return data || []
  }
};

```


## FILE: src/hooks/useMood.ts
```ts
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { moodService } from "@/services/mood.service";
import { MoodEntry } from "@/types/mood.types";
import { useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { toast } from "sonner";
import { useAuthStore } from "@/store/auth.store";

export const useMood = () => {
  const queryClient = useQueryClient();
  const coupleId = useAuthStore(state => state.coupleId);

  const moodHistoryQuery = useQuery({
    queryKey: ["mood", "history"],
    queryFn: moodService.getMoodHistory,
  });

  useEffect(() => {
    if (!coupleId) return;

    const channel = supabase
      .channel('moods-realtime')
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'moods',
        filter: `couple_id=eq.${coupleId}`,
      }, () => {
        queryClient.invalidateQueries({ queryKey: ["mood", "history"] });
        toast.info('Your partner just logged their mood');
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [coupleId, queryClient]);

  const logMoodMutation = useMutation({
    mutationFn: (data: MoodEntry) => moodService.logMood(data.moodValue ?? data.mood ?? 3, data.note),
    onMutate: async (newMood) => {
      await queryClient.cancelQueries({ queryKey: ["mood", "history"] });
      const previousMoodHistory = queryClient.getQueryData(["mood", "history"]);

      queryClient.setQueryData(["mood", "history"], (old: any) => {
        if (!old) return old;
        const optimisticEntry = {
          id: 'temp-id',
          mood: newMood.moodValue ?? newMood.mood ?? 3,
          note: newMood.note || "",
          date: newMood.date || new Date().toISOString().split('T')[0],
        };
        return {
          ...old,
          history: [optimisticEntry, ...(old.history || [])]
        };
      });
      return { previousMoodHistory };
    },
    onError: (err, newMood, context) => {
      if (context?.previousMoodHistory) {
        queryClient.setQueryData(["mood", "history"], context.previousMoodHistory);
      }
      toast.error('Failed to log mood. Try again.');
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["mood", "history"] });
    },
  });

  return {
    moodHistoryQuery,
    logMoodMutation,
  };
};

```


## FILE: src/hooks/useChallenges.ts
```ts
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { challengeService } from "@/services/challenges.service";
import { toast } from "sonner";
import { useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { useAuthStore } from "@/store/auth.store";

export const useChallenges = () => {
  const queryClient = useQueryClient();
  const coupleId = useAuthStore(state => state.coupleId);

  const challengesQuery = useQuery({
    queryKey: ["challenges"],
    queryFn: challengeService.getChallenges,
    refetchInterval: 30000, // poll every 30s as backup
  });

  // Realtime subscription
  useEffect(() => {
    if (!coupleId) return;

    const channel = supabase
      .channel('challenges-realtime')
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'challenge_progress',
        filter: `couple_id=eq.${coupleId}`,
      }, (payload) => {
        queryClient.invalidateQueries({
          queryKey: ["challenges"]
        });
        // Notify if partner approved
        const newData = payload.new as any
        const oldData = payload.old as any
        if (newData && oldData) {
          const partnerJustApproved =
            (newData.user_approved && !oldData.user_approved)
            || (newData.partner_approved
              && !oldData.partner_approved)
          if (partnerJustApproved &&
            newData.current_day === oldData.current_day) {
            toast.info(
              'Your partner approved today\'s challenge! ✅'
            )
          }
          if (newData.current_day > oldData.current_day) {
            toast.success(
              `Day ${newData.current_day} complete! Both approved 🎉`
            )
          }
        }
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [coupleId, queryClient]);

  const startChallengeMutation = useMutation({
    mutationFn: (challengeId: string) =>
      challengeService.startChallenge(challengeId),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["challenges"]
      });
      toast.success('Challenge started! 🔥 Both of you are in!')
    },
    onError: (error: Error) => {
      toast.error(error.message)
    }
  });

  const approveDayMutation = useMutation({
    mutationFn: (challengeId: string) =>
      challengeService.approveDay(challengeId),
    onSuccess: (data) => {
      queryClient.invalidateQueries({
        queryKey: ["challenges"]
      });
      if (data?.bothApproved) {
        toast.success('Both approved! Moving to next day 🎉')
      } else {
        toast.success(
          'Your approval recorded! Waiting for partner ⏳'
        )
      }
    },
    onError: (error: Error) => {
      toast.error(error.message)
    }
  });

  const abandonChallengeMutation = useMutation({
    mutationFn: (challengeId: string) =>
      challengeService.abandonChallenge(challengeId),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["challenges"]
      });
      toast.info('Challenge abandoned. Start fresh anytime.')
    },
    onError: (error: Error) => {
      toast.error(error.message)
    }
  });

  return {
    challengesQuery,
    startChallengeMutation,
    approveDayMutation,
    abandonChallengeMutation,
  };
};

```


## FILE: src/hooks/useAI.ts
```ts
import { useMutation, useQuery } from "@tanstack/react-query";
import { aiService } from "@/services/ai.service";
import { ConflictRequest, AdviceRequest, GenerateQuestionRequest } from "@/types/ai.types";

export const useAI = () => {
  const analyzeConflictMutation = useMutation({
    mutationFn: (data: ConflictRequest) => aiService.analyzeConflict(data),
  });

  const getAdviceMutation = useMutation({
    mutationFn: (data: AdviceRequest) => aiService.getAdvice(data),
  });

  const generateQuestionMutation = useMutation({
    mutationFn: (data: GenerateQuestionRequest) => aiService.generateQuestion(data),
  });

  const aiHistoryQuery = useQuery({
    queryKey: ['ai-history'],
    queryFn: aiService.getAIHistory,
  });

  return {
    aiHistoryQuery,
    analyzeConflictMutation,
    getAdviceMutation,
    generateQuestionMutation,
  };
};

```


## FILE: src/hooks/useAuth.ts
```ts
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
    useUpdateProfile: () => updateProfileMutation,
  };
};

export const useGenerateInvite = () => {
  return useMutation({
    mutationFn: pairingService.generateInvite,
    onError: (error: Error) => {
      toast.error(error.message)
    }
  })
}

export const useAcceptInvite = () => {
  const { initialize } = useAuthStore()
  const router = useRouter()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (code: string) =>
      pairingService.acceptInvite(code),
    onSuccess: async (profile) => {
      // Re-initialize store with new coupleId
      await initialize()
      queryClient.invalidateQueries({ queryKey: ["auth", "me"] })
      toast.success('Connected! 💕')
      // Small delay for confetti to show
      setTimeout(() => router.push('/dashboard'), 2000)
    },
    onError: (error: Error) => {
      toast.error(error.message)
    }
  })
}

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


## FILE: src/store/auth.store.ts
```ts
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

```


## FILE: src/app/(app)/layout.tsx
```tsx
"use client";

import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { useAuthStore } from "@/store/auth.store";
import { Sidebar } from "@/components/layout/Sidebar";
import { TopNav } from "@/components/layout/TopNav";
import { MobileNav } from "@/components/layout/MobileNav";
import { Heart } from "lucide-react";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { isAuthenticated, initialize, isLoading, coupleId } = useAuthStore();
  const [isMounted, setIsMounted] = useState(false);

  // /pair is accessible without a coupleId (it's how you GET a coupleId)
  const isPairPage = pathname === "/pair";

  useEffect(() => {
    setIsMounted(true);
    initialize();
  }, [initialize]);

  useEffect(() => {
    if (!isMounted || isLoading) return;

    // Auth Guard
    if (!isAuthenticated) {
      router.replace("/login");
    } else if (!coupleId && !isPairPage) {
      // Only redirect to /pair if NOT already on /pair
      router.replace("/pair");
    }
  }, [isAuthenticated, coupleId, router, isMounted, isLoading, isPairPage]);

  // Show loading spinner ONLY while initializing auth, or if not authenticated and not on /pair
  const shouldShowSpinner = !isMounted || isLoading || (!isAuthenticated) || (!coupleId && !isPairPage);

  if (shouldShowSpinner) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-6">
          <div className="relative">
            <div className="h-16 w-16 bg-primary/10 rounded-2xl flex items-center justify-center animate-pulse">
              <Heart className="h-8 w-8 text-primary fill-primary/20" />
            </div>
            <div className="absolute -inset-2 rounded-3xl border-2 border-primary/20 animate-ping" />
          </div>
          <div className="flex flex-col items-center gap-2">
            <p className="font-serif text-xl font-bold text-foreground">Couple</p>
            <p className="text-sm text-muted-foreground animate-pulse">Loading your space...</p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      {/* Desktop Sidebar */}
      <Sidebar />

      {/* Mobile Top Navigation */}
      <TopNav />

      {/* Main Content Area */}
      <main className="flex-1 md:pl-64 pt-14 md:pt-0 pb-16 md:pb-0 relative min-h-screen overflow-x-hidden">
        {/* Subtle mesh background */}
        <div className="absolute inset-0 z-0 bg-gradient-to-br from-rose-50/50 to-purple-50/50 dark:from-background dark:to-background pointer-events-none" />

        {/* Content Container */}
        <div className="relative z-10 w-full max-w-5xl mx-auto p-4 md:p-8 min-h-full flex flex-col">
          {children}
        </div>
      </main>

      {/* Mobile Bottom Navigation */}
      <MobileNav />
    </div>
  );
}

```


## FILE: src/app/(app)/dashboard/page.tsx
```tsx
"use client";

import { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Heart, ArrowRight, Activity, Smile as SmileIcon, Trophy, MessageCircle, BrainCircuit } from "lucide-react";
import { useAuthStore } from "@/store/auth.store";
import { useAuth, useRelationshipScore } from "@/hooks/useAuth";
import { useDailyQuestion } from "@/hooks/useDailyQuestion";
import { useMood } from "@/hooks/useMood";
import { useChallenges } from "@/hooks/useChallenges";
import { AnimatedPage } from "@/components/shared/AnimatedPage";
import { calculateMoodStreak } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Button, buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PageSkeleton } from "@/components/shared/PageSkeleton";

export default function DashboardPage() {
  const { user, coupleId } = useAuthStore();
  const partnerName = user?.partner?.name ?? "Your partner";

  const { dailyQuestionQuery } = useDailyQuestion();
  const { moodHistoryQuery, logMoodMutation } = useMood();
  const { challengesQuery, approveDayMutation } = useChallenges();
  const { data: scoreData } = useRelationshipScore();

  const [localMood, setLocalMood] = useState<number | null>(null);

  const DASHBOARD_EMOJIS = [
    { mood: 1, emoji: "😰", label: "Stressed" },
    { mood: 2, emoji: "😢", label: "Sad" },
    { mood: 3, emoji: "😐", label: "Okay" },
    { mood: 4, emoji: "😊", label: "Happy" },
    { mood: 5, emoji: "🥰", label: "Loved" },
  ];

  // Loading States
  if (dailyQuestionQuery.isLoading || moodHistoryQuery.isLoading || challengesQuery.isLoading) {
    return <PageSkeleton />;
  }

  // Derived states
  const question = dailyQuestionQuery.data?.question;
  const myAnswer = dailyQuestionQuery.data?.answers.find(a => a.userId === user?.id);
  const partnerAnswer = dailyQuestionQuery.data?.answers.find(a => a.userId !== user?.id);

  const todayStr = new Date().toISOString().split('T')[0];
  const myMoodToday = moodHistoryQuery.data?.history?.find(m => (m.loggedAt || m.date || "").startsWith(todayStr)) || null;
  const partnerMoodToday = moodHistoryQuery.data?.partnerHistory?.find(m => (m.loggedAt || m.date || "").startsWith(todayStr)) || null;

  const streak = calculateMoodStreak(moodHistoryQuery.data?.history || []);

  const challengesList = (challengesQuery.data as any[]) || [];
  const activeChallenge = challengesList.find(c => c.status === "active");

  const handleQuickMood = (item: { mood: number, emoji: string }) => {
    setLocalMood(item.mood);
    logMoodMutation.mutate({ moodValue: item.mood, moodText: "", date: todayStr });
  };

  const handleDashboardCompleteDay = () => {
    if (!activeChallenge) return
    approveDayMutation.mutate(activeChallenge.id)
  }

  return (
    <AnimatedPage className="space-y-8">
      {/* Welcome Header */}
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-border/40">
        <div>
          <h1 className="text-3xl md:text-4xl font-serif font-bold text-foreground mb-2">
            {new Date().getHours() < 12 ? 'Good morning' : new Date().getHours() < 18 ? 'Good afternoon' : 'Good evening'}, {user?.name?.split(" ")[0] || "there"} 💕
          </h1>
          <p className="text-muted-foreground flex items-center gap-2">
            <span className={partnerAnswer ? "flex h-2 w-2 rounded-full bg-green-500" : "flex h-2 w-2 rounded-full bg-muted"} />
            {partnerAnswer ? `${partnerName} answered today ✓` : `Waiting for ${partnerName}'s answer`}
          </p>
        </div>
        {streak > 0 && (
          <div className="flex items-center gap-3 bg-gradient-to-r from-orange-500/10 to-rose-500/10 px-4 py-3 rounded-2xl border border-orange-500/20 shadow-sm">
            <div className="bg-orange-500/20 p-2 rounded-full">
              <Activity className="h-5 w-5 text-orange-600 dark:text-orange-400" />
            </div>
            <div>
              <p className="text-sm font-bold text-orange-700 dark:text-orange-400 leading-none">{streak} Day Streak</p>
              <p className="text-[10px] text-muted-foreground mt-1 uppercase tracking-wider font-semibold">Keep it up!</p>
            </div>
          </div>
        )}
      </header>

      {/* Main Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

        {/* Card 1: Today's Question */}
        <Card className="md:col-span-2 overflow-hidden border-0 shadow-lg bg-card/50 backdrop-blur-xl ring-1 ring-primary/20 relative group">
          <div className="absolute top-0 left-0 w-1 h-full bg-primary" />
          {!myAnswer && (
            <div className="absolute inset-0 bg-primary/5 animate-pulse pointer-events-none" />
          )}
          <CardHeader className="pb-2">
            <div className="flex justify-between items-start">
              <Badge variant="secondary" className="bg-primary/10 text-primary hover:bg-primary/20">
                Daily Question
              </Badge>
              {myAnswer && partnerAnswer && (
                <Badge className="bg-green-500/10 text-green-600 hover:bg-green-500/20 border-0">
                  Both Answered
                </Badge>
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <h2 className="text-2xl md:text-3xl font-serif leading-tight">
              {question?.question
                ? (question.question.length > 80 ? `${question.question.substring(0, 80)}...` : question.question)
                : "No active question for today."}
            </h2>
            <p className="text-muted-foreground text-sm font-medium">
              {!myAnswer
                ? `Answer to unlock ${partnerName}'s response.`
                : !partnerAnswer
                  ? `Waiting for ${partnerName} to answer...`
                  : "Tap to view both of your answers."}
            </p>
          </CardContent>
          <CardFooter>
            <Link
              href="/questions"
              className={buttonVariants({ variant: "default", className: "rounded-full shadow-md w-full sm:w-auto" })}
            >
              {!myAnswer ? "Answer Now" : "Go to Question"}
              <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </CardFooter>
        </Card>

        {/* Card 2: Mood Tracking */}
        <Card className="border-border/40 shadow-sm bg-card/60 backdrop-blur-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <SmileIcon className="h-5 w-5 text-accent" />
              Mood Check-in
            </CardTitle>
            <CardDescription>How are you feeling today?</CardDescription>
          </CardHeader>
          <CardContent>
            {myMoodToday || localMood ? (
              <div className="flex items-center justify-between p-4 bg-muted/30 rounded-2xl border border-border/50">
                <div className="flex flex-col items-center gap-2">
                  <span className="text-3xl">{DASHBOARD_EMOJIS.find(e => e.mood === (myMoodToday?.mood || localMood))?.emoji || "😊"}</span>
                  <span className="text-xs font-semibold text-muted-foreground">You</span>
                </div>
                <div className="flex-1 px-4 flex items-center justify-center">
                  <div className="w-full h-px bg-border/60 relative">
                    <Heart className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-4 w-4 text-border fill-background" />
                  </div>
                </div>
                <div className="flex flex-col items-center gap-2">
                  <span className="text-3xl opacity-50 blur-[2px] cursor-help" title="Waiting for partner">😶</span>
                  <span className="text-xs font-semibold text-muted-foreground">{partnerName}</span>
                </div>
              </div>
            ) : coupleId ? (
              <div className="flex justify-between items-center bg-muted/20 p-2 rounded-full border border-border/50">
                {DASHBOARD_EMOJIS.map((item) => (
                  <button
                    key={item.mood}
                    onClick={() => handleQuickMood(item)}
                    className="h-12 w-12 text-2xl hover:scale-125 hover:bg-background rounded-full transition-all flex items-center justify-center disabled:opacity-50"
                    disabled={logMoodMutation.isPending}
                  >
                    {item.emoji}
                  </button>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground text-center py-4">
                Pair with a partner to log moods together
              </p>
            )}
          </CardContent>
          <CardFooter>
            <Link
              href="/mood"
              className={buttonVariants({ variant: "ghost", size: "sm", className: "w-full text-muted-foreground" })}
            >
              View History
            </Link>
          </CardFooter>
        </Card>

        {/* Card 3: Active Challenge */}
        <Card className="border-border/40 shadow-sm bg-card/60 backdrop-blur-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Trophy className="h-5 w-5 text-orange-500" />
              Active Challenge
            </CardTitle>
            <div className="flex items-center justify-between text-xs text-muted-foreground mt-1">
              <span>{activeChallenge?.name || "No active challenge"}</span>
              <span className="font-semibold text-foreground">
                {activeChallenge ? `Day ${(activeChallenge.progress?.current_day || 0) + 1} of ${activeChallenge.duration || 7}` : "—"}
              </span>
            </div>
            <div className="w-full h-1.5 bg-muted rounded-full mt-2 overflow-hidden">
              <div className="h-full bg-orange-500 rounded-full" style={{ width: activeChallenge ? `${((activeChallenge.progress?.current_day || 0) / (activeChallenge.duration || 7)) * 100}%` : '0%' }} />
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-sm font-medium mb-4">
              {activeChallenge?.description || "Start a new challenge to spice things up."}
            </p>
            <Button
              className="w-full bg-orange-500 hover:bg-orange-600 text-white rounded-xl shadow-md"
              onClick={handleDashboardCompleteDay}
              disabled={approveDayMutation.isPending}
            >
              Mark Completed
            </Button>
          </CardContent>
        </Card>

        {/* Card: Relationship Score */}
        <Card className="border-border/40 shadow-sm bg-gradient-to-br from-rose-50/50 to-purple-50/50 dark:from-rose-950/20 dark:to-purple-950/20">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Activity className="h-5 w-5 text-purple-500" />
              Relationship Score
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col items-center justify-center py-4">
            {scoreData ? (
              <div className="relative w-32 h-32 flex flex-col items-center justify-center">
                <svg className="absolute inset-0 w-full h-full transform -rotate-90">
                  <circle cx="64" cy="64" r="56" className="text-purple-100 dark:text-purple-900/40" strokeWidth="12" fill="none" stroke="currentColor" />
                  <circle cx="64" cy="64" r="56" className="text-purple-500 transition-all duration-1000 ease-out" strokeWidth="12" fill="none" stroke="currentColor" strokeLinecap="round" strokeDasharray="351.85" strokeDashoffset={`${351.85 - (351.85 * (scoreData.score / 100))}`} />
                </svg>
                <span className="text-4xl font-bold text-purple-700 dark:text-purple-300">{scoreData.score}</span>
              </div>
            ) : (
              <p className="text-center text-sm font-medium text-purple-800/80 dark:text-purple-300/80 max-w-[200px]">
                Complete daily activities to build your score ✨
              </p>
            )}
          </CardContent>
        </Card>

        {/* Card 4: AI Insight */}
        <Card className="border-0 shadow-sm bg-gradient-to-br from-blue-50/50 to-indigo-50/50 dark:from-blue-950/20 dark:to-indigo-950/20 md:col-span-2 ring-1 ring-blue-500/10">
          <CardContent className="p-6 flex flex-col sm:flex-row items-center sm:items-start gap-4 text-center sm:text-left">
            <div className="h-12 w-12 bg-blue-100 dark:bg-blue-900/50 rounded-2xl flex items-center justify-center shrink-0 shadow-inner">
              <BrainCircuit className="h-6 w-6 text-blue-600 dark:text-blue-400" />
            </div>
            <div className="flex-1 space-y-1">
              <h4 className="font-serif font-bold text-lg text-blue-900 dark:text-blue-100">AI Insight of the Day</h4>
              <p className="text-sm text-blue-800/80 dark:text-blue-200/80 leading-relaxed">
                Consistency builds trust. Research shows that 5 minutes of focused attention daily does more for intimacy than a week-long vacation once a year.
              </p>
            </div>
            <Link
              href="/ai"
              className={buttonVariants({ variant: "outline", className: "shrink-0 rounded-full border-blue-200 dark:border-blue-800 hover:bg-blue-100 dark:hover:bg-blue-900" })}
            >
              Ask for advice
            </Link>
          </CardContent>
        </Card>
      </div>
    </AnimatedPage>
  );
}

```
