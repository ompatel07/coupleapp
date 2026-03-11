# Code Audit Report

## STEP 1: FULL FILE TREE
```text
src/app/(app)/ai/page.tsx
src/app/(app)/challenges/page.tsx
src/app/(app)/dashboard/page.tsx
src/app/(app)/layout.tsx
src/app/(app)/mood/page.tsx
src/app/(app)/pair/page.tsx
src/app/(app)/profile/page.tsx
src/app/(app)/questions/page.tsx
src/app/(auth)/forgot-password/page.tsx
src/app/(auth)/layout.tsx
src/app/(auth)/login/page.tsx
src/app/(auth)/signup/page.tsx
src/app/api/ai/advice/route.ts
src/app/api/ai/conflict/route.ts
src/app/api/ai/question/route.ts
src/app/api/auth/confirm/route.ts
src/app/favicon.ico
src/app/globals.css
src/app/layout.tsx
src/app/page.tsx
src/components/layout/MobileNav.tsx
src/components/layout/NotificationBell.tsx
src/components/layout/Sidebar.tsx
src/components/layout/TopNav.tsx
src/components/onboarding/OnboardingModal.tsx
src/components/providers/QueryProvider.tsx
src/components/providers.tsx
src/components/shared/AnimatedPage.tsx
src/components/shared/ConfettiCelebration.tsx
src/components/shared/EmptyState.tsx
src/components/shared/ErrorBoundary.tsx
src/components/shared/MilestoneToast.tsx
src/components/shared/PageSkeleton.tsx
src/components/ui/avatar.tsx
src/components/ui/badge.tsx
src/components/ui/button.tsx
src/components/ui/card.tsx
src/components/ui/dialog.tsx
src/components/ui/dropdown-menu.tsx
src/components/ui/input.tsx
src/components/ui/label.tsx
src/components/ui/progress.tsx
src/components/ui/separator.tsx
src/components/ui/sheet.tsx
src/components/ui/skeleton.tsx
src/components/ui/sonner.tsx
src/components/ui/switch.tsx
src/components/ui/tabs.tsx
src/components/ui/textarea.tsx
src/hooks/useAI.ts
src/hooks/useAuth.ts
src/hooks/useChallenges.ts
src/hooks/useDailyQuestion.ts
src/hooks/useMood.ts
src/lib/supabase-admin.ts
src/lib/supabase-server.ts
src/lib/supabase.ts
src/lib/utils.ts
src/middleware.ts
src/services/ai.service.ts
src/services/api.ts
src/services/auth.service.ts
src/services/challenges.service.ts
src/services/mood.service.ts
src/services/pairing.service.ts
src/services/questions.service.ts
src/store/auth.store.ts
src/store/notifications.store.ts
src/types/ai.types.ts
src/types/auth.types.ts
src/types/challenge.types.ts
src/types/mood.types.ts
src/types/question.types.ts
```

## STEP 2: FILE CONTENTS
### src/app/(app)/dashboard/page.tsx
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
  const { user } = useAuthStore();
  const partnerName = user?.partner?.name ?? "Your partner";
  
  const { dailyQuestionQuery } = useDailyQuestion();
  const { moodHistoryQuery, logMoodMutation } = useMood();
  const { challengesQuery, completeDayMutation } = useChallenges();
  const { data: scoreData } = useRelationshipScore();

  const [localMood, setLocalMood] = useState<number | null>(null);

  const DASHBOARD_EMOJIS = [
    { mood: 1, emoji: "😢" },
    { mood: 2, emoji: "😕" },
    { mood: 3, emoji: "😐" },
    { mood: 4, emoji: "🙂" },
    { mood: 5, emoji: "😊" },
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

  return (
    <AnimatedPage className="space-y-8">
      {/* Welcome Header */}
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-border/40">
        <div>
          <h1 className="text-3xl md:text-4xl font-serif font-bold text-foreground mb-2">
            Good morning, {user?.name?.split(" ")[0] || "there"} 💕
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
              href="/app/questions" 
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
            ) : (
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
            )}
          </CardContent>
          <CardFooter>
            <Link 
              href="/app/mood" 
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
                {activeChallenge ? `Day 3 of ${activeChallenge.duration || 7}` : "—"}
              </span>
            </div>
            <div className="w-full h-1.5 bg-muted rounded-full mt-2 overflow-hidden">
              <div className="h-full bg-orange-500 rounded-full" style={{ width: activeChallenge ? `${(3 / (activeChallenge.duration || 7)) * 100}%` : '0%' }} />
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-sm font-medium mb-4">
              {activeChallenge?.description || "Start a new challenge to spice things up."}
            </p>
            <Button 
              className="w-full bg-orange-500 hover:bg-orange-600 text-white rounded-xl shadow-md"
              onClick={() => completeDayMutation.mutate(2)}
              disabled={completeDayMutation.isPending}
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
                  <circle cx="64" cy="64" r="56" className="text-purple-100 dark:text-purple-900/40" strokeWidth="12" fill="none" stroke="currentColor"/>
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
              href="/app/ai" 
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

