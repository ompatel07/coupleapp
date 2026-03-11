"use client";

import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useAuthStore } from "@/store/auth.store";
import { useBucketList } from "@/hooks/useBucketList";
import { AnimatedPage } from "@/components/shared/AnimatedPage";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Check, Plus, Trash2, ChevronDown } from "lucide-react";
import confetti from "canvas-confetti";

const EMOJI_OPTIONS = ["🌍", "🏔️", "🎭", "🍜", "💃", "🏄", "🎪", "🌅", "🚀", "💎", "🎸", "🏡"];
const CATEGORY_OPTIONS = ["adventure", "travel", "food", "growth", "intimacy", "fun"];

const AnimatedNumber = ({ value }: { value: number }) => {
  const [current, setCurrent] = useState(0);
  useEffect(() => {
    const duration = 1500;
    let startTimestamp: number | null = null;
    const step = (timestamp: number) => {
      if (!startTimestamp) startTimestamp = timestamp;
      const progress = Math.min((timestamp - startTimestamp) / duration, 1);
      // easeOutExpo
      const easeProgress = progress === 1 ? 1 : 1 - Math.pow(2, -10 * progress);
      setCurrent(Math.floor(easeProgress * value));
      if (progress < 1) {
        window.requestAnimationFrame(step);
      }
    };
    window.requestAnimationFrame(step);
  }, [value]);
  return <span>{current}</span>;
}

