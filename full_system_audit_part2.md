# System Audit Part 2


## FILE: src/app/(app)/mood/page.tsx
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
import { calculateMoodStreak } from "@/lib/utils";

const EMOJI_MAP = [
  { emoji: "😰", label: "Stressed", score: 1, color: "bg-rose-500" },
  { emoji: "😢", label: "Sad", score: 2, color: "bg-orange-400" },
  { emoji: "😐", label: "Okay", score: 3, color: "bg-amber-300" },
  { emoji: "😊", label: "Happy", score: 4, color: "bg-lime-400" },
  { emoji: "🥰", label: "Loved", score: 5, color: "bg-emerald-500" },
]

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

  const todayDate = format(new Date(), 'yyyy-MM-dd')
  const loggedToday = history.find((m: any) => {
    const d = m.loggedAt || m.date || ''
    return d.startsWith(todayDate)
  })
  const partnerLoggedToday = partnerHistory.find(
    (m: any) => {
      const d = m.loggedAt || m.date || ''
      return d.startsWith(todayDate)
    }
  )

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
          <span className="font-bold text-orange-700 dark:text-orange-400 font-mono tracking-tight">
            {calculateMoodStreak(history)} DAY LOGGING STREAK
          </span>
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
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-rose-500" />
              Stressed
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-orange-400" />
              Sad
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-amber-300" />
              Okay
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-lime-400" />
              Happy
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-emerald-500" />
              Loved
            </div>
          </div>
        </CardContent>
      </Card>

    </AnimatedPage>
  );
}

```


## FILE: src/app/(app)/challenges/page.tsx
```tsx
"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Trophy, CheckCircle2, Circle, Sparkles,
  Clock, Flame, AlertTriangle, Check,
  Info, RefreshCcw, Lock
} from "lucide-react";
import { format, formatDistanceToNow } from "date-fns";
import { useChallenges } from "@/hooks/useChallenges";
import { useAuthStore } from "@/store/auth.store";
import { Challenge } from "@/types/challenge.types";
import { supabase } from "@/lib/supabase";
import { AnimatedPage } from "@/components/shared/AnimatedPage";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { EmptyState } from "@/components/shared/EmptyState";
import { ConfettiCelebration } from "@/components/shared/ConfettiCelebration";
import {
  Tabs, TabsContent, TabsList, TabsTrigger
} from "@/components/ui/tabs";
import {
  Card, CardContent, CardHeader,
  CardTitle, CardDescription, CardFooter
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogHeader,
  DialogTitle, DialogDescription,
  DialogFooter, DialogTrigger
} from "@/components/ui/dialog";
import { toast } from "sonner";

