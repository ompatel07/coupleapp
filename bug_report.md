# Precise Diagnostic Report

════════════════════════════════════════════════════════
STEP 1: CHECK GEMINI API KEY IN ROUTES
════════════════════════════════════════════════════════
```text
[dotenv@17.3.1] injecting env (5) from .env.local
GEMINI_API_KEY present: true
Key starts with: AIzaSyB3
Status: 404
Response: {
  "error": {
    "code": 404,
    "message": "models/gemini-1.5-flash is not found for API version v1beta, or is not supported for generateContent. Call ListModels to see the list of available models and their supported methods.",
    "status": "NOT_FOUND"
  }
}
```

════════════════════════════════════════════════════════
STEP 2: CHECK MOOD LOGGING ERROR
════════════════════════════════════════════════════════
```json
[dotenv@17.3.1] injecting env (5) from .env.local
Couples: [{"id":"6d07471c-28e0-4909-bbbd-3a4a8de5cd96","partner1_id":"a60c5731-c808-4927-9cd1-8f55b113f4ac","partner2_id":"ddb71552-30e8-4454-a2e9-daf7f16aa23e","relationship_start_date":null,"created_at":"2026-03-10T09:04:30.953081+00:00"}]
Mood insert result: null
Mood insert error: {"code":"23514","details":"Failing row contains (68d82c10-9423-40df-9fb2-7d762018466f, a60c5731-c808-4927-9cd1-8f55b113f4ac, 6d07471c-28e0-4909-bbbd-3a4a8de5cd96, great, 2026-03-10 10:17:29.457775+00, null, 2026-03-10).","hint":null,"message":"new row for relation \"moods\" violates check constraint \"moods_mood_check\""}
Existing moods: [{"id":"b3a7822e-98fd-42f5-a4a5-dbcf2290c939","user_id":"a60c5731-c808-4927-9cd1-8f55b113f4ac","couple_id":"6d07471c-28e0-4909-bbbd-3a4a8de5cd96","mood":"okay","created_at":"2026-03-10T09:47:27.64365+00:00","note":null,"logged_date":"2026-03-10"}]
```

════════════════════════════════════════════════════════
STEP 3: PRINT THESE FILES IN FULL
════════════════════════════════════════════════════════

### src/hooks/useMood.ts
```tsx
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

### src/hooks/useAI.ts
```tsx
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

### src/services/mood.service.ts
```tsx
import { supabase } from '@/lib/supabase';
import { authService } from './auth.service';
import { moodToText, textToMood } from '@/lib/utils';

export const moodService = {
  logMood: async (moodValue: number, note?: string) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error("Not authenticated");

    const profile = await authService.getMe();
    const today = new Date().toISOString().split('T')[0];

    const { error } = await supabase
      .from('moods')
      .upsert({
        user_id: user.id,
        couple_id: profile.coupleId,
        mood: moodToText(moodValue),
        note: note || null,
        logged_date: today,
      }, {
        onConflict: 'user_id,logged_date',
        ignoreDuplicates: false
      });

    if (error) throw error;

    // Update relationship score after mood log
    try {
      const { data: couple } = await supabase
        .from('couples')
        .select('id')
        .or(`partner1_id.eq.${user.id},partner2_id.eq.${user.id}`)
        .maybeSingle()

      if (couple) {
        // Get recent moods to calculate score
        const { data: recentMoods } = await supabase
          .from('moods')
          .select('mood')
          .eq('couple_id', couple.id)
          .limit(10)

        const moodValues = (recentMoods || []).map(
          (m: any) => {
            const map: Record<string, number> = {
              struggling: 1, low: 2, okay: 3,
              good: 4, great: 5
            }
            return map[m.mood] || 3
          }
        )

        const avgMood = moodValues.length > 0
          ? moodValues.reduce((a, b) => a + b, 0) / moodValues.length
          : 3

        const score = Math.round((avgMood / 5) * 100)

        await supabase
          .from('relationship_scores')
          .upsert({
            couple_id: couple.id,
            score,
            updated_at: new Date().toISOString(),
          }, { onConflict: 'couple_id' })
      }
    } catch (e) {
      // Non-fatal — don't block mood logging
      console.warn('Score update failed:', e)
    }
  },

  getMoodHistory: async () => {
    const profile = await authService.getMe();

    const { data, error } = await supabase
      .from('moods')
      .select('*')
      .eq('couple_id', profile.coupleId)
      .order('created_at', { ascending: false })
      .limit(60);

    if (error) throw error;
    if (!data) return { history: [], partnerHistory: [] };

    const parsedData = data.map((d: any) => ({
      id: d.id,
      userId: d.user_id,
      moodValue: textToMood(d.mood),
      moodText: d.mood,
      mood: textToMood(d.mood), // Fallback for UI
      date: d.created_at,
      loggedAt: d.created_at,
      note: d.note
    }));

    const me = parsedData.filter(d => d.userId === profile.id);
    const partner = parsedData.filter(d => d.userId !== profile.id);

    return { history: me, partnerHistory: partner };
  },
};

```

