"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { Heart, ArrowRight, Activity, Smile as SmileIcon, Trophy, MessageCircle, BrainCircuit, Bell, ChevronRight, Dices, ListChecks, Mail, ShieldAlert, Check, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { formatDistanceToNow, format } from "date-fns";
import { useNotifications } from "@/hooks/useNotifications";
import { useAuthStore } from "@/store/auth.store";
import { useAuth, useRelationshipScore } from "@/hooks/useAuth";
import { useDailyQuestion } from "@/hooks/useDailyQuestion";
import { useMood } from "@/hooks/useMood";
import { useChallenges } from "@/hooks/useChallenges";
import { useLoveNotes } from "@/hooks/useLoveNotes";
import { useBucketList } from "@/hooks/useBucketList";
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
  const { notesQuery } = useLoveNotes();
  const { itemsQuery: bucketListQuery } = useBucketList();
  const { data: scoreData } = useRelationshipScore();
  const [localMood, setLocalMood] = useState<number | null>(null);
  const [showNotifications, setShowNotifications] = useState(false);
  const router = useRouter();
  const { notifications, unreadCount, unreadNotifications, markReadMutation, markAllReadMutation, notificationsQuery } = useNotifications();

  const DASHBOARD_EMOJIS = [
    { mood: 1, emoji: "😰", label: "Stressed" },
    { mood: 2, emoji: "😢", label: "Sad" },
    { mood: 3, emoji: "😐", label: "Okay" },
    { mood: 4, emoji: "😊", label: "Happy" },
    { mood: 5, emoji: "🥰", label: "Loved" },
  ];

  const getNotifIcon = (type: string) => {
    switch(type) {
      case 'truth_or_dare': return '🎲';
      case 'tod_completion': return '✅';
      case 'bucket_list_new': return '🌟';
      case 'bucket_list_approval': return '✅';
      case 'love_note': return '💌';
      case 'conflict': return '⚠️';
      case 'challenge_started': return '🚀';
      case 'challenge_approval': return '🏆';
      case 'challenge_day_complete': return '🎉';
      case 'mood_update': return '💭';
      default: return '🔔';
    }
  };

  // Loading States
  if (dailyQuestionQuery.isLoading || moodHistoryQuery.isLoading || challengesQuery.isLoading || notificationsQuery.isLoading || bucketListQuery.isLoading) {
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

  const dayUnlockedAt = activeChallenge?.progress?.day_unlocked_at;
  const hoursElapsedSinceUnlock = dayUnlockedAt
    ? (Date.now() - new Date(dayUnlockedAt).getTime()) / (1000 * 60 * 60)
    : 999;
  const isDashboardDayLocked = Boolean(dayUnlockedAt) && hoursElapsedSinceUnlock < 24;
  const dashboardHoursLeft = Math.max(0, 24 - hoursElapsedSinceUnlock);
  const iAlreadyApprovedToday = activeChallenge?.iApproved === true;

  const notesData = notesQuery.data as any;
  // Pending = not yet revealed, sent to me
  const pendingNotesForMe = (notesData?.pending || []);
  // Ready = revealed and within 24hrs (service already filters out expired)
  const readyNotesForMe = (notesData?.received || []);
  // Most recent received note (service already sorts newest first)
  const latestRevealedNote = readyNotesForMe[0] || null;
  // What to show: ready note > pending note > null
  // Only show ONE note — the most recent
  const loveNoteToShow = readyNotesForMe[0] || pendingNotesForMe[0] || null;
  // Notes I sent that are still pending
  const pendingNotesByMe = (notesData?.sent || []).filter((n: any) => !n.is_revealed);

  const bucketItems = bucketListQuery.data || [];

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
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-border/30">
        <div>
          <h1 className="text-4xl md:text-5xl font-serif font-bold text-foreground mb-3 relative inline-block">
            {new Date().getHours() < 12 ? 'Good morning' : new Date().getHours() < 18 ? 'Good afternoon' : 'Good evening'},
            <span className="relative inline-block ml-2 whitespace-nowrap">
              {user?.name?.split(" ")[0] || "there"}
              <span className="absolute -bottom-1 left-0 w-full h-1 bg-primary/30 rounded-full animate-[pulse_3s_ease-in-out_infinite]" />
            </span> 💕
          </h1>
          <p className="text-xs tracking-[0.15em] text-muted-foreground/60 uppercase font-semibold mb-2">
            {new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric' }).format(new Date())}
          </p>
          <p className="text-muted-foreground flex items-center gap-2 text-sm">
            <span className={partnerAnswer ? "flex h-2.5 w-2.5 rounded-full bg-green-500 animate-pulse shadow-[0_0_8px_rgba(34,197,94,0.6)]" : "flex h-2.5 w-2.5 rounded-full bg-muted"} />
            {partnerAnswer ? `${partnerName} answered today ✓` : `Waiting for ${partnerName}'s answer`}
          </p>
        </div>
        <div className="flex items-center gap-4">
          <div className="relative">
            <Button
              variant="ghost"
              size="icon"
              className="rounded-full relative"
              onClick={() => setShowNotifications(!showNotifications)}
            >
              <Bell className="h-5 w-5" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 h-5 w-5 bg-rose-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center animate-pulse">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </Button>

            <AnimatePresence>
              {showNotifications && (
                <motion.div
                  initial={{ opacity: 0, y: -10, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -10, scale: 0.95 }}
                  className="absolute right-0 top-12 w-80 bg-card border border-border/40 rounded-2xl shadow-2xl z-50 overflow-hidden"
                >
                  <div className="p-4 border-b border-border/40 flex justify-between items-center bg-card">
                    <h3 className="font-serif font-bold text-lg">Notifications</h3>
                    {unreadCount > 0 && (
                      <Button variant="ghost" size="sm" className="text-xs text-muted-foreground"
                        onClick={() => markAllReadMutation.mutate()}>
                        Mark all read
                      </Button>
                    )}
                  </div>
                  <div className="max-h-96 overflow-y-auto bg-card">
                    {notifications.length === 0 ? (
                      <div className="p-8 text-center text-muted-foreground">
                        <Bell className="h-8 w-8 mx-auto mb-2 opacity-20" />
                        <p className="text-sm">All caught up! 💕</p>
                      </div>
                    ) : (
                      notifications.slice(0, 10).map((n: any) => (
                        <motion.div
                          key={n.id}
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          className={`p-4 border-b border-border/20 cursor-pointer hover:bg-muted/30 transition-colors ${!n.is_read ? 'bg-primary/5' : ''}`}
                          onClick={() => {
                            if (!n.is_read) markReadMutation.mutate(n.id);
                            router.push(n.link);
                            setShowNotifications(false);
                          }}
                        >
                          <div className="flex gap-3 items-start">
                            <div className="text-xl shrink-0 mt-0.5">{getNotifIcon(n.type)}</div>
                            <div className={`w-2 h-2 rounded-full mt-2 shrink-0 ${!n.is_read ? 'bg-rose-500 animate-pulse' : 'bg-transparent'}`} />
                            <div className="flex-1 min-w-0">
                              <p className="font-semibold text-sm">{n.title}</p>
                              <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">{n.message}</p>
                              <p className="text-[10px] text-muted-foreground/60 mt-1">
                                {formatDistanceToNow(new Date(n.created_at), { addSuffix: true })}
                              </p>
                            </div>
                          </div>
                        </motion.div>
                      ))
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          {streak > 0 && (
            <div className="flex items-center gap-3 bg-gradient-to-r from-orange-500/10 to-rose-500/10 px-5 py-3.5 rounded-2xl border border-orange-500/20 shadow-sm transition-transform hover:scale-[1.02] cursor-default hidden sm:flex">
              <div className="bg-orange-500/20 p-2.5 rounded-full shadow-inner">
                <span className="text-2xl animate-bounce block">🔥</span>
              </div>
              <div>
                <p className="text-base font-bold bg-gradient-to-r from-orange-500 to-rose-500 bg-clip-text text-transparent leading-none mb-1">
                  {streak} days strong
                </p>
                <p className="text-[10.5px] text-muted-foreground/80 uppercase tracking-widest font-bold">Keep it up!</p>
              </div>
            </div>
          )}
        </div>
      </header>

      {/* Main Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

        {/* Card 1: Today's Question */}
        <Card className="md:col-span-2 overflow-hidden border-0 shadow-lg bg-card/50 backdrop-blur-xl relative group hover:shadow-xl hover:-translate-y-1 transition-all duration-300 ring-1 ring-primary/20">
          {!myAnswer && (
            <div className="absolute inset-0 rounded-xl ring-2 ring-primary/30 animate-pulse pointer-events-none" />
          )}
          <div className="absolute -top-6 right-4 text-[140px] font-serif text-primary/5 leading-none pointer-events-none select-none">"</div>
          <div className="absolute top-0 left-0 w-1 h-full bg-primary shadow-[0_0_12px_rgba(var(--primary),0.6)]" />

          <CardHeader className="pb-2 relative z-10">
            <div className="flex justify-between items-start">
              <Badge variant="secondary" className="bg-primary/10 text-primary hover:bg-primary/20 font-bold tracking-wide uppercase text-[10px]">
                Daily Question
              </Badge>
              {myAnswer && partnerAnswer && (
                <div className="relative">
                  <Badge className="bg-green-500/10 text-green-600 hover:bg-green-500/20 border-0 font-bold uppercase tracking-wider text-[10px]">
                    Both Answered
                  </Badge>
                  <span className="absolute -top-3 -right-3 text-lg animate-[float_3s_ease-in-out_infinite]">✨</span>
                  <span className="absolute -bottom-3 -left-3 text-sm animate-[float_4s_ease-in-out_infinite_reverse]">💕</span>
                </div>
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-5 relative z-10">
            <h2 className="text-2xl md:text-3xl font-serif leading-[1.3] text-foreground">
              {question?.question
                ? (question.question.length > 80 ? `${question.question.substring(0, 80)}...` : question.question)
                : "No active question for today."}
            </h2>
            <p className="text-primary/80 text-sm font-medium italic">
              {!myAnswer
                ? `Answer to unlock ${partnerName}'s response.`
                : !partnerAnswer
                  ? "Today's question is on its way... ✨"
                  : "Tap to view both of your answers."}
            </p>
          </CardContent>
          <CardFooter className="relative z-10">
            <Link
              href="/questions"
              className={buttonVariants({ variant: "default", className: "rounded-full shadow-lg hover:shadow-primary/30 hover:scale-[1.02] active:scale-[0.98] transition-all duration-200 w-full sm:w-auto px-8" })}
            >
              {!myAnswer ? "Answer Now" : "Go to Question"}
              <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </CardFooter>
        </Card>

        {/* Love Note Preview Card */}
        {loveNoteToShow && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="md:col-span-2"
          >
            <Link href="/love-notes">
              <Card className="border-rose-200/40 dark:border-rose-800/30 bg-gradient-to-br from-rose-50/80 to-pink-50/60 dark:from-rose-950/20 dark:to-pink-950/20 hover:shadow-md hover:border-rose-300/50 transition-all cursor-pointer overflow-hidden">
                <CardContent className="p-5 flex items-start gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-rose-100 dark:bg-rose-900/40 flex items-center justify-center shrink-0 text-2xl">
                    💌
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <h3 className="font-serif font-bold text-rose-700 dark:text-rose-300">
                        {loveNoteToShow.is_revealed
                          ? 'A Love Note For You 💕'
                          : readyNotesForMe.length > 0
                            ? 'A Love Note Is Ready! 💌'
                            : 'A Note Is On Its Way...'}
                      </h3>
                      {!loveNoteToShow.is_revealed && pendingNotesForMe.length > 0 && (
                        <Badge className="bg-amber-500/20 text-amber-700 dark:text-amber-300 border-0 text-[10px]">
                          ⏳ Sealed
                        </Badge>
                      )}
                      {readyNotesForMe.length > 0 && !loveNoteToShow.is_revealed && (
                        <Badge className="bg-rose-500/20 text-rose-700 dark:text-rose-300 border-0 text-[10px] animate-pulse">
                          ✨ Ready to open
                        </Badge>
                      )}
                    </div>
                    {loveNoteToShow.is_revealed ? (
                      <p className="text-sm font-serif italic text-rose-900/80 dark:text-rose-100/80 line-clamp-2">
                        &ldquo;{loveNoteToShow.content}&rdquo;
                      </p>
                    ) : readyNotesForMe.length > 0 ? (
                      <p className="text-sm text-muted-foreground">
                        {partnerName} sent you a note — tap to open it now 💕
                      </p>
                    ) : (
                      <p className="text-sm text-muted-foreground">
                        {partnerName} sent you a surprise 💕 Tap to see when it arrives
                      </p>
                    )}
                  </div>
                  <ChevronRight className="h-4 w-4 text-rose-400 shrink-0 mt-1" />
                </CardContent>
              </Card>
            </Link>
          </motion.div>
        )}

        {/* Sender-side: note I sent is still travelling */}
        {!loveNoteToShow && pendingNotesByMe.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="md:col-span-2"
          >
            <Link href="/love-notes">
              <Card className="border-rose-200/40 dark:border-rose-800/30 bg-gradient-to-br from-rose-50/60 to-pink-50/40 dark:from-rose-950/10 dark:to-pink-950/10 hover:shadow-md transition-all cursor-pointer">
                <CardContent className="p-5 flex items-start gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-rose-100/60 dark:bg-rose-900/20 flex items-center justify-center shrink-0 text-2xl">
                    📬
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-serif font-bold text-rose-700/70 dark:text-rose-300/70 mb-1">
                      Your Note Is Travelling...
                    </h3>
                    <p className="text-sm text-muted-foreground">
                      You sent {partnerName} a surprise 💌 Tap to check its status
                    </p>
                  </div>
                  <ChevronRight className="h-4 w-4 text-rose-400/60 shrink-0 mt-1" />
                </CardContent>
              </Card>
            </Link>
          </motion.div>
        )}

        {/* Pending Actions — only show if unread notifications exist */}
        <AnimatePresence>
          {unreadNotifications.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="md:col-span-2"
            >
              <Card className="border-rose-200/50 dark:border-rose-800/30 bg-gradient-to-r from-rose-50/80 to-pink-50/80 dark:from-rose-950/20 dark:to-pink-950/20 overflow-hidden">
                <CardContent className="p-4">
                  <div className="flex items-center gap-2 mb-3">
                    <Bell className="h-4 w-4 text-rose-500 animate-pulse" />
                    <h3 className="font-semibold text-sm text-rose-700 dark:text-rose-300">
                      Needs Your Attention
                    </h3>
                    <Badge className="bg-rose-500 text-white text-[10px] h-4 ml-auto">
                      {unreadNotifications.length}
                    </Badge>
                  </div>
                  <div className="space-y-2">
                    {unreadNotifications.slice(0, 3).map((n: any) => (
                      <Link
                        key={n.id}
                        href={n.link}
                        onClick={() => markReadMutation.mutate(n.id)}
                        className="flex items-center gap-3 p-2.5 bg-white/70 dark:bg-card/50 rounded-xl border border-rose-100/60 hover:border-rose-300/60 hover:shadow-sm transition-all group"
                      >
                        <span className="text-xl shrink-0">{getNotifIcon(n.type)}</span>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-semibold text-foreground truncate">{n.title}</p>
                          <p className="text-[11px] text-muted-foreground truncate">{n.message}</p>
                        </div>
                        <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/40 group-hover:text-rose-500 shrink-0 transition-colors" />
                      </Link>
                    ))}
                    {unreadNotifications.length > 3 && (
                      <button
                        onClick={() => setShowNotifications(true)}
                        className="w-full text-center text-xs text-rose-500 hover:underline pt-1"
                      >
                        +{unreadNotifications.length - 3} more notifications
                      </button>
                    )}
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Feature Shortcuts */}
        <div className="md:col-span-2">
          <h2 className="text-xs font-semibold uppercase tracking-[0.15em] text-muted-foreground/60 mb-3">Quick Access</h2>
          <div className="grid grid-cols-4 gap-3">
            {[
              { href: '/truth-or-dare', icon: '🎲', label: 'Truth or Dare', color: 'from-indigo-100 to-violet-100 dark:from-indigo-950/40 dark:to-violet-950/40', border: 'border-indigo-200/50 dark:border-indigo-800/30' },
              { href: '/bucket-list', icon: '🌟', label: 'Bucket List', color: 'from-amber-100 to-orange-100 dark:from-amber-950/40 dark:to-orange-950/40', border: 'border-amber-200/50 dark:border-amber-800/30' },
              { href: '/love-notes', icon: '💌', label: 'Love Notes', color: 'from-rose-100 to-pink-100 dark:from-rose-950/40 dark:to-pink-950/40', border: 'border-rose-200/50 dark:border-rose-800/30' },
              { href: '/conflict', icon: '🤝', label: 'Conflict Solver', color: 'from-emerald-100 to-teal-100 dark:from-emerald-950/40 dark:to-teal-950/40', border: 'border-emerald-200/50 dark:border-emerald-800/30' },
            ].map((item, i) => (
              <motion.div
                key={item.href}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
              >
                <Link href={item.href}>
                  <div className={`flex flex-col items-center gap-2 p-3 rounded-2xl bg-gradient-to-br ${item.color} border ${item.border} hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 cursor-pointer h-full justify-center`}>
                    <span className="text-2xl mb-1">{item.icon}</span>
                    <span className="text-[10px] font-semibold text-center text-foreground/70 leading-tight">{item.label}</span>
                  </div>
                </Link>
              </motion.div>
            ))}
          </div>
        </div>

        {/* Card 2: Mood Tracking */}
        <Card className="border-border/30 shadow-sm bg-card/60 backdrop-blur-sm hover:shadow-md hover:border-border/60 transition-all duration-200 cursor-pointer">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 font-serif text-xl">
              <SmileIcon className="h-5 w-5 text-accent" />
              Mood Check-in
            </CardTitle>
            <CardDescription className="uppercase tracking-widest text-[10px] font-bold">How are you feeling today?</CardDescription>
          </CardHeader>
          <CardContent>
            {myMoodToday || localMood ? (
              <div className="flex items-center justify-between p-4 bg-muted/20 rounded-2xl border border-border/40 shadow-inner">
                <div className="flex flex-col items-center gap-2 relative">
                  <div className={`text-4xl relative ${(myMoodToday?.moodValue || localMood) === 1 ? 'drop-shadow-[0_0_8px_rgba(239,68,68,0.5)]' :
                    (myMoodToday?.moodValue || localMood) === 5 ? 'drop-shadow-[0_0_8px_rgba(16,185,129,0.5)]' :
                      'drop-shadow-sm'
                    }`}>
                    {DASHBOARD_EMOJIS.find(e => e.mood === (myMoodToday?.moodValue || localMood))?.emoji || "😊"}
                  </div>
                  <span className="text-xs font-bold text-foreground font-mono">You</span>
                </div>
                <div className="flex-1 px-4 flex items-center justify-center">
                  <div className="w-full h-px border-t-2 border-dashed border-border/80 animate-[dash_2s_linear_infinite] relative">
                    <Heart className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-4 w-4 text-border fill-background" />
                  </div>
                </div>
                <div className="flex flex-col items-center gap-2">
                  {partnerMoodToday ? (
                    <div className={`text-4xl relative ${partnerMoodToday.moodValue === 1 ? 'drop-shadow-[0_0_8px_rgba(239,68,68,0.5)]' :
                      partnerMoodToday.moodValue === 5 ? 'drop-shadow-[0_0_8px_rgba(16,185,129,0.5)]' :
                        'drop-shadow-sm'
                      }`} title={`${partnerName}'s vibe`}>
                      {DASHBOARD_EMOJIS.find(e => e.mood === partnerMoodToday.moodValue)?.emoji || "😊"}
                    </div>
                  ) : (
                    <span className="text-3xl opacity-40 blur-[2px] cursor-help" title={`Waiting for ${partnerName}`}>😶</span>
                  )}
                  <span className="text-xs font-bold text-foreground font-mono truncate max-w-[60px]">{partnerName}</span>
                </div>
              </div>
            ) : coupleId ? (
              <div className="flex justify-between items-center bg-muted/20 p-2 rounded-full border border-border/40 shadow-inner">
                {DASHBOARD_EMOJIS.map((item) => (
                  <button
                    key={item.mood}
                    onClick={() => handleQuickMood(item)}
                    className="h-12 w-12 text-2xl hover:scale-125 active:scale-75 hover:bg-background rounded-full transition-all duration-200 flex items-center justify-center disabled:opacity-50 hover:shadow-md"
                    disabled={logMoodMutation.isPending}
                  >
                    {item.emoji}
                  </button>
                ))}
              </div>
            ) : (
              <div className="flex items-center gap-3 p-4 bg-muted/30 rounded-xl border border-border/40">
                <span className="text-2xl">🌱</span>
                <p className="text-sm text-foreground font-medium">
                  Pair with a partner to log moods together
                </p>
              </div>
            )}

            {(myMoodToday || localMood) && partnerMoodToday && (
              <p className="text-center text-xs mt-4 font-medium text-muted-foreground/80 italic">
                {(myMoodToday?.moodValue || localMood) === partnerMoodToday.moodValue
                  ? "Your vibes are aligned today 💕"
                  : "Different moods today — reach out 🫶"}
              </p>
            )}
          </CardContent>
          <CardFooter>
            <Link
              href="/mood"
              className={buttonVariants({ variant: "ghost", size: "sm", className: "w-full text-muted-foreground hover:bg-muted/50 transition-colors uppercase tracking-widest text-[10px] font-bold" })}
            >
              See your mood journey →
            </Link>
          </CardFooter>
        </Card>

        {/* Bucket List Snippet — smart display */}
        {(() => {
          const pendingItems = bucketItems.filter((item: any) => !item.is_completed);
          const completedItems = bucketItems.filter((item: any) => item.is_completed);
          const displayItems = pendingItems.length > 0
            ? pendingItems.slice(0, 3)
            : completedItems.slice(0, 3);
          const isShowingCompleted = pendingItems.length === 0 && completedItems.length > 0;

          if (bucketItems.length === 0) return null;

          return (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="md:col-span-2"
            >
              <Card className="border-amber-200/40 dark:border-amber-800/30 bg-gradient-to-br from-amber-50/60 to-orange-50/40 dark:from-amber-950/20 dark:to-orange-950/10 overflow-hidden">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-base font-serif flex items-center gap-2">
                      <span className="text-xl">🌟</span>
                      {isShowingCompleted ? 'Dreams Achieved' : 'Bucket List Dreams'}
                    </CardTitle>
                    <Link
                      href="/bucket-list"
                      className="text-xs font-semibold text-amber-600 dark:text-amber-400 hover:underline flex items-center gap-1"
                    >
                      View all <ChevronRight className="w-3 h-3" />
                    </Link>
                  </div>
                  {isShowingCompleted && (
                    <p className="text-xs text-muted-foreground mt-1">
                      🎉 All dreams achieved! Add new ones in Bucket List
                    </p>
                  )}
                </CardHeader>
                <CardContent className="space-y-2 pt-0">
                  {displayItems.map((item: any) => (
                    <Link href="/bucket-list" key={item.id}>
                      <div className="flex items-center gap-3 p-3 bg-white/60 dark:bg-card/40 rounded-xl border border-amber-100/60 dark:border-amber-800/20 hover:border-amber-300/60 hover:shadow-sm transition-all group">
                        <span className="text-xl shrink-0">{item.emoji || '🌟'}</span>
                        <div className="flex-1 min-w-0">
                          <p className={`text-sm font-semibold truncate ${item.is_completed ? 'line-through text-muted-foreground' : ''}`}>
                            {item.title}
                          </p>
                          <div className="flex items-center gap-2 mt-0.5">
                            {item.is_completed ? (
                              <span className="text-[10px] text-emerald-600 font-semibold">✓ Completed</span>
                            ) : (
                              <>
                                <div className={`w-2.5 h-2.5 rounded-full border ${Boolean(item.myApproved) ? 'bg-emerald-500 border-emerald-500' : 'border-muted-foreground/30'}`} />
                                <div className={`w-2.5 h-2.5 rounded-full border ${Boolean(item.partnerApproved) ? 'bg-emerald-500 border-emerald-500' : 'border-muted-foreground/30'}`} />
                                <span className="text-[10px] text-muted-foreground">
                                  {Boolean(item.myApproved) && Boolean(item.partnerApproved)
                                    ? 'Both approved ✓'
                                    : Boolean(item.myApproved)
                                      ? `Waiting for ${partnerName}`
                                      : Boolean(item.partnerApproved)
                                        ? 'Your turn to approve'
                                        : item.category}
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                        <ChevronRight className="w-3.5 h-3.5 text-muted-foreground/30 group-hover:text-amber-500 shrink-0 transition-colors" />
                      </div>
                    </Link>
                  ))}
                </CardContent>
              </Card>
            </motion.div>
          );
        })()}

        {/* Card 3: Active Challenge */}
        <Card className="border-border/30 shadow-sm bg-card/60 backdrop-blur-sm hover:shadow-md hover:border-border/60 transition-all duration-200 cursor-pointer">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 font-serif text-xl">
              <Trophy className="h-5 w-5 text-orange-500" />
              Active Challenge
            </CardTitle>
            <div className="flex items-center justify-between font-bold uppercase tracking-widest text-[10px] text-muted-foreground mt-1">
              <span>{activeChallenge?.name || "No active challenge"}</span>
              <span className="text-foreground">
                {activeChallenge ? `Day ${(activeChallenge.progress?.current_day || 0) + 1} of ${activeChallenge.duration || 7}` : "—"}
              </span>
            </div>
            <div className="w-full h-2 bg-muted rounded-full mt-3 overflow-hidden relative">
              <div
                className="absolute top-0 left-0 h-full bg-orange-500 rounded-full transition-all duration-700 ease-out"
                style={{ width: activeChallenge ? `${((activeChallenge.progress?.current_day || 0) / (activeChallenge.duration || 7)) * 100}%` : '0%' }}
              >
                <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/30 to-transparent bg-[length:200%_100%] animate-[shimmer_2s_infinite]" />
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-sm font-medium mb-5 text-foreground/90 leading-relaxed min-h-[40px]">
              {activeChallenge?.description || "Pick a challenge and grow together 🌱"}
            </p>
            {activeChallenge ? (
              isDashboardDayLocked ? (
                <div className="w-full text-center py-3 bg-muted/30 rounded-xl border border-border/40">
                  <p className="text-xs font-semibold text-muted-foreground">⏰ Next day unlocks in</p>
                  <p className="text-lg font-black text-primary mt-0.5">
                    {Math.floor(dashboardHoursLeft)}h {Math.round((dashboardHoursLeft % 1) * 60)}m
                  </p>
                </div>
              ) : iAlreadyApprovedToday ? (
                <div className="w-full text-center py-3 bg-emerald-50/50 dark:bg-emerald-950/20 rounded-xl border border-emerald-200/40">
                  <p className="text-sm font-semibold text-emerald-600 dark:text-emerald-400">✓ You approved today!</p>
                  <p className="text-xs text-muted-foreground mt-0.5">Waiting for {partnerName}...</p>
                </div>
              ) : (
                <Button
                  className="w-full bg-orange-500 hover:bg-orange-600 text-white rounded-xl shadow-md active:scale-[0.97] transition-all"
                  onClick={handleDashboardCompleteDay}
                  disabled={approveDayMutation.isPending}
                >
                  {approveDayMutation.isPending ? 'Saving...' : 'We did it today ✓'}
                </Button>
              )
            ) : (
              <Link href="/challenges">
                <Button variant="outline" className="w-full rounded-xl">
                  Browse Challenges
                </Button>
              </Link>
            )}
          </CardContent>
        </Card>

        {/* Card: Relationship Score */}
        <Card className="border-border/30 shadow-sm bg-gradient-to-br from-rose-50/50 to-purple-50/50 dark:from-rose-950/20 dark:to-purple-950/20 hover:shadow-md hover:border-border/60 transition-all duration-200 cursor-pointer">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 font-serif text-xl">
              <Activity className="h-5 w-5 text-purple-500" />
              Relationship Score
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col items-center justify-center py-6">
            {scoreData ? (
              <>
                <div className="relative w-40 h-40 flex flex-col items-center justify-center">
                  <svg className="absolute inset-0 w-full h-full transform -rotate-90 drop-shadow-[0_0_8px_rgba(168,85,247,0.4)]">
                    <circle cx="80" cy="80" r="70" className="text-purple-100 dark:text-purple-900/40" strokeWidth="12" fill="none" stroke="currentColor" />
                    <circle
                      cx="80" cy="80" r="70"
                      className="text-purple-500 transition-all duration-1500 ease-out"
                      strokeWidth="12" fill="none" stroke="currentColor" strokeLinecap="round"
                      strokeDasharray="439.82"
                      strokeDashoffset={`${439.82 - (439.82 * (scoreData.score / 100))}`}
                    />
                  </svg>
                  <motion.span
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.5, delay: 0.2 }}
                    className="text-5xl font-mono font-bold text-transparent bg-clip-text bg-gradient-to-r from-purple-600 to-rose-600 dark:from-purple-400 dark:to-rose-400"
                  >
                    {scoreData.score}
                  </motion.span>
                  <span className="text-[10px] text-muted-foreground font-bold tracking-widest uppercase mt-1">out of 100</span>
                </div>
                <p className="text-center text-sm font-medium text-purple-800/80 dark:text-purple-300/80 max-w-[200px] mt-4">
                  Every answer, mood, and moment counts 💕
                </p>
              </>
            ) : null}

            {scoreData && (
              <div className="grid grid-cols-4 gap-2 w-full mt-8">
                <div className="flex flex-col items-center gap-1.5"><div className="w-2 h-2 rounded-full bg-blue-500" /><span className="text-[9px] uppercase tracking-wider font-bold text-muted-foreground w-full text-center truncate">Comm</span></div>
                <div className="flex flex-col items-center gap-1.5"><div className="w-2 h-2 rounded-full bg-orange-500" /><span className="text-[9px] uppercase tracking-wider font-bold text-muted-foreground w-full text-center truncate">Fun</span></div>
                <div className="flex flex-col items-center gap-1.5"><div className="w-2 h-2 rounded-full bg-rose-500" /><span className="text-[9px] uppercase tracking-wider font-bold text-muted-foreground w-full text-center truncate">Intimacy</span></div>
                <div className="flex flex-col items-center gap-1.5"><div className="w-2 h-2 rounded-full bg-emerald-500" /><span className="text-[9px] uppercase tracking-wider font-bold text-muted-foreground w-full text-center truncate">Support</span></div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Today's Activity */}
        <div className="md:col-span-2">
          <h2 className="text-xs font-semibold uppercase tracking-[0.15em] text-muted-foreground/60 mb-3">Today's Activity</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            
            {/* Mood status */}
            <div className="bg-card/60 border border-border/40 rounded-2xl p-3 flex flex-col gap-1">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground">Your Mood</span>
                <span className="text-lg">{myMoodToday ? DASHBOARD_EMOJIS.find(e => e.mood === myMoodToday.moodValue)?.emoji : '—'}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-muted-foreground/60 truncate max-w-[60px]">{partnerName}</span>
                <span className="text-lg">
                  {partnerMoodToday
                    ? DASHBOARD_EMOJIS.find(e => e.mood === partnerMoodToday.moodValue)?.emoji
                    : <span className="text-xs text-muted-foreground/40">—</span>}
                </span>
              </div>
            </div>

            {/* Question status */}
            <div className="bg-card/60 border border-border/40 rounded-2xl p-3 flex flex-col gap-1">
              <span className="text-xs font-medium text-muted-foreground">Daily Question</span>
              <div className="flex items-center gap-1.5 mt-1">
                <div className={`w-2 h-2 rounded-full ${myAnswer ? 'bg-emerald-500' : 'bg-muted-foreground/30'}`} />
                <span className="text-[11px] text-muted-foreground">You {myAnswer ? '✓' : '—'}</span>
              </div>
              <div className="flex items-center gap-1.5 w-full">
                <div className={`w-2 h-2 rounded-full shrink-0 ${partnerAnswer ? 'bg-emerald-500' : 'bg-muted-foreground/30'}`} />
                <span className="text-[11px] text-muted-foreground truncate">{partnerName} {partnerAnswer ? '✓' : '—'}</span>
              </div>
            </div>

            {/* Challenge status */}
            <div className="bg-card/60 border border-border/40 rounded-2xl p-3 flex flex-col gap-1">
              <span className="text-xs font-medium text-muted-foreground">Challenge</span>
              {activeChallenge ? (
                <>
                  <span className="text-[11px] font-semibold text-foreground truncate">{activeChallenge.name}</span>
                  <span className="text-[10px] text-muted-foreground">
                    Day {(activeChallenge.progress?.current_day || 0) + 1} of {activeChallenge.duration}
                  </span>
                </>
              ) : (
                <span className="text-[11px] text-muted-foreground/60 mt-1">None active</span>
              )}
            </div>

            {/* Streak */}
            <div className="bg-card/60 border border-border/40 rounded-2xl p-3 flex flex-col gap-1">
              <span className="text-xs font-medium text-muted-foreground">Streak</span>
              <div className="flex items-center gap-1.5 mt-1">
                <span className="text-xl">🔥</span>
                <div>
                  <p className="text-base font-bold text-orange-500 leading-none">{streak}</p>
                  <p className="text-[10px] text-muted-foreground">days</p>
                </div>
              </div>
            </div>

          </div>
        </div>

        {/* Card 4: AI Insight */}
        <Card className="border-0 shadow-sm bg-gradient-to-br from-blue-50/50 to-indigo-50/50 dark:from-blue-950/20 dark:to-indigo-950/20 md:col-span-2 ring-1 ring-blue-500/10 hover:shadow-md transition-all duration-200 cursor-pointer">
          <CardContent className="p-6 md:p-8 flex flex-col sm:flex-row items-center sm:items-start gap-5 text-center sm:text-left">
            <div className="h-14 w-14 bg-gradient-to-br from-blue-100 to-indigo-100 dark:from-blue-900/50 dark:to-indigo-900/50 rounded-2xl flex items-center justify-center shrink-0 shadow-inner">
              <BrainCircuit className="h-7 w-7 text-blue-600 dark:text-blue-400" />
            </div>
            <div className="flex-1 space-y-2 border-l-4 border-blue-400 pl-4 text-left">
              <h4 className="font-serif font-bold text-lg text-blue-900 dark:text-blue-100 tracking-wide">Today's Relationship Wisdom</h4>
              <motion.p
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.5, duration: 0.5 }}
                className="text-base text-blue-900/80 dark:text-blue-100/80 leading-relaxed font-serif italic"
              >
                "Consistency builds trust. Research shows that 5 minutes of focused attention daily does more for intimacy than a week-long vacation once a year."
              </motion.p>
            </div>
            <Link
              href="/ai"
              className={buttonVariants({ variant: "outline", className: "shrink-0 rounded-full border-blue-200 dark:border-blue-800 hover:bg-blue-100 dark:hover:bg-blue-900 shadow-sm hover:shadow-md transition-all duration-200 font-bold uppercase tracking-widest text-[10px]" })}
            >
              Get personalised guidance →
            </Link>
          </CardContent>
        </Card>
      </div>
    </AnimatedPage>
  );
}