### src/app/(app)/questions/page.tsx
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
    switch(cat) {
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
            <div className="absolute bottom-3 right-3 text-xs text-muted-foreground font-medium">
              {draft.length} chars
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

### src/app/(app)/mood/page.tsx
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
                      className={`flex flex-col items-center justify-center p-2 rounded-2xl w-14 h-16 md:w-20 md:h-24 transition-all ${
                        isSelected ? "bg-background shadow-md ring-2 ring-primary scale-110" : "hover:bg-background/80 grayscale-[0.5] hover:grayscale-0 opacity-70 hover:opacity-100"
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
              
              // Mock a score to make it look active
              const mockScore = (i % 7 !== 0) ? Math.floor(Math.random() * 5) + 1 : undefined; // Some empty slots
              const partnerMockScore = mockScore ? Math.floor(Math.random() * 5) + 1 : undefined;
              
              const isToday = isSameDay(date, today);

              return (
                <div 
                  key={i} 
                  className={`relative aspect-square rounded-xl md:rounded-2xl flex flex-col items-center justify-center transition-all cursor-pointer group ${getCellColor(mockScore)} ${isToday ? 'ring-2 ring-primary ring-offset-2 ring-offset-background' : ''}`}
                  title={mockScore ? `${format(date, "MMM d")}: ${EMOJI_MAP.find(e => e.score === mockScore)?.label}` : format(date, "MMM d")}
                >
                  <span className={`text-xs md:text-sm font-semibold ${mockScore ? "opacity-90" : "text-muted-foreground"}`}>
                    {format(date, "d")}
                  </span>
                  
                  {partnerMockScore && (
                    <div 
                      className="absolute bottom-1 right-1 md:bottom-1.5 md:right-1.5 w-2 h-2 md:w-2.5 md:h-2.5 rounded-full border border-background shadow-sm"
                      style={{ backgroundColor: EMOJI_MAP.find(e => e.score === partnerMockScore)?.color ? 'var(--accent)' : '#ccc' }} 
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

### src/app/(app)/challenges/page.tsx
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
    await completeDayMutation.mutateAsync(1); 
    setShowConfetti(true);
    
    if (active) {
      try {
        const local = localStorage.getItem('completed_challenges');
        const history = local ? JSON.parse(local) : [];
        const newComp = { ...active, completedAt: new Date().toISOString(), status: 'completed' };
        if (!history.find((h: any) => h.id === newComp.id)) {
          localStorage.setItem('completed_challenges', JSON.stringify([newComp, ...history]));
        }
      } catch(e) {}
    }
  };

  const renderDaysGrid = () => {
    if (!active) return null;
    const challengeInfo = active;
    const totalDays = challengeInfo.duration;
    // mock array of 7 for visual
    const mockProgress = [
      { day: 1, you: true, partner: true },
      { day: 2, you: true, partner: false },
      { day: 3, you: false, partner: false },
      { day: 4, you: false, partner: false },
      { day: 5, you: false, partner: false },
      { day: 6, you: false, partner: false },
      { day: 7, you: false, partner: false },
    ];

    return (
      <div className="flex justify-between items-center w-full px-2 mt-6">
        {mockProgress.map((p, idx) => {
          const isToday = p.day === 3; // mocking day 3 as today
          const isPast = p.day < 3;
          const statusColors = (p.you && p.partner) 
            ? "bg-emerald-500 text-white border-emerald-500 shadow-emerald-500/20 shadow-md" 
            : p.you || p.partner 
              ? "bg-amber-400 text-amber-950 border-amber-400 shadow-inner" 
              : "bg-muted text-muted-foreground border-border/60";

          return (
            <div key={idx} className="flex flex-col items-center gap-2 relative">
              {isToday && (
                <div className="absolute -inset-2 bg-primary/20 rounded-full animate-ping pointer-events-none" />
              )}
              <div 
                className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs border-2 z-10 transition-all ${statusColors} ${isToday ? "ring-4 ring-primary/20 scale-110" : ""}`}
              >
                {p.you && p.partner ? <Check className="w-4 h-4" /> : p.day}
              </div>
              <span className={`text-[10px] font-semibold uppercase ${isToday ? "text-primary" : "text-muted-foreground"}`}>
                Day {p.day}
              </span>
            </div>
          );
        })}
      </div>
    );
  };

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
                  className={`px-5 py-2 rounded-full text-sm font-medium whitespace-nowrap snap-start transition-all ${
                    selectedFilter === cat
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

### src/app/(app)/ai/page.tsx
```tsx
"use client";

import { useState } from "react";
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
      setIsGeneratingSummary(true);
      const year = getYear(new Date());
      const week = getISOWeek(new Date());
      const cacheKey = `weekly_summary_${year}_W${week}`;
      
      if (!forceRefresh) {
        const cached = localStorage.getItem(cacheKey);
        if (cached) {
          const parsed = JSON.parse(cached);
          // Check if < 7 days old (though week key usually handles this)
          if (Date.now() - parsed.timestamp < 7 * 24 * 60 * 60 * 1000) {
            setWeeklySummary(parsed.text);
            setIsGeneratingSummary(false);
            return;
          }
        }
      }

      // Generate new summary
      const res = await getAdviceMutation.mutateAsync({ 
        topic: "weekly_summary", 
        context: "Generate a warm, encouraging 2-3 sentence weekly relationship insight. Be specific and actionable. Mention daily check-ins and connection habits." 
      });

      if (res?.advice) {
        setWeeklySummary(res.advice);
        localStorage.setItem(cacheKey, JSON.stringify({
          text: res.advice,
          timestamp: Date.now()
        }));
      }
    } catch (error) {
      console.error("Failed to generate weekly summary", error);
    } finally {
      setIsGeneratingSummary(false);
    }
  };

  // Mount effect
  useState(() => {
    if (typeof window !== "undefined") {
      loadWeeklySummary();
    }
  });

  // Handlers
  const handleAnalyzeConflict = async () => {
    if (conflictText.length < 50) {
      toast.error("Please provide a bit more detail (at least 50 characters).");
      return;
    }
    const res = await analyzeConflictMutation.mutateAsync({ situation: conflictText });
    setConflictResult(res); 
  };

  const handleGetAdvice = async () => {
    if (!selectedTopic) {
      toast.error("Please select a topic first.");
      return;
    }
    const res = await getAdviceMutation.mutateAsync({ topic: selectedTopic, context: adviceContext });
    setAdviceResult(res); 
  };

  const handleGenerateQuestion = async (themeStr?: string) => {
    const themeToUse = themeStr || selectedTheme;
    if (!themeToUse) {
      toast.error("Please select a theme first.");
      return;
    }
    if (themeStr) setSelectedTheme(themeStr);
    
    // Type requires a structured object per previous steps
    const res = await generateQuestionMutation.mutateAsync({ theme: themeToUse });
    setGeneratedQuestion(res); 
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
                    {analyzeConflictMutation.isPending ? "Analyzing..." : "Analyze Conflict"}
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
                      {[
                        "Acknowledge the stress both of you are under right now.",
                        "Use 'I feel' statements instead of assuming intent.",
                        "Schedule a specific 10-minute check-in window tonight."
                      ].map((step, i) => (
                        <li key={i} className="flex gap-3 text-emerald-950 dark:text-emerald-100 font-medium">
                          <span className="shrink-0 w-6 h-6 rounded-full bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 flex items-center justify-center text-xs">{i+1}</span>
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
                          className={`px-4 py-2 text-sm font-medium rounded-full transition-all border ${
                            selectedTopic === topic 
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
                    className="w-full sm:w-auto rounded-full px-8 bg-purple-600 hover:bg-purple-700 text-white shadow-md shadow-purple-500/20"
                  >
                    Get Personal Advice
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
                      className={`px-5 py-3 rounded-full font-medium transition-all shadow-sm ${
                        selectedTheme === theme 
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
                    <Button className="rounded-full shadow-lg h-12 px-8 bg-primary hover:bg-primary/90 text-white">
                      Use this question
                    </Button>
                    <Button variant="outline" className="rounded-full h-12 px-8" onClick={() => setGeneratedQuestion(null)}>
                      <RefreshCcw className="w-4 h-4 mr-2" /> Generate Another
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
      <div className="flex flex-col h-screen items-center justify-center bg-background fixed inset-0 z-[100] overflow-hidden">
        <div className="absolute inset-0 z-0 bg-gradient-to-br from-rose-50/50 to-purple-50/50 dark:from-background dark:to-background pointer-events-none" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-rose-500/10 rounded-full blur-[100px] pointer-events-none" />
        
        <div className="relative z-10 flex flex-col items-center justify-center space-y-8 mt-[-10vh]">
          <div className="relative group">
            <div className="flex items-center justify-center w-28 h-28 bg-gradient-to-br from-rose-500 via-orange-400 to-amber-500 rounded-[2rem] shadow-2xl shadow-rose-500/30 transform transition-transform animate-pulse">
              <Heart className="w-14 h-14 text-white fill-white animate-bounce" style={{ animationDuration: '2s' }} />
            </div>
            <div className="absolute inset-0 bg-white/30 dark:bg-white/10 rounded-[2rem] animate-ping" style={{ animationDuration: '2.5s' }} />
          </div>
          <div className="text-center space-y-3">
            <h1 className="text-5xl font-serif font-bold text-foreground tracking-tight drop-shadow-sm">Couple</h1>
            <p className="text-sm font-bold text-muted-foreground uppercase tracking-[0.3em] flex items-center justify-center gap-2">
              <span className="w-2 h-2 rounded-full bg-rose-500 animate-bounce" style={{ animationDelay: '0s' }} />
              <span className="w-2 h-2 rounded-full bg-orange-400 animate-bounce" style={{ animationDelay: '0.2s' }} />
              <span className="w-2 h-2 rounded-full bg-amber-500 animate-bounce" style={{ animationDelay: '0.4s' }} />
            </p>
          </div>
        </div>
      </div>
    );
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

### src/hooks/useDailyQuestion.ts
```tsx
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { questionService } from "@/services/questions.service";
import { DailyQuestionResponse } from "@/types/question.types";
import { useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { toast } from "sonner";
import { useAuthStore } from "@/store/auth.store";

export const useDailyQuestion = () => {
  const queryClient = useQueryClient();
  const coupleId = useAuthStore(state => state.coupleId);

  const dailyQuestionQuery = useQuery({
    queryKey: ["questions", "daily"],
    queryFn: questionService.getDailyQuestion,
    refetchInterval: 30000, 
  });

  useEffect(() => {
    if (!coupleId) return;
    
    const channel = supabase
      .channel('answers-realtime')
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'answers',
        filter: `couple_id=eq.${coupleId}`,
      }, () => {
        queryClient.invalidateQueries({ queryKey: ["questions", "daily"] });
        queryClient.invalidateQueries({ queryKey: ["questions", "history"] });
        toast.success('💕 Partner just answered! Check the reveal.');
      })
      .subscribe();
  
    return () => { supabase.removeChannel(channel); };
  }, [coupleId, queryClient]);

  const submitAnswerMutation = useMutation({
    mutationFn: ({ questionId, answer }: { questionId: string, answer: string }) => questionService.submitAnswer(questionId, answer),
    onSuccess: (_, { answer }) => {
      queryClient.invalidateQueries({ queryKey: ["questions", "daily"] });
    },
  });

  return {
    dailyQuestionQuery,
    submitAnswerMutation,
  };
};

export const useQuestionHistory = () => {
  return useQuery({
    queryKey: ["questions", "history"],
    queryFn: questionService.getQuestionHistory,
  });
};

```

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
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["mood", "history"] });
    },
  });

  return {
    moodHistoryQuery,
    logMoodMutation,
  };
};

