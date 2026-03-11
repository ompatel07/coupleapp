"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
    ShieldAlert, Heart, ChevronRight, CheckCircle2,
    AlertTriangle, Clock, Flame, Sparkles, Send,
    RotateCcw, BookOpen, HeartHandshake, MessageCircle, BrainCircuit
} from "lucide-react";
import { toast } from "sonner";
import { useAuthStore } from "@/store/auth.store";
import { useConflict } from "@/hooks/useConflict";
import { conflictService } from "@/services/conflict.service";
import { supabase } from "@/lib/supabase";
import { AnimatedPage } from "@/components/shared/AnimatedPage";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";

type ViewState = 'home' | 'raise_step1' | 'raise_step2' | 'raised_waiting' | 'partner_respond' | 'analysing' | 'interrogation' | 'resolution' | 'history';
type InterrogationPhase = 'raiser_answering' | 'partner_answering' | 'complete';

export default function ConflictPage() {
    const { user } = useAuthStore();
    const {
        activeConflictQuery,
        conflictHistoryQuery,
        raiseConflictMutation,
        submitPartnerPovMutation,
        saveAnswersMutation,
        resolveConflictMutation
    } = useConflict();

    const [view, setView] = useState<ViewState>('home');
    const [interrogationPhase, setInterrogationPhase] = useState<InterrogationPhase>('raiser_answering');

    const [title, setTitle] = useState('');
    const [pov, setPov] = useState('');
    const [partnerPov, setPartnerPov] = useState('');

    const [currentAnswer, setCurrentAnswer] = useState('');
    const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
    const [currentAnswersList, setCurrentAnswersList] = useState<{ question: string, answer: string }[]>([]);

    const activeConflict = activeConflictQuery.data;
    const isRaiser = activeConflict?.raised_by === user?.id;
    const partnerName = user?.partner?.name || 'your partner';

    // Mount/Status logic
    useEffect(() => {
        if (activeConflictQuery.isLoading) return;

        if (!activeConflict) {
            return; // keeping default 'home' or manual overrides intact unless DB forces an active step
        }

        const _isRaiser = activeConflict.raised_by === user?.id;

        if (activeConflict.status === 'waiting_partner') {
            setView(_isRaiser ? 'raised_waiting' : 'partner_respond');
        } else if (activeConflict.status === 'analysing') {
            setView('analysing');
        } else if (activeConflict.status === 'partner_submitted') {
            const hasRaiserAnsw = activeConflict.raiser_answers && activeConflict.raiser_answers.length > 0;
            const hasPartnerAnsw = activeConflict.partner_answers && activeConflict.partner_answers.length > 0;

            if (hasRaiserAnsw && hasPartnerAnsw) {
                setView('resolution');
            } else {
                setView('interrogation');
                if (!hasRaiserAnsw) {
                    setInterrogationPhase('raiser_answering');
                } else if (!hasPartnerAnsw) {
                    setInterrogationPhase('partner_answering');
                }
            }
        }
    }, [activeConflict, activeConflictQuery.isLoading, user?.id]);

    // AI Trigger
    useEffect(() => {
        if (view === 'analysing' && activeConflict && activeConflict.status === 'analysing') {
            const runAnalysis = async () => {
                try {
                    if (activeConflict.ai_analysis) {
                        setView('interrogation');
                        return;
                    }

                    const { data: { session } } = await supabase.auth.getSession();
                    if (!session) throw new Error("No session");

                    const { data: raiserProfile } = await supabase.from('profiles').select('name').eq('id', activeConflict.raised_by).single();
                    const rName = raiserProfile?.name || "Partner 1";
                    const pName = activeConflict.raised_by === user?.id ? (user?.partner?.name || "Partner 2") : (user?.name || "Partner 2");

                    const res = await fetch('/api/ai/conflict-solve', {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            'Authorization': `Bearer ${session.access_token}`
                        },
                        body: JSON.stringify({
                            title: activeConflict.title,
                            raisedByPov: activeConflict.raiser_pov,
                            partnerPov: activeConflict.partner_pov,
                            raisedByName: rName,
                            partnerName: pName
                        })
                    });

                    if (!res.ok) {
                        const errBody = await res.json();
                        throw new Error(errBody.error || "Verification failed");
                    }
                    const analysis = await res.json();

                    const questions = [
                        ...(analysis.raisedByQuestions || []),
                        ...(analysis.partnerQuestions || [])
                    ];

                    await conflictService.saveAnalysis(activeConflict.id, analysis, questions);
                    activeConflictQuery.refetch();
                } catch (err: any) {
                    console.error(err);
                }
            };

            runAnalysis();
        }
    }, [view, activeConflict, activeConflictQuery]);

    const handleRaiseSubmitStep2 = () => {
        if (pov.length < 50) return toast.error('Please share more details (min 50 chars)');
        raiseConflictMutation.mutate({ title, pov }, {
            onSuccess: () => setView('raised_waiting')
        });
    };

    const handlePartnerSubmit = () => {
        if (partnerPov.length < 50) return toast.error('Please share more details (min 50 chars)');
        if (!activeConflict) return;
        submitPartnerPovMutation.mutate({ conflictId: activeConflict.id, pov: partnerPov }, {
            onSuccess: () => setView('analysing')
        });
    };

    const handleInterrogationNext = () => {
        if (currentAnswer.length < 20) return toast.error('Please provide a thoughtful answer (min 20 chars)');

        const currentRole = activeConflict?.raised_by === user?.id ? 'raiser' : 'partner';
        const targetRole = interrogationPhase === 'raiser_answering' ? 'raiser' : 'partner';

        if (currentRole !== targetRole) return toast.error('It is not your turn yet.');

        const qList = targetRole === 'raiser' ? activeConflict?.ai_analysis?.raisedByQuestions : activeConflict?.ai_analysis?.partnerQuestions;
        if (!qList) return;

        const newAnswers = [...currentAnswersList, { question: qList[currentQuestionIndex], answer: currentAnswer }];
        setCurrentAnswersList(newAnswers);
        setCurrentAnswer('');

        if (currentQuestionIndex < (qList.length - 1)) {
            setCurrentQuestionIndex(currentQuestionIndex + 1);
        } else {
            saveAnswersMutation.mutate({ conflictId: activeConflict!.id, role: targetRole, answers: newAnswers }, {
                onSuccess: () => {
                    setCurrentAnswersList([]);
                    setCurrentQuestionIndex(0);
                }
            });
        }
    };

    return (
        <AnimatedPage className="space-y-8 max-w-3xl mx-auto pb-24">
            {activeConflict && view === 'home' && (
                <div className="bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 rounded-xl p-4 flex items-center justify-between shadow-sm">
                    <div className="flex items-center gap-3">
                        <AlertTriangle className="w-5 h-5 text-rose-500" />
                        <p className="text-sm font-medium text-rose-900 dark:text-rose-200 font-serif">⚠️ Active conflict in progress</p>
                    </div>
                    <Button variant="outline" size="sm" className="bg-white dark:bg-card border-rose-200 hover:bg-rose-100" onClick={() => {
                        const _isRaiser = activeConflict.raised_by === user?.id;
                        if (activeConflict.status === 'waiting_partner') setView(_isRaiser ? 'raised_waiting' : 'partner_respond');
                        if (activeConflict.status === 'analysing') setView('analysing');
                        if (activeConflict.status === 'partner_submitted') setView('interrogation');
                    }}>Continue</Button>
                </div>
            )}

            {/* VIEW: HOME */}
            {view === 'home' && (
                <AnimatePresence>
                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-6">
                        <div className="grid md:grid-cols-2 gap-4">
                            <Card className="border-border/40 shadow-sm bg-gradient-to-br from-rose-50/50 to-red-50/50 dark:from-rose-950/20 dark:to-red-950/20 cursor-pointer hover:shadow-md transition-all" onClick={() => setView('raise_step1')}>
                                <CardContent className="p-6 text-center space-y-4">
                                    <div className="w-14 h-14 bg-rose-100 dark:bg-rose-900/50 rounded-full flex items-center justify-center mx-auto text-rose-500 shadow-sm border border-rose-200 dark:border-rose-800">
                                        <ShieldAlert className="w-7 h-7" />
                                    </div>
                                    <div>
                                        <h3 className="text-xl font-serif font-bold text-foreground">Raise a Conflict</h3>
                                        <p className="text-sm text-muted-foreground mt-1">Share what's been bothering you. Your partner will be notified.</p>
                                    </div>
                                </CardContent>
                            </Card>

                            <Card className="border-border/40 shadow-sm bg-muted/20 cursor-pointer hover:bg-muted/30 transition-all" onClick={() => setView('history')}>
                                <CardContent className="p-6 text-center space-y-4">
                                    <div className="w-14 h-14 bg-background rounded-full flex items-center justify-center mx-auto text-zinc-500 shadow-sm border border-border/50">
                                        <BookOpen className="w-7 h-7" />
                                    </div>
                                    <div>
                                        <h3 className="text-xl font-serif font-bold text-foreground">View History</h3>
                                        <p className="text-sm text-muted-foreground mt-1">{conflictHistoryQuery.data?.length || 0} resolved conflicts</p>
                                    </div>
                                </CardContent>
                            </Card>
                        </div>
                        <p className="text-center text-muted-foreground font-serif italic py-4">
                            This space is safe. Conflicts are normal. What matters is how you face them together. 💕
                        </p>
                    </motion.div>
                </AnimatePresence>
            )}

            {/* VIEW: RAISE STEP 1 */}
            {view === 'raise_step1' && (
                <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="space-y-6">
                    <Card className="border-border/40 shadow-sm bg-card/60 backdrop-blur-sm">
                        <CardHeader className="text-center">
                            <CardTitle className="text-2xl font-serif">Name the conflict</CardTitle>
                            <CardDescription>A short title helps both of you stay focused</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <Input
                                autoFocus
                                placeholder="e.g. We don't spend quality time together"
                                maxLength={80}
                                className="h-14 text-lg bg-background/50 text-center rounded-xl"
                                value={title}
                                onChange={(e) => setTitle(e.target.value)}
                            />
                            <p className="text-xs text-muted-foreground text-right">{title.length}/80 chars</p>
                            <div className="flex gap-3 pt-4">
                                <Button variant="ghost" onClick={() => setView('home')} className="rounded-full">Cancel</Button>
                                <Button className="flex-1 rounded-full text-white bg-rose-600 hover:bg-rose-700" disabled={title.length < 5} onClick={() => setView('raise_step2')}>Next Step <ChevronRight className="w-4 h-4 ml-1" /></Button>
                            </div>
                        </CardContent>
                    </Card>
                </motion.div>
            )}

            {/* VIEW: RAISE STEP 2 */}
            {view === 'raise_step2' && (
                <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="space-y-6">
                    <Card className="border-border/40 shadow-sm bg-card/60 backdrop-blur-sm border-rose-100 dark:border-rose-900/40">
                        <CardHeader>
                            <CardTitle className="text-2xl font-serif text-rose-950 dark:text-rose-100">Share your side</CardTitle>
                            <CardDescription className="text-rose-700/70 dark:text-rose-300/70">Be honest. Be specific. This is your safe space.</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <Textarea
                                placeholder="Describe what happened, how it made you feel, and what you need. There is no wrong answer here."
                                className="min-h-[200px] text-base resize-none bg-background/50 border-rose-100 dark:border-rose-900/50 focus-visible:ring-rose-500/30 rounded-xl"
                                value={pov}
                                onChange={(e) => setPov(e.target.value)}
                            />
                            <div className="flex justify-between items-center">
                                <p className="text-xs text-rose-600/70 dark:text-rose-400/80 italic font-medium">Tip: Use "I feel..." statements rather than "You always..."</p>
                                <p className="text-xs text-muted-foreground font-mono">{pov.length}/50 min</p>
                            </div>
                            <div className="flex gap-3 pt-4 border-t border-border/40">
                                <Button variant="ghost" onClick={() => setView('raise_step1')} className="rounded-full">Back</Button>
                                <Button className="flex-1 rounded-full text-white bg-rose-600 hover:bg-rose-700 shadow-md" disabled={pov.length < 50 || raiseConflictMutation.isPending} onClick={handleRaiseSubmitStep2}>
                                    {raiseConflictMutation.isPending ? "Raising..." : "Submit My Side"}
                                </Button>
                            </div>
                        </CardContent>
                    </Card>
                </motion.div>
            )}

            {/* VIEW: WAITING PARTNER */}
            {view === 'raised_waiting' && (
                <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="flex flex-col items-center justify-center space-y-8 py-12">
                    <div className="relative">
                        <div className="absolute inset-0 bg-amber-500/20 blur-xl rounded-full animate-pulse" />
                        <div className="w-24 h-24 bg-amber-100 dark:bg-amber-900/30 rounded-2xl flex items-center justify-center rotate-3 border border-amber-200 dark:border-amber-800 shadow-xl relative z-10">
                            <Clock className="w-10 h-10 text-amber-500" />
                        </div>
                    </div>
                    <div className="text-center max-w-sm space-y-2">
                        <h2 className="text-2xl font-serif font-bold text-foreground">Waiting for {partnerName}...</h2>
                        <p className="text-muted-foreground">{partnerName} has been notified. They need to share their side before the AI can help.</p>
                    </div>
                    <div className="flex items-center gap-1.5 opacity-50">
                        <div className="w-2 h-2 rounded-full bg-amber-500 animate-bounce" style={{ animationDelay: '0s' }} />
                        <div className="w-2 h-2 rounded-full bg-amber-500 animate-bounce" style={{ animationDelay: '0.2s' }} />
                        <div className="w-2 h-2 rounded-full bg-amber-500 animate-bounce" style={{ animationDelay: '0.4s' }} />
                    </div>
                    {activeConflict?.raiser_pov && (
                        <div className="w-full mt-8 bg-muted/40 p-4 rounded-xl border border-border/50 text-left">
                            <p className="text-xs font-semibold text-muted-foreground mb-2 uppercase tracking-wide">Your side (saved)</p>
                            <p className="text-sm line-clamp-3 opacity-70">{activeConflict.raiser_pov}</p>
                        </div>
                    )}
                </motion.div>
            )}

            {/* VIEW: PARTNER RESPOND */}
            {view === 'partner_respond' && (
                <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
                    <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 p-4 rounded-xl flex items-start gap-3 shadow-sm">
                        <div className="mt-0.5"><MessageCircle className="w-5 h-5 text-amber-600 dark:text-amber-500" /></div>
                        <div>
                            <p className="font-semibold text-amber-900 dark:text-amber-100">{activeConflict?.title}</p>
                            <p className="text-sm text-amber-700 dark:text-amber-300 mt-1">They have raised this and shared their perspective. They need you to share your side.</p>
                        </div>
                    </div>
                    <Card className="border-border/40 shadow-sm bg-card/60 backdrop-blur-sm">
                        <CardHeader>
                            <CardTitle className="text-xl font-serif">Share your perspective</CardTitle>
                            <CardDescription>Be honest. Be specific. This is your safe space.</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <Textarea
                                placeholder="Describe what happened, how it made you feel, and what you need. There is no wrong answer here."
                                className="min-h-[200px] text-base resize-none bg-background/50 rounded-xl"
                                value={partnerPov}
                                onChange={(e) => setPartnerPov(e.target.value)}
                            />
                            <div className="flex justify-between items-center">
                                <p className="text-xs text-muted-foreground italic font-medium">Tip: Use "I feel..." statements</p>
                                <p className="text-xs text-muted-foreground font-mono">{partnerPov.length}/50 min</p>
                            </div>
                            <Button className="w-full rounded-full h-12 text-white bg-amber-600 hover:bg-amber-700 shadow-md mt-4" disabled={partnerPov.length < 50 || submitPartnerPovMutation.isPending} onClick={handlePartnerSubmit}>
                                {submitPartnerPovMutation.isPending ? "Submitting..." : "Submit My Side"}
                            </Button>
                        </CardContent>
                    </Card>
                </motion.div>
            )}

            {/* VIEW: AI ANALYSING */}
            {view === 'analysing' && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex flex-col items-center justify-center space-y-8 min-h-[50vh]">
                    <div className="relative">
                        <div className="w-24 h-24 bg-indigo-500/10 rounded-full flex items-center justify-center animate-pulse shadow-[0_0_40px_rgba(99,102,241,0.3)] border border-indigo-500/20">
                            <BrainCircuit className="w-10 h-10 text-indigo-500 animate-pulse" />
                        </div>
                    </div>
                    <div className="text-center max-w-sm">
                        <h2 className="text-xl font-serif font-bold text-indigo-950 dark:text-indigo-100 mb-2">Reading both hearts carefully...</h2>
                        <p className="text-sm text-indigo-700/60 dark:text-indigo-300/60">This may take a moment. Good things take time. 💕</p>
                    </div>
                    <div className="flex items-center gap-1.5">
                        <div className="w-2.5 h-2.5 rounded-full bg-indigo-500 animate-bounce" style={{ animationDelay: '0s' }} />
                        <div className="w-2.5 h-2.5 rounded-full bg-indigo-500 animate-bounce" style={{ animationDelay: '0.2s' }} />
                        <div className="w-2.5 h-2.5 rounded-full bg-indigo-500 animate-bounce" style={{ animationDelay: '0.4s' }} />
                    </div>
                </motion.div>
            )}

            {/* VIEW: INTERROGATION */}
            {view === 'interrogation' && activeConflict && (
                <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
                    <Card className="border-border/40 shadow-sm bg-card/60 backdrop-blur-sm">
                        <CardHeader className="text-center border-b border-border/40 pb-6">
                            {/* Current Active Person Details */}
                            {(interrogationPhase === 'raiser_answering' && isRaiser) || (interrogationPhase === 'partner_answering' && !isRaiser) ? (
                                <>
                                    <CardTitle className="text-2xl font-serif text-indigo-950 dark:text-indigo-100">A few questions for you, {user?.name}</CardTitle>
                                    <CardDescription>Answer honestly. These questions are designed to help, not judge.</CardDescription>
                                </>
                            ) : (
                                <div className="py-4">
                                    <CardTitle className="text-xl font-serif text-muted-foreground mb-2">Interrogation active</CardTitle>
                                    <CardDescription>It's {partnerName}'s turn to answer questions. Please wait for them to finish.</CardDescription>
                                    <div className="mt-8 flex justify-center opacity-50">
                                        <Clock className="w-8 h-8 animate-pulse text-muted-foreground" />
                                    </div>
                                </div>
                            )}
                        </CardHeader>

                        {((interrogationPhase === 'raiser_answering' && isRaiser) || (interrogationPhase === 'partner_answering' && !isRaiser)) && (
                            <CardContent className="pt-6 space-y-6">
                                <div className="bg-indigo-50/50 dark:bg-indigo-950/20 rounded-xl p-5 border border-indigo-100 dark:border-indigo-900/30 relative">
                                    <Badge className="absolute -top-3 left-4 bg-indigo-100 text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-900 dark:text-indigo-300">Question {currentQuestionIndex + 1} of 3</Badge>
                                    <p className="text-lg font-serif mt-2 text-indigo-950 dark:text-indigo-100 leading-relaxed">
                                        "{interrogationPhase === 'raiser_answering' ? activeConflict.ai_analysis?.raisedByQuestions?.[currentQuestionIndex] : activeConflict.ai_analysis?.partnerQuestions?.[currentQuestionIndex]}"
                                    </p>
                                </div>
                                <div className="space-y-2">
                                    <Textarea
                                        placeholder="Type your authentic answer here..."
                                        className="min-h-[120px] bg-background/50 rounded-xl"
                                        value={currentAnswer}
                                        onChange={(e) => setCurrentAnswer(e.target.value)}
                                    />
                                    <p className="text-xs text-right text-muted-foreground">{currentAnswer.length}/20 min</p>
                                </div>
                                <Button className="w-full rounded-full h-12 bg-indigo-600 hover:bg-indigo-700 text-white shadow-md" onClick={handleInterrogationNext} disabled={currentAnswer.length < 20 || saveAnswersMutation.isPending}>
                                    {saveAnswersMutation.isPending ? "Saving..." : currentQuestionIndex === 2 ? "Submit All Answers" : "Next Question"} <ChevronRight className="w-4 h-4 ml-1" />
                                </Button>
                            </CardContent>
                        )}
                    </Card>
                </motion.div>
            )}

            {/* VIEW: RESOLUTION */}
            {view === 'resolution' && activeConflict?.ai_analysis && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6 pb-12">
                    {/* Severity Header */}
                    <div className="flex justify-center -mb-2 z-10 relative">
                        <div className={`inline-flex items-center gap-2 px-6 py-2.5 rounded-full text-sm font-semibold shadow-md ${activeConflict.ai_analysis.severity === 'low' ? 'bg-green-100 text-green-700 border border-green-200' :
                            activeConflict.ai_analysis.severity === 'medium' ? 'bg-amber-100 text-amber-700 border border-amber-200' :
                                activeConflict.ai_analysis.severity === 'high' ? 'bg-orange-100 text-orange-700 border border-orange-200' :
                                    'bg-red-100 text-red-700 border border-red-200'
                            }`}>
                            {activeConflict.ai_analysis.severity === 'low' && '💚 Minor Friction — You\'ve got this'}
                            {activeConflict.ai_analysis.severity === 'medium' && '💛 Needs Attention — But very solvable'}
                            {activeConflict.ai_analysis.severity === 'high' && '🧡 Serious Tension — Work through this together'}
                            {activeConflict.ai_analysis.severity === 'critical' && '❤️ Please seek professional support'}
                        </div>
                    </div>

                    <Card className="border-0 shadow-xl bg-card/80 backdrop-blur-xl overflow-hidden relative">
                        <div className="absolute top-0 right-0 w-64 h-64 bg-purple-500/10 rounded-full blur-[80px] pointer-events-none" />
                        <div className="absolute bottom-0 left-0 w-64 h-64 bg-rose-500/10 rounded-full blur-[80px] pointer-events-none" />

                        <CardContent className="p-6 md:p-10 space-y-8 relative z-10">
                            {/* Root Cause */}
                            <div className="bg-purple-50 dark:bg-purple-950/20 rounded-2xl p-6 border border-purple-100 dark:border-purple-900/30">
                                <div className="flex items-center gap-2 mb-3">
                                    <Sparkles className="w-5 h-5 text-purple-500" />
                                    <h4 className="font-bold text-purple-950 dark:text-purple-200">The Real Issue</h4>
                                </div>
                                <p className="text-foreground/90 font-medium leading-relaxed">{activeConflict.ai_analysis.rootCause}</p>
                            </div>

                            {/* Understandings */}
                            <div className="grid md:grid-cols-2 gap-4">
                                <div className="bg-blue-50/50 dark:bg-blue-950/20 rounded-2xl p-5 border border-blue-100/50 dark:border-blue-900/20">
                                    <h4 className="font-semibold text-sm text-blue-800 dark:text-blue-300 mb-2 truncate">{isRaiser ? 'Your Side' : `${activeConflict.ai_analysis.raiserName || 'Partner'} Side`}</h4>
                                    <p className="text-sm text-foreground/80 leading-relaxed">{activeConflict.ai_analysis.raisedByAnalysis}</p>
                                </div>
                                <div className="bg-rose-50/50 dark:bg-rose-950/20 rounded-2xl p-5 border border-rose-100/50 dark:border-rose-900/20">
                                    <h4 className="font-semibold text-sm text-rose-800 dark:text-rose-300 mb-2 truncate">{!isRaiser ? 'Your Side' : `${partnerName}'s Side`}</h4>
                                    <p className="text-sm text-foreground/80 leading-relaxed">{activeConflict.ai_analysis.partnerAnalysis}</p>
                                </div>
                            </div>

                            {/* Common Ground */}
                            {activeConflict.ai_analysis.commonGround && (
                                <div className="bg-emerald-50 dark:bg-emerald-950/20 rounded-2xl p-6 border border-emerald-100 dark:border-emerald-900/30 flex gap-4 items-start">
                                    <div className="p-2 bg-emerald-100 dark:bg-emerald-900/50 rounded-full shrink-0 mt-0.5">
                                        <HeartHandshake className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                                    </div>
                                    <div>
                                        <h4 className="font-bold text-emerald-950 dark:text-emerald-200 mb-1">What you both want</h4>
                                        <p className="text-sm text-emerald-800/80 dark:text-emerald-200/80 leading-relaxed">{activeConflict.ai_analysis.commonGround}</p>
                                    </div>
                                </div>
                            )}

                            {/* Path Forward */}
                            <div className="bg-gradient-to-br from-rose-50 to-purple-50 dark:from-rose-950/20 dark:to-purple-950/20 rounded-2xl p-6 border border-purple-100 dark:border-purple-900/30 shadow-inner">
                                <div className="flex items-center gap-2 mb-3">
                                    <Heart className="w-5 h-5 text-rose-500 fill-rose-500/20" />
                                    <h4 className="font-bold text-foreground">How to move forward</h4>
                                </div>
                                <p className="text-foreground/90 font-medium leading-relaxed">{activeConflict.ai_analysis.pathForward}</p>
                            </div>

                            {/* Immediate Action */}
                            <div className="bg-zinc-900 dark:bg-zinc-100 rounded-2xl p-6 text-zinc-50 shadow-lg border border-transparent dark:text-zinc-900 relative overflow-hidden group">
                                <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/5 to-transparent -translate-x-full group-hover:animate-[shimmer_2s_infinite]" />
                                <h4 className="font-bold mb-2 flex items-center gap-2">Do this in the next 24 hours:</h4>
                                <p className="text-sm text-zinc-300 dark:text-zinc-700">{activeConflict.ai_analysis.immediateStep}</p>
                            </div>

                            {/* Professional Help */}
                            {activeConflict.ai_analysis.professionalHelp && (
                                <div className="bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 rounded-2xl p-5 border-l-4 border-l-red-500">
                                    <p className="font-bold text-red-800 dark:text-red-300 mb-2 flex items-center gap-2">
                                        <AlertTriangle className="w-4 h-4" /> Recommended: Professional Support
                                    </p>
                                    <p className="text-sm text-red-700/80 dark:text-red-400/80 leading-relaxed">
                                        We recommend speaking with a licensed couples therapist. This doesn't mean failure — it means you love each other enough to get real help.
                                    </p>
                                </div>
                            )}
                        </CardContent>
                    </Card>

                    <div className="flex flex-col sm:flex-row gap-3 pt-6 w-full max-w-lg mx-auto">
                        <Button className="flex-1 rounded-full h-14 bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg text-lg font-medium" onClick={() => resolveConflictMutation.mutate({ conflictId: activeConflict.id, status: 'resolved' }, { onSuccess: () => setView('home') })}>
                            We worked it out 💚
                        </Button>
                        <Button variant="outline" className="flex-1 rounded-full h-14 text-muted-foreground hover:bg-muted font-medium border-border/60" onClick={() => resolveConflictMutation.mutate({ conflictId: activeConflict.id, status: 'escalated' }, { onSuccess: () => setView('home') })}>
                            We need more help
                        </Button>
                    </div>
                    <p className="text-center text-xs text-muted-foreground/60 italic pt-4">AI analysis is not a substitute for professional therapy.</p>
                </motion.div>
            )}

            {/* VIEW: HISTORY */}
            {view === 'history' && (
                <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="space-y-6">
                    <div className="flex items-center gap-4 mb-6">
                        <Button variant="ghost" size="icon" onClick={() => setView('home')} className="rounded-full bg-background border border-border/50 shadow-sm"><ChevronRight className="w-5 h-5 rotate-180" /></Button>
                        <h2 className="text-2xl font-serif font-bold text-foreground">Conflict History</h2>
                    </div>

                    {conflictHistoryQuery.isLoading ? (
                        <div className="flex justify-center py-12"><Clock className="w-8 h-8 text-muted-foreground animate-spin" /></div>
                    ) : conflictHistoryQuery.data?.length === 0 ? (
                        <div className="text-center py-20 bg-card/40 rounded-3xl border border-border/40 border-dashed">
                            <Heart className="w-12 h-12 text-rose-200 mx-auto mb-4" />
                            <p className="text-foreground font-medium">No past conflicts yet.</p>
                            <p className="text-sm text-muted-foreground">That's a good sign 💕</p>
                        </div>
                    ) : (
                        <div className="space-y-4 relative before:absolute before:inset-0 before:left-6 before:w-px before:bg-border/50">
                            {conflictHistoryQuery.data?.map((conflict: any) => (
                                <Card key={conflict.id} className="border-border/40 shadow-sm overflow-hidden relative group ml-12">
                                    <div className="absolute top-6 -left-12 w-12 h-px bg-border/50" />
                                    <div className="absolute top-5 -left-14 w-4 h-4 rounded-full bg-background border-2 border-primary z-10" />

                                    <CardHeader className="p-4 pb-2 flex flex-row items-center justify-between space-y-0">
                                        <div>
                                            <CardTitle className="text-lg font-serif">{conflict.title}</CardTitle>
                                            <CardDescription className="text-xs mt-1">{format(new Date(conflict.created_at), "MMM d, yyyy")}</CardDescription>
                                        </div>
                                        <Badge variant="outline" className={`${conflict.status === 'resolved' ? 'bg-emerald-50 text-emerald-600 border-emerald-200 dark:bg-emerald-950/30' : 'bg-orange-50 text-orange-600 border-orange-200'}`}>
                                            {conflict.status === 'resolved' ? 'Resolved 💚' : 'Escalated'}
                                        </Badge>
                                    </CardHeader>
                                    {conflict.ai_analysis && (
                                        <CardContent className="p-4 pt-2">
                                            <div className="bg-muted/30 rounded-lg p-3 mt-2 border border-border/30">
                                                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1 flex items-center gap-1"><Sparkles className="w-3 h-3" /> Core Issue</p>
                                                <p className="text-sm font-medium text-foreground/80 line-clamp-2">{conflict.ai_analysis.rootCause}</p>
                                            </div>
                                        </CardContent>
                                    )}
                                </Card>
                            ))}
                        </div>
                    )}
                </motion.div>
            )}

        </AnimatedPage>
    );
}
