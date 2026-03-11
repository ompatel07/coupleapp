"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { BrainCircuit, MessageSquare, Search, Sparkles, RefreshCcw, ThumbsUp, ThumbsDown, ChevronRight, PenLine, Check, Copy, Flame, Lock } from "lucide-react";
import { toast } from "sonner";
import { getISOWeek, getYear } from "date-fns";
import { useAI } from "@/hooks/useAI";
import { useBucketList } from "@/hooks/useBucketList";
import { useAuthStore } from "@/store/auth.store";
import { useSettings } from "@/hooks/useAuth";
import { supabase } from "@/lib/supabase";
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
  const { data: settings } = useSettings();
  const partnerName = user?.partner?.name || "your partner";
  const { getAdviceMutation, generateQuestionMutation, aiHistoryQuery } = useAI();
  const { addItemMutation } = useBucketList();
  const [activeTab, setActiveTab] = useState("advice");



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
      const isSpicy = settings?.spicy_mode ?? false;
      if (isSpicy) {
        const { data: { session } } = await supabase.auth.getSession();
        const res = await fetch('/api/ai/spicy-question', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${session?.access_token ?? ''}`,
          },
          body: JSON.stringify({
            vibe: themeToUse,
            userName: user?.name || 'You',
            partnerName,
            excludedQuestions: [],
          }),
        });
        const data = await res.json();
        setGeneratedQuestion(data);
        return;
      }
      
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
      <Card className="border-0 shadow-lg bg-gradient-to-br from-indigo-50/80 to-purple-50/80 dark:from-indigo-950/30 dark:to-purple-950/30 ring-1 ring-indigo-500/20 overflow-hidden relative group">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(var(--primary),0.15),transparent_40%)]" />
        <div className="absolute -top-10 -right-10 w-40 h-40 bg-indigo-500/10 rounded-full blur-[40px] pointer-events-none group-hover:bg-indigo-500/20 transition-colors duration-700" />
        <CardContent className="p-6 md:p-8 flex items-start gap-4 md:gap-6 relative z-10">
          <div className="w-12 h-12 md:w-16 md:h-16 rounded-2xl bg-white dark:bg-card shadow-sm flex items-center justify-center shrink-0 border border-indigo-100 dark:border-indigo-900/50 relative overflow-hidden">
            <div className="absolute inset-0 bg-indigo-500/10 animate-[pulse_3s_ease-in-out_infinite]" />
            <Sparkles className="w-6 h-6 md:w-8 md:h-8 text-indigo-500 relative z-10" />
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

            <div className="min-h-[40px] flex items-center border-l-2 border-indigo-500/30 pl-4 py-1">
              {isGeneratingSummary ? (
                <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400 font-medium animate-pulse">
                  <div className="w-2 h-2 rounded-full bg-indigo-500 animate-bounce" style={{ animationDelay: '0s' }} />
                  <div className="w-2 h-2 rounded-full bg-indigo-500 animate-bounce" style={{ animationDelay: '0.2s' }} />
                  <div className="w-2 h-2 rounded-full bg-indigo-500 animate-bounce" style={{ animationDelay: '0.4s' }} />
                  <span className="ml-2 text-sm uppercase tracking-widest font-bold">Synthesizing...</span>
                </div>
              ) : (
                <motion.p
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 1 }}
                  className="text-base md:text-lg text-indigo-900/90 dark:text-indigo-200/90 leading-relaxed font-serif italic line-clamp-3"
                >
                  "{weeklySummary || `Based on your logs, you and ${partnerName} are having a communicative week. Maintain this momentum!`}"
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
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full relative">
        <div className="flex justify-center mb-10 sticky top-[72px] z-20 pointer-events-none">
          <TabsList className="bg-background/80 backdrop-blur-md p-1.5 rounded-full border border-border/40 shadow-sm pointer-events-auto h-auto relative overflow-hidden flex-wrap w-[95%] md:w-max">
            <TabsTrigger value="advice" className="rounded-full px-4 py-2 text-xs md:text-sm md:px-6 md:py-2.5 font-bold uppercase tracking-widest data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-md transition-all duration-300">
              Get Advice
            </TabsTrigger>
            <TabsTrigger value="generator" className="rounded-full px-4 py-2 text-xs md:text-sm md:px-6 md:py-2.5 font-bold uppercase tracking-widest data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-md transition-all duration-300">
              Generator
            </TabsTrigger>
            <TabsTrigger value="history" className="rounded-full px-4 py-2 text-xs md:text-sm md:px-6 md:py-2.5 font-bold uppercase tracking-widest data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-md transition-all duration-300">
              History
            </TabsTrigger>
          </TabsList>
        </div>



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

        {/* TAB 3: GENERATOR (SPICY MODE) */}
        <TabsContent value="generator" className="focus-visible:ring-0">
          {!(settings?.spicy_mode ?? false) ? (
            <Card className="border-rose-500/20 shadow-md bg-gradient-to-br from-rose-50/50 to-orange-50/50 dark:from-rose-950/20 dark:to-orange-950/20 overflow-hidden">
              <CardContent className="flex flex-col items-center text-center p-12 md:p-16 space-y-6">
                 <div className="w-20 h-20 bg-rose-100 dark:bg-rose-900/50 rounded-full flex items-center justify-center border-4 border-background shadow-sm mb-2">
                   <Lock className="w-8 h-8 text-rose-500" />
                 </div>
                 <h2 className="text-3xl font-serif font-bold text-rose-600 dark:text-rose-400">Spicy Mode Locked</h2>
                 <p className="text-muted-foreground font-medium max-w-sm">
                   Unlock a bold new way to connect with your partner. Enable Spicy Mode in your Settings to access the Generator.
                 </p>
                 <Button className="rounded-full px-8 bg-rose-500 hover:bg-rose-600 shadow-md text-white mt-4" onClick={() => window.location.href = '/profile'}>
                   Go to Settings <ChevronRight className="w-4 h-4 ml-2" />
                 </Button>
              </CardContent>
            </Card>
          ) : (
          <Card className="border-rose-500/20 shadow-md bg-gradient-to-br from-rose-50/50 to-orange-50/50 dark:from-rose-950/20 dark:to-orange-950/20 border">
            <CardHeader className="text-center pb-2">
              <div className="w-16 h-16 bg-gradient-to-br from-rose-400 to-orange-500 rounded-full flex items-center justify-center mx-auto mb-4 border-4 border-background shadow-sm">
                <Flame className="w-8 h-8 text-white animate-pulse" />
              </div>
              <CardTitle className="font-serif text-3xl text-rose-600 dark:text-rose-400">Spicy Mode Active</CardTitle>
              <CardDescription className="text-rose-900/60 dark:text-rose-100/60 font-medium">Turn up the heat. What's the vibe tonight?</CardDescription>
            </CardHeader>
            <CardContent className="space-y-8 mt-6">

              {!generatedQuestion && !generateQuestionMutation.isPending && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-2xl mx-auto">
                  {["Tease", "Deep", "Roleplay"].map((theme) => (
                    <button
                      key={theme}
                      onClick={() => handleGenerateQuestion(theme)}
                      className={`flex flex-col items-center justify-center py-8 rounded-3xl font-bold uppercase tracking-widest text-sm transition-all shadow-sm ${selectedTheme === theme
                        ? "bg-gradient-to-br from-rose-500 to-orange-500 text-white shadow-xl scale-105 border-0"
                        : "bg-background border-2 border-rose-100 dark:border-rose-900 hover:border-rose-400 text-rose-600 dark:text-rose-400 hover:-translate-y-2"
                        }`}
                    >
                      <span className="text-3xl mb-3 drop-shadow-sm">{theme === 'Tease' ? '😏' : theme === 'Deep' ? '❤️‍🔥' : '🎭'}</span>
                      {theme}
                    </button>
                  ))}
                </motion.div>
              )}

              {generateQuestionMutation.isPending && (
                <div className="flex flex-col items-center justify-center p-16 space-y-6">
                  <motion.div 
                     animate={{ scale: [1, 1.2, 1] }} 
                     transition={{ repeat: Infinity, duration: 1.5, ease: "easeInOut" }}
                     className="text-8xl drop-shadow-[0_0_30px_rgba(243,63,94,0.6)]"
                  >
                     🔥
                  </motion.div>
                  <p className="text-rose-500 font-bold uppercase tracking-widest animate-pulse">Turning up the heat...</p>
                </div>
              )}

              {generatedQuestion && (
                <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="flex flex-col items-center text-center space-y-6">
                  <div className="p-8 md:p-12 bg-[#faf9f6]/90 dark:bg-card/90 border-0 shadow-2xl ring-1 ring-rose-500/20 rounded-[2rem] w-full max-w-2xl relative overflow-hidden group">
                    <div className="absolute top-0 right-0 w-48 h-48 bg-[radial-gradient(circle_at_top_right,rgba(244,63,94,0.1),transparent)] rounded-bl-[100px] pointer-events-none" />
                    <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/cream-paper.png')] opacity-30 pointer-events-none mix-blend-multiply dark:mix-blend-overlay" />
                    <h3 className="text-2xl md:text-4xl font-serif leading-tight text-rose-950 dark:text-rose-50 relative z-10 drop-shadow-sm">
                      "{generatedQuestion?.question || "If we were to completely redesign our weekends to maximize joy, what is the first thing we would change?"}"
                    </h3>
                  </div>

                  <div className="flex flex-col sm:flex-row flex-wrap justify-center gap-4 w-full max-w-2xl">
                    <Button
                      className="rounded-full shadow-lg h-12 px-6 bg-gradient-to-r from-rose-500 to-orange-500 hover:opacity-90 text-white font-bold uppercase tracking-widest text-xs relative overflow-hidden group border-none"
                      onClick={() => {
                        if (generatedQuestion?.question) {
                          navigator.clipboard.writeText(
                            generatedQuestion.question
                          ).then(() => {
                            toast.success('Question copied! Use it on your next date night 💕');
                          }).catch(() => {
                            toast.success('Question ready to use! 💕');
                          });
                        }
                      }}
                    >
                      <div className="absolute inset-0 bg-white/20 translate-y-full group-hover:translate-y-0 transition-transform duration-300" />
                      <Copy className="w-4 h-4 mr-2 relative z-10" />
                      <span className="relative z-10">Copy it</span>
                    </Button>
                    
                    <Button
                      variant="outline"
                      className="rounded-full h-12 px-6 font-bold uppercase tracking-widest text-xs border-2 border-rose-200 text-rose-600 hover:bg-rose-50"
                      onClick={() => {
                         if (generatedQuestion?.question) {
                            addItemMutation.mutate({
                              title: generatedQuestion.question,
                              category: "intimacy",
                              emoji: "🔥"
                            }, {
                              onSuccess: () => toast.success("Saved to Bucket List 🔥")
                            });
                         }
                      }}
                      disabled={addItemMutation.isPending}
                    >
                      <Sparkles className="w-4 h-4 mr-2" />
                      {addItemMutation.isPending ? "Saving..." : "Save to Bucket"}
                    </Button>

                    <Button
                      variant="ghost"
                      className="rounded-full h-12 px-6 uppercase tracking-widest text-xs font-bold text-rose-500/70 hover:bg-rose-50 hover:text-rose-700"
                      onClick={() => setGeneratedQuestion(null)}
                      disabled={generateQuestionMutation.isPending}
                    >
                      <span className="flex items-center gap-2">
                        {generateQuestionMutation.isPending && (
                           <Flame className="w-4 h-4 animate-pulse" />
                        )}
                        {!generateQuestionMutation.isPending && <RefreshCcw className="w-4 h-4" />}
                        {generateQuestionMutation.isPending ? "Heating up..." : "Reroll Vibe"}
                      </span>
                    </Button>
                  </div>
                </motion.div>
              )}
            </CardContent>
          </Card>
          )}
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
