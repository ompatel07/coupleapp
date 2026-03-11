
# DB State Audit
```
[dotenv@17.3.1] injecting env (5) from .env.local -- tip: 🔐 prevent building .env in docker: https://dotenvx.com/prebuild
COUPLES: [
  {
    "id": "6d07471c-28e0-4909-bbbd-3a4a8de5cd96",
    "partner1_id": "a60c5731-c808-4927-9cd1-8f55b113f4ac",
    "partner2_id": "ddb71552-30e8-4454-a2e9-daf7f16aa23e",
    "relationship_start_date": null,
    "created_at": "2026-03-10T09:04:30.953081+00:00"
  }
]
CHALLENGE_PROGRESS: [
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
    "current_day": 4,
    "completed": false,
    "last_activity": "2026-03-10T10:58:46.68+00:00"
  }
]
NEW COLUMNS TEST: null ERROR: {"code":"42703","details":null,"hint":null,"message":"column challenge_progress.user_approved does not exist"}
CONFLICT_SESSIONS: null ERROR: {"code":"PGRST205","details":null,"hint":"Perhaps you meant the table 'public.ai_sessions'","message":"Could not find the table 'public.conflict_sessions' in the schema cache"}
```


## File: src/services/challenges.service.ts
```tsx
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
        ? (isPartner1
          ? prog.user_approved
          : prog.partner_approved)
        : false
      const partnerApproved = prog
        ? (isPartner1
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
    const { data: prog } = await supabase
      .from('challenge_progress')
      .update({
        [approvalField]: true,
        last_activity: new Date().toISOString(),
      })
      .eq('challenge_id', challengeId)
      .eq('couple_id', couple.id)
      .select()
      .single()

    if (!prog) throw new Error('Challenge not found')

    // Check if BOTH approved now
    const bothApproved = prog.user_approved
      && prog.partner_approved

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
    const unlocked = new Date(prog.day_unlocked_at)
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


## File: src/app/(app)/challenges/page.tsx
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
    if (!active?.progress?.day_unlocked_at) return;
    const unlocked = new Date(
      active.progress.day_unlocked_at
    );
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
  const timeRemaining = active?.progress?.day_unlocked_at
    ? (() => {
      const unlocked = new Date(
        active.progress.day_unlocked_at
      );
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
                        <DialogTrigger>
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
                            <DialogTrigger>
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
            <DialogTrigger>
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
                <DialogTrigger>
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


## File: src/app/(app)/ai/page.tsx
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


## File: src/app/(app)/layout.tsx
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


## File: src/app/layout.tsx
```tsx
import type { Metadata } from 'next';
import './globals.css';
import { ReactQueryProvider } from "@/components/providers/QueryProvider";
import { Toaster } from 'sonner';

import { ErrorBoundary } from '@/components/shared/ErrorBoundary';
import { MilestoneToastListener } from '@/components/shared/MilestoneToast';
import { OnboardingModal } from '@/components/onboarding/OnboardingModal';

const playfair = { variable: 'font-sans' };
const dmSans = { variable: 'font-sans' };
const jetbrains = { variable: 'font-mono' };

export const metadata: Metadata = {
  title: 'Couple App | Your Relationship Companion',
  description: 'Deepen your relationship in 5 minutes a day.',
  openGraph: {
    title: 'Couple App | Your Relationship Companion',
    description: 'Deepen your relationship in 5 minutes a day.',
    url: 'https://couple.app',
    siteName: 'Couple App',
    locale: 'en_US',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Couple App | Your Relationship Companion',
    description: 'Deepen your relationship in 5 minutes a day.',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${playfair.variable} ${dmSans.variable} ${jetbrains.variable}`}>
      <body className="font-sans antialiased text-foreground bg-background selection:bg-primary/20" suppressHydrationWarning={true}>
        <ErrorBoundary>
          <ReactQueryProvider>
            {children}
            <Toaster position="top-center" richColors closeButton />
            <MilestoneToastListener />
            <OnboardingModal />
          </ReactQueryProvider>
        </ErrorBoundary>
      </body>
    </html>
  );
}

```


## File: src/store/auth.store.ts
```tsx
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