export default function BucketListPage() {
  const { user, partner } = useAuthStore();
  const partnerName = partner?.name || 'Partner';
  const { 
    itemsQuery: { data: items = [], isLoading }, 
    addItemMutation, 
    approveItemMutation, 
    deleteItemMutation 
  } = useBucketList();

  const [filter, setFilter] = useState<'all' | 'pending' | 'completed'>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | string>('all');
  
  const [isAdding, setIsAdding] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newEmoji, setNewEmoji] = useState("🌍");
  const [newCategory, setNewCategory] = useState("adventure");

  const [showCompleted, setShowCompleted] = useState(false);

  const topRef = useRef<HTMLDivElement>(null);

  const total = items.length;
  const completed = items.filter((i: any) => i.is_completed).length;
  const pending = total - completed;

  useEffect(() => {
    if (completed > 3) setShowCompleted(false);
    else setShowCompleted(true);
  }, [completed]);

  const handleAdd = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!newTitle.trim()) return;
    await addItemMutation.mutateAsync({ title: newTitle, category: newCategory, emoji: newEmoji });
    setNewTitle("");
    setIsAdding(false);
    if (topRef.current) {
      topRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleAdd();
    }
  };

  const handleApprove = (id: string) => {
    approveItemMutation.mutate(id);
    confetti({
      particleCount: 200,
      spread: 90,
      origin: { y: 0.6 },
      colors: ['#10b981', '#3b82f6', '#f59e0b', '#ec4899']
    });
  };

  // Sort: pending first, then completed. Then by created_at desc
  const sortedItems = [...items].sort((a: any, b: any) => {
    if (a.is_completed === b.is_completed) {
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    }
    return a.is_completed ? 1 : -1;
  });

  const displayPendingItems = sortedItems.filter(i => !i.is_completed).filter((item: any) => {
    if (filter === 'completed') return false;
    if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
    return true;
  });

  const displayCompletedItems = sortedItems.filter(i => i.is_completed).filter((item: any) => {
    if (filter === 'pending') return false;
    if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
    return true;
  });

  return (
    <AnimatedPage className="pb-24 max-w-2xl mx-auto space-y-8 pt-4">
      <div ref={topRef} />
      
      {/* HEADER DIV */}
      <div className="text-center space-y-2">
        <h1 className="text-5xl font-serif font-black tracking-tight drop-shadow-sm">Our Bucket List</h1>
        <p className="text-muted-foreground font-medium text-lg">Dreams we're building together ✨</p>
      </div>

      {/* STATS BAR */}
      <div className="grid grid-cols-3 gap-3 md:gap-6">
        <Card className="border-border/40 shadow-sm bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-blue-950/20 dark:to-indigo-950/20 rounded-3xl overflow-hidden hover:-translate-y-1 transition-transform">
          <CardContent className="p-4 flex flex-col items-center justify-center text-center space-y-1 h-full">
            <span className="text-2xl mb-1 drop-shadow-sm">🌍</span>
             <span className="text-2xl md:text-3xl font-black text-indigo-700 dark:text-indigo-400">
               <AnimatedNumber value={total} />
             </span>
             <span className="text-[10px] font-bold uppercase tracking-widest text-indigo-600/70 dark:text-indigo-400/70">Total Dreams</span>
          </CardContent>
        </Card>
        
        <Card className="border-border/40 shadow-sm bg-gradient-to-br from-emerald-50 to-teal-50 dark:from-emerald-950/20 dark:to-teal-950/20 rounded-3xl overflow-hidden hover:-translate-y-1 transition-transform">
          <CardContent className="p-4 flex flex-col items-center justify-center text-center space-y-1 h-full">
            <span className="text-2xl mb-1 drop-shadow-sm">✅</span>
             <span className="text-2xl md:text-3xl font-black text-emerald-700 dark:text-emerald-400">
               <AnimatedNumber value={completed} />
             </span>
             <span className="text-[10px] font-bold uppercase tracking-widest text-emerald-600/70 dark:text-emerald-400/70">Achieved</span>
          </CardContent>
        </Card>

        <Card className="border-border/40 shadow-sm bg-gradient-to-br from-orange-50 to-rose-50 dark:from-orange-950/20 dark:to-rose-950/20 rounded-3xl overflow-hidden hover:-translate-y-1 transition-transform">
          <CardContent className="p-4 flex flex-col items-center justify-center text-center space-y-1 h-full">
            <span className="text-2xl mb-1 drop-shadow-sm">🔥</span>
             <span className="text-2xl md:text-3xl font-black text-rose-700 dark:text-rose-400">
               <AnimatedNumber value={pending} />
             </span>
             <span className="text-[10px] font-bold uppercase tracking-widest text-rose-600/70 dark:text-rose-400/70">To Go</span>
          </CardContent>
        </Card>
      </div>

      {/* FILTER TABS */}
      <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide shrink-0 pt-2">
        {(['all', 'pending', 'completed'] as const).map(f => (
          <button 
             key={f}
             onClick={() => setFilter(f)}
             className={`px-5 py-2 rounded-full text-xs font-bold uppercase tracking-widest whitespace-nowrap transition-all duration-300 ${filter === f ? 'bg-primary text-primary-foreground shadow-md scale-105' : 'bg-muted/50 hover:bg-muted text-muted-foreground'}`}
          >
            {f === 'all' ? 'All Dreams' : f}
          </button>
        ))}
        <div className="w-px h-8 bg-border/50 mx-2 shrink-0 self-center" />
        <button 
           onClick={() => setCategoryFilter('all')}
           className={`px-4 py-2 rounded-full text-xs font-bold uppercase tracking-widest transition-all whitespace-nowrap ${categoryFilter === 'all' ? 'bg-foreground text-background shadow-md scale-105' : 'bg-muted/30 text-muted-foreground hover:bg-muted/60'}`}
        >
          All Categories
        </button>
        {CATEGORY_OPTIONS.map(c => (
          <button 
             key={c}
             onClick={() => setCategoryFilter(c)}
             className={`px-4 py-2 rounded-full text-xs font-bold uppercase tracking-widest transition-all whitespace-nowrap ${categoryFilter === c ? 'bg-indigo-500 text-white shadow-md scale-105 ring-2 ring-indigo-200 dark:ring-indigo-900' : 'bg-muted/30 text-muted-foreground hover:bg-muted/60'}`}
          >
            {c}
          </button>
        ))}
      </div>

      {/* ADD ITEM SECTION */}
      <AnimatePresence>
        {!isAdding ? (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}>
            <Button 
               variant="outline" 
               className="w-full h-16 border-dashed border-2 rounded-3xl hover:bg-primary/5 hover:border-primary/30 transition-all text-muted-foreground hover:text-primary font-bold text-base tracking-wide shadow-sm"
               onClick={() => setIsAdding(true)}
            >
              <Plus className="w-5 h-5 mr-2" /> Add a new dream
            </Button>
          </motion.div>
        ) : (
          <motion.div initial={{ opacity: 0, scale: 0.95, y:-10 }} animate={{ opacity: 1, scale: 1, y:0 }} exit={{ opacity: 0, scale: 0.95, y:-10 }} transition={{ type: 'spring', bounce: 0.4 }}>
            <Card className="border-border/40 bg-card/80 backdrop-blur-md shadow-2xl p-6 md:p-8 relative rounded-[2rem] ring-1 ring-primary/10">
              <Button variant="ghost" size="icon" className="absolute top-4 right-4 text-muted-foreground hover:bg-muted rounded-full" onClick={() => setIsAdding(false)}>✕</Button>
              <form onSubmit={handleAdd} className="space-y-8">
                 <div className="space-y-4">
                   <label className="text-xs font-black tracking-widest uppercase text-muted-foreground/80">What's the dream?</label>
                   <input 
                     autoFocus
                     type="text"
                     className="w-full bg-transparent border-b-2 border-primary/20 focus:border-primary focus:outline-none py-2 text-3xl font-serif placeholder:text-muted-foreground/30 transition-colors"
                     placeholder="e.g. See the Northern Lights"
                     value={newTitle}
                     onChange={(e) => setNewTitle(e.target.value)}
                     onKeyDown={handleKeyDown}
                     maxLength={100}
                   />
                 </div>

                 <div className="space-y-4">
                   <label className="text-xs font-black tracking-widest uppercase text-muted-foreground/80">Choose a Vibe</label>
                   <div className="flex flex-wrap gap-3">
                     {EMOJI_OPTIONS.map(e => (
                       <button 
                         key={e} type="button" 
                         className={`text-2xl w-12 h-12 flex items-center justify-center rounded-2xl transition-all duration-300 ${newEmoji === e ? 'bg-primary/20 scale-125 ring-2 ring-primary shadow-sm z-10' : 'hover:bg-muted/80 hover:scale-110 grayscale hover:grayscale-0 opacity-60 hover:opacity-100'}`}
                         onClick={() => setNewEmoji(e)}
                       >
                         {e}
                       </button>
                     ))}
                   </div>
                 </div>

                 <div className="space-y-4">
                   <label className="text-xs font-black tracking-widest uppercase text-muted-foreground/80">Category</label>
                   <div className="flex flex-wrap gap-2 pb-2">
                     {CATEGORY_OPTIONS.map(c => (
                       <button 
                         key={c} type="button"
                         className={`text-xs px-4 py-2 rounded-full capitalize font-bold transition-all ${newCategory === c ? 'bg-indigo-500 text-white shadow-md scale-105' : 'bg-muted/50 text-foreground/70 hover:bg-muted/80'}`}
                         onClick={() => setNewCategory(c)}
                       >
                         {c}
                       </button>
                     ))}
                   </div>
                 </div>

                 <div className="pt-2">
                   <Button type="submit" className="w-full rounded-2xl h-14 text-lg font-bold shadow-xl shadow-primary/20 hover:scale-[1.02] transition-transform" disabled={!newTitle.trim() || addItemMutation.isPending}>
                     Add to Bucket List ✨
                   </Button>
                 </div>
              </form>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      {/* PENDING LIST CONTENT */}
      {isLoading ? (
        <div className="space-y-3 pt-6">
          {[1,2,3].map(i => <div key={i} className="h-28 bg-muted/40 animate-pulse rounded-[2rem]" />)}
        </div>
      ) : displayPendingItems.length === 0 && filter !== 'completed' && !isLoading ? (
        <motion.div 
           initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
           className="py-16 text-center flex flex-col items-center justify-center space-y-4 bg-muted/20 rounded-[3rem] border border-dashed border-border/40 mt-8"
        >
           <span className="text-7xl opacity-40 block mb-2 grayscale">🗺️</span>
           <h3 className="font-serif text-2xl font-bold text-foreground/80">No pending dreams</h3>
           <p className="text-sm font-medium text-muted-foreground">Add a new goal and start planning! 💕</p>
        </motion.div>
      ) : (
        <div className="space-y-4">
          <AnimatePresence mode="popLayout">
            {displayPendingItems.map((item: any) => (
              <motion.div
                key={item.id}
                layout
                initial={{ opacity: 0, y: 20, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ scale: 0, opacity: 0, y: -20, transition: { duration: 0.3 } }}
              >
                <div className="flex items-center gap-4 p-4 bg-card/60 border border-border/40 rounded-2xl hover:shadow-sm transition-all relative group">
                  {/* Emoji */}
                  <div className="w-14 h-14 rounded-2xl bg-muted/40 flex items-center justify-center text-2xl shrink-0 select-none">
                    {item.emoji || '🌟'}
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    {/* Category + added by */}
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-primary/10 text-primary">
                        {item.category}
                      </span>
                      <span className="text-[10px] text-muted-foreground font-medium">
                        {item.added_by === user?.id ? '👤 Added by you' : `👤 Added by ${partnerName}`}
                      </span>
                    </div>

                    {/* Title */}
                    <p className="text-base font-semibold truncate">{item.title}</p>

                    {/* Dual approval dots */}
                    <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                      <div className={`flex items-center gap-1.5 text-xs font-medium ${Boolean(item.myApproved) ? 'text-emerald-600 dark:text-emerald-400' : 'text-muted-foreground/50'}`}>
                        <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${Boolean(item.myApproved) ? 'bg-emerald-500 border-emerald-500' : 'border-muted-foreground/30'}`}>
                          {Boolean(item.myApproved) && (
                            <svg className="w-2.5 h-2.5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                            </svg>
                          )}
                        </div>
                        You
                      </div>
                      <span className="text-muted-foreground/20 text-xs">•</span>
                      <div className={`flex items-center gap-1.5 text-xs font-medium ${Boolean(item.partnerApproved) ? 'text-emerald-600 dark:text-emerald-400' : 'text-muted-foreground/50'}`}>
                        <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${Boolean(item.partnerApproved) ? 'bg-emerald-500 border-emerald-500' : 'border-muted-foreground/30'}`}>
                          {Boolean(item.partnerApproved) && (
                            <svg className="w-2.5 h-2.5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                            </svg>
                          )}
                        </div>
                        {partnerName}
                      </div>
                      {Boolean(item.myApproved) && !Boolean(item.partnerApproved) && (
                        <span className="text-[10px] text-amber-600 dark:text-amber-400 font-semibold animate-pulse ml-1">
                          Waiting for {partnerName}...
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Action buttons — completely outside any Link or onClick wrapper */}
                  <div className="flex items-center gap-2 shrink-0 ml-2 opacity-100 md:opacity-0 md:translate-x-4 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-300">
                    {/* Delete button */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        deleteItemMutation.mutate(item.id);
                      }}
                      disabled={deleteItemMutation.isPending}
                      className="w-10 h-10 rounded-full flex items-center justify-center bg-muted/60 hover:bg-red-100 dark:hover:bg-red-900/30 hover:text-red-600 text-muted-foreground transition-all active:scale-90 cursor-pointer z-10 relative"
                      title="Remove dream"
                    >
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                    </button>

                    {/* Approve/tick button */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        if (!Boolean(item.myApproved)) {
                          approveItemMutation.mutate(item.id);
                        }
                      }}
                      disabled={approveItemMutation.isPending || Boolean(item.myApproved)}
                      title={Boolean(item.myApproved) ? 'You already approved ✓' : 'Mark as done'}
                      className={`w-10 h-10 rounded-full flex items-center justify-center transition-all active:scale-90 z-10 relative cursor-pointer ${
                        Boolean(item.myApproved)
                          ? 'bg-emerald-100 dark:bg-emerald-900/40 border-2 border-emerald-400 cursor-not-allowed'
                          : 'bg-emerald-500 hover:bg-emerald-600 shadow-md hover:shadow-emerald-500/30'
                      }`}
                    >
                      <svg
                        className={`w-4 h-4 ${Boolean(item.myApproved) ? 'text-emerald-600' : 'text-white'}`}
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        strokeWidth={3}
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                      </svg>
                    </button>
                  </div>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}

      {/* COMPLETED LIST CONTENT */}
      {displayCompletedItems.length > 0 && filter !== 'pending' && (
        <div className="pt-8 space-y-4">
          <div 
            className="flex items-center justify-between cursor-pointer group"
            onClick={() => setShowCompleted(!showCompleted)}
          >
            <div className="flex items-center gap-3">
              <h3 className="text-xl font-serif font-bold text-foreground/80 flex items-center gap-2">
                Completed Dreams ✨
              </h3>
              <span className="bg-emerald-100 dark:bg-emerald-900/50 text-emerald-600 text-xs font-bold px-2 py-0.5 rounded-full">{displayCompletedItems.length}</span>
            </div>
            <Button variant="ghost" size="icon" className="group-hover:bg-muted rounded-full w-8 h-8">
              <ChevronDown className={`w-5 h-5 transition-transform duration-300 ${showCompleted ? 'rotate-180' : ''}`} />
            </Button>
          </div>

          <AnimatePresence initial={false}>
            {showCompleted && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="overflow-hidden space-y-3 pt-2"
              >
                {displayCompletedItems.map((item: any) => (
                  <motion.div key={item.id} layout initial={{opacity:0}} animate={{opacity:1}}>
                    <Card className="overflow-hidden rounded-2xl border-border/30 bg-muted/20 opacity-75 hover:opacity-100 transition-opacity">
                      <CardContent className="p-4 flex items-center gap-4 relative">
                        <div className="text-3xl shrink-0 flex items-center justify-center w-12 h-12 bg-background/50 rounded-xl border border-border/50 grayscale opacity-70">
                           {item.emoji}
                        </div>

                        <div className="flex-1 min-w-0 pr-12">
                          <div className="flex items-center gap-2 mb-1">
                            <span className="text-[9px] uppercase font-bold tracking-widest px-2 py-0.5 rounded bg-muted text-muted-foreground shrink-0">{item.category}</span>
                            <span className="text-[10px] text-emerald-600 dark:text-emerald-500 font-bold truncate">
                              Achieved {new Date(item.completed_at).toLocaleDateString()}
                            </span>
                          </div>
                          <h3 className="font-serif text-base leading-snug break-words line-through text-muted-foreground">
                            {item.title}
                          </h3>
                        </div>

                        <div className="absolute right-4 top-1/2 -translate-y-1/2 flex items-center gap-2">
                           <Button 
                             variant="ghost" size="icon"
                             onClick={() => deleteItemMutation.mutate(item.id)}
                             className="w-8 h-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-full"
                           >
                             <Trash2 className="w-4 h-4" />
                           </Button>
                           <div className="w-8 h-8 rounded-full bg-emerald-500/10 text-emerald-500 flex items-center justify-center">
                             <Check className="w-4 h-4" />
                           </div>
                        </div>
                      </CardContent>
                    </Card>
                  </motion.div>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}

    </AnimatedPage>
  );
}
