"use client";

import { useState, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useAuthStore } from "@/store/auth.store";
import { useSettings } from "@/hooks/useAuth";
import { useTruthOrDare } from "@/hooks/useTruthOrDare";
import { truthOrDareService } from "@/services/truthordare.service";
import { toast } from "sonner";
import { BrainCircuit, Flame, Dices, ArrowRight, History, Check, Home as HomeIcon, Smartphone } from "lucide-react";
import { AnimatedPage } from "@/components/shared/AnimatedPage";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import confetti from 'canvas-confetti';

type ViewState = 'mode_select' | 'home' | 'generating' | 'active' | 'reveal' | 'history';
type TogethernessMode = 'together' | 'apart' | null;

export default function TruthOrDarePage() {
  const { user, partner } = useAuthStore();
  const { data: settings } = useSettings();
  const spicyMode = settings?.spicy_mode ?? false;
  
  const {
    activeSessionQuery: { data: activeSession, isLoading: sessionLoading },
    historyQuery: { data: history, isLoading: historyLoading },
    createSessionMutation,
    submitResponseMutation,
    markCompletionMutation,
    skipMutation
  } = useTruthOrDare();

  const [view, setView] = useState<ViewState>('home');
  const [togetherness, setTogetherness] = useState<TogethernessMode>(null);
  const [selectedType, setSelectedType] = useState<'truth' | 'dare' | null>(null);
  const [response, setResponse] = useState('');
  
  const [historyFilter, setHistoryFilter] = useState<string>('All');

  useEffect(() => {
    if (sessionLoading) return;
    if (view === 'mode_select' || view === 'generating' || view === 'history') return;
    
    if (activeSession) {
      if (view === 'reveal' && activeSession.status === 'completed') return;
      if (view !== 'active') setView('active');
    } else {
      if (view === 'home' && togetherness === null) {
        setView('mode_select');
      } else if (view === 'active') {
        setView('home');
      }
    }
  }, [activeSession, view, togetherness, sessionLoading]);

  const handleGenerate = async (type: 'truth' | 'dare') => {
    setSelectedType(type);
    setView('generating');
    try {
      const past = history || [];
      const previousPrompts = past.slice(0, 5).map((s: any) => s.prompt);
      const intensity = spicyMode ? 'spicy' : 'normal';
      
      const result = await truthOrDareService.generatePrompt(
        type, 
        intensity, 
        user?.name || 'You', 
        partner?.name || 'Your partner', 
        previousPrompts,
        togetherness || 'together'
      );
      
      await createSessionMutation.mutateAsync({ type, intensity, prompt: result.prompt, togetherness: togetherness || 'together' });
      setResponse('');
      setView('active');

      if (result.isFallback) {
        toast('AI is taking a breather 😅', { description: 'We used a classic handcrafted prompt for you instead! 🎲', duration: 6000 });
      }
    } catch (err: any) {
      const msg = err.message?.includes('temporarily unavailable') || err.message?.includes('503')
        ? 'AI is taking a breather 😅 Try again in 30 seconds.'
        : err.message?.includes('Unauthorized')
        ? 'Session expired. Please refresh the page.'
        : 'Could not generate prompt. Please try again.';
      toast.error(msg);
      setView('home');
    }
  };

  const handleSubmitText = async () => {
    if (!activeSession || !response.trim()) return;
    const role = activeSession.initiated_by === user?.id ? 'initiator' : 'partner';
    
    submitResponseMutation.mutate(
      { sessionId: activeSession.id, response, role },
      {
        onSuccess: () => {
          setResponse('');
          toast.success("Response saved!");
        }
      }
    );
  };

  const currentRole = activeSession?.initiated_by === user?.id ? 'initiator' : 'partner';
  const myResponseField = currentRole === 'initiator' ? 'initiator_response' : 'partner_response';
  const hasResponded = !!activeSession?.[myResponseField];

  const myCompletionField = currentRole === 'initiator' ? 'initiator_completed' : 'partner_completed';
  const partnerCompletionField = currentRole === 'initiator' ? 'partner_completed' : 'initiator_completed';
  const iHaveCompleted = !!activeSession?.[myCompletionField];
  const partnerHasCompleted = !!activeSession?.[partnerCompletionField];

  const handleMarkMyCompletion = () => {
    if (!activeSession) return;
    markCompletionMutation.mutate(
      { sessionId: activeSession.id, role: currentRole },
      {
        onSuccess: (data) => {
          if (data.bothDone) {
            setView('reveal');
            confetti({ particleCount: 150, spread: 80, origin: { y: 0.6 } });
          }
        }
      }
    );
  };

  const handleSkip = () => {
    if (!activeSession) return;
    skipMutation.mutate(activeSession.id, {
      onSuccess: () => setView('home')
    });
  };

  const displaySession = view === 'reveal' ? (activeSession || history?.[0]) : activeSession;

  const filteredHistory = useMemo(() => {
    if (!history) return [];
    if (historyFilter === 'All') return history;
    if (historyFilter === 'Truth' || historyFilter === 'Dare') return history.filter((s:any) => s.type === historyFilter.toLowerCase());
    if (historyFilter === 'Together' || historyFilter === 'Apart') return history.filter((s:any) => s.togetherness === historyFilter.toLowerCase());
    if (historyFilter === 'Spicy') return history.filter((s:any) => s.intensity === 'spicy');
    return history;
  }, [history, historyFilter]);

  const historyStats = useMemo(() => {
    if (!history) return { total: 0, truths: 0, dares: 0 };
    return {
      total: history.length,
      truths: history.filter((s:any) => s.type === 'truth').length,
      dares: history.filter((s:any) => s.type === 'dare').length
    };
  }, [history]);

  return (
    <AnimatedPage className="pb-24 max-w-2xl mx-auto space-y-6">
      <AnimatePresence mode="wait">
        
        {/* VIEW: MODE SELECT */}
        {view === 'mode_select' && (
          <motion.div
            key="mode_select"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.05 }}
            className="flex flex-col items-center justify-center min-h-[60vh] space-y-10"
          >
            <div className="text-center space-y-3">
              <h1 className="text-5xl font-serif font-black tracking-tight text-foreground/90">One quick thing... <span className="inline-block animate-bounce" style={{animationDelay:'1s'}}>👀</span></h1>
              <p className="text-xl text-muted-foreground font-medium">Are you and {partner?.name || 'your partner'} together right now?</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 w-full max-w-xl">
              <Card 
                className="cursor-pointer hover:scale-105 transition-all duration-300 border-2 border-emerald-500/30 hover:border-emerald-500 hover:shadow-[0_0_30px_rgba(16,185,129,0.2)] bg-gradient-to-br from-emerald-50/50 to-teal-50/50 dark:from-emerald-950/20 dark:to-teal-950/20"
                onClick={() => { setTogetherness('together'); setView('home'); }}
              >
                <CardContent className="p-8 flex flex-col items-center text-center space-y-3">
                  <div className="w-20 h-20 rounded-full bg-emerald-100 dark:bg-emerald-900/50 flex items-center justify-center mb-2">
                    <HomeIcon className="w-10 h-10 text-emerald-600 dark:text-emerald-400" />
                  </div>
                  <h3 className="text-2xl font-bold font-serif text-emerald-700 dark:text-emerald-300">We're together</h3>
                  <p className="text-sm font-medium text-emerald-600/70 dark:text-emerald-400/70">In the same place right now</p>
                </CardContent>
              </Card>

              <Card 
                className="cursor-pointer hover:scale-105 transition-all duration-300 border-2 border-indigo-500/30 hover:border-indigo-500 hover:shadow-[0_0_30px_rgba(99,102,241,0.2)] bg-gradient-to-br from-indigo-50/50 to-blue-50/50 dark:from-indigo-950/20 dark:to-blue-950/20"
                onClick={() => { setTogetherness('apart'); setView('home'); }}
              >
                <CardContent className="p-8 flex flex-col items-center text-center space-y-3">
                  <div className="w-20 h-20 rounded-full bg-indigo-100 dark:bg-indigo-900/50 flex items-center justify-center mb-2">
                    <Smartphone className="w-10 h-10 text-indigo-600 dark:text-indigo-400" />
                  </div>
                  <h3 className="text-2xl font-bold font-serif text-indigo-700 dark:text-indigo-300">We're apart</h3>
                  <p className="text-sm font-medium text-indigo-600/70 dark:text-indigo-400/70">Different places, same heart</p>
                </CardContent>
              </Card>
            </div>
            <p className="text-sm text-muted-foreground/80 italic font-medium">This helps AI craft the perfect prompt for your situation.</p>
          </motion.div>
        )}

        {/* VIEW: HOME */}
        {view === 'home' && togetherness !== null && (
          <motion.div
            key="home"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="space-y-8 mt-4"
          >
            <div className="text-center space-y-3 relative">
              <div className="flex justify-center mb-6">
                <div 
                  className={`px-4 py-1.5 rounded-full text-xs font-bold tracking-widest uppercase cursor-pointer border transition-colors ${togetherness === 'together' ? 'bg-emerald-50 text-emerald-600 border-emerald-200 hover:bg-emerald-100' : 'bg-indigo-50 text-indigo-600 border-indigo-200 hover:bg-indigo-100'}`}
                  onClick={() => setView('mode_select')}
                >
                  {togetherness === 'together' ? '🏠 Together mode' : '📱 Apart mode'} <span className="underline ml-2 opacity-70">change</span>
                </div>
              </div>
              <h1 className="text-5xl font-serif font-black tracking-tight drop-shadow-sm">Truth or Dare</h1>
              <p className="text-muted-foreground text-lg font-medium">Pick your poison 🎲</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-4">
              <button 
                onClick={() => handleGenerate('truth')}
                className="group relative flex flex-col items-center justify-center p-8 min-h-[220px] rounded-[2rem] border-2 border-indigo-200 dark:border-indigo-800 bg-gradient-to-br from-indigo-100 to-violet-100 dark:from-indigo-950/50 dark:to-violet-950/50 hover:from-indigo-200 hover:to-violet-200 transition-all duration-500 overflow-hidden shadow-[0_10px_30px_rgba(99,102,241,0.1)] hover:shadow-[0_20px_40px_rgba(99,102,241,0.25)] hover:-translate-y-2"
              >
                {spicyMode && <div className="absolute top-4 right-4 text-xs font-black bg-rose-500/20 text-rose-500 px-3 py-1.5 rounded-full flex items-center gap-1.5 shadow-sm animate-pulse"><Flame className="w-3 h-3" /> SPICY</div>}
                <div className="absolute inset-0 bg-white/40 dark:bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity duration-300 mix-blend-overlay" />
                <BrainCircuit className="w-16 h-16 text-indigo-500 mb-4 transition-transform duration-500 group-hover:scale-110 group-hover:rotate-6 drop-shadow-sm" />
                <h2 className="text-5xl font-black text-indigo-600 dark:text-indigo-400 tracking-wider">TRUTH</h2>
                <p className="text-base text-indigo-600/70 dark:text-indigo-400/70 mt-2 font-bold uppercase tracking-widest">Answer honestly 💭</p>
              </button>

              <button 
                onClick={() => handleGenerate('dare')}
                className="group relative flex flex-col items-center justify-center p-8 min-h-[220px] rounded-[2rem] border-2 border-rose-200 dark:border-rose-800 bg-gradient-to-br from-rose-100 to-orange-100 dark:from-rose-950/50 dark:to-orange-950/50 hover:from-rose-200 hover:to-orange-200 transition-all duration-500 overflow-hidden shadow-[0_10px_30px_rgba(244,63,94,0.1)] hover:shadow-[0_20px_40px_rgba(244,63,94,0.25)] hover:-translate-y-2"
              >
                {spicyMode && <div className="absolute top-4 right-4 text-xs font-black bg-rose-500/20 text-rose-500 px-3 py-1.5 rounded-full flex items-center gap-1.5 shadow-sm animate-pulse"><Flame className="w-3 h-3" /> SPICY</div>}
                <div className="absolute inset-0 bg-white/40 dark:bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity duration-300 mix-blend-overlay" />
                <Flame className="w-16 h-16 text-rose-500 mb-4 transition-transform duration-500 group-hover:scale-110 group-hover:rotate-6 drop-shadow-sm" />
                <h2 className="text-5xl font-black text-rose-600 dark:text-rose-400 tracking-wider">DARE</h2>
                <p className="text-base text-rose-600/70 dark:text-rose-400/70 mt-2 font-bold uppercase tracking-widest">Be bold 🔥</p>
              </button>
            </div>

            <p className="text-center text-sm font-semibold text-muted-foreground/60 w-full flex items-center justify-center gap-2 mt-8">
              <Dices className="w-4 h-4" /> Every prompt is AI-crafted — never the same twice.
            </p>

            <div className="flex justify-end pt-4">
              <Button variant="ghost" className="text-muted-foreground hover:text-foreground font-bold tracking-wider uppercase text-xs" onClick={() => setView('history')}>
                <History className="w-4 h-4 mr-2" /> View History
              </Button>
            </div>
          </motion.div>
        )}

        {/* VIEW: GENERATING */}
        {view === 'generating' && (
          <motion.div
            key="generating"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.05 }}
            className="flex flex-col items-center justify-center min-h-[60vh] space-y-8 text-center"
          >
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ repeat: Infinity, duration: 2.5, ease: "linear" }}
              className="text-8xl drop-shadow-2xl"
            >
              🎲
            </motion.div>
            <div className="space-y-4">
              <h2 className="text-3xl font-serif font-black tracking-wide text-foreground/90">
                Crafting your {selectedType?.toUpperCase()}
                <span className="inline-flex pl-1">
                   <motion.span animate={{opacity:[0,1,0]}} transition={{repeat:Infinity, duration:1.5, delay:0}}>.</motion.span>
                   <motion.span animate={{opacity:[0,1,0]}} transition={{repeat:Infinity, duration:1.5, delay:0.3}}>.</motion.span>
                   <motion.span animate={{opacity:[0,1,0]}} transition={{repeat:Infinity, duration:1.5, delay:0.6}}>.</motion.span>
                </span>
              </h2>
              <motion.p initial={{opacity:0}} animate={{opacity:1}} transition={{delay:1}} className="text-lg font-medium text-rose-500/80">
                AI is thinking of something perfect for you two 💕
              </motion.p>
            </div>
          </motion.div>
        )}

        {/* VIEW: ACTIVE */}
        {view === 'active' && activeSession && (
          <motion.div
            key="active"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="space-y-8 mt-4"
          >
            <div className="flex justify-center flex-col items-center space-y-3 animate-in fade-in slide-in-from-top-4 duration-500">
              <div className={`text-6xl md:text-8xl font-black tracking-tighter uppercase drop-shadow-md text-transparent bg-clip-text ${activeSession.type === 'truth' ? 'bg-gradient-to-br from-indigo-500 via-purple-500 to-violet-500' : 'bg-gradient-to-br from-rose-500 via-red-500 to-orange-500'}`}>
                {activeSession.type}
              </div>
              <p className="text-sm text-muted-foreground font-bold tracking-widest uppercase opacity-60">
                Generated for <span className={activeSession.togetherness === 'together'? 'text-emerald-500' : 'text-indigo-500'}>{activeSession.togetherness || togetherness}</span> mode
              </p>
            </div>

            <Card className="border-border/40 bg-[#faf9f6] dark:bg-card shadow-2xl relative overflow-hidden rounded-[2rem] ring-1 ring-border/20">
              <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/cream-paper.png')] opacity-[0.15] pointer-events-none mix-blend-multiply dark:mix-blend-overlay" />
              <CardContent className="p-10 md:p-14 text-center relative z-10">
                <h2 className="text-3xl md:text-5xl font-serif leading-tight text-zinc-800 dark:text-zinc-100 drop-shadow-sm">
                  "{activeSession.prompt}"
                </h2>
              </CardContent>
            </Card>

            <div className="space-y-6 pt-4">
              {!hasResponded ? (
                <div className="space-y-4 bg-muted/30 p-6 md:p-8 rounded-3xl border border-border/40 shadow-inner">
                  <div className="flex justify-between items-center px-2">
                    <p className="text-base font-bold tracking-wide text-foreground">
                      {activeSession.initiated_by === user?.id ? "Your turn:" : "Your partner challenged you 👀"}
                    </p>
                    <span className={`text-xs font-black ${response.length > 400 ? 'text-rose-500' : 'text-muted-foreground'}`}>{response.length}/500</span>
                  </div>
                  <Textarea 
                    placeholder="Type your response or reaction... (be honest!)"
                    className="min-h-[120px] resize-none bg-background/90 border-border/50 focus-visible:ring-rose-500/30 rounded-2xl text-base p-5 shadow-sm"
                    value={response}
                    maxLength={500}
                    onChange={(e) => setResponse(e.target.value)}
                  />
                  <Button 
                    className="w-full rounded-2xl h-14 text-lg shadow-lg bg-primary hover:bg-primary/90 text-white font-bold tracking-wide uppercase transition-transform active:scale-95" 
                    onClick={handleSubmitText} 
                    disabled={!response.trim() || submitResponseMutation.isPending}
                  >
                     {submitResponseMutation.isPending ? "Sending..." : "Submit Response"}
                  </Button>
                </div>
              ) : (
                <div className="space-y-6 p-6 rounded-3xl border-2 border-emerald-500/20 bg-emerald-50/30 dark:bg-emerald-950/20">
                  <div className="flex items-center justify-center gap-4 text-emerald-600 dark:text-emerald-400 mb-2">
                    <div className="flex flex-col items-center">
                      <div className={`w-12 h-12 rounded-full flex items-center justify-center font-bold text-lg shadow-sm border-2 ${iHaveCompleted ? 'border-emerald-500 bg-emerald-500 text-white' : 'border-emerald-200 bg-white/50 text-emerald-300'}`}>
                        {iHaveCompleted ? '✓' : user?.name?.[0]}
                      </div>
                      <span className="text-xs font-bold mt-2 uppercase tracking-widest opacity-80">You</span>
                    </div>
                    
                    <div className="w-16 h-0.5 bg-gradient-to-r from-emerald-500/10 via-emerald-500/50 to-emerald-500/10" />
                    
                    <div className="flex flex-col items-center">
                      <div className={`w-12 h-12 rounded-full flex items-center justify-center font-bold text-lg shadow-sm border-2 ${partnerHasCompleted ? 'border-emerald-500 bg-emerald-500 text-white' : 'border-emerald-200 bg-white/50 text-emerald-300'}`}>
                         {partnerHasCompleted ? '✓' : partner?.name?.[0]}
                      </div>
                      <span className="text-xs font-bold mt-2 uppercase tracking-widest opacity-80">{partner?.name}</span>
                    </div>
                  </div>

                  {!iHaveCompleted && !partnerHasCompleted && (
                    <Button 
                      size="lg" 
                      className="w-full h-14 rounded-2xl font-black text-lg tracking-wide uppercase shadow-xl bg-emerald-500 hover:bg-emerald-600 text-white transition-all hover:scale-[1.02]"
                      onClick={handleMarkMyCompletion}
                      disabled={markCompletionMutation.isPending}
                    >
                       ✓ I completed this!
                    </Button>
                  )}

                  {iHaveCompleted && !partnerHasCompleted && (
                    <div className="flex flex-col items-center gap-3 text-center py-2">
                      <div className="text-emerald-500 font-bold text-lg flex items-center justify-center gap-2 bg-emerald-500/10 px-6 py-3 rounded-full border border-emerald-500/20 w-fit">
                        You marked it done ✓
                      </div>
                      <span className="text-sm font-medium text-emerald-600/70 dark:text-emerald-400/70 animate-pulse flex items-center gap-2">
                        Waiting for {partner?.name} to confirm...
                      </span>
                    </div>
                  )}

                  {!iHaveCompleted && partnerHasCompleted && (
                    <div className="flex flex-col items-center gap-4 w-full">
                      <div className="bg-emerald-500/15 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 px-6 py-4 rounded-2xl w-full text-center font-bold text-sm shadow-inner drop-shadow-sm">
                        {partner?.name} confirmed their part! Your turn ✓
                      </div>
                      <Button 
                        size="lg" 
                        className="w-full h-14 rounded-2xl font-black text-lg tracking-wide shadow-[0_0_20px_rgba(16,185,129,0.3)] hover:shadow-[0_0_30px_rgba(16,185,129,0.5)] bg-emerald-500 hover:bg-emerald-600 text-white animate-pulse"
                        onClick={handleMarkMyCompletion}
                        disabled={markCompletionMutation.isPending}
                      >
                         ✓ I completed this!
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="flex flex-col items-center gap-3 pt-6 opacity-60 hover:opacity-100 transition-opacity">
              <Button variant="ghost" size="sm" onClick={handleSkip} className="text-muted-foreground font-bold text-xs uppercase tracking-widest">
                Too hard? Skip this round →
              </Button>
            </div>
          </motion.div>
        )}

        {/* VIEW: REVEAL */}
        {view === 'reveal' && displaySession && (
          <motion.div
            key="reveal"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="space-y-8 mt-4"
          >
            <div className="text-center space-y-3">
              <motion.div initial={{scale: 0}} animate={{scale:1}} transition={{type:"spring", bounce:0.5}} className="text-6xl inline-block mb-2 drop-shadow-lg">🎉</motion.div>
              <h2 className="text-4xl font-serif font-black tracking-tight">You both completed it!</h2>
              <p className="text-muted-foreground text-lg font-medium opacity-80">This is what makes you two, you 💕</p>
            </div>

            <Card className="border-border/40 bg-card/60 backdrop-blur-sm shadow-md rounded-[2rem] overflow-hidden">
              <CardContent className="p-8 text-center text-zinc-800 dark:text-zinc-100 bg-[#faf9f6]/90 dark:bg-card/90">
                <p className="font-serif text-2xl font-medium tracking-wide">"{displaySession.prompt}"</p>
              </CardContent>
            </Card>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Force staggered rendering of the cards using their text/response data */}
              {[
                { name: displaySession.initiated_by === user?.id ? user?.name : partner?.name, response: displaySession.initiator_response, role: 'initiator' },
                { name: displaySession.initiated_by !== user?.id ? user?.name : partner?.name, response: displaySession.partner_response, role: 'partner' }
              ].map((res, i) => (
                <motion.div key={res.role} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.15 + 0.3 }}>
                  <Card className={`border-border/40 shadow-lg h-full rounded-3xl overflow-hidden ${i===0 ? 'bg-gradient-to-br from-indigo-50 dark:from-indigo-950/30' : 'bg-gradient-to-br from-rose-50 dark:from-rose-950/30'}`}>
                    <CardContent className="p-8 flex flex-col h-full justify-between space-y-6">
                      <div className="space-y-4">
                        <p className="text-xs font-black tracking-widest uppercase text-muted-foreground opacity-60 border-b border-border/50 pb-3">
                          {res.name}
                        </p>
                        <p className="text-foreground/90 font-medium whitespace-pre-wrap text-lg leading-relaxed">{res.response || "No text response submitted"}</p>
                      </div>
                      <div className="flex items-center gap-3 pt-6 border-t border-border/20 justify-center w-full">
                        {['😂', '🥹', '😍', '🔥', '💀'].map(emoji => (
                          <button key={emoji} className="w-8 h-8 rounded-full hover:bg-background/80 transition-transform duration-300 hover:scale-[1.3] flex items-center justify-center text-xl hover:z-10 bg-white/40 dark:bg-black/20 shadow-sm">{emoji}</button>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              ))}
            </div>

            <div className="flex flex-col sm:flex-row gap-4 pt-8 justify-center items-center w-full">
              <Button size="lg" className="rounded-full shadow-md font-bold text-sm tracking-widest uppercase px-8 h-12 bg-primary hover:bg-primary/90" onClick={() => setView('home')}>
                Play Again (Keep Mode)
              </Button>
              <Button variant="outline" size="lg" className="rounded-full font-bold text-sm tracking-widest uppercase px-8 h-12 shadow-sm border-border/50" onClick={() => setView('mode_select')}>
                Switch Mode
              </Button>
            </div>
          </motion.div>
        )}

        {/* VIEW: HISTORY */}
        {view === 'history' && (
          <motion.div
            key="history"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="space-y-8"
          >
            <div className="flex items-center gap-4">
              <Button variant="ghost" size="icon" className="rounded-full bg-muted/50 hover:bg-muted" onClick={() => setView('home')}>
                <ArrowRight className="w-5 h-5 rotate-180" />
              </Button>
              <h1 className="text-4xl font-serif font-black">History</h1>
            </div>

            <div className="flex flex-wrap gap-2 pt-2">
              {['All', 'Truth', 'Dare', 'Together', 'Apart', 'Spicy'].map(filter => (
                <button 
                  key={filter} 
                  onClick={() => setHistoryFilter(filter)} 
                  className={`px-4 py-1.5 rounded-full text-xs font-bold uppercase tracking-widest transition-all ${historyFilter === filter ? 'bg-primary text-primary-foreground shadow-md' : 'bg-muted/50 text-muted-foreground hover:bg-muted'}`}
                >
                  {filter}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-4 text-xs font-bold uppercase tracking-widest text-muted-foreground opacity-70">
              <span>{historyStats.total} Rounds Played</span>
              <span>•</span>
              <span className="text-indigo-500">{historyStats.truths} Truths</span>
              <span>•</span>
              <span className="text-rose-500">{historyStats.dares} Dares</span>
            </div>

            {historyLoading ? (
              <div className="space-y-4">
                 {[1,2,3].map(i => <div key={i} className="h-32 bg-muted/50 rounded-[2rem] animate-pulse" />)}
              </div>
            ) : filteredHistory?.length === 0 ? (
              <div className="text-center py-20 px-4 bg-muted/20 rounded-[2rem] border border-border/30">
                <span className="text-7xl mb-6 inline-block opacity-50 grayscale">🎲</span>
                <h3 className="text-2xl font-serif font-bold mb-2">No rounds found</h3>
                <p className="text-muted-foreground mb-6 font-medium">Try changing your filters or play a new round!</p>
                <Button onClick={() => setView('home')} size="lg" className="rounded-full font-bold uppercase tracking-widest">Play a round</Button>
              </div>
            ) : (
              <div className="space-y-6 relative before:absolute before:inset-0 before:ml-6 before:-translate-x-px md:before:mx-auto md:before:translate-x-0 before:h-full before:w-1 before:bg-gradient-to-b before:from-border/10 before:via-border/40 before:to-transparent pb-10">
                {filteredHistory?.map((session: any) => (
                  <div key={session.id} className="relative flex items-center justify-between md:justify-normal md:odd:flex-row-reverse group is-active">
                    <div className={"flex items-center justify-center w-12 h-12 rounded-full border-[6px] border-background shrink-0 md:order-1 md:group-odd:-translate-x-1/2 md:group-even:translate-x-1/2 shadow-sm z-10 transition-transform " + (session.type === 'truth' ? 'bg-indigo-100 dark:bg-indigo-900/80 text-indigo-600' : 'bg-rose-100 dark:bg-rose-900/80 text-rose-600')}>
                      {session.type === 'truth' ? <BrainCircuit className="w-5 h-5" /> : <Flame className="w-5 h-5" />}
                    </div>
                    <Card className="w-[calc(100%-4rem)] md:w-[calc(50%-3rem)] rounded-3xl border-border/30 hover:border-border/60 transition-shadow shadow-sm bg-card hover:shadow-md">
                      <CardContent className="p-6">
                        <div className="flex justify-between items-start mb-3 gap-2">
                           <div className="flex flex-wrap items-center gap-2">
                             <span className={`px-2 py-0.5 rounded text-[10px] uppercase tracking-widest font-black ${session.type === 'truth' ? 'bg-indigo-50 text-indigo-600' : 'bg-rose-50 text-rose-600'}`}>
                                {session.type}
                             </span>
                             {session.intensity === 'spicy' && <span className="bg-rose-50 px-2 py-0.5 rounded text-[10px] font-black text-rose-600 uppercase flex items-center gap-1">Spicy 🔥</span>}
                             <span className="text-[10px] font-black text-muted-foreground uppercase bg-muted/50 px-2 py-0.5 rounded tracking-widest">{session.togetherness || 'together'}</span>
                           </div>
                           <span className="text-[10px] font-bold text-muted-foreground shrink-0 opacity-60">{new Date(session.created_at).toLocaleDateString()}</span>
                        </div>
                        <p className="font-serif text-lg leading-snug mb-4">{session.prompt}</p>
                        
                        {session.status === 'completed' ? (
                          <div className="space-y-3 mt-4 pt-4 border-t border-border/40">
                            {session.initiator_response && (
                              <div className="bg-muted/30 rounded-xl px-4 py-3">
                                <span className="text-[10px] font-black uppercase tracking-widest text-muted-foreground/80 block mb-1 drop-shadow-sm">Response 1:</span>
                                <span className="text-foreground/90 font-medium text-sm leading-relaxed">{session.initiator_response}</span>
                              </div>
                            )}
                            {session.partner_response && (
                              <div className="bg-muted/30 rounded-xl px-4 py-3">
                                <span className="text-[10px] font-black uppercase tracking-widest text-muted-foreground/80 block mb-1 drop-shadow-sm">Response 2:</span>
                                <span className="text-foreground/90 font-medium text-sm leading-relaxed">{session.partner_response}</span>
                              </div>
                            )}
                          </div>
                        ) : session.status === 'skipped' ? (
                          <div className="mt-2 text-xs font-bold uppercase tracking-widest text-muted-foreground opacity-50 flex items-center gap-2 px-2">
                            <ArrowRight className="w-3 h-3" /> Skipped
                          </div>
                        ) : null}
                      </CardContent>
                    </Card>
                  </div>
                ))}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </AnimatedPage>
  );
}