export default function ChallengesPage() {
  const {
    challengesQuery,
    startChallengeMutation,
    approveDayMutation,
    abandonChallengeMutation,
  } = useChallenges();
  const { user } = useAuthStore();
  const [activeTab, setActiveTab] = useState("browse");
  const [showConfetti, setShowConfetti] = useState(false);
  const [todayTask, setTodayTask] = useState<string>('');
  const [missedDay, setMissedDay] = useState(false);
  const partnerName = user?.partner?.name ?? "Your Partner";

  const allChallenges: any[] = Array.isArray(
    challengesQuery.data
  ) ? challengesQuery.data : [];

  const active = allChallenges.find(
    c => c.status === 'active'
  ) ?? null;
  const available = allChallenges.filter(c => !c.status);
  const completed = allChallenges.filter(
    c => c.status === 'completed'
  );

  // Load today's task from challenge_days
  useEffect(() => {
    if (!active) return;
    const currentDay = (active.progress?.current_day || 0) + 1;

    supabase
      .from('challenge_days')
      .select('task')
      .eq('challenge_id', active.id)
      .eq('day_number', currentDay)
      .maybeSingle()
      .then(({ data }) => {
        setTodayTask(
          data?.task ||
          'Connect with your partner in a meaningful way today.'
        );
      });
  }, [active?.id, active?.progress?.current_day]);

  // Check if day was missed (36hr rule)
  useEffect(() => {
    const dayRef = active?.progress?.day_unlocked_at
      || active?.progress?.last_activity;
    if (!dayRef) return;
    const unlocked = new Date(dayRef);
    const hoursElapsed =
      (Date.now() - unlocked.getTime()) / (1000 * 60 * 60);
    const bothApproved = active.iApproved
      && active.partnerApproved;
    setMissedDay(hoursElapsed > 36 && !bothApproved);
  }, [active]);

  // Switch to active tab when challenge starts
  useEffect(() => {
    if (active) setActiveTab("active");
  }, [active?.id]);

  const handleStartChallenge = async (id: string) => {
    // Block if already active challenge
    if (active) {
      toast.error(
        'Finish your current challenge first! 💪'
      );
      return;
    }
    await startChallengeMutation.mutateAsync(id);
  };

  const handleApproveDay = async () => {
    if (!active) return;
    const result = await approveDayMutation
      .mutateAsync(active.id);
    if ((result as any)?.bothApproved) {
      setShowConfetti(true);
    }
  };

  const handleAbandon = async () => {
    if (!active) return;
    await abandonChallengeMutation.mutateAsync(active.id);
    setActiveTab("browse");
    setMissedDay(false);
  };

  const currentDay = active
    ? (active.progress?.current_day || 0) + 1
    : 0;
  const totalDays = active?.duration || 7;
  const progressPct = active
    ? ((active.progress?.current_day || 0) / totalDays) * 100
    : 0;

  // Time remaining display
  const dayRef2 = active?.progress?.day_unlocked_at
    || active?.progress?.last_activity;
  const timeRemaining = dayRef2
    ? (() => {
      const unlocked = new Date(dayRef2);
      const deadline = new Date(
        unlocked.getTime() + 36 * 60 * 60 * 1000
      );
      return deadline > new Date()
        ? formatDistanceToNow(deadline, { addSuffix: true })
        : null;
    })()
    : null;

  if (challengesQuery.isLoading) {
    return <AnimatedPage><PageSkeleton /></AnimatedPage>;
  }

  return (
    <AnimatedPage className="space-y-8 max-w-5xl mx-auto">
      <ConfettiCelebration
        trigger={showConfetti}
        onComplete={() => setShowConfetti(false)}
      />

      <div className="flex items-center justify-between">
        <h1 className="text-3xl md:text-4xl font-serif 
          font-bold text-foreground">
          Challenges
        </h1>
        <Badge
          variant="outline"
          className="px-4 py-1.5 bg-orange-50 
            dark:bg-orange-500/10 text-orange-600 
            border-orange-200 dark:border-orange-500/20"
        >
          <Trophy className="w-4 h-4 mr-2" />
          {completed.length} Badges Earned
        </Badge>
      </div>

      <Tabs
        value={activeTab}
        onValueChange={setActiveTab}
        className="w-full"
      >
        <TabsList className="bg-card border border-border/50 
          shadow-sm p-1"
        >
          <TabsTrigger value="browse" className="rounded-md">
            Browse
          </TabsTrigger>
          <TabsTrigger
            value="active"
            className="rounded-md relative"
          >
            Active
            {active && (
              <span className="absolute top-1.5 right-1.5 
                w-1.5 h-1.5 rounded-full bg-primary 
                animate-pulse"
              />
            )}
          </TabsTrigger>
          <TabsTrigger
            value="completed"
            className="rounded-md"
          >
            Completed
          </TabsTrigger>
        </TabsList>

        <div className="mt-8">

          {/* BROWSE TAB */}
          <TabsContent
            value="browse"
            className="focus-visible:ring-0 space-y-8"
          >
            {active && (
              <div className="bg-amber-50 dark:bg-amber-950/20 
                border border-amber-200 dark:border-amber-800/30 
                rounded-2xl p-4 flex items-center gap-3"
              >
                <Flame className="w-5 h-5 text-amber-500 
                  shrink-0"
                />
                <p className="text-sm font-medium 
                  text-amber-800 dark:text-amber-300"
                >
                  You have an active challenge. Complete it
                  before starting a new one!
                </p>
                <Button
                  size="sm"
                  variant="outline"
                  className="ml-auto shrink-0 rounded-full 
                    border-amber-300 text-amber-700"
                  onClick={() => setActiveTab("active")}
                >
                  View Active
                </Button>
              </div>
            )}

            <div className="grid md:grid-cols-2 
              lg:grid-cols-3 gap-6"
            >
              {allChallenges.filter(
                c => c.status !== 'active'
              ).map((challenge) => (
                <ChallengePreviewCard
                  key={challenge.id}
                  challenge={challenge}
                  hasActive={!!active}
                  onStart={() =>
                    handleStartChallenge(challenge.id)
                  }
                  isStarting={startChallengeMutation.isPending}
                  partnerName={partnerName}
                />
              ))}
            </div>
          </TabsContent>

          {/* ACTIVE TAB */}
          <TabsContent
            value="active"
            className="focus-visible:ring-0"
          >
            {!active ? (
              <EmptyState
                icon={<Flame className="w-12 h-12 
                  text-muted-foreground/50" />}
                title="No active challenge"
                description="Pick a challenge and grow closer 
                  together, one day at a time."
                actionLabel="Browse Challenges"
                onAction={() => setActiveTab("browse")}
              />
            ) : (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-6"
              >
                {/* Missed Day Warning */}
                {missedDay && (
                  <motion.div
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="bg-red-50 dark:bg-red-950/20 
                      border border-red-200 
                      dark:border-red-800/40 rounded-2xl p-5 
                      flex flex-col sm:flex-row items-start 
                      sm:items-center gap-4"
                  >
                    <AlertTriangle className="w-6 h-6 
                      text-red-500 shrink-0"
                    />
                    <div className="flex-1">
                      <p className="font-semibold text-red-700 
                        dark:text-red-400"
                      >
                        You missed yesterday's challenge 😔
                      </p>
                      <p className="text-sm text-red-600/80 
                        dark:text-red-400/70 mt-1"
                      >
                        That's okay — growth isn't always
                        linear. Restart or try a new challenge.
                      </p>
                    </div>
                    <div className="flex gap-2 shrink-0">
                      <Button
                        size="sm"
                        variant="outline"
                        className="rounded-full border-red-300 
                          text-red-600"
                        onClick={handleAbandon}
                      >
                        New Challenge
                      </Button>
                      <Button
                        size="sm"
                        className="rounded-full bg-red-500 
                          hover:bg-red-600 text-white"
                        onClick={async () => {
                          await abandonChallengeMutation
                            .mutateAsync(active.id);
                          await startChallengeMutation
                            .mutateAsync(active.id);
                        }}
                      >
                        Restart
                      </Button>
                    </div>
                  </motion.div>
                )}

                {/* Main Challenge Card */}
                <Card className="border-0 shadow-2xl 
                  bg-gradient-to-br from-card to-muted/30 
                  overflow-hidden ring-1 ring-border/50"
                >
                  <div className="h-2 w-full bg-gradient-to-r 
                    from-orange-400 via-rose-500 
                    to-purple-500"
                  />

                  <CardHeader className="pb-4">
                    <div className="flex justify-between 
                      items-start"
                    >
                      <div>
                        <CardTitle className="text-3xl 
                          md:text-4xl font-serif leading-tight"
                        >
                          {active.name}
                        </CardTitle>
                        <div className="flex items-center 
                          gap-2 text-muted-foreground 
                          mt-2 font-medium"
                        >
                          <Clock className="w-4 h-4" />
                          Day {currentDay} of {totalDays}
                        </div>
                      </div>

                      {/* Abandon button */}
                      <Dialog>
                        {/* @ts-ignore */}
                        <DialogTrigger asChild>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-muted-foreground 
                              rounded-full text-xs"
                          >
                            Give Up
                          </Button>
                        </DialogTrigger>
                        <DialogContent className="rounded-2xl">
                          <DialogHeader>
                            <DialogTitle>
                              Abandon this challenge?
                            </DialogTitle>
                            <DialogDescription>
                              Your progress will be lost. You
                              can start a new challenge right
                              after.
                            </DialogDescription>
                          </DialogHeader>
                          <DialogFooter className="gap-2">
                            {/* @ts-ignore */}
                            <DialogTrigger asChild>
                              <Button variant="ghost"
                                className="rounded-full"
                              >
                                Keep Going
                              </Button>
                            </DialogTrigger>
                            <Button
                              variant="destructive"
                              className="rounded-full"
                              onClick={handleAbandon}
                            >
                              Abandon
                            </Button>
                          </DialogFooter>
                        </DialogContent>
                      </Dialog>
                    </div>

                    {/* Progress bar */}
                    <div className="mt-4">
                      <div className="flex justify-between 
                        text-xs text-muted-foreground mb-2"
                      >
                        <span>Progress</span>
                        <span>{Math.round(progressPct)}%</span>
                      </div>
                      <div className="h-2 bg-muted 
                        rounded-full overflow-hidden"
                      >
                        <motion.div
                          className="h-full bg-gradient-to-r 
                            from-rose-400 to-purple-500 
                            rounded-full"
                          initial={{ width: 0 }}
                          animate={{
                            width: `${progressPct}%`
                          }}
                          transition={{ duration: 0.8 }}
                        />
                      </div>
                    </div>
                  </CardHeader>

                  <CardContent className="space-y-8">
                    {/* Days Grid */}
                    <div className="flex flex-wrap gap-2 
                      justify-start"
                    >
                      {Array.from(
                        { length: totalDays }, (_, i) => {
                          const dayNum = i + 1;
                          const isDone = dayNum <=
                            (active.progress?.current_day || 0);
                          const isToday = dayNum === currentDay;

                          return (
                            <div
                              key={dayNum}
                              className={`
                              w-9 h-9 rounded-full flex 
                              items-center justify-center 
                              text-xs font-bold border-2
                              ${isDone
                                  ? "bg-emerald-500 text-white border-emerald-500"
                                  : isToday
                                    ? "bg-primary/10 text-primary border-primary"
                                    : "bg-muted text-muted-foreground border-border/60"
                                }
                            `}
                            >
                              {isDone ? '✓' : dayNum}
                            </div>
                          );
                        })}
                    </div>

                    {/* Today's Mission */}
                    <div className="bg-background/80 
                      backdrop-blur-md rounded-2xl p-6 
                      border border-border/50 shadow-sm 
                      space-y-3"
                    >
                      <h4 className="font-bold text-sm 
                        uppercase tracking-widest text-primary 
                        flex items-center gap-2"
                      >
                        <Flame className="w-4 h-4" />
                        Today's Mission
                      </h4>
                      <p className="text-xl md:text-2xl 
                        font-serif text-foreground 
                        leading-relaxed"
                      >
                        {todayTask ||
                          'Loading today\'s mission...'}
                      </p>
                      {timeRemaining && !missedDay && (
                        <p className="text-xs 
                          text-muted-foreground"
                        >
                          ⏱ Deadline: {timeRemaining}
                        </p>
                      )}
                    </div>

                    {/* Dual Approval System */}
                    <div className="grid grid-cols-2 gap-4">
                      {/* Your approval */}
                      <div className={`rounded-xl p-4 
                        border flex flex-col items-center 
                        gap-3 text-center transition-all
                        ${active.iApproved
                          ? 'bg-emerald-50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/40'
                          : 'bg-muted/40 border-border/50'}`}
                      >
                        <p className="font-semibold text-sm">
                          You
                        </p>
                        {active.iApproved ? (
                          <div className="flex items-center 
                            gap-2 text-emerald-600 font-medium"
                          >
                            <CheckCircle2 className="w-5 h-5" />
                            Approved!
                          </div>
                        ) : (
                          <Button
                            onClick={handleApproveDay}
                            disabled={approveDayMutation
                              .isPending}
                            className="rounded-full shadow-sm 
                              bg-primary hover:bg-primary/90 
                              text-white text-sm"
                          >
                            <Check className="w-4 h-4 mr-1" />
                            Mark Done
                          </Button>
                        )}
                      </div>

                      {/* Partner approval */}
                      <div className={`rounded-xl p-4 
                        border flex flex-col items-center 
                        gap-3 text-center transition-all
                        ${active.partnerApproved
                          ? 'bg-emerald-50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/40'
                          : 'bg-muted/40 border-border/50 opacity-60'}`}
                      >
                        <p className="font-semibold text-sm">
                          {partnerName}
                        </p>
                        {active.partnerApproved ? (
                          <div className="flex items-center 
                            gap-2 text-emerald-600 font-medium"
                          >
                            <CheckCircle2 className="w-5 h-5" />
                            Approved!
                          </div>
                        ) : (
                          <div className="flex items-center 
                            gap-2 text-muted-foreground 
                            text-sm font-medium"
                          >
                            <Circle className="w-4 h-4" />
                            Waiting...
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Both approved message */}
                    {active.iApproved &&
                      active.partnerApproved && (
                        <div className="text-center 
                        text-emerald-600 font-semibold 
                        animate-pulse"
                        >
                          ✨ Both approved! Day advancing...
                        </div>
                      )}

                    {/* Only you approved */}
                    {active.iApproved &&
                      !active.partnerApproved && (
                        <p className="text-center text-sm 
                        text-muted-foreground"
                        >
                          Waiting for {partnerName} to approve.
                          They'll be notified! 📱
                        </p>
                      )}
                  </CardContent>
                </Card>
              </motion.div>
            )}
          </TabsContent>

          {/* COMPLETED TAB */}
          <TabsContent
            value="completed"
            className="focus-visible:ring-0"
          >
            {completed.length === 0 ? (
              <EmptyState
                icon={<Trophy className="w-12 h-12 
                  text-muted-foreground/50" />}
                title="Trophy Shelf Empty"
                description="Complete your first challenge 
                  to earn a permanent badge here."
                actionLabel="Find a Challenge"
                onAction={() => setActiveTab("browse")}
              />
            ) : (
              <div className="grid grid-cols-1 
                md:grid-cols-2 gap-6"
              >
                {completed.map((comp: any, i: number) => (
                  <motion.div
                    key={comp.id}
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: i * 0.1 }}
                    className="group relative"
                  >
                    <Card className="flex flex-col 
                      items-center justify-center p-8 
                      text-center border-amber-200/50 
                      bg-gradient-to-br from-card/80 
                      to-amber-50/30 shadow-sm"
                    >
                      <div className="w-20 h-20 rounded-full 
                        bg-gradient-to-br from-amber-300 
                        to-orange-500 flex items-center 
                        justify-center mb-4 shadow-lg"
                      >
                        <Trophy className="w-10 h-10 
                          text-white"
                        />
                      </div>
                      <h4 className="font-serif text-xl 
                        font-bold mb-1"
                      >
                        {comp.name}
                      </h4>
                      <p className="text-sm 
                        text-muted-foreground mb-4"
                      >
                        {comp.duration}-day challenge
                      </p>
                      <Badge className="bg-emerald-100 
                        text-emerald-700 border-0"
                      >
                        <Sparkles className="w-3 h-3 mr-1" />
                        Completed Together
                      </Badge>
                    </Card>
                  </motion.div>
                ))}
              </div>
            )}
          </TabsContent>

        </div>
      </Tabs>
    </AnimatedPage >
  );
}

function ChallengePreviewCard({
  challenge, hasActive, onStart, isStarting, partnerName
}: {
  challenge: any;
  hasActive: boolean;
  onStart: () => void;
  isStarting: boolean;
  partnerName: string;
}) {
  const difficultyColors: Record<string, string> = {
    easy: 'text-emerald-500',
    medium: 'text-amber-500',
    hard: 'text-red-500',
    deep: 'text-purple-500',
  };

  return (
    <Card className="flex flex-col border-border/40 
      hover:border-border transition-colors shadow-sm 
      bg-card/60 backdrop-blur-sm"
    >
      <CardHeader>
        <div className="flex justify-between 
          items-start mb-1"
        >
          <Badge variant="secondary"
            className="bg-primary/10 text-primary"
          >
            {challenge.difficulty}
          </Badge>
          <span className={`text-xs font-semibold 
            ${difficultyColors[challenge.difficulty]
            || 'text-muted-foreground'}`}
          >
            {challenge.duration}d
          </span>
        </div>
        <CardTitle className="text-xl font-serif 
          leading-tight mt-2"
        >
          {challenge.name}
        </CardTitle>
      </CardHeader>
      <CardContent className="flex-1">
        <p className="text-sm text-muted-foreground 
          leading-relaxed line-clamp-3"
        >
          {challenge.description}
        </p>
      </CardContent>
      <CardFooter>
        {challenge.status === 'completed' ? (
          <Button disabled className="w-full rounded-xl 
            bg-emerald-50 text-emerald-600"
          >
            <Trophy className="w-4 h-4 mr-2" />
            Completed
          </Button>
        ) : hasActive ? (
          <Button disabled className="w-full rounded-xl 
            bg-muted text-muted-foreground"
          >
            <Lock className="w-4 h-4 mr-2" />
            Finish Active First
          </Button>
        ) : (
          <Dialog>
            {/* @ts-ignore */}
            <DialogTrigger asChild>
              <Button className="w-full rounded-xl 
                bg-primary hover:bg-primary/90 text-white"
              >
                Start Challenge
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md 
              rounded-[2rem] p-8"
            >
              <DialogHeader>
                <DialogTitle className="text-3xl 
                  font-serif"
                >
                  {challenge.name}
                </DialogTitle>
                <DialogDescription className="text-base 
                  pt-2"
                >
                  {challenge.description}
                </DialogDescription>
              </DialogHeader>
              <div className="bg-muted/40 p-4 rounded-xl 
                border border-border/50 my-4 flex 
                items-start gap-3"
              >
                <Info className="w-5 h-5 text-primary 
                  shrink-0 mt-0.5"
                />
                <p className="text-sm font-medium 
                  leading-relaxed"
                >
                  Both you and {partnerName} will need
                  to approve each day. Both approvals
                  unlock the next day. Miss a day and
                  you'll be prompted to restart.
                </p>
              </div>
              <DialogFooter className="gap-4 mt-2">
                {/* @ts-ignore */}
                <DialogTrigger asChild>
                  <Button variant="ghost"
                    className="rounded-full"
                  >
                    Cancel
                  </Button>
                </DialogTrigger>
                <Button
                  onClick={onStart}
                  disabled={isStarting}
                  className="rounded-full bg-primary 
                    hover:bg-primary/90 text-white"
                >
                  {isStarting
                    ? 'Starting...'
                    : 'Start Together 🔥'}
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


## FILE: src/app/(app)/ai/page.tsx
```tsx
"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { BrainCircuit, MessageSquare, Search, Sparkles, RefreshCcw, ThumbsUp, ThumbsDown, ChevronRight, PenLine, Check, Copy } from "lucide-react";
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

  // Two-sided conflict state
  const [conflictStep, setConflictStep] = useState<
    'my_side' | 'waiting' | 'partner_side' | 'result'
  >('my_side');
  const [myPerspective, setMyPerspective] = useState('');
  const [partnerPerspective, setPartnerPerspective] = useState('');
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
  const handleSubmitMyPerspective = () => {
    if (myPerspective.length < 30) {
      toast.error('Please describe in more detail (min 30 chars)');
      return;
    }
    setConflictStep('waiting');
    toast.success("Your side saved. Now ask " + partnerName + " to add their perspective.");
  };

  const handleAnalyzeConflict = async () => {
    if (partnerPerspective.length < 30) {
      toast.error('Partner perspective needed (min 30 chars)');
      return;
    }
    try {
      const res = await analyzeConflictMutation.mutateAsync({
        situation: myPerspective,
        partnerPov: partnerPerspective,
      });
      if (res) {
        setConflictResult(res);
        setConflictStep('result');
      }
    } catch (err: any) {
      toast.error(err?.message || "AI analysis failed.");
    }
  };

  const resetConflict = () => {
    setConflictStep('my_side');
    setMyPerspective('');
    setPartnerPerspective('');
    setConflictResult(null);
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

            <div className="min-h-[40px] flex items-center">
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
                  className="text-sm md:text-base text-indigo-900/90 dark:text-indigo-200/90 leading-relaxed font-medium line-clamp-3"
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
            <CardHeader>
              <CardTitle className="font-serif text-2xl flex items-center gap-2">
                <MessageSquare className="w-5 h-5 text-primary" />
                Conflict Analysis
              </CardTitle>
              <CardDescription>
                Both perspectives analyzed by AI — like having a couples therapist in your pocket.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">

              {/* Step indicator */}
              {conflictStep !== 'result' && (
                <div className="flex items-center gap-2 mb-6">
                  {['my_side', 'waiting', 'partner_side'].map((step, i) => (
                    <div key={step} className="flex items-center gap-2">
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all ${conflictStep === step
                          ? 'bg-primary text-white shadow-md'
                          : ['waiting', 'partner_side', 'result'].indexOf(conflictStep) > i
                            ? 'bg-emerald-500 text-white'
                            : 'bg-muted text-muted-foreground'
                        }`}>
                        {['waiting', 'partner_side', 'result'].indexOf(conflictStep) > i ? '✓' : i + 1}
                      </div>
                      <span className={`text-xs font-medium hidden sm:block ${conflictStep === step ? 'text-foreground' : 'text-muted-foreground'}`}>
                        {step === 'my_side' ? 'Your Side' : step === 'waiting' ? "Partner's Side" : 'Analysis'}
                      </span>
                      {i < 2 && <div className="w-8 h-px bg-border mx-1" />}
                    </div>
                  ))}
                </div>
              )}

              {/* STEP 1: My side */}
              {conflictStep === 'my_side' && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
                  <div>
                    <label className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-2 block">
                      Your perspective
                    </label>
                    <Textarea
                      placeholder="Describe what happened from your point of view. How did it make you feel? What do you need?"
                      className="min-h-[180px] text-base resize-none bg-background/50 border-border/60 focus-visible:ring-primary/20 rounded-xl"
                      value={myPerspective}
                      onChange={(e) => setMyPerspective(e.target.value)}
                    />
                    <p className="text-xs text-muted-foreground mt-2 text-right">
                      {myPerspective.length}/30 min
                    </p>
                  </div>
                  <Button
                    onClick={handleSubmitMyPerspective}
                    className="rounded-full px-8"
                  >
                    Save My Side →
                  </Button>
                </motion.div>
              )}

              {/* STEP 2: Waiting for partner */}
              {conflictStep === 'waiting' && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
                  <div className="bg-muted/30 rounded-2xl p-4 border border-border/50">
                    <p className="text-sm font-semibold text-muted-foreground mb-1">Your perspective (saved)</p>
                    <p className="text-foreground leading-relaxed">{myPerspective}</p>
                  </div>

                  <div className="text-center py-4">
                    <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
                      <MessageSquare className="w-8 h-8 text-primary" />
                    </div>
                    <p className="font-semibold text-foreground mb-1">
                      Now ask {partnerName} to share their side
                    </p>
                    <p className="text-sm text-muted-foreground">
                      Hand the phone/laptop to {partnerName}, or they can open the app and add their perspective below.
                    </p>
                  </div>

                  <div className="space-y-4">
                    <label className="text-sm font-semibold text-muted-foreground uppercase tracking-wider block">
                      {partnerName}'s perspective
                    </label>
                    <Textarea
                      placeholder={`${partnerName}, describe what happened from your point of view. How did it make you feel?`}
                      className="min-h-[180px] text-base resize-none bg-background/50 border-border/60 rounded-xl"
                      value={partnerPerspective}
                      onChange={(e) => setPartnerPerspective(e.target.value)}
                    />
                  </div>

                  <div className="flex gap-3">
                    <Button
                      variant="ghost"
                      onClick={() => setConflictStep('my_side')}
                      className="rounded-full"
                    >
                      ← Edit My Side
                    </Button>
                    <Button
                      onClick={handleAnalyzeConflict}
                      disabled={analyzeConflictMutation.isPending || partnerPerspective.length < 30}
                      className="rounded-full px-8 flex-1"
                    >
                      {analyzeConflictMutation.isPending ? (
                        <span className="flex items-center gap-2">
                          <svg className="animate-spin h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                          </svg>
                          Analyzing both sides...
                        </span>
                      ) : 'Analyze Both Sides 🔍'}
                    </Button>
                  </div>
                </motion.div>
              )}

              {/* LOADING */}
              {analyzeConflictMutation.isPending && (
                <TypingIndicator text="Reading both hearts carefully..." />
              )}

              {/* STEP 3: Results */}
              {conflictStep === 'result' && conflictResult && !analyzeConflictMutation.isPending && (
                <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">

                  {/* Severity badge */}
                  {conflictResult.severity && (
                    <div className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-semibold ${conflictResult.severity === 'low' ? 'bg-emerald-100 text-emerald-700' :
                        conflictResult.severity === 'medium' ? 'bg-amber-100 text-amber-700' :
                          conflictResult.severity === 'high' ? 'bg-orange-100 text-orange-700' :
                            'bg-red-100 text-red-700'
                      }`}>
                      {conflictResult.severity === 'low' && '💚 Minor Friction'}
                      {conflictResult.severity === 'medium' && '💛 Needs Attention'}
                      {conflictResult.severity === 'high' && '🧡 Serious Tension'}
                      {conflictResult.severity === 'critical' && '❤️ Critical — Please Seek Help'}
                    </div>
                  )}

                  {/* Root cause */}
                  <div className="bg-muted/30 rounded-2xl p-5 border border-border/50 space-y-2">
                    <h4 className="font-semibold text-sm uppercase tracking-wider text-muted-foreground">Root Cause</h4>
                    <p className="text-foreground font-medium leading-relaxed">{conflictResult.rootCause}</p>
                  </div>

                  {/* Both perspectives */}
                  <div className="grid sm:grid-cols-2 gap-4">
                    <div className="bg-blue-50 dark:bg-blue-950/20 rounded-2xl p-5 border border-blue-100 dark:border-blue-900/30 space-y-2">
                      <h4 className="font-semibold text-sm text-blue-700 dark:text-blue-400">Your Side</h4>
                      <p className="text-sm text-foreground/80 leading-relaxed">{conflictResult.partner1Analysis}</p>
                    </div>
                    <div className="bg-purple-50 dark:bg-purple-950/20 rounded-2xl p-5 border border-purple-100 dark:border-purple-900/30 space-y-2">
                      <h4 className="font-semibold text-sm text-purple-700 dark:text-purple-400">{partnerName}'s Side</h4>
                      <p className="text-sm text-foreground/80 leading-relaxed">{conflictResult.partner2Analysis}</p>
                    </div>
                  </div>

                  {/* Common ground */}
                  {conflictResult.commonGround && (
                    <div className="bg-emerald-50 dark:bg-emerald-950/20 rounded-2xl p-5 border border-emerald-100 dark:border-emerald-900/30">
                      <h4 className="font-semibold text-sm text-emerald-700 dark:text-emerald-400 mb-2">💚 Common Ground</h4>
                      <p className="text-sm text-foreground/80">{conflictResult.commonGround}</p>
                    </div>
                  )}

                  {/* Action steps */}
                  {conflictResult.actionSteps?.length > 0 && (
                    <div className="space-y-3">
                      <h4 className="font-semibold text-sm uppercase tracking-wider text-muted-foreground">Action Steps</h4>
                      {conflictResult.actionSteps.map((step: string, i: number) => (
                        <div key={i} className="flex items-start gap-3 p-3 bg-background/60 rounded-xl border border-border/40">
                          <div className="w-6 h-6 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">{i + 1}</div>
                          <p className="text-sm text-foreground/90">{step}</p>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Follow-up questions */}
                  {conflictResult.followUpQuestions?.length > 0 && (
                    <div className="space-y-3">
                      <h4 className="font-semibold text-sm uppercase tracking-wider text-muted-foreground">Reflect On This</h4>
                      {conflictResult.followUpQuestions.map((q: string, i: number) => (
                        <div key={i} className="p-3 bg-muted/30 rounded-xl border border-border/40 italic text-sm text-foreground/80">
                          "{q}"
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Professional help */}
                  {conflictResult.professionalHelp && (
                    <div className="bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800/40 rounded-2xl p-5">
                      <p className="font-semibold text-red-700 dark:text-red-400 mb-1">⚠️ Professional Support Recommended</p>
                      <p className="text-sm text-red-600/80 dark:text-red-400/70">
                        Based on what's shared, speaking with a licensed couples therapist would be genuinely helpful. There's no shame — it's the bravest thing a couple can do.
                      </p>
                    </div>
                  )}

                  <div className="flex justify-between items-center pt-4 border-t border-border/50">
                    <p className="text-xs text-muted-foreground italic">AI guidance is not therapy.</p>
                    <Button variant="ghost" onClick={resetConflict} className="rounded-full text-sm">
                      Start Over
                    </Button>
                  </div>
                </motion.div>
              )}

            </CardContent>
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
                      onClick={() => {
                        if (generatedQuestion?.question) {
                          navigator.clipboard.writeText(
                            generatedQuestion.question
                          ).then(() => {
                            toast.success(
                              'Question copied! Use it on your next date night 💕'
                            )
                          }).catch(() => {
                            toast.success('Question ready to use! 💕')
                          })
                        }
                      }}
                    >
                      <Copy className="w-4 h-4 mr-2" />
                      Copy Question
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
                        <span className="transition">
                          <ChevronRight className={`w-5 h-5 transition-transform duration-200 group-open:rotate-90`} />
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


## FILE: src/app/(app)/questions/page.tsx
```tsx
"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Heart, Send, History, Sparkles, Lock, Unlock } from "lucide-react";
import { useAuthStore } from "@/store/auth.store";
import { useDailyQuestion, useQuestionHistory } from "@/hooks/useDailyQuestion";
import { AnimatedPage } from "@/components/shared/AnimatedPage";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Search as SearchIcon } from "lucide-react";
import { format } from "date-fns";

export default function QuestionsPage() {
  const { user } = useAuthStore();
  const { dailyQuestionQuery, submitAnswerMutation } = useDailyQuestion();
  const { data: historyData = [], isLoading: isHistoryLoading } = useQuestionHistory();

  const [draft, setDraft] = useState("");
  const [isRevealed, setIsRevealed] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterCategory, setFilterCategory] = useState("All");
  const [sortOrder, setSortOrder] = useState<"newest" | "oldest">("newest");

  // Derived state
  const question = dailyQuestionQuery.data?.question;
  const answers = dailyQuestionQuery.data?.answers || [];
  const myAnswer = answers.find(a => a.userId === user?.id);
  const partnerAnswer = answers.find(a => a.userId !== user?.id);
  const isBothAnswered = !!myAnswer && !!partnerAnswer;
  const partnerName = user?.partner?.name ?? "Your Partner";

  const draftKey = `question_draft_${question?.id || 'temp'}`;

  // Load draft from localStorage on mount
  useEffect(() => {
    if (question && !myAnswer) {
      const savedDraft = localStorage.getItem(draftKey);
      if (savedDraft) setDraft(savedDraft);
    }
  }, [question, myAnswer, draftKey]);

  // Save to draft whenever typing
  const handleTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value;
    setDraft(val);
    localStorage.setItem(draftKey, val);
  };

  const handleSubmit = async () => {
    if (!draft.trim() || !question) return;
    await submitAnswerMutation.mutateAsync({ questionId: question.id, answer: draft });
    localStorage.removeItem(draftKey);
  };

  if (dailyQuestionQuery.isLoading) {
    return <PageSkeleton />;
  }

  // --- HISTORY DATA LOGIC ---
  const filteredHistory = historyData.filter((item: any) => {
    if (filterCategory !== "All" && item.category !== filterCategory) return false;
    if (searchQuery && !item.question.toLowerCase().includes(searchQuery.toLowerCase())) return false;
    return true;
  }).sort((a: any, b: any) => {
    const d1 = new Date(a.date).getTime();
    const d2 = new Date(b.date).getTime();
    return sortOrder === "newest" ? d2 - d1 : d1 - d2;
  });

  const categories = ["All", "intimacy", "fun", "future", "values", "memory"];

  const getCategoryColor = (cat: string) => {
    switch (cat) {
      case "intimacy": return "bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-900/40 dark:text-rose-300";
      case "fun": return "bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-900/40 dark:text-amber-300";
      case "future": return "bg-blue-100 text-blue-700 border-blue-200 dark:bg-blue-900/40 dark:text-blue-300";
      case "values": return "bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-900/40 dark:text-emerald-300";
      case "memory": return "bg-purple-100 text-purple-700 border-purple-200 dark:bg-purple-900/40 dark:text-purple-300";
      default: return "bg-muted text-muted-foreground border-border";
    }
  };

  // --- UI STATES ---

  // State A: I haven't answered yet
  const renderNotAnswered = () => (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="max-w-2xl mx-auto mt-8"
    >
      <Card className="border-0 shadow-xl bg-card/60 backdrop-blur-xl ring-1 ring-border/50">
        <CardHeader className="text-center pb-2">
          <Badge variant="outline" className="mx-auto bg-primary/10 text-primary border-primary/20 mb-4 px-4 py-1">
            Question of the Day
          </Badge>
          <h2 className="text-3xl md:text-4xl font-serif text-foreground leading-tight">
            {question?.question || "What is a small moment from our early dating days that you still think about?"}
          </h2>
        </CardHeader>
        <CardContent className="mt-8">
          <div className="relative">
            <Textarea
              value={draft}
              onChange={handleTextChange}
              placeholder="Start typing your thoughts..."
              className="min-h-[150px] text-lg bg-background/50 border-border/50 focus-visible:ring-primary/20 resize-none rounded-xl"
            />
            <div className="absolute bottom-3 right-3 text-xs font-medium flex items-center gap-2">
              {draft.length > 50 && (
                <span className="text-emerald-500 animate-pulse">
                  {draft.length > 150 ? "Beautifully detailed! ✨" : "Good detail! 👍"}
                </span>
              )}
              <span className="text-muted-foreground">
                {draft.length} chars
              </span>
            </div>
          </div>
        </CardContent>
        <CardFooter className="flex justify-end pt-4">
          <Button
            onClick={handleSubmit}
            disabled={!draft.trim() || submitAnswerMutation.isPending}
            className="rounded-full px-8 shadow-md"
          >
            {submitAnswerMutation.isPending ? "Saving..." : "Lock Answer"}
            <Lock className="ml-2 w-4 h-4" />
          </Button>
        </CardFooter>
      </Card>
      {partnerAnswer && (
        <p className="text-center text-sm font-medium text-emerald-600 dark:text-emerald-400 mt-6 animate-pulse">
          ✨ {partnerName} has already answered. Submit yours to see it!
        </p>
      )}
    </motion.div>
  );

  // State B: I answered, waiting for partner
  const renderWaitingForPartner = () => (
    <div className="max-w-2xl mx-auto space-y-8 mt-8">
      <Card className="border-0 shadow-md bg-muted/30 border-l-4 border-l-primary/50 relative overflow-hidden">
        <div className="absolute inset-0 bg-[linear-gradient(45deg,transparent_25%,rgba(68,68,68,.05)_50%,transparent_75%,transparent_100%)] bg-[length:250px_250px] animate-[bg-pan_3s_linear_infinite]" />
        <CardContent className="p-6 relative z-10">
          <Badge className="mb-4 bg-muted text-muted-foreground hover:bg-muted">Your Answer</Badge>
          <p className="text-lg font-medium italic">"{myAnswer?.answer}"</p>
        </CardContent>
      </Card>

      <motion.div
        animate={{ y: [0, -5, 0] }}
        transition={{ repeat: Infinity, duration: 3, ease: "easeInOut" }}
      >
        <Card className="border border-dashed border-primary/40 shadow-sm bg-primary/5 flex flex-col items-center justify-center p-12 text-center h-[200px]">
          <div className="flex gap-2 mb-4">
            <div className="w-2 h-2 rounded-full bg-primary/40 animate-bounce" style={{ animationDelay: '0s' }} />
            <div className="w-2 h-2 rounded-full bg-primary/60 animate-bounce" style={{ animationDelay: '0.2s' }} />
            <div className="w-2 h-2 rounded-full bg-primary animate-bounce" style={{ animationDelay: '0.4s' }} />
          </div>
          <p className="text-primary font-medium">Waiting for {partnerName} to answer...</p>
          <p className="text-xs text-muted-foreground mt-2">Checking automatically every 30 seconds</p>
        </Card>
      </motion.div>
    </div>
  );

  // State C: Both Answered - Reveal Mechanics
  const renderReveal = () => (
    <div className="max-w-4xl mx-auto mt-4 space-y-8">
      <div className="text-center space-y-2 mb-8">
        <Badge className="bg-emerald-500/10 text-emerald-600 hover:bg-emerald-500/20 border-0 mb-2 px-4 py-1">
          <Sparkles className="w-3 h-3 mr-1" /> Both Answered
        </Badge>
        <h2 className="text-3xl md:text-4xl font-serif text-foreground">
          {question?.question}
        </h2>
      </div>

      <AnimatePresence mode="wait">
        {!isRevealed ? (
          <motion.div
            key="hidden"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, filter: "blur(10px)" }}
            className="flex justify-center"
          >
            <Button
              onClick={() => setIsRevealed(true)}
              size="lg"
              className="h-32 w-full max-w-sm rounded-[2rem] text-xl font-serif shadow-xl shadow-primary/20 hover:scale-105 transition-all bg-gradient-to-br from-primary to-accent border-0 group"
            >
              <span className="flex flex-col items-center gap-3">
                <Unlock className="w-8 h-8 group-hover:animate-bounce" />
                Tap to Reveal Answers
              </span>
            </Button>
          </motion.div>
        ) : (
          <motion.div
            key="revealed"
            initial={{ opacity: 0, rotateX: 90 }}
            animate={{ opacity: 1, rotateX: 0 }}
            transition={{ duration: 0.8, type: "spring", bounce: 0.4 }}
            className="grid md:grid-cols-2 gap-6 perspective-1000" // Required for 3D flip effect conceptually
          >
            <Card className="border-0 shadow-lg bg-card/80 backdrop-blur-sm relative overflow-visible transform-gpu">
              <div className="absolute -top-5 left-6 shadow-sm border border-border/50 bg-background rounded-full px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-primary" />
                You
              </div>
              <CardContent className="pt-8 pb-6 px-6">
                <p className="text-lg leading-relaxed">{myAnswer?.answer}</p>
              </CardContent>
            </Card>

            <Card className="border-0 shadow-lg bg-card/80 backdrop-blur-sm ring-1 ring-accent/20 relative overflow-visible transform-gpu">
              <div className="absolute -top-5 left-6 shadow-sm border border-border/50 bg-background rounded-full px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-accent" />
                {partnerName}
              </div>
              <CardContent className="pt-8 pb-6 px-6">
                <p className="text-lg leading-relaxed">{partnerAnswer?.answer}</p>
              </CardContent>
              <CardFooter className="bg-muted/30 border-t border-border/40 py-3 flex justify-between rounded-b-xl">
                <p className="text-xs text-muted-foreground font-medium">React to this answer:</p>
                <div className="flex gap-2">
                  {["❤️", "😂", "🥺", "🔥"].map(emoji => (
                    <button key={emoji} className="text-lg hover:scale-125 transition-transform hover:bg-background rounded-full w-8 h-8 flex items-center justify-center">
                      {emoji}
                    </button>
                  ))}
                </div>
              </CardFooter>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );

  return (
    <AnimatedPage>
      <Tabs defaultValue="today" className="w-full">
        <div className="flex justify-center mb-8">
          <TabsList className="bg-muted/50 p-1 rounded-full border border-border/50 shadow-sm">
            <TabsTrigger value="today" className="rounded-full px-8 data-[state=active]:bg-background data-[state=active]:shadow-sm">
              Today's Question
            </TabsTrigger>
            <TabsTrigger value="history" className="rounded-full px-8 data-[state=active]:bg-background data-[state=active]:shadow-sm">
              <History className="w-4 h-4 mr-2" />
              Journal History
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="today" className="mt-0 focus-visible:ring-0">
          {!myAnswer
            ? renderNotAnswered()
            : !partnerAnswer
              ? renderWaitingForPartner()
              : renderReveal()
          }
        </TabsContent>

        <TabsContent value="history" className="mt-0 focus-visible:ring-0 max-w-4xl mx-auto space-y-6">
          {isHistoryLoading ? (
            <div className="space-y-4">
              <PageSkeleton />
            </div>
          ) : historyData.length === 0 ? (
            <Card className="bg-card/50 backdrop-blur-sm border-dashed">
              <CardContent className="flex flex-col items-center justify-center py-20 text-center space-y-4">
                <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center mb-2">
                  <History className="w-8 h-8 text-muted-foreground" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-xl font-serif font-medium">Your Journal is starting</h3>
                  <p className="text-muted-foreground max-w-sm">
                    Complete today's question with {partnerName} to unlock your first memory timeline entry.
                  </p>
                </div>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row gap-4 justify-between items-start sm:items-center">
                <div className="relative w-full sm:max-w-xs">
                  <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    placeholder="Search questions..."
                    className="pl-9 bg-card/50 backdrop-blur-sm border-border/50 rounded-full"
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                  />
                </div>
                <div className="flex gap-2 w-full sm:w-auto overflow-x-auto pb-2 sm:pb-0 scrollbar-none shrink-0">
                  <Button
                    variant="outline"
                    size="sm"
                    className={`rounded-full shrink-0 ${sortOrder === "newest" ? "bg-primary text-white border-primary" : ""}`}
                    onClick={() => setSortOrder("newest")}
                  >
                    Newest
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className={`rounded-full shrink-0 ${sortOrder === "oldest" ? "bg-primary text-white border-primary" : ""}`}
                    onClick={() => setSortOrder("oldest")}
                  >
                    Oldest
                  </Button>
                </div>
              </div>

              <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-none">
                {categories.map(cat => (
                  <button
                    key={cat}
                    onClick={() => setFilterCategory(cat)}
                    className={`px-4 py-1.5 text-sm font-medium rounded-full whitespace-nowrap border capitalize transition-colors ${filterCategory === cat ? "bg-primary text-primary-foreground border-primary shadow-sm" : "bg-card/50 border-border/50 text-muted-foreground hover:bg-muted"}`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <div className="space-y-8 relative before:absolute before:inset-0 before:ml-5 before:-translate-x-px md:before:mx-auto md:before:translate-x-0 before:h-full before:w-0.5 before:bg-gradient-to-b before:from-transparent before:via-border before:to-transparent">
                {filteredHistory.length === 0 ? (
                  <div className="text-center py-12 text-muted-foreground">
                    No questions matched your search criteria.
                  </div>
                ) : (
                  filteredHistory.map((item: any, i: number) => (
                    <motion.div
                      key={item.id}
                      initial={{ opacity: 0, y: 20 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true, margin: "-50px" }}
                      className="relative flex items-center justify-between md:justify-normal md:odd:flex-row-reverse group is-active"
                    >
                      <div className="flex items-center justify-center w-10 h-10 rounded-full border-4 border-background bg-muted text-muted-foreground shadow shrink-0 md:order-1 md:group-odd:-translate-x-1/2 md:group-even:translate-x-1/2">
                        <div className={`w-3 h-3 rounded-full ${getCategoryColor(item.category).split(' ')[0]}`} />
                      </div>

                      <Card className="w-[calc(100%-3rem)] md:w-[calc(50%-2.5rem)] shadow-sm border-border/50 bg-card/60 backdrop-blur-sm p-5 md:p-6 hover:shadow-md transition-shadow">
                        <div className="flex justify-between items-start mb-3">
                          <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                            {format(new Date(item.date), "EEEE, MMM d")}
                          </span>
                          <Badge variant="outline" className={`capitalize ${getCategoryColor(item.category)}`}>
                            {item.category}
                          </Badge>
                        </div>
                        <h3 className="text-xl font-serif text-foreground/90 font-medium mb-4">{item.question}</h3>

                        <div className="space-y-4">
                          <div className="bg-background/60 p-4 rounded-xl border border-border/40 relative">
                            <span className="absolute -top-2.5 left-4 px-2 bg-background border border-border/40 text-[10px] uppercase font-bold text-primary rounded-full">You</span>
                            <p className="text-sm leading-relaxed">{item.answer}</p>
                          </div>

                          {item.partnerAnswer && (
                            <div className="bg-background/60 p-4 rounded-xl border border-border/40 relative">
                              <span className="absolute -top-2.5 left-4 px-2 bg-background border border-border/40 text-[10px] uppercase font-bold text-accent rounded-full">{partnerName}</span>
                              <p className="text-sm leading-relaxed">{item.partnerAnswer}</p>
                            </div>
                          )}
                        </div>
                      </Card>
                    </motion.div>
                  ))
                )}
              </div>
            </div>
          )}
        </TabsContent>
      </Tabs>
    </AnimatedPage>
  );
}

```


## FILE: src/app/(app)/profile/page.tsx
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
              {/* @ts-ignore */}
              <DialogTrigger asChild>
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
                  {/* @ts-ignore */}
                  <DialogTrigger asChild>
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


## FILE: src/app/api/ai/conflict/route.ts
```ts
import { GoogleGenerativeAI } from "@google/generative-ai";
import { NextRequest, NextResponse } from "next/server";

const genAI = new GoogleGenerativeAI(
  process.env.GEMINI_API_KEY!
);

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      situation,      // initiator's perspective
      partnerPov,     // partner's perspective (optional)
      sessionId,      // for two-sided sessions
      isPartnerSubmit // true when partner submits their side
    } = body;

    // If both perspectives provided — full analysis
    if (situation && partnerPov) {
      const model = genAI.getGenerativeModel({
        model: "gemini-2.0-flash"
      });

      const prompt = `You are a compassionate relationship 
psychologist. Two partners have each shared their perspective 
on a conflict. Analyze both sides carefully and respond with 
wisdom, empathy, and a clear path forward.

Partner 1's perspective: "${situation}"

Partner 2's perspective: "${partnerPov}"

Analyze this conflict as a psychologist would. Your goal is 
to SAVE and STRENGTHEN the relationship unless the situation 
involves genuine harm (abuse, infidelity, sustained contempt).

Respond ONLY with valid JSON in this exact format:
{
  "severity": "low|medium|high|critical",
  "partner1Analysis": "2-3 sentences understanding partner 1's feelings and needs",
  "partner2Analysis": "2-3 sentences understanding partner 2's feelings and needs", 
  "rootCause": "The core underlying issue in 1-2 sentences",
  "commonGround": "What both partners actually agree on or want",
  "actionSteps": ["Step 1", "Step 2", "Step 3"],
  "followUpQuestions": ["A question for partner 1", "A question for partner 2"],
  "professionalHelp": true or false
}`;

      const result = await model.generateContent(prompt);
      const text = result.response.text();

      let parsed;
      try {
        const clean = text
          .replace(/```json\n?/g, '')
          .replace(/```\n?/g, '')
          .trim();
        parsed = JSON.parse(clean);
      } catch {
        parsed = {
          severity: "medium",
          partner1Analysis: "Your feelings are valid and heard.",
          partner2Analysis: "Your perspective matters equally.",
          rootCause: "A communication gap that can be bridged.",
          commonGround: "You both care about this relationship.",
          actionSteps: [
            "Take 24 hours of calm reflection",
            "Share one need without blame",
            "Listen fully before responding"
          ],
          followUpQuestions: [
            "What do you need to feel heard?",
            "What would resolution look like for you?"
          ],
          professionalHelp: false
        };
      }

      return NextResponse.json(parsed);
    }

    // Single perspective — return acknowledgment + prompt
    // for partner's side
    return NextResponse.json({
      acknowledged: true,
      message: "Perspective received. Waiting for partner."
    });

  } catch (err: any) {
    console.error("Conflict API error:", err);
    return NextResponse.json(
      { error: err.message },
      { status: 500 }
    );
  }
}

```


## FILE: src/app/api/ai/advice/route.ts
```ts
import { GoogleGenerativeAI } from "@google/generative-ai";
import { NextRequest, NextResponse } from "next/server";

const genAI = new GoogleGenerativeAI(
  process.env.GEMINI_API_KEY!
);

export async function POST(req: NextRequest) {
  try {
    const { topic, context } = await req.json();

    const isWeeklyInsight =
      topic === 'weekly_relationship_insight';

    const model = genAI.getGenerativeModel({
      model: "gemini-2.0-flash"
    });

    let prompt: string;

    if (isWeeklyInsight) {
      prompt = `Write a warm, sweet weekly relationship 
insight for a couple. MAXIMUM 2 sentences. Be specific, 
poetic, and actionable. End with a single emoji. 
No generic advice. Make it feel personal and magical.`;
    } else {
      prompt = `You are a compassionate relationship coach.
Topic: ${topic}
${context ? `Context: ${context}` : ''}

Give warm, practical relationship advice. Be specific and 
actionable. Write 2-3 short paragraphs. Use empathetic 
language. Focus on what they can do TODAY.

Respond ONLY with JSON: {"advice": "your advice here"}`;
    }

    const result = await model.generateContent(prompt);
    const text = result.response.text().trim();

    if (isWeeklyInsight) {
      // Return the text directly as advice
      return NextResponse.json({
        advice: text.replace(/```/g, '').trim()
      });
    }

    try {
      const clean = text
        .replace(/```json\n?/g, '')
        .replace(/```\n?/g, '')
        .trim();
      const parsed = JSON.parse(clean);
      return NextResponse.json(parsed);
    } catch {
      return NextResponse.json({ advice: text });
    }

  } catch (err: any) {
    console.error("Advice API error:", err);
    return NextResponse.json(
      { error: err.message },
      { status: 500 }
    );
  }
}

```


## FILE: src/app/api/ai/question/route.ts
```ts
import { GoogleGenerativeAI } from "@google/generative-ai";
import { NextRequest, NextResponse } from "next/server";

const genAI = new GoogleGenerativeAI(
  process.env.GEMINI_API_KEY!
);

export async function POST(req: NextRequest) {
  try {
    const { theme } = await req.json();

    const model = genAI.getGenerativeModel({
      model: "gemini-2.0-flash"
    });

    const prompt = `Generate ONE unique, thought-provoking 
conversation starter question for a couple. 

Theme: ${theme}

Rules:
- Must be open-ended (cannot be answered yes/no)
- Should spark genuine reflection and vulnerability
- Should feel fresh, not generic
- Max 25 words
- No quotation marks in response

Respond ONLY with JSON: 
{"question": "your question", "theme": "${theme}"}`;

    const result = await model.generateContent(prompt);
    const text = result.response.text().trim();

    try {
      const clean = text
        .replace(/```json\n?/g, '')
        .replace(/```\n?/g, '')
        .trim();
      const parsed = JSON.parse(clean);
      return NextResponse.json(parsed);
    } catch {
      // Parse question directly from text
      const q = text.replace(/"/g, '').trim();
      return NextResponse.json({
        question: q,
        theme
      });
    }

  } catch (err: any) {
    console.error("Question API error:", err);
    return NextResponse.json(
      { error: err.message },
      { status: 500 }
    );
  }
}

```


## FILE: src/middleware.ts
```ts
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


## FILE: src/types/challenge.types.ts
```ts
export interface Challenge {
  id: string;
  name: string;
  description: string;
  duration: number;
  category: "fun" | "communication" | "physical" | "growth" | string;
  difficulty?: string;
  status?: string;
}

export interface ChallengeDay {
  day: number;
  task: string;
  completedByUsers: string[];
}

export interface ActiveChallenge {
  id: string;
  challenge: Challenge;
  startDate: string;
  progress: ChallengeDay[];
}

```


## FILE: src/types/mood.types.ts
```ts
export interface Mood {
  id: string;
  userId: string;
  moodValue: number;
  moodText: string;
  note?: string;
  loggedAt?: string;
  date?: string;
}

export interface MoodEntry {
  moodValue: number;
  moodText: string;
  mood?: number; // fallback for current UI components to prevent TSC breaking
  note?: string;
  date?: string;
}

export interface MoodHistoryResponse {
  history: Mood[];
  partnerHistory: Mood[];
}

```


## FILE: src/types/ai.types.ts
```ts
export interface ConflictRequest {
  situation: string;
  partnerPov?: string;
}

export interface AdviceRequest {
  topic: string;
  context?: string;
}

export interface AIResponse {
  analysis?: string;
  advice?: string;
  actionableSteps?: string[];
  reflections?: string;
  rootCause?: string;
  yourPerspective?: string;
  partnerPerspective?: string;
}

export interface GenerateQuestionRequest {
  theme: string;
}

export interface GeneratedQuestionResponse {
  question: string;
  theme: string;
}

```


## FILE: src/types/auth.types.ts
```ts
export interface Partner {
  id: string;
  name: string;
  email: string;
  avatar?: string;
}

export interface User {
  id: string;
  email: string;
  name: string;
  photoUrl?: string; // KEEP this if existing code relies on it
  avatar?: string;
  partner?: Partner;
  relationshipStartDate?: string;
  coupleId?: string | null;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface SignupRequest {
  email: string;
  password: string;
  name: string;
  relationshipStartDate?: string;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface InviteResponse {
  invite: {
    code: string;
  }
}

```