```

### src/hooks/useChallenges.ts
```tsx
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { challengeService } from "@/services/challenges.service";

export const useChallenges = () => {
  const queryClient = useQueryClient();

  const challengesQuery = useQuery({
    queryKey: ["challenges"],
    queryFn: challengeService.getChallenges,
  });

  const startChallengeMutation = useMutation({
    mutationFn: (challengeId: string) => challengeService.startChallenge(challengeId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["challenges"] });
    },
  });

  const completeDayMutation = useMutation({
    mutationFn: async (day: number) => {
      const challenges = queryClient.getQueryData<any[]>(["challenges"]);
      const active = challenges?.find(c => c.status === 'active');
      if (!active) throw new Error("No active challenge");
      return challengeService.completeDay(active.id, day);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["challenges"] });
    },
  });

  return {
    challengesQuery,
    startChallengeMutation,
    completeDayMutation,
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
    queryKey: ['ai', 'history'],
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

### src/services/questions.service.ts
```tsx
import { supabase } from '@/lib/supabase';
import { authService } from './auth.service';

export const questionService = {
  getDailyQuestion: async () => {
    // Get total question count
    const { count } = await supabase
      .from('daily_questions') 
      .select('*', { count: 'exact', head: true });
    
    // Pick today's question by day of year
    const dayOfYear = Math.floor(
      (Date.now() - new Date(new Date().getFullYear(), 0, 0).getTime()) / 86400000
    );
    const questionIndex = dayOfYear % (count || 1);
    
    const { data: question } = await supabase
      .from('daily_questions')
      .select('*')
      .range(questionIndex, questionIndex)
      .single();
    
    if (!question) throw new Error("No daily question found");

    // Get today's answers for this couple
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error("Not authenticated");
    
    const profile = await authService.getMe();
    
    const { data: answers } = await supabase
      .from('answers')
      .select('*')
      .eq('question_id', question.id)
      .eq('couple_id', profile.coupleId);
    
    return { 
      question: { id: question.id, question: question.question, category: question.category },
      answers: (answers || []).map(a => ({
        id: a.id,
        userId: a.user_id,
        answer: a.answer,
        createdAt: a.created_at
      })), 
      refresh_count: 0 
    };
  },

  submitAnswer: async (questionId: string, answer: string) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error("Not authenticated");
    
    const profile = await authService.getMe();
    
    const { error } = await supabase
      .from('answers')
      .insert({
        question_id: questionId,
        user_id: user.id,
        couple_id: profile.coupleId,
        answer,
      });
      
    if (error) throw error;
    
    // Local storage fallback for history tab as requested
    if (typeof window !== "undefined") {
      try {
        const local = localStorage.getItem('question_history');
        const history = local ? JSON.parse(local) : [];
        history.unshift({ questionId, answer, date: new Date().toISOString() });
        localStorage.setItem('question_history', JSON.stringify(history));
      } catch (e) {}
    }
  },

  getQuestionHistory: async () => {
    const profile = await authService.getMe();
    
    const { data } = await supabase
      .from('answers')
      .select(`
        *,
        daily_questions (
          question,
          category
        )
      `)
      .eq('couple_id', profile.coupleId)
      .order('created_at', { ascending: false });
      
    if (!data) return [];
    
    return data.map((d: any) => ({
      id: d.id,
      question: d.daily_questions?.question || "",
      category: d.daily_questions?.category || "",
      answer: d.answer,
      date: d.created_at
    }));
  },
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

### src/services/challenges.service.ts
```tsx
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

### src/services/ai.service.ts
```tsx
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

### src/types/mood.types.ts
```tsx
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

### src/types/challenge.types.ts
```tsx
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

### src/types/question.types.ts
```tsx
export interface Question {
  id: string;
  question: string;
  category: "intimacy" | "fun" | "future" | "values" | "memory";
}

export interface Answer {
  userId: string;
  answer: string;
  submittedAt: string;
}

export interface DailyQuestionResponse {
  question: Question;
  answers: Answer[];
  refresh_count: number;
}

```

### src/types/ai.types.ts
```tsx
export interface ConflictRequest {
  situation: string;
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

### src/types/auth.types.ts
```tsx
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

### src/app/api/ai/advice/route.ts
```tsx
import { GoogleGenerativeAI } from '@google/generative-ai';
import { NextRequest, NextResponse } from 'next/server';

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);

export async function POST(req: NextRequest) {
  try {
    const { topic, context } = await req.json();
    const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });
    
    const prompt = `You are a warm relationship advisor.
    Topic: ${topic}
    ${context ? `Context: ${context}` : ''}
    
    Give caring, practical relationship advice in 2-3 paragraphs. Be warm, specific, and actionable.`;
    
    const result = await model.generateContent(prompt);
    return NextResponse.json({ advice: result.response.text() });
  } catch {
    return NextResponse.json({ error: 'Failed to get advice' }, { status: 500 });
  }
}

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
    const parsed = JSON.parse(clean);
    
    return NextResponse.json(parsed);
  } catch (error) {
    return NextResponse.json({ error: 'AI analysis failed' }, { status: 500 });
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
    const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });
    
    const prompt = `Generate ONE deep, thoughtful relationship question for a couple to discuss.
    Theme: ${theme}
    
    Return ONLY the question as plain text.
    No explanation, no numbering, just the question.`;
    
    const result = await model.generateContent(prompt);
    return NextResponse.json({ question: result.response.text().trim() });
  } catch {
    return NextResponse.json({ error: 'Failed to generate question' }, { status: 500 });
  }
}

