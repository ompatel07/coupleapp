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
      you: myEntry?.moodValue || undefined,
      partner: pEntry?.moodValue || undefined,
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
      if (dateKey) myMoodByDate.set(dateKey, m.moodValue || 0)
    })
  }

  if (moodHistoryQuery.data?.partnerHistory) {
    moodHistoryQuery.data.partnerHistory.forEach((m: any) => {
      const dateKey = (m.loggedAt || m.date || '').split('T')[0]
      if (dateKey) partnerMoodByDate.set(dateKey, m.moodValue || 0)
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
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.95 }}
                      onClick={() => setSelectedEmoji(item.score)}
                      className={`flex flex-col items-center justify-center p-3 rounded-3xl w-16 h-20 md:w-24 md:h-28 transition-all duration-300 ${isSelected ? "bg-background shadow-xl ring-2 ring-primary scale-110 -translate-y-2" : "hover:bg-background/80 grayscale-[0.6] hover:grayscale-0 opacity-60 hover:opacity-100 hover:-translate-y-1"
                        }`}
                    >
                      <span className={`text-4xl md:text-5xl transition-all duration-300 ${isSelected ? 'drop-shadow-lg scale-110' : 'drop-shadow-sm'}`}>{item.emoji}</span>
                      <span className={`text-[10px] md:text-xs font-bold uppercase tracking-widest mt-3 ${isSelected ? "text-primary" : "text-muted-foreground"}`}>{item.label}</span>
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
                <div className="text-6xl mb-4 drop-shadow-md">{EMOJI_MAP.find(e => e.score === loggedToday.moodValue)?.emoji || "😊"}</div>
                <p className="font-serif text-2xl font-medium mb-1">{EMOJI_MAP.find(e => e.score === loggedToday.moodValue)?.label || "Great"}</p>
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
                    <div className="text-4xl mb-2 drop-shadow-sm">{EMOJI_MAP.find(e => e.score === partnerLoggedToday.moodValue)?.emoji}</div>
                    <p className="font-semibold text-accent-foreground mb-1">
                      {EMOJI_MAP.find(e => e.score === partnerLoggedToday.moodValue)?.label || "Okay"}
                    </p>
                    {partnerLoggedToday.note && (
                      <p className="text-sm italic text-muted-foreground mt-2 text-center max-w-[250px]">"{partnerLoggedToday.note}"</p>
                    )}
                    <div className="mt-4 text-sm font-medium bg-background px-4 py-1.5 rounded-full shadow-sm border border-border/50">
                      {(partnerLoggedToday.moodValue || 3) <= 2
                        ? <span className="text-rose-500">Reach out to {partnerName} today 💌</span>
                        : (partnerLoggedToday.moodValue || 3) >= 4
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
      <div className="flex justify-center group">
        <div className="inline-flex items-center gap-3 bg-gradient-to-r from-orange-500/10 to-rose-500/10 border border-orange-500/20 px-6 py-3 rounded-full shadow-sm text-sm group-hover:scale-105 transition-transform duration-300 cursor-default cursor-pointer">
          <div className="relative">
            <Flame className="w-6 h-6 text-orange-500 fill-orange-500 animate-pulse relative z-10" />
            <div className="absolute inset-0 bg-orange-500 blur-md opacity-40 animate-pulse" />
          </div>
          <div className="flex flex-col">
            <span className="font-bold text-orange-700 dark:text-orange-400 font-mono tracking-tight leading-none text-base">
              {calculateMoodStreak(history)} DAY STREAK
            </span>
            <span className="text-[9px] uppercase tracking-widest text-orange-600/80 dark:text-orange-300/80 font-bold mt-0.5">
              Keep logging
            </span>
          </div>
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
