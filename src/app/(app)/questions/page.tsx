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

  const [answer, setAnswer] = useState('');
  const [isRevealed, setIsRevealed] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterCategory, setFilterCategory] = useState("All");
  const [sortOrder, setSortOrder] = useState<"newest" | "oldest">("newest");

  const data = dailyQuestionQuery.data;
  const question = data?.question;
  const myAnswer = data?.myAnswer || data?.answers?.find((a: any) => a.userId === user?.id);
  const partnerAnswer = data?.partnerAnswer || data?.answers?.find((a: any) => a.userId !== user?.id);
  const isBothAnswered = Boolean(myAnswer) && Boolean(partnerAnswer);

  const partnerName = user?.partner?.name ?? "Your Partner";

  // Reset revealed state if partner hasn't answered yet
  useEffect(() => {
    if (!isBothAnswered) {
      setIsRevealed(false);
    }
  }, [isBothAnswered]);

  const handleSubmit = async () => {
    if (!answer.trim() || !question?.id) return;
    setIsSubmitting(true);
    try {
      await submitAnswerMutation.mutateAsync({ questionId: question.id, answer: answer.trim() });
      setAnswer('');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (dailyQuestionQuery.isLoading) {
    return <PageSkeleton />;
  }

  // --- HISTORY DATA LOGIC ---
  const filteredHistory = historyData.filter((item: any) => {
    const category = item.daily_questions?.category || item.category || "All";
    const questionText = item.daily_questions?.question || item.question || "";
    if (filterCategory !== "All" && category !== filterCategory) return false;
    if (searchQuery && !questionText.toLowerCase().includes(searchQuery.toLowerCase())) return false;
    return true;
  }).sort((a: any, b: any) => {
    const d1 = (a.created_at || a.date) ? new Date(a.created_at || a.date).getTime() : 0;
    const d2 = (b.created_at || b.date) ? new Date(b.created_at || b.date).getTime() : 0;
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

  // State A: I haven't answered yet OR I have answered
  const renderTodayState = () => (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="max-w-2xl mx-auto mt-8"
    >
      <Card className="border-0 shadow-xl bg-card/60 backdrop-blur-xl ring-1 ring-border/50">
        <CardHeader className="text-center pb-2 relative z-10">
          <Badge variant="outline" className="mx-auto bg-primary/10 text-primary border-primary/20 mb-4 px-5 py-1.5 uppercase font-bold tracking-widest text-[10px]">
            Question of the Day
          </Badge>
          <h2 className="text-3xl md:text-4xl font-serif text-foreground leading-tight">
            {question?.question || "No question available right now"}
          </h2>
        </CardHeader>
        <CardContent className="mt-8 space-y-6">
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-[200px] font-serif text-primary/5 leading-none pointer-events-none select-none z-0">?</div>
          <div className="relative z-10">
            {/* Answer input — only show if not yet answered */}
            {!myAnswer ? (
              <div className="space-y-4">
                <textarea
                  value={answer}
                  onChange={(e) => setAnswer(e.target.value)}
                  placeholder="Share your honest thoughts..."
                  className="w-full min-h-[120px] p-4 rounded-2xl border border-border/60 bg-background/60 resize-none focus:outline-none focus:ring-2 focus:ring-primary/30 text-sm leading-relaxed"
                  disabled={isSubmitting}
                />
                <button
                  onClick={handleSubmit}
                  disabled={!answer.trim() || isSubmitting}
                  className="w-full py-3 px-6 bg-primary text-primary-foreground rounded-full font-semibold shadow-md hover:shadow-lg hover:shadow-primary/20 active:scale-[0.97] transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isSubmitting ? 'Submitting...' : 'Submit Answer 💕'}
                </button>
              </div>
            ) : (
              // My answer is submitted — show it
              <div className="p-4 bg-primary/5 rounded-2xl border border-primary/20">
                <p className="text-xs font-semibold text-primary/60 uppercase tracking-wider mb-2">Your Answer</p>
                <p className="text-base leading-relaxed font-serif">{myAnswer.answer}</p>
              </div>
            )}

            {/* Partner answer section */}
            {myAnswer && (
              <div className="mt-4">
                {!partnerAnswer ? (
                  // Partner hasn't answered — show blurred placeholder
                  <div className="p-4 bg-muted/20 rounded-2xl border border-border/40 relative overflow-hidden">
                    <p className="text-xs font-semibold text-muted-foreground/60 uppercase tracking-wider mb-2">
                      {partnerName}'s Answer
                    </p>
                    <p className="text-base leading-relaxed text-muted-foreground/40 select-none blur-[6px]">
                      Waiting for your partner to answer this question...
                    </p>
                    <div className="absolute inset-0 flex items-center justify-center">
                      <div className="bg-background/80 backdrop-blur-sm px-4 py-2 rounded-full border border-border/40 shadow-sm">
                        <p className="text-sm font-medium text-muted-foreground">
                          ⏳ Waiting for {partnerName}...
                        </p>
                      </div>
                    </div>
                  </div>
                ) : !isRevealed ? (
                  // Partner answered but not revealed yet
                  <div className="p-4 bg-muted/20 rounded-2xl border border-border/40 relative overflow-hidden">
                    <p className="text-xs font-semibold text-muted-foreground/60 uppercase tracking-wider mb-2">
                      {partnerName}'s Answer
                    </p>
                    <p className="text-base leading-relaxed text-muted-foreground/40 select-none blur-[6px]">
                      {partnerAnswer.answer}
                    </p>
                    <div className="absolute inset-0 flex items-center justify-center">
                      <button
                        onClick={() => setIsRevealed(true)}
                        className="bg-primary text-primary-foreground px-6 py-2.5 rounded-full font-semibold shadow-lg hover:shadow-primary/30 active:scale-95 transition-all flex items-center gap-2"
                      >
                        <span>👀</span>
                        Reveal {partnerName}'s Answer
                      </button>
                    </div>
                  </div>
                ) : (
                  // Revealed
                  <div className="p-4 bg-rose-50/50 dark:bg-rose-950/20 rounded-2xl border border-rose-200/40">
                    <p className="text-xs font-semibold text-rose-600/60 dark:text-rose-400/60 uppercase tracking-wider mb-2">
                      {partnerName}'s Answer 💕
                    </p>
                    <p className="text-base leading-relaxed font-serif">{partnerAnswer.answer}</p>
                  </div>
                )}
              </div>
            )}
          </div>
        </CardContent>
      </Card>
      
      {!myAnswer && partnerAnswer && (
        <p className="text-center text-sm font-medium text-emerald-600 dark:text-emerald-400 mt-6 animate-[pulse_2s_ease-in-out_infinite] bg-emerald-500/10 inline-block px-4 py-2 rounded-full border border-emerald-500/20 shadow-sm mx-auto block w-max">
          ✨ {partnerName} has already answered. Answer to see it!
        </p>
      )}
    </motion.div>
  );

  return (
    <AnimatedPage>
      {/* The Tabs component was improperly nested. Removing the duplicate outer <Tabs> wrapper that was missing its closing tag */}
      <Tabs defaultValue="today" className="w-full relative">
        <div className="flex justify-center mb-10 sticky top-[72px] z-20 pointer-events-none">
          <TabsList className="bg-background/80 backdrop-blur-md p-1.5 rounded-full border border-border/40 shadow-sm pointer-events-auto h-auto relative overflow-hidden">
            <TabsTrigger
              value="today"
              className="rounded-full px-8 py-2.5 text-sm font-bold uppercase tracking-widest data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-md transition-all duration-300 z-10"
            >
              Today's Question
            </TabsTrigger>
            <TabsTrigger
              value="history"
              className="rounded-full px-8 py-2.5 text-sm font-bold uppercase tracking-widest data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-md transition-all duration-300 z-10"
            >
              <History className="w-4 h-4 mr-2 inline-block -mt-0.5" />
              Journal History
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="today" className="mt-0 focus-visible:ring-0">
          {renderTodayState()}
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
                            {(item.created_at || item.date) ? format(new Date(item.created_at || item.date), "EEEE, MMM d") : ""}
                          </span>
                          <Badge variant="outline" className={`capitalize ${getCategoryColor(item.daily_questions?.category || item.category || "")}`}>
                            {item.daily_questions?.category || item.category || ""}
                          </Badge>
                        </div>
                        <h3 className="text-xl font-serif text-foreground/90 font-medium mb-4">
                          {item.daily_questions?.question || item.question || ""}
                        </h3>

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