```

### src/components/layout/Sidebar.tsx
```tsx
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, MessageCircle, Smile, Trophy, BrainCircuit, User as UserIcon, LogOut, Heart } from "lucide-react";
import { useAuthStore } from "@/store/auth.store";
import { cn, calculateMoodStreak } from "@/lib/utils";
import { useMood } from "@/hooks/useMood";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";

const navItems = [
  { name: "Dashboard", href: "/dashboard", icon: Home },
  { name: "Questions", href: "/questions", icon: MessageCircle },
  { name: "Mood", href: "/mood", icon: Smile },
  { name: "Challenges", href: "/challenges", icon: Trophy },
  { name: "AI Guidance", href: "/ai", icon: BrainCircuit },
];

export function Sidebar() {
  const pathname = usePathname();
  const { user, logout } = useAuthStore();
  const { moodHistoryQuery } = useMood();
  const streak = calculateMoodStreak(moodHistoryQuery.data?.history || []);
  const partnerName = user?.partner?.name ?? "Waiting for partner";
  const partnerAvatar = user?.partner?.avatar;

  return (
    <aside className="hidden md:flex flex-col w-64 h-screen fixed left-0 top-0 border-r border-border/40 bg-white/50 dark:bg-card/50 backdrop-blur-xl z-30">
      <div className="p-6 pb-2">
        <Link href="/dashboard" className="flex items-center gap-2 group">
          <div className="h-8 w-8 bg-primary rounded-xl flex items-center justify-center shadow-md shadow-primary/20 group-hover:scale-105 transition-transform">
            <Heart className="h-4 w-4 text-white" />
          </div>
          <span className="text-xl font-serif font-bold text-foreground">Couple</span>
        </Link>
      </div>

      <div className="px-6 py-4 flex items-center gap-3 mb-4">
        {user?.partner ? (
          <>
            <div className="relative">
              <Avatar className="h-10 w-10 border-2 border-background shadow-sm">
                <AvatarImage src={partnerAvatar} />
                <AvatarFallback className="bg-primary/10 text-primary font-medium">{partnerName[0]}</AvatarFallback>
              </Avatar>
              <div className="absolute -bottom-1 -right-1 h-4 w-4 bg-green-500 rounded-full border-2 border-background" />
            </div>
            <div className="flex flex-col">
              <span className="text-sm font-medium leading-none mb-1">Paired with</span>
              <span className="text-xs text-muted-foreground font-medium">{partnerName}</span>
            </div>
          </>
        ) : (
          <div className="flex flex-col w-full">
            <span className="text-sm font-medium leading-none mb-2 text-muted-foreground">Not paired yet</span>
            <Link href="/pair">
              <Button variant="outline" size="sm" className="w-full text-xs h-8">Connect a partner</Button>
            </Link>
          </div>
        )}
      </div>

      <div className="px-6 mb-6">
        {streak > 0 && (
          <div className="bg-gradient-to-r from-orange-500/10 to-rose-500/10 rounded-xl p-3 border border-orange-500/20 flex items-center gap-3">
            <span className="text-xl">🔥</span>
            <div className="flex flex-col">
              <span className="text-xs font-semibold text-orange-600 dark:text-orange-400">{streak} Day Streak</span>
              <span className="text-[10px] text-muted-foreground">Keep it up!</span>
            </div>
          </div>
        )}
      </div>

      <nav className="flex-1 px-4 space-y-1">
        {navItems.map((item) => {
          const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.name}
              href={item.href}
              className={cn(
                "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all group relative overflow-hidden",
                isActive
                  ? "text-primary bg-primary/10"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
              )}
            >
              {isActive && (
                <div className="absolute left-0 top-0 bottom-0 w-1 bg-primary rounded-r-full shadow-[0_0_8px_rgba(232,98,138,0.5)]" />
              )}
              <item.icon className={cn("h-4 w-4", isActive ? "text-primary" : "group-hover:text-foreground")} />
              {item.name}
            </Link>
          );
        })}
      </nav>

      <div className="p-4 border-t border-border/40 space-y-1">
        <Link
          href="/profile"
          className={cn(
            "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all group",
            pathname === "/profile"
              ? "text-primary bg-primary/10"
              : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
          )}
        >
          <UserIcon className="h-4 w-4" />
          {user?.name || "Profile"}
        </Link>
        <Button 
          variant="ghost" 
          className="w-full justify-start gap-3 px-3 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
          onClick={logout}
        >
          <LogOut className="h-4 w-4" />
          Sign Out
        </Button>
      </div>
    </aside>
  );
}