### src/app/api/ai/conflict/route.ts
```tsx
import { GoogleGenerativeAI } from '@google/generative-ai';
import { NextRequest, NextResponse } from 'next/server';

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);

export async function POST(req: NextRequest) {
  try {
    const { situation } = await req.json();
    const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });

    const prompt = `You are a compassionate relationship counselor. Analyze this conflict and respond ONLY in valid JSON with these exact keys:
    {
      "rootCause": "string",
      "yourPerspective": "string", 
      "partnerPerspective": "string",
      "actionSteps": ["step1", "step2", "step3"]
    }
    
    Conflict: ${situation}`;

    const result = await model.generateContent(prompt);
    const text = result.response.text();
    const clean = text.replace(/```json/g, '').replace(/```/g, '').trim();

    let parsed;
    try {
      parsed = JSON.parse(clean);
    } catch {
      // If JSON parse fails, return structured fallback
      return NextResponse.json({
        rootCause: clean.substring(0, 200),
        yourPerspective: "Unable to parse perspective.",
        partnerPerspective: "Unable to parse perspective.",
        actionSteps: [
          "Take a breath and revisit this calmly.",
          "Listen to understand, not to respond.",
          "Schedule time to talk when both are calm."
        ]
      });
    }

    return NextResponse.json(parsed);
  } catch (error) {
    return NextResponse.json({ error: 'AI analysis failed' }, { status: 500 });
  }
}

```

### src/app/api/ai/advice/route.ts
```tsx
import { GoogleGenerativeAI } from '@google/generative-ai';
import { NextRequest, NextResponse } from 'next/server';

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);

export async function POST(req: NextRequest) {
  try {
    const { topic, context } = await req.json();
    if (!topic) {
      return NextResponse.json(
        { error: 'Topic required' },
        { status: 400 }
      );
    }
    const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });

    const prompt = `You are a warm, professional 
    relationship advisor.
    Topic: ${topic}
    ${context ? `Context: ${context}` : ''}
    
    Give practical, warm relationship advice in 
    2-3 paragraphs. Be specific and actionable.
    Do not use bullet points — write in flowing prose.`;

    const result = await model.generateContent(prompt);
    const advice = result.response.text();
    return NextResponse.json({ advice });
  } catch (err: any) {
    console.error('Advice route error:', err);
    return NextResponse.json(
      { error: err?.message || 'Failed to get advice' },
      { status: 500 }
    );
  }
}

```

### src/app/api/ai/question/route.ts
```tsx
import { GoogleGenerativeAI } from '@google/generative-ai';
import { NextRequest, NextResponse } from 'next/server';

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);

export async function POST(req: NextRequest) {
  try {
    const { theme } = await req.json();
    if (!theme) {
      return NextResponse.json(
        { error: 'Theme required' },
        { status: 400 }
      );
    }
    const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });

    const prompt = `Generate ONE deep, meaningful 
    relationship question for a couple.
    Theme: ${theme}
    
    Rules:
    - Make it open-ended and thought-provoking
    - Not too long (max 20 words)
    - Return ONLY the question, nothing else
    - No numbering, no quotes, no explanation`;

    const result = await model.generateContent(prompt);
    const question = result.response.text().trim()
      .replace(/^["']|["']$/g, ''); // strip quotes
    return NextResponse.json({ question, theme });
  } catch (err: any) {
    console.error('Question route error:', err);
    return NextResponse.json(
      { error: err?.message || 'Failed to generate' },
      { status: 500 }
    );
  }
}

```

### src/app/(app)/profile/page.tsx
```tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { format, differenceInDays } from "date-fns";
import { Camera, Unlink, LogOut, Bell, Heart, Calendar, ShieldAlert } from "lucide-react";
import { toast } from "sonner";

import { useAuthStore } from "@/store/auth.store";
import { useAuth, useSettings, useUpdateSettings } from "@/hooks/useAuth";
import { useMood } from "@/hooks/useMood";
import { useDailyQuestion } from "@/hooks/useDailyQuestion";
import { calculateMoodStreak } from "@/lib/utils";
import { AnimatedPage } from "@/components/shared/AnimatedPage";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogTrigger } from "@/components/ui/dialog";

export default function ProfilePage() {
  const router = useRouter();
  const { user, coupleId, logout, setCoupleId } = useAuthStore();
  const { useUpdateProfile } = useAuth();
  const { mutate: updateProfile, isPending } = useUpdateProfile();
  
  const { moodHistoryQuery } = useMood();
  const { dailyQuestionQuery } = useDailyQuestion();

  const { data: settings } = useSettings();
  const { mutate: updateSettings, isPending: isUpdatingSettings } = useUpdateSettings();

  const [name, setName] = useState(user?.name || "User");
  const [avatarPreview, setAvatarPreview] = useState(user?.avatar || "");
  const [isSaving, setIsSaving] = useState(false);

  // Initialize from localStorage if missing from user object
  useState(() => {
    if (typeof window !== "undefined" && !user?.avatar) {
      const saved = localStorage.getItem("user_avatar");
      if (saved && !avatarPreview) {
        setAvatarPreview(saved);
      }
    }
  });
  const [disconnectStep, setDisconnectStep] = useState(0);

  const partnerName = user?.partner?.name ?? "Your Partner";
  const partnerAvatar = user?.partner?.avatar;
  const pairedDate = user?.relationshipStartDate ? new Date(user.relationshipStartDate) : null;
  const joinedDate = user?.relationshipStartDate ? new Date(user.relationshipStartDate) : new Date();

  const handleSaveProfile = async () => {
    setIsSaving(true);
    updateProfile({ name, avatar: avatarPreview }, {
      onSettled: () => setIsSaving(false),
      onSuccess: () => {
        if (avatarPreview) {
          localStorage.setItem("user_avatar", avatarPreview);
        }
        toast.success("Profile updated successfully!");
      }
    });
  };

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        toast.error("Image file must be less than 5MB");
        return;
      }
      if (!file.type.startsWith("image/")) {
        toast.error("Please select a valid image file");
        return;
      }
      
      const reader = new FileReader();
      reader.onloadend = () => {
        setAvatarPreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleDisconnect = async () => {
    if (disconnectStep === 0) {
      setDisconnectStep(1);
    } else {
      // Simulate API disconnect
      setCoupleId(null);
      toast.info("Disconnected from partner");
      router.push("/pair");
    }
  };

  const handleSignOut = () => {
    logout();
    router.push("/login");
  };

  return (
    <AnimatedPage className="space-y-8 max-w-3xl mx-auto pb-12">
      <h1 className="text-3xl md:text-4xl font-serif font-bold text-foreground">Profile & Settings</h1>

      {/* Section 1: User Profile */}
      <Card className="border-border/40 bg-card/60 backdrop-blur-sm shadow-sm overflow-hidden">
        <div className="h-24 bg-gradient-to-r from-primary/20 via-primary/10 to-transparent w-full" />
        <CardContent className="px-6 sm:px-10 pb-10">
          <div className="flex flex-col sm:flex-row gap-6 items-start sm:items-end -mt-12 mb-8">
            <div className="relative group">
              <Avatar className="w-24 h-24 sm:w-32 sm:h-32 border-4 border-background shadow-xl hover:opacity-90 transition-opacity">
                <AvatarImage src={avatarPreview || `https://ui-avatars.com/api/?name=${name}`} />
                <AvatarFallback className="text-2xl bg-primary/10 text-primary">{name.charAt(0)}</AvatarFallback>
              </Avatar>
              <label className="absolute bottom-0 right-0 p-2 bg-primary text-white rounded-full shadow-lg hover:scale-110 transition-transform hidden group-hover:flex cursor-pointer">
                <Camera className="w-4 h-4" />
                <input type="file" accept="image/*" className="hidden" onChange={handleAvatarUpload} />
              </label>
            </div>
            <div className="flex-1 w-full space-y-1">
              <Input 
                 value={name} 
                 onChange={(e) => setName(e.target.value)}
                 className="text-2xl sm:text-3xl font-serif font-bold h-auto px-0 border-transparent focus-visible:ring-0 focus-visible:border-b-primary rounded-none bg-transparent shadow-none"
              />
              <p className="text-muted-foreground">{user?.email || "user@example.com"}</p>
            </div>
            <Button 
               onClick={handleSaveProfile} 
               disabled={isPending || (name === user?.name && avatarPreview === user?.avatar)}
               className="rounded-full shadow-sm w-full sm:w-auto"
            >
              {isPending ? "Saving..." : "Save Changes"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Section 2 & 4: Partner Info & Stats Grid */}
      <div className="grid sm:grid-cols-2 gap-6">
        {coupleId ? (
          <Card className="border-border/40 bg-card/60 backdrop-blur-sm shadow-sm">
            <CardHeader className="pb-4">
              <CardTitle className="text-lg flex items-center gap-2"><Heart className="w-4 h-4 text-rose-500" /> Relationship</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
               <div className="flex items-center gap-4 p-3 bg-muted/40 rounded-xl border border-border/50">
                  <Avatar className="w-12 h-12 border-2 border-background shadow-sm">
                    <AvatarImage src={partnerAvatar || `https://ui-avatars.com/api/?name=${partnerName}`} />
                    <AvatarFallback>{partnerName?.[0] || 'P'}</AvatarFallback>
                  </Avatar>
                  <div>
                    <p className="font-semibold text-foreground">{partnerName}</p>
                    {pairedDate && (
                      <p className="text-xs text-muted-foreground flex items-center gap-1">
                        Connected since {format(pairedDate, "MMM d, yyyy")}
                      </p>
                    )}
                  </div>
               </div>
               <div className="grid grid-cols-2 gap-2 mt-4">
                 <div className="p-4 bg-orange-50 dark:bg-orange-500/10 rounded-xl border border-orange-100 dark:border-orange-500/20 text-center">
                   <p className="text-2xl font-bold text-orange-600">
                     {moodHistoryQuery.data?.history 
                       ? calculateMoodStreak(moodHistoryQuery.data.history) 
                       : "—"}
                   </p>
                   <p className="text-xs font-semibold text-orange-800/70 dark:text-orange-300 uppercase tracking-widest mt-1">Day Streak</p>
                 </div>
                 <div className="p-4 bg-primary/5 rounded-xl border border-primary/10 text-center">
                   <p className="text-2xl font-bold text-primary">
                     {(dailyQuestionQuery.data as any)?.history?.length || "—"}
                   </p>
                   <p className="text-xs font-semibold text-primary/70 uppercase tracking-widest mt-1">Questions</p>
                 </div>
               </div>
            </CardContent>
          </Card>
        ) : (
           <Card className="border-border/40 bg-card/60 backdrop-blur-sm shadow-sm flex flex-col justify-center items-center text-center p-8 space-y-4">
             <div className="w-12 h-12 bg-muted rounded-full flex items-center justify-center">
                <Heart className="w-5 h-5 text-muted-foreground" />
             </div>
             <div>
               <p className="font-semibold">Not Paired Yet</p>
               <p className="text-sm text-muted-foreground max-w-[200px] mt-1">Link with your partner to unlock all daily features.</p>
             </div>
             <Button variant="outline" className="rounded-full mt-2" onClick={() => router.push("/pair")}>
               Pair Now
             </Button>
           </Card>
        )}

        <Card className="border-border/40 bg-card/60 backdrop-blur-sm shadow-sm">
           <CardHeader className="pb-4">
              <CardTitle className="text-lg flex items-center gap-2"><Bell className="w-4 h-4 text-primary" /> Notifications</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <p className="text-sm font-medium">Daily Reminders (App Notifications)</p>
                  <p className="text-xs text-muted-foreground">Get notified when a new question is ready.</p>
                </div>
                <Switch 
                  disabled={isUpdatingSettings}
                  checked={settings?.notifications_enabled ?? true}
                  onCheckedChange={(checked) => updateSettings({ notifications_enabled: checked })}
                />
              </div>
              <Separator className="bg-border/50" />
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <p className="text-sm font-medium">Spicy Mode</p>
                  <p className="text-xs text-muted-foreground">Enable more intimate daily questions.</p>
                </div>
                <Switch 
                  disabled={isUpdatingSettings}
                  checked={settings?.spicy_mode ?? false}
                  onCheckedChange={(checked) => updateSettings({ spicy_mode: checked })}
                />
              </div>
            </CardContent>
        </Card>
      </div>

      {/* Section 5: Danger Zone */}
      <Card className="border-red-500/20 bg-red-50/50 dark:bg-red-950/10 shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg text-red-600 dark:text-red-400 flex items-center gap-2">
            <ShieldAlert className="w-5 h-5" /> Danger Zone
          </CardTitle>
          <CardDescription>Irreversible actions related to your account pairing.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-4 bg-background/50 rounded-xl border border-red-100 dark:border-red-900/30 gap-4">
            <div>
              <p className="font-semibold text-foreground">Disconnect Partner</p>
              <p className="text-sm text-muted-foreground">Sever the tie between your two accounts. You will lose shared streak data.</p>
            </div>
            <Dialog>
              <DialogTrigger>
                <div className="shrink-0 w-full sm:w-auto shadow-sm inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 bg-destructive text-destructive-foreground hover:bg-destructive/90 h-9 px-4 py-2">
                  <Unlink className="w-4 h-4 mr-2" /> Disconnect
                </div>
              </DialogTrigger>
              <DialogContent className="sm:max-w-md rounded-2xl">
                <DialogHeader>
                  <DialogTitle className="text-red-500 flex items-center gap-2"><ShieldAlert className="w-5 h-5" /> Are you absolutely sure?</DialogTitle>
                  <DialogDescription className="pt-2">
                    Disconnecting will instantly remove your access to {partnerName}'s moods, your shared challenge progress, and joint history. This action <strong>cannot</strong> be undone.
                  </DialogDescription>
                </DialogHeader>
                <DialogFooter className="sm:justify-between mt-4">
                  <DialogTrigger>
                    <div className="rounded-full inline-flex items-center justify-center whitespace-nowrap text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 hover:bg-accent hover:text-accent-foreground h-9 px-4 py-2">
                      Cancel
                    </div>
                  </DialogTrigger>
                  <Button variant="destructive" onClick={handleDisconnect} className="rounded-full shadow-md">
                    Yes, Disconnect
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        </CardContent>
      </Card>

      {/* Section 6: Account Actions */}
      <div className="flex flex-col items-center justify-center space-y-4 pt-4">
         <Button variant="ghost" onClick={handleSignOut} className="text-muted-foreground hover:text-foreground">
           <LogOut className="w-4 h-4 mr-2" /> Sign Out
         </Button>
         <p className="text-xs font-mono text-muted-foreground opacity-50">Couple App Config v0.1.0 • Build {new Date().getFullYear()}</p>
      </div>

    </AnimatedPage>
  );
}

```

### src/app/(app)/layout.tsx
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
      <div className="min-h-screen flex flex-col 
        items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-6">
          <div className="relative">
            <div className="h-16 w-16 bg-primary/10 
              rounded-2xl flex items-center justify-center
              animate-pulse">
              <Heart className="h-8 w-8 text-primary 
                fill-primary/20" />
            </div>
            <div className="absolute -inset-2 rounded-3xl 
              border-2 border-primary/20 animate-ping" />
          </div>
          <div className="flex flex-col items-center gap-2">
            <p className="font-serif text-xl font-bold 
              text-foreground">Couple</p>
            <p className="text-sm text-muted-foreground 
              animate-pulse">Loading your space...</p>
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

════════════════════════════════════════════════════════
STEP 4: CHECK SUPABASE MOODS UNIQUE INDEX
════════════════════════════════════════════════════════
```text
[dotenv@17.3.1] injecting env (5) from .env.local 
Testing with user: 2101fe6e-87f8-44b3-8154-52e7665ff5b9
Without couple_id: null value in column "couple_id" of relation "moods" violates not-null constraint
```

════════════════════════════════════════════════════════
STEP 5: TSC CHECK
════════════════════════════════════════════════════════
```text
(No output from tsc, indicating 0 errors for the build)
```
