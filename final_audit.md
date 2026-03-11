# Couple App - Final Diagnostic Audit

## 1. Exact Mood Constraint Values

```
[dotenv@17.3.1] injecting env (5) from .env.local -- tip: 🔐 prevent committing .env to code: https://dotenvx.com/precommit
Testing user: a60c5731-c808-4927-9cd1-8f55b113f4ac
Testing couple: 6d07471c-28e0-4909-bbbd-3a4a8de5cd96
✅ ALLOWED: happy
✅ ALLOWED: sad
✅ ALLOWED: okay
❌ CHECK FAIL: neutral
❌ CHECK FAIL: angry
❌ CHECK FAIL: great
❌ CHECK FAIL: good
❌ CHECK FAIL: low
❌ CHECK FAIL: struggling
❌ CHECK FAIL: Happy
❌ CHECK FAIL: Sad
❌ CHECK FAIL: Okay
❌ CHECK FAIL: Neutral
❌ CHECK FAIL: Angry
❌ CHECK FAIL: HAPPY
❌ CHECK FAIL: SAD
❌ CHECK FAIL: OKAY
❌ CHECK FAIL: NEUTRAL
❌ CHECK FAIL: ANGRY
❌ CHECK FAIL: 1
❌ CHECK FAIL: 2
❌ CHECK FAIL: 3
❌ CHECK FAIL: 4
❌ CHECK FAIL: 5
❌ CHECK FAIL: very_happy
❌ CHECK FAIL: very_sad
❌ CHECK FAIL: content
❌ CHECK FAIL: excited
❌ CHECK FAIL: calm
✅ ALLOWED: stressed
❌ CHECK FAIL: anxious

=== FINAL ALLOWED VALUES ===
["happy","sad","okay","stressed"]
```

## 2. Current File Contents

### 1. src/lib/utils.ts
```typescript
import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"
import { format, differenceInDays } from "date-fns"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function calculateMoodStreak(history: any[]): number {
  if (!history?.length) return 0
  const sorted = [...history].sort((a, b) =>
    new Date(b.loggedAt).getTime() - new Date(a.loggedAt).getTime()
  )
  let streak = 0
  let current = new Date()
  current.setHours(0, 0, 0, 0)
  for (const entry of sorted) {
    const entryDate = new Date(entry.loggedAt)
    entryDate.setHours(0, 0, 0, 0)
    const diff = differenceInDays(current, entryDate)
    if (diff <= 1) {
      if (diff === 1 || streak === 0) {
        streak++
      }
      current = entryDate
    } else break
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
    1: 'angry',
    2: 'sad',
    3: 'okay',
    4: 'happy',
    5: 'neutral'
  }
  return map[n] ?? 'okay'
}

export const textToMood = (s: string): number => {
  const map: Record<string, number> = {
    angry: 1,
    sad: 2,
    okay: 3,
    happy: 4,
    neutral: 5
  }
  return map[s] ?? 3
}

```

### 2. src/services/mood.service.ts
```typescript
import { supabase } from '@/lib/supabase';
import { authService } from './auth.service';
import { moodToText, textToMood } from '@/lib/utils';

export const moodService = {
  logMood: async (moodValue: number, note?: string) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error("Not authenticated");

    const { data: couple } = await supabase
      .from('couples')
      .select('id')
      .or(`partner1_id.eq.${user.id},partner2_id.eq.${user.id}`)
      .maybeSingle();

    if (!couple) {
      throw new Error('Please pair with a partner first before logging moods.');
    }

    const today = new Date().toISOString().split('T')[0];

    const { error } = await supabase
      .from('moods')
      .upsert({
        user_id: user.id,
        couple_id: couple.id,
        mood: moodToText(moodValue),
        note: note || null,
        logged_date: today,
      }, {
        onConflict: 'user_id,logged_date',
        ignoreDuplicates: false
      });

    if (error) {
      console.error('Mood log error:', error)
      throw new Error('Failed to save mood: ' + error.message)
    }

    try {
      const { data: recentMoods } = await supabase
        .from('moods')
        .select('mood')
        .eq('couple_id', couple.id)
        .limit(10)

      const moodMap: Record<string, number> = {
        angry: 1, sad: 2, okay: 3, happy: 4, neutral: 5
      }

      const vals = (recentMoods || []).map((m: any) => moodMap[m.mood] || 3)
      const avg = vals.length > 0 ? vals.reduce((a, b) => a + b, 0) / vals.length : 3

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

### 3. src/services/challenges.service.ts
```typescript
import { supabase } from '@/lib/supabase';
import { authService } from './auth.service';

export const challengeService = {
  getChallenges: async () => {
    const profile = await authService.getMe();
    
    // Get all challenges
    const { data: challenges } = await supabase
      .from('challenges')
      .select('*');
    
    // Get couple's active progress
    const { data: progress } = await supabase
      .from('challenge_progress')
      .select('*')
      .eq('couple_id', profile.coupleId);
    
    // Merge progress into challenges
    return (challenges || []).map((c: any) => ({
      id: c.id,
      name: c.title,
      description: c.description,
      duration: c.duration_days,
      difficulty: c.level,
      status: progress?.find((p: any) => p.challenge_id === c.id)?.completed ? 'completed' : 
              progress?.find((p: any) => p.challenge_id === c.id) ? 'active' : undefined,
      progress: progress?.find((p: any) => p.challenge_id === c.id) || null,
    }));
  },

  startChallenge: async (challengeId: string) => {
    const profile = await authService.getMe();
    
    const { error } = await supabase
      .from('challenge_progress')
      .insert({
        challenge_id: challengeId,
        couple_id: profile.coupleId,
        current_day: 0,
        completed: false,
        last_activity: new Date().toISOString(),
      });
    if (error) throw error;
  },

  completeDay: async (challengeId: string, day: number) => {
    const profile = await authService.getMe();
    
    const { data: progress } = await supabase
      .from('challenge_progress')
      .select('*, challenges(duration_days)')
      .eq('challenge_id', challengeId)
      .eq('couple_id', profile.coupleId)
      .single();
    
    let durationDays = 999;
    if (progress?.challenges && Array.isArray(progress.challenges)) {
      durationDays = progress.challenges[0]?.duration_days ?? 999;
    } else if (progress?.challenges) {
      durationDays = (progress.challenges as any).duration_days ?? 999;
    }

    const isComplete = day >= durationDays;
    
    const { error } = await supabase
      .from('challenge_progress')
      .update({
        current_day: day,
        completed: isComplete,
        last_activity: new Date().toISOString(),
      })
      .eq('challenge_id', challengeId)
      .eq('couple_id', profile.coupleId);
    if (error) throw error;
  },
};

```

### 4. src/app/(app)/mood/page.tsx
```tsx
"use client";

import { useState } from "react";
import { format, subDays, startOfMonth, endOfMonth, eachDayOfInterval, getDay, isSameDay } from "date-fns";
import { motion, AnimatePresence } from "framer-motion";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend } from "recharts";
import { Flame, Info } from "lucide-react";
import { toast } from "sonner";

import { useAuthStore } from "@/store/auth.store";
import { useMood } from "@/hooks/useMood";
import { AnimatedPage } from "@/components/shared/AnimatedPage";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

const EMOJI_MAP = [
  { emoji: "😢", label: "Struggling", score: 1, color: "bg-red-500" },
  { emoji: "😕", label: "Low", score: 2, color: "bg-orange-500" },
  { emoji: "😐", label: "Okay", score: 3, color: "bg-yellow-500" },
  { emoji: "🙂", label: "Good", score: 4, color: "bg-lime-500" },
  { emoji: "😊", label: "Great", score: 5, color: "bg-green-500" },
];

