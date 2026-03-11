"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Trophy, CheckCircle2, Circle, Sparkles,
  Clock, Flame, AlertTriangle, Check,
  Info, RefreshCcw, Lock, Heart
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

  const [, forceUpdate] = useState(0);
  useEffect(() => {
    const interval = setInterval(() => forceUpdate(n => n + 1), 60000);
    return () => clearInterval(interval);
  }, []);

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

  const iApproved = active?.iApproved;
  const partnerApproved = active?.partnerApproved;

  // Calculate if 24hrs have passed since day_unlocked_at
  const dayUnlockedAt = active?.progress?.day_unlocked_at;
  const hoursElapsedLock = dayUnlockedAt 
    ? (Date.now() - new Date(dayUnlockedAt).getTime()) / (1000 * 60 * 60)
    : 999; // 999 = treat as "long time ago" = NOT locked
  const isDayLocked = Boolean(dayUnlockedAt) && hoursElapsedLock < 24;
  const hoursRemaining = Math.max(0, 24 - hoursElapsedLock);
  const minutesRemaining = Math.round((hoursRemaining % 1) * 60);

  if (challengesQuery.isLoading) {
    return <AnimatedPage><PageSkeleton /></AnimatedPage>;
  }

  return (
    <AnimatedPage className="space-y-8 max-w-5xl mx-auto">
      <ConfettiCelebration
        trigger={showConfetti}
        onComplete={() => setShowConfetti(false)}
      />

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <h1 className="text-4xl md:text-5xl font-serif font-bold text-foreground">
          Challenges
        </h1>
        <Badge
          variant="outline"
          className="px-5 py-2 bg-gradient-to-r from-orange-500/10 to-rose-500/10 dark:from-orange-500/20 dark:to-rose-500/20 text-orange-600 dark:text-orange-400 border-orange-200 dark:border-orange-500/30 shadow-sm md:w-auto w-max font-bold tracking-widest uppercase text-[10px]"
        >
          <Trophy className="w-4 h-4 mr-2 text-orange-500" />
          {completed.length} Badges Earned
        </Badge>
      </div>

      <Tabs
        value={activeTab}
        onValueChange={setActiveTab}
        className="w-full"
      >
        <TabsList className="bg-card/80 backdrop-blur-md border border-border/40 shadow-sm p-1.5 rounded-full inline-flex w-max mx-auto h-auto relative overflow-hidden">
          <TabsTrigger value="browse" className="rounded-full px-6 py-2 md:px-8 md:py-2.5 text-sm font-bold uppercase tracking-widest data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-md transition-all duration-300">
            Browse
          </TabsTrigger>
          <TabsTrigger value="active" className="rounded-full px-6 py-2 md:px-8 md:py-2.5 text-sm font-bold uppercase tracking-widest data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-md transition-all duration-300 relative">
            Active
            {active && (
              <span className="absolute top-1 right-2 md:top-1.5 md:right-3 w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse outline outline-2 outline-background" />
            )}
          </TabsTrigger>
          <TabsTrigger value="completed" className="rounded-full px-6 py-2 md:px-8 md:py-2.5 text-sm font-bold uppercase tracking-widest data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-md transition-all duration-300">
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
                <Card className="border-0 shadow-2xl bg-card/60 backdrop-blur-xl overflow-hidden ring-1 ring-border/50 relative group">
                  <div className="absolute inset-0 bg-gradient-to-br from-orange-500/5 via-transparent to-rose-500/5 pointer-events-none" />
                  <div className="h-2 w-full bg-gradient-to-r from-orange-400 via-rose-500 to-purple-500 relative">
                    <div className="absolute inset-0 bg-[linear-gradient(90deg,transparent,rgba(255,255,255,0.5),transparent)] animate-[shimmer_2s_infinite]" />
                  </div>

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
                    <div className="mt-6">
                      <div className="flex justify-between text-[10px] uppercase tracking-widest font-bold text-muted-foreground mb-2">
                        <span>Progress</span>
                        <span>{Math.round(progressPct)}%</span>
                      </div>
                      <div className="h-2.5 bg-muted/50 rounded-full overflow-hidden shadow-inner relative">
                        <motion.div
                          className="absolute top-0 left-0 h-full bg-gradient-to-r from-orange-500 via-rose-500 to-purple-500 rounded-full"
                          initial={{ width: 0 }}
                          animate={{ width: `${progressPct}%` }}
                          transition={{ duration: 1, ease: "easeOut" }}
                        >
                          <div className="absolute inset-0 bg-[linear-gradient(90deg,transparent,rgba(255,255,255,0.3),transparent)] animate-[shimmer_2s_infinite]" />
                        </motion.div>
                      </div>
                    </div>
                  </CardHeader>

                  <CardContent className="space-y-8">
                    {/* Days Grid */}
                    <div className="flex flex-wrap gap-3 justify-center md:justify-start pt-2">
                      {Array.from({ length: totalDays }, (_, i) => {
                        const dayNum = i + 1;
                        const isDone = dayNum <= (active.progress?.current_day || 0);
                        const isToday = dayNum === currentDay;

                        return (
                          <motion.div
                            key={dayNum}
                            initial={isToday ? { scale: 0.8 } : false}
                            animate={isToday ? { scale: [0.8, 1.1, 1] } : false}
                            transition={{ duration: 0.5 }}
                            className={`
                                relative w-10 h-10 md:w-12 md:h-12 rounded-full flex flex-col items-center justify-center text-sm font-bold border-2 transition-all duration-300
                                ${isDone
                                ? "bg-emerald-500 text-white border-emerald-500 shadow-md scale-105"
                                : isToday
                                  ? "bg-background text-primary border-primary shadow-[0_0_15px_rgba(var(--primary),0.3)] scale-110 z-10"
                                  : "bg-muted/30 text-muted-foreground border-border/40"
                              }
                              `}
                          >
                            {isDone ? <Check className="w-5 h-5" /> : dayNum}
                            {isToday && <div className="absolute -inset-1 rounded-full border border-primary/30 animate-[ping_2s_cubic-bezier(0,0,0.2,1)_infinite]" />}
                          </motion.div>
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

                    {/* UI Polish for Dual Approval */}
                    <div className="flex flex-col gap-2">
                      <div className="flex items-center justify-center gap-6 py-4">
                        <div className={`flex flex-col items-center gap-2 ${iApproved ? 'opacity-100' : 'opacity-50'}`}>
                          <div className={`w-12 h-12 rounded-full border-2 flex items-center justify-center transition-all ${iApproved ? 'bg-emerald-500 border-emerald-500' : 'border-border'}`}>
                            {iApproved ? <Check className="w-6 h-6 text-white" /> : <span className="text-muted-foreground text-lg">👤</span>}
                          </div>
                          <span className="text-xs font-semibold text-muted-foreground">You</span>
                          <span className={`text-[10px] ${iApproved ? 'text-emerald-600' : 'text-muted-foreground/50'}`}>
                            {iApproved ? 'Approved ✓' : 'Pending'}
                          </span>
                        </div>
                        
                        <div className="flex flex-col items-center gap-1">
                          <div className="flex gap-1">
                            <div className={`w-1.5 h-1.5 rounded-full ${iApproved && partnerApproved ? 'bg-emerald-500' : 'bg-border'}`} />
                            <div className={`w-1.5 h-1.5 rounded-full ${iApproved && partnerApproved ? 'bg-emerald-500' : 'bg-border'}`} />
                            <div className={`w-1.5 h-1.5 rounded-full ${iApproved && partnerApproved ? 'bg-emerald-500' : 'bg-border'}`} />
                          </div>
                          <Heart className={`w-5 h-5 ${iApproved && partnerApproved ? 'text-rose-500 fill-rose-500' : 'text-border'}`} />
                        </div>
                        
                        <div className={`flex flex-col items-center gap-2 ${partnerApproved ? 'opacity-100' : 'opacity-50'}`}>
                          <div className={`w-12 h-12 rounded-full border-2 flex items-center justify-center transition-all ${partnerApproved ? 'bg-emerald-500 border-emerald-500' : 'border-border'}`}>
                            {partnerApproved ? <Check className="w-6 h-6 text-white" /> : <span className="text-muted-foreground text-lg">👤</span>}
                          </div>
                          <span className="text-xs font-semibold text-muted-foreground">{partnerName}</span>
                          <span className={`text-[10px] ${partnerApproved ? 'text-emerald-600' : 'text-muted-foreground/50'}`}>
                            {partnerApproved ? 'Approved ✓' : 'Waiting...'}
                          </span>
                        </div>
                      </div>

                      {/* Approve button — only show if not yet approved and day not locked */}
                      {isDayLocked && !iApproved ? (
                        <div className="text-center p-4 bg-muted/30 rounded-2xl border border-border/40 my-4">
                          <p className="text-2xl mb-2">⏰</p>
                          <p className="font-semibold text-sm">Next day unlocks in</p>
                          <p className="text-2xl font-black text-primary mt-1">
                            {Math.floor(hoursRemaining)}h {minutesRemaining}m
                          </p>
                          <p className="text-xs text-muted-foreground mt-2">Come back tomorrow 💕</p>
                        </div>
                      ) : !iApproved && !isDayLocked && (
                        <Button
                          className="w-full rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white shadow-md active:scale-[0.97] transition-all my-4 h-14 text-lg font-bold"
                          onClick={handleApproveDay}
                          disabled={approveDayMutation.isPending}
                        >
                          {approveDayMutation.isPending ? 'Saving...' : "We did it today ✓"}
                        </Button>
                      )}

                      {iApproved && !partnerApproved && (
                        <div className="text-center py-4 bg-amber-50/50 dark:bg-amber-950/20 rounded-xl border border-amber-200/40 my-4">
                          <p className="text-sm font-medium text-amber-700 dark:text-amber-400">
                            You approved! ✓
                          </p>
                          <p className="text-xs text-muted-foreground mt-0.5">
                            Waiting for {partnerName} to confirm...
                          </p>
                          <div className="flex justify-center gap-1 mt-3">
                            {[0,1,2].map(i => (
                              <div key={i} className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-bounce" 
                                   style={{ animationDelay: `${i * 0.15}s` }} />
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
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