```

### src/components/layout/MobileNav.tsx
```tsx
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, MessageCircle, Smile, Trophy, BrainCircuit } from "lucide-react";
import { cn } from "@/lib/utils";

const navItems = [
  { name: "Home", href: "/dashboard", icon: Home },
  { name: "Q's", href: "/questions", icon: MessageCircle },
  { name: "Mood", href: "/mood", icon: Smile },
  { name: "Challenge", href: "/challenges", icon: Trophy },
  { name: "AI", href: "/ai", icon: BrainCircuit },
];

export function MobileNav() {
  const pathname = usePathname();

  return (
    <div className="md:hidden fixed bottom-0 left-0 right-0 h-16 bg-background/80 backdrop-blur-xl border-t border-border/40 flex items-center justify-around z-50 px-2 pb-safe">
      {navItems.map((item) => {
        const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);
        
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "flex flex-col items-center justify-center w-full h-full space-y-1 relative",
              isActive ? "text-primary" : "text-muted-foreground hover:text-foreground"
            )}
          >
            {isActive && (
              <span className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-1 bg-primary rounded-b-full shadow-[0_2px_8px_rgba(232,98,138,0.5)]" />
            )}
            <item.icon className={cn("h-5 w-5 transition-transform", isActive && "scale-110")} strokeWidth={isActive ? 2.5 : 2} />
            <span className="text-[10px] font-medium">{item.name}</span>
          </Link>
        );
      })}
    </div>
  );
}