export default function MoodPage() {
  const { user } = useAuthStore();
  const { moodHistoryQuery, logMoodMutation } = useMood();
  const partnerName = user?.partner?.name ?? "Your Partner";

  const [selectedEmoji, setSelectedEmoji] = useState<number | null>(null);
  const [note, setNote] = useState("");
  const [isEditing, setIsEditing] = useState(false);

  if (moodHistoryQuery.isLoading) {
    return (
      <AnimatedPage>
        <PageSkeleton />
      </AnimatedPage>
    );
  }

  // Derived state based on pseudo-hook data
  const history = moodHistoryQuery.data?.history || [];
  const partnerHistory = moodHistoryQuery.data?.partnerHistory || [];

  const todayStr = format(new Date(), "yyyy-MM-dd");

  const loggedToday = history.find((m: any) => isSameDay(new Date(m.loggedAt || new Date()), new Date()));
  const partnerLoggedToday = partnerHistory.find((m: any) => isSameDay(new Date(m.loggedAt || new Date()), new Date()));

  const chartData = Array.from({ length: 7 }).map((_, i) => {
    const d = subDays(new Date(), 6 - i);
    const dayStr = format(d, "EEE");

    // Find matching real entries
    const myEntry = history.find((m: any) => isSameDay(new Date(m.loggedAt || new Date()), d));
    const pEntry = partnerHistory.find((m: any) => isSameDay(new Date(m.loggedAt || new Date()), d));

    return {
      name: dayStr,
      you: myEntry?.mood || undefined,
      partner: pEntry?.mood || undefined,
    };
  });

  const hasPartnerData = chartData.some(d => d.partner !== undefined);

  const handleLogMood = async () => {
    if (selectedEmoji === null) return;
    const moodObj = EMOJI_MAP.find(e => e.score === selectedEmoji);
    if (!moodObj) return;

    try {
      await logMoodMutation.mutateAsync({
        moodValue: moodObj.score,
        moodText: moodObj.label,
        note: note,
        date: todayStr
      });
      toast.success("Mood logged successfully!");
      setIsEditing(false);
      setSelectedEmoji(null);
      setNote("");
    } catch (e) {
      toast.error("Failed to log mood.");
    }
  };

  // Monthly Calendar Generation
  const today = new Date();
  const start = startOfMonth(today);
  const end = endOfMonth(today);
  const daysInMonth = eachDayOfInterval({ start, end });
  const startDayPadding = Array.from({ length: getDay(start) }).map((_, i) => null);
  const weeksGrid = [...startDayPadding, ...daysInMonth];

  // Build lookup maps from real data
  const myMoodByDate = new Map<string, number>()
  const partnerMoodByDate = new Map<string, number>()

  if (moodHistoryQuery.data?.history) {
    moodHistoryQuery.data.history.forEach((m: any) => {
      const dateKey = (m.loggedAt || m.date || '').split('T')[0]
      if (dateKey) myMoodByDate.set(dateKey, m.moodValue || m.mood || 0)
    })
  }

  if (moodHistoryQuery.data?.partnerHistory) {
    moodHistoryQuery.data.partnerHistory.forEach((m: any) => {
      const dateKey = (m.loggedAt || m.date || '').split('T')[0]
      if (dateKey) partnerMoodByDate.set(dateKey, m.moodValue || m.mood || 0)
    })
  }

  // Helper to color heatmap cells
  const getCellColor = (score: number | undefined) => {
    if (!score) return "bg-muted/30 border-border/40 hover:bg-muted/60";
    if (score === 1) return "bg-rose-500 hover:bg-rose-600 text-white shadow-sm ring-1 ring-rose-600/20";
    if (score === 2) return "bg-orange-400 hover:bg-orange-500 text-white shadow-sm ring-1 ring-orange-500/20";
    if (score === 3) return "bg-amber-300 hover:bg-amber-400 text-amber-950 shadow-sm ring-1 ring-amber-400/20";
    if (score === 4) return "bg-lime-400 hover:bg-lime-500 text-lime-950 shadow-sm ring-1 ring-lime-500/20";
    if (score === 5) return "bg-emerald-500 hover:bg-emerald-600 text-white shadow-sm ring-1 ring-emerald-600/20";
    return "bg-muted";
  };

  // Custom Dot for Recharts
  const CustomDot = (props: any) => {
    const { cx, cy, payload, dataKey } = props;
    if (cx == null || cy == null) return null;
    const emoji = dataKey === "you" ? EMOJI_MAP.find(e => e.score === payload.you)?.emoji : EMOJI_MAP.find(e => e.score === payload.partner)?.emoji;
    return (
      <text x={cx} y={cy} dy={4} dx={-8} fontSize={16} textAnchor="middle">
        {emoji}
      </text>
    );
  };

  return (
    <AnimatedPage className="space-y-8 max-w-4xl mx-auto">

      {/* Top Section: Log Mood */}
      <Card className="border-0 shadow-lg bg-card/60 backdrop-blur-xl ring-1 ring-border/50 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-primary/5 rounded-full blur-[80px] pointer-events-none" />
        <CardHeader className="text-center pb-4">
          <CardTitle className="text-3xl font-serif text-foreground">How are you feeling today?</CardTitle>
          <CardDescription className="text-lg">Take a moment to check in with yourself.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6 flex flex-col items-center relative z-10">

          {(!loggedToday || isEditing) ? (
            <div className="w-full max-w-lg space-y-6">
              <div className="flex justify-between items-center bg-muted/30 p-2 md:p-4 rounded-3xl border border-border/50 shadow-inner">
                {EMOJI_MAP.map((item) => {
                  const isSelected = selectedEmoji === item.score;
                  return (
                    <motion.button
                      key={item.score}
                      whileHover={{ scale: 1.1 }}
                      whileTap={{ scale: 0.9 }}
                      onClick={() => setSelectedEmoji(item.score)}
                      className={`flex flex-col items-center justify-center p-2 rounded-2xl w-14 h-16 md:w-20 md:h-24 transition-all ${isSelected ? "bg-background shadow-md ring-2 ring-primary scale-110" : "hover:bg-background/80 grayscale-[0.5] hover:grayscale-0 opacity-70 hover:opacity-100"
                        }`}
                    >
                      <span className="text-3xl md:text-5xl drop-shadow-sm">{item.emoji}</span>
                      <span className={`text-[10px] md:text-xs font-semibold mt-2 ${isSelected ? "text-primary" : "text-muted-foreground"}`}>{item.label}</span>
                    </motion.button>
                  );
                })}
              </div>

              <AnimatePresence>
                {selectedEmoji && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    className="space-y-4 overflow-hidden"
                  >
                    <Textarea
                      placeholder="Optional: Add a private note about why you feel this way..."
                      className="bg-background/50 border-border/60 min-h-[100px] resize-none focus-visible:ring-primary/20 rounded-xl"
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                    />
                    <div className="flex justify-end gap-2">
                      {isEditing && (
                        <Button variant="ghost" onClick={() => setIsEditing(false)} className="rounded-full">Cancel</Button>
                      )}
                      <Button
                        onClick={handleLogMood}
                        disabled={logMoodMutation.isPending}
                        className="rounded-full px-8 shadow-md hover:shadow-lg transition-all"
                      >
                        {logMoodMutation.isPending ? "Saving..." : "Log Mood"}
                      </Button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          ) : (
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="flex flex-col items-center w-full"
            >
              <div className="bg-background/80 p-6 md:p-8 rounded-[2rem] border border-border/50 shadow-sm w-full max-w-sm flex flex-col items-center">
                <div className="text-6xl mb-4 drop-shadow-md">{EMOJI_MAP.find(e => e.score === loggedToday.mood)?.emoji || "😊"}</div>
                <p className="font-serif text-2xl font-medium mb-1">{EMOJI_MAP.find(e => e.score === loggedToday.mood)?.label || "Great"}</p>
                <p className="text-sm text-muted-foreground mb-6">Logged at {format(new Date(loggedToday.loggedAt || new Date()), "h:mm a")}</p>
                <Button variant="outline" onClick={() => setIsEditing(true)} className="rounded-full px-6">
                  Update Mood
                </Button>
              </div>

              {/* Partner Mood Panel */}
              <div className="w-full mt-8 pt-8 border-t border-border/40 flex flex-col items-center">
                <h3 className="text-lg font-serif font-medium mb-4 text-foreground/80">{partnerName}'s mood today</h3>
                {partnerLoggedToday ? (
                  <div className="flex flex-col items-center bg-accent/5 p-6 rounded-[2rem] border border-accent/20 w-full max-w-sm shadow-sm ring-1 ring-accent/10">
                    <div className="text-4xl mb-2 drop-shadow-sm">{EMOJI_MAP.find(e => e.score === partnerLoggedToday.mood)?.emoji}</div>
                    <p className="font-semibold text-accent-foreground mb-1">
                      {EMOJI_MAP.find(e => e.score === partnerLoggedToday.mood)?.label || "Okay"}
                    </p>
                    {partnerLoggedToday.note && (
                      <p className="text-sm italic text-muted-foreground mt-2 text-center max-w-[250px]">"{partnerLoggedToday.note}"</p>
                    )}
                    <div className="mt-4 text-sm font-medium bg-background px-4 py-1.5 rounded-full shadow-sm border border-border/50">
                      {(partnerLoggedToday.mood || 3) <= 2
                        ? <span className="text-rose-500">Reach out to {partnerName} today 💌</span>
                        : (partnerLoggedToday.mood || 3) >= 4
                          ? <span className="text-emerald-500">{partnerName} is feeling great! 🎉</span>
                          : <span className="text-muted-foreground">Check in with {partnerName} later</span>}
                    </div>
                  </div>
                ) : (
                  <div className="text-center p-6 border border-dashed border-border/60 rounded-[2rem] bg-muted/20 w-full max-w-sm">
                    <p className="text-muted-foreground text-sm font-medium">{partnerName} hasn't logged yet today</p>
                  </div>
                )}
                <p className="text-[10px] text-muted-foreground mt-6 uppercase tracking-wider font-semibold opacity-60">Partner mood sharing is mutual — they can see yours too</p>
              </div>
            </motion.div>
          )}

        </CardContent>
      </Card>

      {/* Streak display */}
      <div className="flex justify-center">
        <div className="inline-flex items-center gap-3 bg-gradient-to-r from-orange-500/10 to-rose-500/10 border border-orange-500/20 px-6 py-3 rounded-full shadow-sm text-sm">
          <Flame className="w-5 h-5 text-orange-500 fill-orange-500 animate-pulse" />
          <span className="font-bold text-orange-700 dark:text-orange-400 font-mono tracking-tight">12 DAY LOGGING STREAK</span>
        </div>
      </div>

      {/* Middle Section: This Week Chart */}
      <Card className="border-border/40 bg-card/40 backdrop-blur-sm shadow-sm ring-1 ring-primary/5">
        <CardHeader>
          <CardTitle className="font-serif">This Week</CardTitle>
          <CardDescription>Your emotional rhythms compared with {partnerName}.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-[300px] w-full mt-4">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 20, right: 20, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="currentColor" className="text-border/40" />
                <XAxis
                  dataKey="name"
                  tickLine={false}
                  axisLine={false}
                  tick={{ fontSize: 12, className: "fill-muted-foreground font-medium" }}
                  dy={10}
                />
                <YAxis
                  domain={[1, 5]}
                  ticks={[1, 2, 3, 4, 5]}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(val) => EMOJI_MAP.find(e => e.score === val)?.label || ""}
                  tick={{ fontSize: 11, className: "fill-muted-foreground" }}
                />
                <Tooltip
                  contentStyle={{ borderRadius: "12px", border: "1px solid rgba(0,0,0,0.1)", boxShadow: "0 10px 15px -3px rgba(0,0,0,0.1)" }}
                  itemStyle={{ fontWeight: "600", fontSize: "14px" }}
                />
                <Legend
                  iconType="circle"
                  wrapperStyle={{ paddingTop: "20px", fontSize: "14px" }}
                />

                <Line
                  name="You"
                  type="monotone"
                  dataKey="you"
                  stroke="var(--primary)"
                  strokeWidth={3}
                  dot={<CustomDot />}
                  activeDot={{ r: 8 }}
                  animationDuration={1500}
                  connectNulls={true}
                />
                <Line
                  name={hasPartnerData ? partnerName : `${partnerName} hasn't logged mood yet`}
                  type="monotone"
                  dataKey="partner"
                  stroke={hasPartnerData ? "var(--accent)" : "transparent"}
                  strokeWidth={hasPartnerData ? 3 : 0}
                  dot={hasPartnerData ? <CustomDot /> : false}
                  activeDot={hasPartnerData ? { r: 8 } : false}
                  animationDuration={1500}
                  connectNulls={true}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      {/* Bottom Section: Monthly Heatmap */}
      <Card className="border-border/40 bg-card/40 backdrop-blur-sm shadow-sm">
        <CardHeader>
          <CardTitle className="font-serif">{format(today, "MMMM yyyy")} Heatmap</CardTitle>
          <CardDescription>See the bigger picture of your emotional health.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-7 gap-2 md:gap-3">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(day => (
              <div key={day} className="text-center text-xs font-semibold text-muted-foreground mb-2">
                {day}
              </div>
            ))}

            {weeksGrid.map((date, i) => {
              if (!date) return <div key={`empty-${i}`} className="aspect-square" />;

              const dateKey = format(date, 'yyyy-MM-dd');
              const realScore = myMoodByDate.get(dateKey);
              const partnerRealScore = partnerMoodByDate.get(dateKey);

              const isToday = isSameDay(date, today);

              return (
                <div
                  key={i}
                  className={`relative aspect-square rounded-xl md:rounded-2xl flex flex-col items-center justify-center transition-all cursor-pointer group ${getCellColor(realScore)} ${isToday ? 'ring-2 ring-primary ring-offset-2 ring-offset-background' : ''}`}
                  title={realScore ? `${format(date, "MMM d")}: ${EMOJI_MAP.find(e => e.score === realScore)?.label}` : format(date, "MMM d")}
                >
                  <span className={`text-xs md:text-sm font-semibold ${realScore ? "opacity-90" : "text-muted-foreground"}`}>
                    {format(date, "d")}
                  </span>

                  {partnerRealScore && (
                    <div
                      className="absolute bottom-1 right-1 md:bottom-1.5 md:right-1.5 w-2 h-2 md:w-2.5 md:h-2.5 rounded-full border border-background shadow-sm"
                      style={{ backgroundColor: EMOJI_MAP.find(e => e.score === partnerRealScore)?.color ? 'var(--accent)' : '#ccc' }}
                      title={`${partnerName}'s Mood`}
                    />
                  )}

                  {/* Tooltip hint on hover */}
                  <div className="absolute inset-0 border-2 border-primary/0 group-hover:border-primary/20 rounded-xl md:rounded-2xl transition-colors" />
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-4 md:gap-8 mt-8 pb-2 text-xs md:text-sm text-muted-foreground font-medium">
            <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-rose-500" /> Struggling</div>
            <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-orange-400" /> Low</div>
            <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-amber-300" /> Okay</div>
            <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-lime-400" /> Good</div>
            <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-emerald-500" /> Great</div>
          </div>
        </CardContent>
      </Card>

    </AnimatedPage>
  );
}

```

### 5. src/app/(app)/challenges/page.tsx
```tsx
"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Trophy, CheckCircle2, Circle, Sparkles, Filter, Clock, Flame, ChevronRight, Check, Info } from "lucide-react";
import { format } from "date-fns";
import { useChallenges } from "@/hooks/useChallenges";
import { useAuthStore } from "@/store/auth.store";
import { Challenge } from "@/types/challenge.types";
import { AnimatedPage } from "@/components/shared/AnimatedPage";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { EmptyState } from "@/components/shared/EmptyState";
import { ConfettiCelebration } from "@/components/shared/ConfettiCelebration";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogTrigger } from "@/components/ui/dialog";

const CATEGORIES = ["All", "Communication", "Fun", "Intimacy", "Growth"];

export default function ChallengesPage() {
  const { challengesQuery, startChallengeMutation, completeDayMutation } = useChallenges();
  const { user } = useAuthStore();
  const [activeTab, setActiveTab] = useState("browse");
  const [selectedFilter, setSelectedFilter] = useState("All");
  const [showConfetti, setShowConfetti] = useState(false);
  const partnerName = user?.partner?.name ?? "Your Partner";

  if (challengesQuery.isLoading) {
    return <PageSkeleton />;
  }

  // challengesQuery.data is a flat Challenge array from challengeService.getChallenges
  const allChallenges: Array<Challenge & { status?: string; progress?: any }> =
    Array.isArray(challengesQuery.data) ? (challengesQuery.data as any[]) : [];

  const active = allChallenges.find(c => c.status === 'active') ?? null;
  const available = allChallenges.filter(c => !c.status);
  const completed: Challenge[] = allChallenges.filter(c => c.status === 'completed');

  const filteredAvailable = available.filter(c =>
    selectedFilter === "All" ? true : (c as any).category === selectedFilter
  );

  const handleStartChallenge = async (id: string) => {
    await startChallengeMutation.mutateAsync(id);
    setActiveTab("active");
  };

  const handleCompleteDay = async () => {
    if (!active) return
    const nextDay = (active.progress?.current_day || 0) + 1
    await completeDayMutation.mutateAsync({
      challengeId: active.id,
      day: nextDay
    })
    setShowConfetti(true);

    if (active) {
      try {
        const local = localStorage.getItem('completed_challenges');
        const history = local ? JSON.parse(local) : [];
        const newComp = { ...active, completedAt: new Date().toISOString(), status: 'completed' };
        if (!history.find((h: any) => h.id === newComp.id)) {
          localStorage.setItem('completed_challenges', JSON.stringify([newComp, ...history]));
        }
      } catch (e) { }
    }
  };

  const renderDaysGrid = () => {
    if (!active) return null
    const totalDays = active.duration || 7
    const currentDay = active.progress?.current_day || 0

    return (
      <div className="flex justify-between items-center w-full px-2 mt-6 flex-wrap gap-2">
        {Array.from({ length: totalDays }, (_, i) => {
          const dayNum = i + 1
          const isCompleted = dayNum <= currentDay
          const isToday = dayNum === currentDay + 1

          return (
            <div
              key={dayNum}
              className={`
                w-10 h-10 rounded-full flex items-center 
                justify-center text-sm font-bold border-2
                ${isCompleted
                  ? 'bg-emerald-500 text-white border-emerald-500'
                  : isToday
                    ? 'bg-primary/10 text-primary border-primary'
                    : 'bg-muted text-muted-foreground border-border/60'}
              `}
            >
              {isCompleted ? '✓' : dayNum}
            </div>
          )
        })}
      </div>
    )
  }

  return (
    <AnimatedPage className="space-y-8 max-w-5xl mx-auto">
      <ConfettiCelebration trigger={showConfetti} onComplete={() => setShowConfetti(false)} />

      <div className="flex items-center justify-between">
        <h1 className="text-3xl md:text-4xl font-serif font-bold text-foreground">Challenges</h1>
        <Badge variant="outline" className="px-4 py-1.5 bg-orange-50 dark:bg-orange-500/10 text-orange-600 border-orange-200 dark:border-orange-500/20">
          <Trophy className="w-4 h-4 mr-2" />
          {completed.length} Badges Earned
        </Badge>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="bg-card border border-border/50 shadow-sm p-1">
          <TabsTrigger value="browse" className="rounded-md">Browse</TabsTrigger>
          <TabsTrigger value="active" className="rounded-md relative">
            Active
            {active && <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />}
          </TabsTrigger>
          <TabsTrigger value="completed" className="rounded-md">Completed</TabsTrigger>
        </TabsList>

        <div className="mt-8">
          {/* TAB: BROWSE */}
          <TabsContent value="browse" className="focus-visible:ring-0 space-y-8">
            {/* Filter Pills */}
            <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-none snap-x">
              {CATEGORIES.map(cat => (
                <button
                  key={cat}
                  onClick={() => setSelectedFilter(cat)}
                  className={`px-5 py-2 rounded-full text-sm font-medium whitespace-nowrap snap-start transition-all ${selectedFilter === cat
                      ? "bg-foreground text-background shadow-md"
                      : "bg-background/80 text-muted-foreground hover:bg-muted border border-border/50"
                    }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            {/* Recommended Section */}
            {selectedFilter === "All" && (
              <div className="space-y-4">
                <h3 className="text-lg font-serif font-medium text-muted-foreground flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-amber-500" /> Recommended for You
                </h3>
                <div className="grid md:grid-cols-2 gap-6">
                  {available.slice(0, 2).map((challenge) => (
                    <ChallengePreviewCard key={challenge.id} challenge={challenge} isActive={false} onStart={() => handleStartChallenge(challenge.id)} />
                  ))}
                </div>
              </div>
            )}

            {/* All Challenges */}
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredAvailable.map((challenge) => (
                <ChallengePreviewCard key={challenge.id} challenge={challenge} isActive={false} onStart={() => handleStartChallenge(challenge.id)} />
              ))}
            </div>
            {filteredAvailable.length === 0 && (
              <div className="col-span-full py-12 text-center text-muted-foreground">
                No challenges found for this category.
              </div>
            )}
          </TabsContent>

          {/* TAB: ACTIVE */}
          <TabsContent value="active" className="focus-visible:ring-0">
            {!active ? (
              <EmptyState
                icon={<Flame className="w-12 h-12 text-muted-foreground/50" />}
                title="No active challenge"
                description="Pick a new challenge to spice up your routine and grow closer together."
                actionLabel="Browse Challenges"
                onAction={() => setActiveTab("browse")}
              />
            ) : (
              <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
                <Card className="border-0 shadow-2xl bg-gradient-to-br from-card to-muted/30 overflow-hidden ring-1 ring-border/50">
                  <div className="h-2 w-full bg-gradient-to-r from-orange-400 via-rose-500 to-purple-500" />

                  <CardHeader className="pb-4 relative">
                    <Badge variant="outline" className="w-fit mb-4 bg-background">
                      {active.category}
                    </Badge>
                    <CardTitle className="text-3xl md:text-4xl font-serif leading-tight">
                      {active.name}
                    </CardTitle>
                    <div className="flex items-center gap-2 text-muted-foreground mt-2 font-medium">
                      <Clock className="w-4 h-4" /> Day 3 of {active.duration}
                    </div>
                  </CardHeader>

                  <CardContent className="space-y-8">
                    {renderDaysGrid()}

                    <div className="bg-background/80 backdrop-blur-md rounded-2xl p-6 md:p-8 border border-border/50 shadow-sm mt-8 space-y-4 relative overflow-hidden">
                      <div className="absolute top-0 right-0 w-32 h-32 bg-primary/5 rounded-full blur-[40px] pointer-events-none" />
                      <h4 className="font-bold text-sm uppercase tracking-widest text-primary flex items-center gap-2">
                        <Flame className="w-4 h-4" /> Today's Mission
                      </h4>
                      <p className="text-xl md:text-2xl font-serif text-foreground leading-relaxed">
                        Write a 3-sentence sticky note appreciating something small your partner did recently, and hide it where they'll find it.
                      </p>
                    </div>

                    <div className="flex flex-col md:flex-row gap-4 items-center">
                      {/* You Indicator */}
                      <div className="flex-1 bg-muted/40 rounded-xl p-4 flex items-center justify-between border border-border/50 w-full">
                        <span className="font-semibold text-sm">Your Status</span>
                        <Button
                          onClick={handleCompleteDay}
                          disabled={completeDayMutation.isPending}
                          className="rounded-full shadow-sm hover:scale-105 transition-transform bg-primary hover:bg-primary/90 text-white"
                        >
                          <CheckCircle2 className="w-4 h-4 mr-2" /> Mark Complete
                        </Button>
                      </div>

                      {/* Partner Indicator */}
                      <div className="flex-1 bg-muted/40 rounded-xl p-4 flex items-center justify-between border border-border/50 w-full opacity-50">
                        <span className="font-semibold text-sm">{partnerName}'s Status</span>
                        <div className="flex items-center text-muted-foreground gap-2 font-medium text-sm">
                          <Circle className="w-4 h-4" /> Waiting
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            )}
          </TabsContent>

          {/* TAB: COMPLETED */}
          <TabsContent value="completed" className="focus-visible:ring-0">
            {completed.length === 0 ? (
              <EmptyState
                icon={<Trophy className="w-12 h-12 text-muted-foreground/50" />}
                title="Trophy Shelf Empty"
                description="Complete your first challenge to earn a permanent badge here."
                actionLabel="Find a Challenge"
                onAction={() => setActiveTab("browse")}
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {completed.map((comp: any, i: number) => {
                  const challengeInfo = comp.challenge || comp;
                  return (
                    <motion.div
                      key={comp.id}
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ delay: i * 0.1 }}
                      className="group relative"
                    >
                      <div className="absolute inset-0 bg-gradient-to-r from-amber-200/40 via-yellow-100/40 to-orange-200/40 rounded-2xl blur-xl opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none" />
                      <Card className="flex flex-col items-center justify-center p-8 text-center h-full border-amber-200/50 hover:border-amber-400/50 transition-colors bg-gradient-to-br from-card/80 to-amber-50/30 dark:from-card/80 dark:to-amber-950/20 backdrop-blur-sm shadow-sm relative overflow-hidden ring-1 ring-amber-500/10">
                        <div className="absolute top-0 right-0 w-32 h-32 bg-amber-500/5 rounded-bl-[100px] pointer-events-none" />
                        <div className="w-20 h-20 rounded-full bg-gradient-to-br from-amber-300 to-orange-500 p-1 mb-6 shadow-lg shadow-orange-500/20 group-hover:scale-110 transition-transform duration-300 flex items-center justify-center">
                          <div className="w-full h-full rounded-full bg-card/90 flex items-center justify-center shadow-inner">
                            <Trophy className="w-10 h-10 text-amber-500 drop-shadow-sm" />
                          </div>
                        </div>
                        <Badge variant="outline" className="bg-background text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-800 mb-3 px-3 py-1 text-xs">
                          {challengeInfo.category}
                        </Badge>
                        <h4 className="font-serif text-xl font-bold mb-2 text-foreground/90 leading-tight min-h-[56px] flex items-center">{challengeInfo.name}</h4>
                        <div className="flex flex-col gap-1.5 items-center text-xs text-muted-foreground font-medium w-full mt-2 pt-4 border-t border-border/40">
                          <span className="flex items-center gap-1.5"><Clock className="w-3.5 h-3.5" /> {challengeInfo.duration}-day challenge</span>
                          <span className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 mt-1 bg-emerald-50 dark:bg-emerald-950 px-3 py-1 rounded-full">
                            <Sparkles className="w-3.5 h-3.5" /> Completed {challengeInfo.completedAt ? format(new Date(challengeInfo.completedAt), "MMM d, yyyy") : "recently"}
                          </span>
                        </div>
                      </Card>
                    </motion.div>
                  )
                })}
              </div>
            )}
          </TabsContent>
        </div>
      </Tabs>
    </AnimatedPage>
  );
}

function ChallengePreviewCard({ challenge, isActive, onStart }: { challenge: any; isActive: boolean; onStart: () => void }) {
  return (
    <Card className="flex flex-col border-border/40 hover:border-border transition-colors shadow-sm bg-card/60 backdrop-blur-sm group">
      <CardHeader>
        <div className="flex justify-between items-start mb-2">
          <Badge variant="secondary" className="bg-primary/10 text-primary hover:bg-primary/20">
            {challenge.category}
          </Badge>
          <div className="flex gap-1">
            <div className={`w-2 h-2 rounded-full ${challenge.difficulty === 'Easy' ? 'bg-green-500' : 'bg-muted'}`} />
            <div className={`w-2 h-2 rounded-full ${challenge.difficulty === 'Medium' || challenge.difficulty === 'Hard' ? 'bg-amber-500' : 'bg-muted'}`} />
            <div className={`w-2 h-2 rounded-full ${challenge.difficulty === 'Hard' ? 'bg-red-500' : 'bg-muted'}`} />
          </div>
        </div>
        <CardTitle className="text-xl font-serif leading-tight">{challenge.name}</CardTitle>
        <CardDescription>{challenge.duration} Days</CardDescription>
      </CardHeader>
      <CardContent className="flex-1">
        <p className="text-sm text-muted-foreground leading-relaxed line-clamp-3">
          {challenge.description}
        </p>
      </CardContent>
      <CardFooter>
        {isActive ? (
          <Button disabled className="w-full rounded-xl bg-muted text-muted-foreground">
            In Progress
          </Button>
        ) : (
          <Dialog>
            <DialogTrigger>
              <div className="w-full rounded-xl group-hover:bg-primary group-hover:text-primary-foreground transition-colors shadow-none inline-flex items-center justify-center whitespace-nowrap text-sm font-medium focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 border border-input bg-background hover:bg-accent hover:text-accent-foreground h-9 px-4 py-2">
                Preview Challenge
              </div>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md rounded-[2rem] p-8">
              <DialogHeader>
                <Badge className="w-fit mb-4 mx-auto md:mx-0">{challenge.category}</Badge>
                <DialogTitle className="text-3xl font-serif">{challenge.name}</DialogTitle>
                <DialogDescription className="text-base pt-2">
                  {challenge.description}
                </DialogDescription>
              </DialogHeader>
              <div className="bg-muted/40 p-4 rounded-xl border border-border/50 my-4 flex items-start gap-3">
                <Info className="w-5 h-5 text-primary shrink-0 mt-0.5" />
                <p className="text-sm text-foreground/80 font-medium leading-relaxed">
                  Both you and your partner will be notified when you start this challenge. You'll complete it together over {challenge.duration} days.
                </p>
              </div>
              <DialogFooter className="sm:justify-between gap-4 mt-2">
                <Button variant="ghost" className="rounded-full w-full">Cancel</Button>
                <Button onClick={onStart} className="rounded-full w-full shadow-md bg-primary hover:bg-primary/90 text-white">
                  Start Together
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        )}
      </CardFooter>
    </Card>
  );
}

```

### 6. src/hooks/useChallenges.ts
```typescript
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
  });

  useEffect(() => {
    if (!coupleId) return;

    const channel = supabase
      .channel('challenges-realtime')
      .on('postgres_changes', {
        event: '*', // Listen to any changes in progress
        schema: 'public',
        table: 'challenge_progress',
        filter: `couple_id=eq.${coupleId}`,
      }, () => {
        queryClient.invalidateQueries({ queryKey: ["challenges"] });
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [coupleId, queryClient]);

  const startChallengeMutation = useMutation({
    mutationFn: (challengeId: string) =>
      challengeService.startChallenge(challengeId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["challenges"] });
      toast.success('Challenge started! 💪')
    },
    onError: (error: Error) => {
      toast.error(error.message)
    }
  });

  const completeDayMutation = useMutation({
    mutationFn: ({ challengeId, day }: { challengeId: string, day: number }) =>
      challengeService.completeDay(challengeId, day),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["challenges"] });
      toast.success('Day completed! 🎉')
    },
    onError: (error: Error) => {
      toast.error(error.message)
    }
  });

  return {
    challengesQuery,
    startChallengeMutation,
    completeDayMutation,
  };
};

```

### 7. src/app/(app)/ai/page.tsx
```tsx
"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { BrainCircuit, MessageSquare, Search, Sparkles, RefreshCcw, ThumbsUp, ThumbsDown, ChevronRight, PenLine, Check } from "lucide-react";
import { toast } from "sonner";
import { getISOWeek, getYear } from "date-fns";
import { useAI } from "@/hooks/useAI";
import { useAuthStore } from "@/store/auth.store";
import { AnimatedPage } from "@/components/shared/AnimatedPage";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

// Reusable animated typing loading state
const TypingIndicator = ({ text = "Synthesizing answer..." }) => (
  <div className="flex flex-col items-center justify-center p-12 text-muted-foreground space-y-6">
    <div className="flex gap-2 bg-muted/50 p-4 rounded-full border border-border/50 shadow-inner">
      <div className="w-3 h-3 rounded-full bg-primary/40 animate-bounce" style={{ animationDelay: '0s' }} />
      <div className="w-3 h-3 rounded-full bg-primary/60 animate-bounce" style={{ animationDelay: '0.2s' }} />
      <div className="w-3 h-3 rounded-full bg-primary animate-bounce" style={{ animationDelay: '0.4s' }} />
    </div>
    <p className="font-medium animate-pulse">{text}</p>
  </div>
);

export default function AIPage() {
  const { user } = useAuthStore();
  const partnerName = user?.partner?.name || "your partner";
  const { analyzeConflictMutation, getAdviceMutation, generateQuestionMutation, aiHistoryQuery } = useAI();
  const [activeTab, setActiveTab] = useState("conflict");

  // Conflict Tab State
  const [conflictText, setConflictText] = useState("");
  const [conflictResult, setConflictResult] = useState<any>(null);

  // Advice Tab State
  const [selectedTopic, setSelectedTopic] = useState<string | null>(null);
  const [adviceContext, setAdviceContext] = useState("");
  const [adviceResult, setAdviceResult] = useState<any>(null);

  // Generator Tab State
  const [selectedTheme, setSelectedTheme] = useState<string | null>(null);
  const [generatedQuestion, setGeneratedQuestion] = useState<any>(null);

  // Weekly Summary State
  const [weeklySummary, setWeeklySummary] = useState<string | null>(null);
  const [isGeneratingSummary, setIsGeneratingSummary] = useState(false);

  // Load or generate weekly summary
  const loadWeeklySummary = async (forceRefresh = false) => {
    try {
      const year = getYear(new Date());
      const week = getISOWeek(new Date());
      const cacheKey = `weekly_summary_${year}_W${week}`;

      if (!forceRefresh) {
        try {
          const cached = localStorage.getItem(cacheKey);
          if (cached) {
            const parsed = JSON.parse(cached);
            if (Date.now() - parsed.timestamp < 7 * 24 * 60 * 60 * 1000) {
              setWeeklySummary(parsed.text);
              return;
            }
          }
        } catch (e) {
          // localStorage might fail in some browsers
        }
      }

      setIsGeneratingSummary(true);

      const res = await getAdviceMutation.mutateAsync({
        topic: 'weekly_relationship_insight',
        context: `Generate a warm, encouraging 2-sentence 
          weekly relationship insight for a couple. 
          Be positive, specific, and actionable.
          Focus on connection and communication.`
      });

      if (res?.advice) {
        setWeeklySummary(res.advice);
        try {
          localStorage.setItem(cacheKey, JSON.stringify({
            text: res.advice,
            timestamp: Date.now()
          }));
        } catch (e) { }
      }
    } catch (error) {
      // Fail silently — show fallback text
      // Don't toast error for background summary load
      console.warn('Weekly summary generation skipped:', error);
      setWeeklySummary(
        `Focus on one small moment of connection today. Consistency in the little things builds the strongest relationships. 💕`
      );
    } finally {
      setIsGeneratingSummary(false);
    }
  };

  // Mount effect
  useEffect(() => {
    if (typeof window !== "undefined") {
      loadWeeklySummary();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Handlers
  const handleAnalyzeConflict = async () => {
    if (conflictText.length < 50) {
      toast.error("Please describe in more detail (min 50 chars).");
      return;
    }
    try {
      const res = await analyzeConflictMutation
        .mutateAsync({ situation: conflictText });
      if (res) setConflictResult(res);
    } catch (err: any) {
      toast.error(err?.message || "AI analysis failed. Try again.");
    }
  };

  const handleGetAdvice = async () => {
    if (!selectedTopic) {
      toast.error("Please select a topic first.");
      return;
    }
    try {
      const res = await getAdviceMutation.mutateAsync({
        topic: selectedTopic,
        context: adviceContext
      });
      if (res) setAdviceResult(res);
    } catch (err: any) {
      toast.error(err?.message || "Failed to get advice. Try again.");
    }
  };

  const handleGenerateQuestion = async (themeStr?: string) => {
    const themeToUse = themeStr || selectedTheme;
    if (!themeToUse) {
      toast.error("Please select a theme first.");
      return;
    }
    if (themeStr) setSelectedTheme(themeStr);
    try {
      const res = await generateQuestionMutation
        .mutateAsync({ theme: themeToUse });
      if (res) setGeneratedQuestion(res);
    } catch (err: any) {
      toast.error(err?.message || "Failed to generate. Try again.");
    }
  };

  return (
    <AnimatedPage className="space-y-8 max-w-4xl mx-auto">

      {/* Weekly AI Summary Card */}
      <Card className="border-0 shadow-lg bg-gradient-to-br from-indigo-50/80 to-purple-50/80 dark:from-indigo-950/30 dark:to-purple-950/30 ring-1 ring-indigo-500/20 overflow-hidden relative">
        <div className="absolute -top-10 -right-10 w-40 h-40 bg-indigo-500/10 rounded-full blur-[40px] pointer-events-none" />
        <CardContent className="p-6 md:p-8 flex items-start gap-4 md:gap-6 relative z-10">
          <div className="w-12 h-12 md:w-16 md:h-16 rounded-2xl bg-white dark:bg-card shadow-sm flex items-center justify-center shrink-0 border border-indigo-100 dark:border-indigo-900/50">
            <Sparkles className="w-6 h-6 md:w-8 md:h-8 text-indigo-500" />
          </div>
          <div className="space-y-4 flex-1">
            <div className="flex justify-between items-start gap-4">
              <div>
                <h3 className="text-xl md:text-2xl font-serif font-bold text-indigo-950 dark:text-indigo-100 flex items-center gap-2">
                  ✨ This Week's Insight
                </h3>
                <p className="text-xs text-indigo-700/60 dark:text-indigo-300/60 mt-1 uppercase tracking-wider font-semibold">
                  Week of {new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                </p>
              </div>
              <Button
                variant="ghost"
                size="icon"
                className="rounded-full text-indigo-600 hover:text-indigo-800 hover:bg-indigo-100 dark:hover:bg-indigo-900"
                onClick={() => loadWeeklySummary(true)}
                disabled={isGeneratingSummary}
              >
                <RefreshCcw className={`w-4 h-4 ${isGeneratingSummary ? 'animate-spin opacity-50' : ''}`} />
              </Button>
            </div>

            <div className="min-h-[60px] flex items-center">
              {isGeneratingSummary ? (
                <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400 font-medium animate-pulse">
                  <div className="w-2 h-2 rounded-full bg-indigo-500 animate-bounce" style={{ animationDelay: '0s' }} />
                  <div className="w-2 h-2 rounded-full bg-indigo-500 animate-bounce" style={{ animationDelay: '0.2s' }} />
                  <div className="w-2 h-2 rounded-full bg-indigo-500 animate-bounce" style={{ animationDelay: '0.4s' }} />
                  <span className="ml-2 text-sm">Synthesizing...</span>
                </div>
              ) : (
                <motion.p
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="text-sm md:text-base text-indigo-900/90 dark:text-indigo-200/90 leading-relaxed font-medium"
                >
                  {weeklySummary || `Based on your logs, you and ${partnerName} are having a communicative week. Maintain this momentum!`}
                </motion.p>
              )}
            </div>

            <p className="text-[10px] text-indigo-900/40 dark:text-indigo-200/40 italic">
              Generated by AI · Not a substitute for professional advice
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Tabs Layout */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="bg-card border border-border/50 shadow-sm p-1 w-full flex overflow-x-auto justify-start md:justify-center mb-8">
          <TabsTrigger value="conflict" className="rounded-md px-6 py-2 shrink-0">Conflict Analysis</TabsTrigger>
          <TabsTrigger value="advice" className="rounded-md px-6 py-2 shrink-0">Get Advice</TabsTrigger>
          <TabsTrigger value="generator" className="rounded-md px-6 py-2 shrink-0">Question Generator</TabsTrigger>
          <TabsTrigger value="history" className="rounded-md px-6 py-2 shrink-0">History</TabsTrigger>
        </TabsList>

        {/* TAB 1: CONFLICT ANALYSIS */}
        <TabsContent value="conflict" className="focus-visible:ring-0">
          <Card className="border-border/40 shadow-sm bg-card/60 backdrop-blur-sm">
            {!conflictResult ? (
              <>
                <CardHeader>
                  <CardTitle className="font-serif text-2xl flex items-center gap-2">
                    <MessageSquare className="w-5 h-5 text-primary" /> Describe what happened
                  </CardTitle>
                  <CardDescription>
                    This is a safe, non-judgmental space. Be as objective as possible for the best analysis.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="relative">
                    <Textarea
                      placeholder="e.g., We argued about whose turn it was to do the dishes, but it escalated into a fight about free time..."
                      className="min-h-[200px] text-base resize-none bg-background/50 border-border/60 focus-visible:ring-primary/20 rounded-xl"
                      value={conflictText}
                      onChange={(e) => setConflictText(e.target.value)}
                    />
                    <span className="absolute bottom-3 right-3 text-xs text-muted-foreground font-medium">
                      {conflictText.length}/500 chars (Min 50)
                    </span>
                  </div>
                </CardContent>
                <CardFooter className="justify-end">
                  <Button
                    onClick={handleAnalyzeConflict}
                    disabled={conflictText.length < 50 || analyzeConflictMutation.isPending}
                    className="rounded-full shadow-md w-full sm:w-auto px-8"
                  >
                    <span className="flex items-center gap-2">
                      {analyzeConflictMutation.isPending && (
                        <svg className="animate-spin h-4 w-4"
                          xmlns="http://www.w3.org/2000/svg"
                          fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12"
                            r="10" stroke="currentColor" strokeWidth="4" />
                          <path className="opacity-75" fill="currentColor"
                            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                        </svg>
                      )}
                      {analyzeConflictMutation.isPending
                        ? "Analyzing..." : "Analyze Conflict"}
                    </span>
                  </Button>
                </CardFooter>

                {analyzeConflictMutation.isPending && (
                  <div className="pb-8">
                    <TypingIndicator text="Processing perspectives neutrally..." />
                  </div>
                )}
              </>
            ) : (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="p-1">
                <CardHeader className="bg-muted/30 border-b border-border/40 mb-6 rounded-t-xl">
                  <CardTitle className="font-serif text-2xl">Conflict Analysis</CardTitle>
                  <CardDescription>Generated based on your input.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-8 pb-8">
                  <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
                    <h4 className="font-bold text-sm tracking-wider uppercase text-primary mb-2 flex items-center gap-2"><Search className="w-4 h-4" /> Root Cause</h4>
                    <p className="p-4 bg-primary/5 rounded-xl border border-primary/10 text-foreground/90 leading-relaxed font-medium">
                      {conflictResult.rootCause || "The disagreement likely stems from differing emotional expectations rather than the actual topic."}
                    </p>
                  </motion.div>

                  <div className="flex flex-col md:flex-row gap-6">
                    <motion.div initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.2 }} className="flex-1">
                      <h4 className="font-bold text-sm tracking-wider uppercase text-muted-foreground mb-2">Your Perspective</h4>
                      <p className="text-sm bg-muted/40 p-4 rounded-xl border border-border/50 text-foreground/80 leading-relaxed">
                        {conflictResult.yourPerspective || "You felt unheard because the conversation ended abruptly."}
                      </p>
                    </motion.div>
                    <motion.div initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.3 }} className="flex-1">
                      <h4 className="font-bold text-sm tracking-wider uppercase text-muted-foreground mb-2">Partner's Perspective</h4>
                      <p className="text-sm bg-muted/40 p-4 rounded-xl border border-border/50 text-foreground/80 leading-relaxed">
                        {conflictResult.partnerPerspective || "They may have felt pressured and needed space to process the request."}
                      </p>
                    </motion.div>
                  </div>

                  <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }}>
                    <h4 className="font-bold text-sm tracking-wider uppercase text-emerald-600 mb-2 flex items-center gap-2"><Check className="w-4 h-4" /> Action Steps</h4>
                    <ul className="space-y-3 p-4 bg-emerald-500/5 rounded-xl border border-emerald-500/10">
                      {(conflictResult.actionSteps ||
                        conflictResult.actionableSteps || [
                          "Acknowledge the stress both of you are under.",
                          "Use 'I feel' statements instead of assuming intent.",
                          "Schedule a 10-minute check-in window tonight."
                        ]).map((step: string, i: number) => (
                          <li key={i} className="flex gap-3 text-emerald-950 dark:text-emerald-100 font-medium">
                            <span className="shrink-0 w-6 h-6 rounded-full bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 flex items-center justify-center text-xs">{i + 1}</span>
                            <span className="mt-0.5">{step}</span>
                          </li>
                        ))}
                    </ul>
                  </motion.div>

                  <div className="flex justify-between items-center pt-8 border-t border-border/50">
                    <p className="text-xs text-muted-foreground italic max-w-sm">Disclaimer: AI guidance is not therapy. Seek professional help for serious matters.</p>
                    <div className="flex gap-2">
                      <Button variant="outline" size="icon" className="rounded-full shadow-sm"><ThumbsUp className="w-4 h-4" /></Button>
                      <Button variant="outline" size="icon" className="rounded-full shadow-sm"><ThumbsDown className="w-4 h-4" /></Button>
                    </div>
                  </div>
                  <div className="flex justify-center mt-4">
                    <Button variant="ghost" onClick={() => setConflictResult(null)}>Start Over</Button>
                  </div>
                </CardContent>
              </motion.div>
            )}
          </Card>
        </TabsContent>

        {/* TAB 2: GET ADVICE */}
        <TabsContent value="advice" className="focus-visible:ring-0">
          <Card className="border-border/40 shadow-sm bg-card/60 backdrop-blur-sm">
            <CardHeader>
              <CardTitle className="font-serif text-2xl flex items-center gap-2">
                <BrainCircuit className="w-5 h-5 text-purple-500" /> Seek Expert Advice
              </CardTitle>
              <CardDescription>Ask for relationship-focused tips on any category.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {!adviceResult && !getAdviceMutation.isPending && (
                <>
                  <div className="space-y-4">
                    <label className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">Select Topic</label>
                    <div className="flex flex-wrap gap-2">
                      {["Communication", "Trust", "Intimacy", "Fun & Date Ideas", "Long Distance", "Future Planning"].map((topic) => (
                        <button
                          key={topic}
                          onClick={() => setSelectedTopic(topic)}
                          className={`px-4 py-2 text-sm font-medium rounded-full transition-all border ${selectedTopic === topic
                            ? "bg-purple-100 dark:bg-purple-900 border-purple-500 text-purple-900 dark:text-purple-100 shadow-sm ring-1 ring-purple-500/50"
                            : "bg-background/50 border-border/50 text-muted-foreground hover:bg-muted"
                            }`}
                        >
                          {topic}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">Context (Optional)</label>
                    <Textarea
                      placeholder="Add specific details..."
                      className="bg-background/50 border-border/50 min-h-[100px] resize-none focus-visible:ring-purple-500/30 rounded-xl"
                      value={adviceContext}
                      onChange={(e) => setAdviceContext(e.target.value)}
                    />
                  </div>
                  <Button
                    onClick={handleGetAdvice}
                    disabled={getAdviceMutation.isPending}
                    className="w-full sm:w-auto rounded-full px-8 bg-purple-600 hover:bg-purple-700 text-white shadow-md shadow-purple-500/20"
                  >
                    <span className="flex items-center gap-2">
                      {getAdviceMutation.isPending && (
                        <svg className="animate-spin h-4 w-4"
                          xmlns="http://www.w3.org/2000/svg"
                          fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12"
                            r="10" stroke="currentColor" strokeWidth="4" />
                          <path className="opacity-75" fill="currentColor"
                            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                        </svg>
                      )}
                      {getAdviceMutation.isPending
                        ? "Getting Advice..." : "Get Personal Advice"}
                    </span>
                  </Button>
                </>
              )}

              {getAdviceMutation.isPending && (
                <TypingIndicator text="Consulting knowledge base..." />
              )}

              {adviceResult && (
                <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
                  <div className="flex gap-4">
                    <div className="w-10 h-10 rounded-full bg-purple-100 flex items-center justify-center shrink-0 shadow-sm border border-purple-200">
                      <BrainCircuit className="w-5 h-5 text-purple-600" />
                    </div>
                    <div className="bg-muted/40 p-6 rounded-2xl rounded-tl-sm border border-border/50 flex-1 space-y-4 shadow-sm relative">
                      <p className="text-foreground/90 font-medium leading-relaxed">
                        {adviceResult.advice || "To improve communication, try the '10-minute uninterrupted speaking' method. One partner talks for 10 minutes without interruption, then you swap. It naturally forces active listening."}
                      </p>
                    </div>
                  </div>
                  <div className="flex justify-between items-center pl-14">
                    <Button variant="outline" size="sm" className="rounded-full shadow-sm text-xs bg-background">
                      Save to Profile
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => { setAdviceResult(null); setSelectedTopic(null); setAdviceContext(""); }}>
                      Ask Another
                    </Button>
                  </div>
                </motion.div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 3: GENERATE QUESTION */}
        <TabsContent value="generator" className="focus-visible:ring-0">
          <Card className="border-border/40 shadow-sm bg-card/60 backdrop-blur-sm">
            <CardHeader className="text-center pb-2">
              <div className="w-12 h-12 bg-rose-100 dark:bg-rose-900/30 rounded-full flex items-center justify-center mx-auto mb-4 border border-rose-200 dark:border-rose-800">
                <PenLine className="w-6 h-6 text-rose-500" />
              </div>
              <CardTitle className="font-serif text-3xl">Generate a Custom Question</CardTitle>
              <CardDescription>Bored of the usual? Let AI craft a unique conversation starter.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-8 mt-6">

              {!generatedQuestion && !generateQuestionMutation.isPending && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex flex-wrap justify-center gap-3 max-w-xl mx-auto">
                  {["Our Future", "Childhood Memories", "Dreams", "Values", "Silly & Fun", "Deep & Intimate"].map((theme) => (
                    <button
                      key={theme}
                      onClick={() => handleGenerateQuestion(theme)}
                      className={`px-5 py-3 rounded-full font-medium transition-all shadow-sm ${selectedTheme === theme
                        ? "bg-rose-500 text-white shadow-rose-500/20 scale-105"
                        : "bg-background border border-border/50 hover:bg-rose-50 dark:hover:bg-rose-950 hover:border-rose-200"
                        }`}
                    >
                      {theme}
                    </button>
                  ))}
                </motion.div>
              )}

              {generateQuestionMutation.isPending && (
                <TypingIndicator text="Crafting the perfect question..." />
              )}

              {generatedQuestion && (
                <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="flex flex-col items-center text-center space-y-6">
                  <div className="p-8 md:p-12 bg-white dark:bg-card border-none shadow-xl ring-1 ring-border/50 rounded-[2rem] w-full max-w-2xl relative overflow-hidden group">
                    <div className="absolute top-0 right-0 w-32 h-32 bg-primary/5 rounded-bl-[100px] pointer-events-none" />
                    <h3 className="text-2xl md:text-4xl font-serif leading-tight">
                      "{generatedQuestion?.question || "If we were to completely redesign our weekends to maximize joy, what is the first thing we would change?"}"
                    </h3>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-4">
                    <Button
                      className="rounded-full shadow-lg h-12 px-8 bg-primary hover:bg-primary/90 text-white"
                    >
                      Use this question
                    </Button>
                    <Button
                      variant="outline"
                      className="rounded-full h-12 px-8"
                      onClick={() => setGeneratedQuestion(null)}
                      disabled={generateQuestionMutation.isPending}
                    >
                      <span className="flex items-center gap-2">
                        {generateQuestionMutation.isPending && (
                          <svg className="animate-spin h-4 w-4"
                            xmlns="http://www.w3.org/2000/svg"
                            fill="none" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12"
                              r="10" stroke="currentColor" strokeWidth="4" />
                            <path className="opacity-75" fill="currentColor"
                              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                          </svg>
                        )}
                        <RefreshCcw className="w-4 h-4" />
                        {generateQuestionMutation.isPending ? "Generating..." : "Generate Another"}
                      </span>
                    </Button>
                  </div>
                </motion.div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 4: HISTORY */}
        <TabsContent value="history" className="focus-visible:ring-0">
          <Card className="border-border/40 shadow-sm bg-card/60 backdrop-blur-sm">
            <CardHeader>
              <CardTitle className="font-serif text-2xl flex items-center gap-2">
                <MessageSquare className="w-5 h-5 text-zinc-500" /> Conversation History
              </CardTitle>
              <CardDescription>Your past AI insights and interactions.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {aiHistoryQuery.isLoading ? (
                <TypingIndicator text="Loading history..." />
              ) : aiHistoryQuery.data?.length ? (
                <div className="space-y-4">
                  {Object.entries(
                    aiHistoryQuery.data.reduce((acc: any, item: any) => {
                      if (!acc[item.session_id]) acc[item.session_id] = [];
                      acc[item.session_id].push(item);
                      return acc;
                    }, {})
                  ).map(([sessionId, messages]: [string, any]) => (
                    <details key={sessionId} className="group bg-muted/30 rounded-xl border border-border/50">
                      <summary className="flex items-center justify-between p-4 font-medium cursor-pointer list-none">
                        <div className="flex flex-col">
                          <span className="text-sm text-muted-foreground">
                            {new Date(messages[0]?.created_at).toLocaleDateString()}
                          </span>
                          <span className="text-foreground mt-1 truncate max-w-[280px] md:max-w-md">
                            {messages.find((m: any) => m.sender === 'user')?.message?.substring(0, 60) || "AI Session"}...
                          </span>
                        </div>
                        <span className="transition group-open:rotate-180">
                          <ChevronRight className="w-5 h-5" />
                        </span>
                      </summary>
                      <div className="p-4 pt-0 space-y-3 border-t border-border/50 mt-4">
                        {messages.sort((a: any, b: any) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()).map((m: any) => (
                          <div key={m.id} className={`p-3 rounded-lg text-sm ${m.sender === 'ai' ? 'bg-indigo-50 dark:bg-indigo-900/20 text-indigo-900 dark:text-indigo-100 border border-indigo-100 dark:border-indigo-800' : 'bg-muted max-w-[80%] ml-auto'}`}>
                            <p className={`font-semibold text-xs mb-1 opacity-70 ${m.sender !== 'ai' ? 'text-right' : ''}`}>{m.sender === 'ai' ? 'AI Assistant' : 'You'}</p>
                            <div className="whitespace-pre-wrap">{m.message}</div>
                          </div>
                        ))}
                      </div>
                    </details>
                  ))}
                </div>
              ) : (
                <p className="text-center text-muted-foreground py-8">Your AI conversations will appear here.</p>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </AnimatedPage>
  );
}

```

### 8. src/hooks/useAI.ts
```typescript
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

## 3. Challenge_Progress Schema Check

```json
challenge_progress rows: [
  {
    "id": "627efcf6-c5a1-4981-8af6-620f17b92b94",
    "couple_id": "6d07471c-28e0-4909-bbbd-3a4a8de5cd96",
    "challenge_id": "7ba6dea5-b23b-4731-b18c-44d36c590871",
    "current_day": 7,
    "completed": true,
    "last_activity": "2026-03-10T09:52:25.239+00:00"
  },
  {
    "id": "7bf0613b-34c5-4fc8-8aa2-1987792a9cb0",
    "couple_id": "6d07471c-28e0-4909-bbbd-3a4a8de5cd96",
    "challenge_id": "2eabe23f-7ac4-48b3-a526-97869e771fc4",
    "current_day": 1,
    "completed": false,
    "last_activity": "2026-03-10T10:37:05.462+00:00"
  }
]
challenges: [
  {
    "id": "7ba6dea5-b23b-4731-b18c-44d36c590871",
    "title": "7-Day Connection Reset",
    "description": "A week of intentional conversations and small acts to reconnect.",
    "duration_days": 7,
    "level": "easy",
    "active": true
  },
  {
    "id": "2eabe23f-7ac4-48b3-a526-97869e771fc4",
    "title": "14-Day Romance Builder",
    "description": "Two weeks of growing romance and intentional affection.",
    "duration_days": 14,
    "level": "medium",
    "active": true
  },
  {
    "id": "dd05a20a-4bee-430f-b2ce-fb30a2c22085",
    "title": "30-Day Relationship Reset",
    "description": "A deep month-long journey to strengthen every dimension of your relationship.",
    "duration_days": 30,
    "level": "deep",
    "active": true
  }
]
challenge_days sample: [
  {
    "id": "84a303e1-8218-4d09-9912-20d926ba4c41",
    "challenge_id": "7ba6dea5-b23b-4731-b18c-44d36c590871",
    "day_number": 1,
    "task": "Share three things you appreciate about your partner today."
  },
  {
    "id": "e4c4a59b-a2d0-4355-8911-73c96f8a47fd",
    "challenge_id": "7ba6dea5-b23b-4731-b18c-44d36c590871",
    "day_number": 2,
    "task": "Have a 15-minute conversation with no phones."
  },
  {
    "id": "588c86c4-802b-4d74-b54c-cfe149e511e9",
    "challenge_id": "7ba6dea5-b23b-4731-b18c-44d36c590871",
    "day_number": 3,
    "task": "Write your partner a short note telling them why you love them."
  },
  {
    "id": "05a5ad43-5264-4105-bc5f-34368aca058b",
    "challenge_id": "7ba6dea5-b23b-4731-b18c-44d36c590871",
    "day_number": 4,
    "task": "Ask your partner about their favorite memory of you both this year."
  },
  {
    "id": "a09304ec-c44b-4517-b506-b7cfc21e90be",
    "challenge_id": "7ba6dea5-b23b-4731-b18c-44d36c590871",
    "day_number": 5,
    "task": "Plan a small surprise for your partner — it can be tiny!"
  },
  {
    "id": "6b746b13-75a7-465f-9c19-b76b079b5680",
    "challenge_id": "7ba6dea5-b23b-4731-b18c-44d36c590871",
    "day_number": 6,
    "task": "Cook or order your partner's favorite meal together."
  },
  {
    "id": "3f3835bd-97c7-4ca9-9dea-8dbeaabf7dcc",
    "challenge_id": "7ba6dea5-b23b-4731-b18c-44d36c590871",
    "day_number": 7,
    "task": "Share your dreams and plans for the next year with each other."
  },
  {
    "id": "1409eaf0-6ad9-4033-873e-2f72a5178f69",
    "challenge_id": "2eabe23f-7ac4-48b3-a526-97869e771fc4",
    "day_number": 1,
    "task": "Send your partner a loving good morning message."
  },
  {
    "id": "25a4bb42-986d-4696-a0ab-d83893bae818",
    "challenge_id": "2eabe23f-7ac4-48b3-a526-97869e771fc4",
    "day_number": 2,
    "task": "Give your partner a genuine, specific compliment."
  },
  {
    "id": "892c8c2b-a94a-43b0-8d02-3fb584f5535c",
    "challenge_id": "2eabe23f-7ac4-48b3-a526-97869e771fc4",
    "day_number": 3,
    "task": "Hold hands during a walk or at home."
  }
]
```

## 4. TSC Check

```
Command completed successfully. No errors.
```