```

### src/components/layout/TopNav.tsx
```tsx
"use client";

import Link from "next/link";
import { Heart } from "lucide-react";
import { NotificationBell } from "./NotificationBell";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useAuthStore } from "@/store/auth.store";

export function TopNav() {
  const { user } = useAuthStore();
  const userInitial = user?.name?.[0]?.toUpperCase() ?? "?";
  const userAvatar = user?.avatar ?? "";

  return (
    <header className="md:hidden fixed top-0 left-0 right-0 h-14 bg-background/80 backdrop-blur-xl border-b border-border/40 flex items-center justify-between px-4 z-40">
      <Link href="/profile">
        <Avatar className="h-8 w-8">
          <AvatarImage src={userAvatar} />
          <AvatarFallback className="bg-primary/10 text-primary text-xs">{userInitial}</AvatarFallback>
        </Avatar>
      </Link>

      <Link href="/dashboard" className="flex items-center gap-2">
        <Heart className="h-5 w-5 text-primary fill-primary/20" />
        <span className="font-serif font-bold text-lg tracking-tight">Couple</span>
      </Link>

      <NotificationBell />
    </header>
  );
}

```

### src/store/auth.store.ts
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

### src/store/notifications.store.ts
```tsx
import { create } from "zustand";

export interface Notification {
  id: string;
  title: string;
  message: string;
  type: "info" | "milestone" | "partner" | "system";
  isRead: boolean;
  createdAt: string;
}

interface NotificationsState {
  notifications: Notification[];
  addNotification: (n: Omit<Notification, "id" | "isRead" | "createdAt">) => void;
  markRead: (id: string) => void;
  markAllRead: () => void;
  clearAll: () => void;
}

export const useNotificationsStore = create<NotificationsState>((set) => ({
  notifications: [
    {
      id: "seed-1",
      title: "Welcome to Couple!",
      message: "Pair your account with your partner to unlock all features.",
      type: "system",
      isRead: false,
      createdAt: new Date().toISOString()
    }
  ],
  addNotification: (n) =>
    set((state) => ({
      notifications: [
        {
          ...n,
          id: Math.random().toString(36).slice(2, 9),
          isRead: false,
          createdAt: new Date().toISOString(),
        },
        ...state.notifications,
      ],
    })),
  markRead: (id) =>
    set((state) => ({
      notifications: state.notifications.map((n) =>
        n.id === id ? { ...n, isRead: true } : n
      ),
    })),
  markAllRead: () =>
    set((state) => ({
      notifications: state.notifications.map((n) => ({ ...n, isRead: true })),
    })),
  clearAll: () => set({ notifications: [] }),
}));

```

### src/components/onboarding/OnboardingModal.tsx
```tsx
"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Heart, MessageCircle, Smile, BrainCircuit, X, MoveRight, Check } from "lucide-react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

const slides = [
  {
    icon: <Heart className="w-16 h-16 text-rose-500 fill-rose-500/20" />,
    title: "Welcome to Couple 💕",
    description: "Your relationship companion. Build a stronger, healthier connection in just 5 minutes a day.",
    bg: "from-rose-50 to-orange-50 dark:from-rose-950/30 dark:to-orange-950/30",
  },
  {
    icon: <MessageCircle className="w-16 h-16 text-blue-500 fill-blue-500/20" />,
    title: "Daily Questions",
    description: "Answer one thought-provoking question together every day to discover new things about each other.",
    bg: "from-blue-50 to-indigo-50 dark:from-blue-950/30 dark:to-indigo-950/30",
  },
  {
    icon: <Smile className="w-16 h-16 text-amber-500 fill-amber-500/20" />,
    title: "Track Your Journey",
    description: "Log your moods to find patterns, and take on fun weekly challenges designed by intimacy experts.",
    bg: "from-amber-50 to-yellow-50 dark:from-amber-950/30 dark:to-yellow-950/30",
  },
  {
    icon: <BrainCircuit className="w-16 h-16 text-purple-500 fill-purple-500/20" />,
    title: "AI Guidance",
    description: "Get neutral, objective advice when you're stuck, or have AI generate custom tailored questions for date night.",
    bg: "from-purple-50 to-pink-50 dark:from-purple-950/30 dark:to-pink-950/30",
  }
];

export function OnboardingModal() {
  const [isOpen, setIsOpen] = useState(false);
  const [currentSlide, setCurrentSlide] = useState(0);

  useEffect(() => {
    // Check localStorage on mount
    const isComplete = localStorage.getItem("onboarding_complete");
    if (!isComplete) {
      // Small delay to let the app shell render first
      const t = setTimeout(() => setIsOpen(true), 500);
      return () => clearTimeout(t);
    }
  }, []);

  const handleComplete = () => {
    localStorage.setItem("onboarding_complete", "true");
    setIsOpen(false);
  };

  const handleNext = () => {
    if (currentSlide === slides.length - 1) {
      handleComplete();
    } else {
      setCurrentSlide(s => s + 1);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogContent className="sm:max-w-md p-0 overflow-hidden rounded-[2rem] border-none shadow-2xl bg-card">
        
        {/* Skip Button */}
        <button 
          onClick={handleComplete}
          className="absolute top-4 right-4 z-50 p-2 rounded-full bg-background/50 hover:bg-muted backdrop-blur-sm text-muted-foreground transition-colors"
        >
          <X className="w-5 h-5" />
          <span className="sr-only">Skip</span>
        </button>

        <div className="relative w-full h-[500px] flex flex-col">
          <AnimatePresence mode="wait">
            <motion.div
              key={currentSlide}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.3, ease: "easeOut" }}
              className={`absolute inset-0 flex flex-col items-center justify-center p-8 md:p-12 text-center bg-gradient-to-br ${slides[currentSlide].bg}`}
            >
              <motion.div 
                initial={{ scale: 0.8 }} 
                animate={{ scale: 1 }} 
                transition={{ delay: 0.1, type: "spring", stiffness: 200 }}
                className="mb-8 p-6 bg-white dark:bg-card/50 rounded-full shadow-xl ring-1 ring-border/50"
              >
                {slides[currentSlide].icon}
              </motion.div>
              <h2 className="text-3xl font-serif font-bold text-foreground mb-4">
                {slides[currentSlide].title}
              </h2>
              <p className="text-lg text-muted-foreground/90 font-medium leading-relaxed max-w-sm">
                {slides[currentSlide].description}
              </p>
            </motion.div>
          </AnimatePresence>

          {/* Bottom Controls */}
          <div className="absolute bottom-0 left-0 right-0 p-8 flex flex-col items-center gap-6 bg-gradient-to-t from-background via-background/80 to-transparent pt-12">
            
            {/* Dots */}
            <div className="flex gap-2">
              {slides.map((_, i) => (
                <div 
                  key={i} 
                  className={`h-2 rounded-full transition-all duration-300 ${
                    i === currentSlide ? "w-8 bg-primary" : "w-2 bg-primary/20"
                  }`} 
                />
              ))}
            </div>

            <Button 
              size="lg" 
              onClick={handleNext}
              className="w-full rounded-full h-14 text-lg shadow-lg hover:shadow-xl transition-all font-medium bg-primary hover:bg-primary/90 text-white"
            >
              {currentSlide === slides.length - 1 ? (
                <>Get Started <Check className="w-5 h-5 ml-2" /></>
              ) : (
                <>Next <MoveRight className="w-5 h-5 ml-2" /></>
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

```

## STEP 3: DATABASE AUDIT
```text
✅ users: columns = [id, name, email, phone, password, avatar_url, created_at]
✅ couples: columns = [id, partner1_id, partner2_id, relationship_start_date, created_at]
✅ invites: columns = [id, sender_id, code, status, created_at, expires_at]
✅ daily_questions: columns = [id, question, category, active, created_at]
✅ answers: columns = [empty table]
✅ moods: columns = [id, user_id, couple_id, mood, created_at, note, logged_date]
✅ challenges: columns = [id, title, description, duration_days, level, active]
✅ challenge_days: columns = [id, challenge_id, day_number, task]
✅ challenge_progress: columns = [empty table]
✅ settings: columns = [empty table]
✅ relationship_scores: columns = [empty table]
✅ ai_messages: columns = [empty table]
```

## STEP 4: TSC AUDIT
```text
No errors.
```

## STEP 5: ENV CHECK
```text
NEXT_PUBLIC_SUPABASE_URL: SET
NEXT_PUBLIC_SUPABASE_ANON_KEY: SET
SUPABASE_SERVICE_ROLE_KEY: SET
GEMINI_API_KEY: SET
NEXT_PUBLIC_API_URL: SET
```

