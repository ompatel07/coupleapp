"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useAuthStore } from "@/store/auth.store";
import { useLoveNotes } from "@/hooks/useLoveNotes";
import { AnimatedPage } from "@/components/shared/AnimatedPage";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Trash2, Heart, Clock, Gift, Sparkles, Check, X } from "lucide-react";
import confetti from "canvas-confetti";

const TypewriterText = ({ text, delay = 0 }: { text: string, delay?: number }) => {
  const [displayedText, setDisplayedText] = useState("");

  useEffect(() => {
    let timeout: NodeJS.Timeout;
    let interval: NodeJS.Timeout;

    timeout = setTimeout(() => {
      let index = 0;
      interval = setInterval(() => {
        setDisplayedText(text.substring(0, index + 1));
        index++;
        if (index >= text.length) clearInterval(interval);
      }, 40); // typing speed
    }, delay);

    return () => {
      clearTimeout(timeout);
      clearInterval(interval);
    };
  }, [text, delay]);

  return <span className="whitespace-pre-wrap">{displayedText}</span>;
};

export default function LoveNotesPage() {
  const { user, partner } = useAuthStore();
  const { notesQuery: { data, isLoading, isError, refetch }, sendNoteMutation, deleteNoteMutation } = useLoveNotes();

  const [activeTab, setActiveTab] = useState<'inbox' | 'sent' | 'waiting'>('inbox');
  const [content, setContent] = useState("");
  const [revealDelay, setRevealDelay] = useState<number>(0);
  const [sealedWithKiss, setSealedWithKiss] = useState(false);
  
  const [openNote, setOpenNote] = useState<any>(null);

  // Realtime countdown force-render
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const int = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(int);
  }, []);

  const handleSend = () => {
    if (!content.trim()) return;
    let actualDelay = revealDelay;
    
    // Resolve random delays
    if (revealDelay === 2) { // Tonight: 2-8 hours
      actualDelay = 2 + Math.random() * 6;
    } else if (revealDelay === 12) { // Tomorrow: 12-20 hours
      actualDelay = 12 + Math.random() * 8;
    } else if (revealDelay === 24) { // Surprise me: 1-48 hours
      actualDelay = 1 + Math.random() * 47;
    }

    const finalContent = sealedWithKiss ? `${content}\n\n[[KISS]]` : content;

    sendNoteMutation.mutate({ content: finalContent, revealDelayHours: actualDelay }, {
      onSuccess: () => {
        setContent("");
        setSealedWithKiss(false);
        setActiveTab("sent");
        confetti({
          particleCount: 50,
          spread: 60,
          origin: { y: 0.8 },
          colors: ['#f43f5e', '#fbbf24']
        });
      }
    });
  };

  const throwHearts = () => {
    const defaults = { spread: 360, ticks: 100, gravity: 0, decay: 0.94, startVelocity: 20, colors: ['#ff0000', '#ff69b4', '#ff1493', '#ffc0cb'] };
    confetti({ ...defaults, particleCount: 50, scalar: 1.2, shapes: ['circle'] });
    confetti({ ...defaults, particleCount: 20, scalar: 2, shapes: ['circle'] });
  };

  const getFormatDelay = (delayValue: number) => {
    if (delayValue === 0) return "Arrives instantly";
    if (delayValue === 2) return "Arrives tonight";
    if (delayValue === 12) return "Arrives tomorrow morning";
    return "Arrives when they least expect it ✨";
  };

  const getEnvelopeColor = (delayValue: number) => {
    if (delayValue === 0) return "from-rose-400 to-rose-600 shadow-rose-500/30";
    if (delayValue === 2) return "from-indigo-400 to-indigo-600 shadow-indigo-500/30";
    if (delayValue === 12) return "from-orange-400 to-orange-600 shadow-orange-500/30";
    return "from-fuchsia-400 to-fuchsia-600 shadow-fuchsia-500/30";
  };

  const calculateTimeLeft = (revealAtStr: string) => {
    const diff = new Date(revealAtStr).getTime() - now;
    if (diff <= 0) return "Revealing...";
    
    const h = Math.floor(diff / (1000 * 60 * 60));
    const m = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    const s = Math.floor((diff % (1000 * 60)) / 1000);
    
    if (h > 0) return `${h}h ${m}m remaining`;
    if (m > 0) return `${m}m ${s}s remaining`;
    return `${s}s remaining`;
  };

  if (isLoading) return <PageSkeleton />;

  if (isError) return (
    <div className="flex flex-col items-center justify-center py-20 text-center">
      <p className="text-4xl mb-4">😕</p>
      <h3 className="font-serif font-bold text-lg mb-2">Something went wrong</h3>
      <p className="text-muted-foreground text-sm mb-6">We couldn't load your notes. Please try again.</p>
      <Button onClick={() => refetch()} variant="outline" className="rounded-full">Try again</Button>
    </div>
  );

  return (
    <AnimatedPage className="pb-24 max-w-2xl mx-auto space-y-6 pt-4 min-h-[100dvh]">
      {/* HEADER DIV */}
      <div className="text-center space-y-2 mb-8">
        <h1 className="text-5xl font-serif font-black tracking-tight flex items-center justify-center gap-3 drop-shadow-sm">
          Love Notes <span className="text-rose-500 drop-shadow-md"><Heart className="w-10 h-10 fill-rose-500" /></span>
        </h1>
        <p className="text-muted-foreground font-medium text-lg">Send little surprises to their inbox 💌</p>
      </div>

      {/* COMPOSE SECTION */}
      <Card className="border-border/40 bg-card/80 backdrop-blur-md shadow-2xl relative rounded-[2rem] overflow-hidden">
        {/* Lined Paper Background Effect */}
        <div className="absolute inset-0 bg-[#fffdf8] dark:bg-zinc-900 pointer-events-none z-0" />
        <div className="absolute inset-x-0 inset-y-8 bg-[repeating-linear-gradient(transparent,transparent_31px,rgba(244,63,94,0.15)_31px,rgba(244,63,94,0.15)_32px)] pointer-events-none z-0" />
        <div className="absolute top-0 bottom-0 left-12 w-0.5 bg-rose-500/20 pointer-events-none z-0" />
        
        <CardContent className="p-0 font-serif relative z-10">
          <div className="p-6 md:p-8 pl-16 md:pl-20">
            <textarea 
               placeholder={`Write something from the heart to ${partner?.name || 'them'}...`}
               className="w-full min-h-[180px] bg-transparent resize-none focus:outline-none text-xl leading-[32px] placeholder:text-zinc-400 dark:placeholder:text-zinc-600 text-zinc-800 dark:text-zinc-200"
               maxLength={1000}
               value={content}
               onChange={(e) => setContent(e.target.value)}
            />
          </div>

          <div className="bg-card/90 dark:bg-card/90 backdrop-blur-md border-t border-border/50 p-6 space-y-6">
            <div className="flex flex-col md:flex-row gap-6 justify-between items-start md:items-center">
              
              <div className="space-y-4 flex-1 w-full">
                <div className="flex justify-between items-center">
                  <label className="text-xs font-black tracking-widest uppercase text-muted-foreground opacity-80">Arrival Time</label>
                  <span className={`text-xs font-mono font-bold ${content.length > 800 ? 'text-rose-500' : 'text-muted-foreground'} opacity-60`}>{content.length} / 1000</span>
                </div>
                
                <div className="grid grid-cols-2 gap-3 font-sans w-full">
                  {[
                    { val: 0, label: '⚡ Right now' },
                    { val: 2, label: '🌙 Tonight' },
                    { val: 12, label: '☀️ Tomorrow A.M.' },
                    { val: 24, label: '✨ Surprise me' }
                  ].map(opt => (
                    <button 
                      key={opt.val}
                      onClick={() => setRevealDelay(opt.val)} 
                      className={`p-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all border-2 ${revealDelay === opt.val ? 'bg-foreground text-background border-foreground shadow-md transform scale-105 ring-4 ring-primary/20' : 'bg-background/80 border-border/50 text-muted-foreground hover:bg-muted/80 hover:border-border/80'}`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center justify-between w-full">
                  <p className="text-xs font-bold text-muted-foreground flex items-center gap-1.5 font-sans bg-muted/50 px-3 py-1.5 rounded-full">
                    <Clock className="w-3.5 h-3.5" /> {getFormatDelay(revealDelay)}
                  </p>
                  
                  <button 
                    onClick={() => setSealedWithKiss(!sealedWithKiss)}
                    className={`text-xs font-bold px-3 py-1.5 rounded-full transition-all flex items-center gap-1.5 ${sealedWithKiss ? 'bg-rose-100 text-rose-600 dark:bg-rose-900/40 dark:text-rose-400 ring-2 ring-rose-200 dark:ring-rose-800' : 'bg-muted/50 text-muted-foreground hover:bg-muted'}`}
                  >
                    💋 Seal with a kiss
                  </button>
                </div>
              </div>

              {/* Envelope Preview UI */}
              <div className="flex flex-col items-center justify-center shrink-0 space-y-3 w-full md:w-auto md:border-l md:border-border/50 md:pl-6">
                <label className="text-[10px] font-black tracking-widest uppercase text-muted-foreground opacity-60 text-center w-full">Preview</label>
                <motion.div 
                  className={`relative w-28 h-20 rounded-lg shadow-xl bg-gradient-to-br ${getEnvelopeColor(revealDelay)} transition-colors duration-500 overflow-hidden flex flex-col items-center justify-center border border-white/20`}
                  animate={{ y: [0, -5, 0] }}
                  transition={{ repeat: Infinity, duration: 4, ease: "easeInOut" }}
                >
                  <div className="absolute top-0 left-0 right-0 border-t-[40px] border-l-[56px] border-r-[56px] border-t-white/20 border-l-transparent border-r-transparent pointer-events-none" />
                  <Heart className="w-6 h-6 fill-white opacity-90 drop-shadow-md z-10" />
                  <AnimatePresence>
                    {sealedWithKiss && (
                      <motion.div 
                        initial={{ scale: 0, rotate: -20, opacity: 0 }} 
                        animate={{ scale: 1, rotate: 12, opacity: 1 }} 
                        exit={{ scale: 0, opacity: 0 }}
                        className="absolute bottom-2 right-2 text-2xl drop-shadow-md z-20"
                      >
                        💋
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>
              </div>

            </div>

            <Button 
              className="w-full h-14 rounded-2xl font-sans text-lg font-black tracking-wide uppercase shadow-lg shadow-rose-500/20 bg-rose-500 hover:bg-rose-600 hover:scale-[1.02] transition-all text-white border-none mt-4" 
              disabled={!content.trim() || sendNoteMutation.isPending}
              onClick={handleSend}
            >
              {sendNoteMutation.isPending ? "Sealing..." : "Send to Inbox 💌"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* TABS */}
      <div className="flex bg-muted/50 p-1.5 rounded-full w-full shadow-inner ring-1 ring-border/50 mt-8 font-sans">
         <button onClick={() => setActiveTab('inbox')} className={`flex-1 py-2 rounded-full text-sm font-bold tracking-wide uppercase transition-all duration-300 ${activeTab === 'inbox' ? 'bg-background shadow-md text-foreground scale-[1.02]' : 'text-muted-foreground hover:text-foreground hover:bg-background/50'}`}>Inbox {data?.received?.length ? `(${data.received.length})` : ''}</button>
         <button onClick={() => setActiveTab('waiting')} className={`flex-1 py-2 rounded-full text-sm font-bold tracking-wide uppercase transition-all duration-300 ${activeTab === 'waiting' ? 'bg-background shadow-md text-foreground scale-[1.02]' : 'text-muted-foreground hover:text-foreground hover:bg-background/50'}`}>Waiting {data?.pending?.length ? `(${data.pending.length})` : ''}</button>
         <button onClick={() => setActiveTab('sent')} className={`flex-1 py-2 rounded-full text-sm font-bold tracking-wide uppercase transition-all duration-300 ${activeTab === 'sent' ? 'bg-background shadow-md text-foreground scale-[1.02]' : 'text-muted-foreground hover:text-foreground hover:bg-background/50'}`}>Sent {data?.sent?.length ? `(${data.sent.length})` : ''}</button>
      </div>

      {/* CONTENT FOR TABS */}
      <div className="min-h-[400px]">
        {isLoading ? (
          <div className="space-y-4 pt-4">
             {[1,2,3].map(i => <div key={i} className="h-32 bg-muted/40 animate-pulse rounded-3xl" />)}
          </div>
        ) : (
          <AnimatePresence mode="popLayout">
            
            {/* INBOX TAB */}
            {activeTab === 'inbox' && (
              <motion.div key="inbox" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="space-y-5 pt-4">
                 {data?.received?.length === 0 ? (
                   <div className="text-center py-20 px-4 bg-muted/20 rounded-[3rem] border border-dashed border-border/40">
                      <span className="text-7xl mb-6 block opacity-40 grayscale">💌</span>
                      <h3 className="font-serif text-2xl font-bold mb-2">Inbox is empty</h3>
                      <p className="text-muted-foreground font-medium">Your partner hasn't sent a note yet.</p>
                   </div>
                 ) : (
                   data?.received?.map((note: any) => {
                     const isKissed = note.content.includes("[[KISS]]");
                     const cleanContent = note.content.replace("[[KISS]]", "").trim();
                     return (
                       <motion.div key={note.id} initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ type: "spring", stiffness: 100 }}>
                         <Card 
                           className="border-border/40 bg-card hover:bg-card/80 backdrop-blur-sm group relative overflow-hidden shadow-sm hover:shadow-xl transition-all cursor-pointer rounded-3xl"
                           onClick={() => setOpenNote({ ...note, cleanContent, isKissed })}
                         >
                           <div className="absolute top-0 left-0 w-2 h-full bg-gradient-to-b from-rose-400 to-orange-400"></div>
                           <CardContent className="p-6 pl-8 flex items-center justify-between">
                             <div className="space-y-2">
                               <div className="flex items-center gap-3">
                                  <span className="text-xs font-black tracking-widest uppercase text-rose-500 bg-rose-500/10 px-3 py-1 rounded-full">New Note</span>
                                  <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">{new Date(note.reveal_at).toLocaleDateString()}</span>
                               </div>
                               <h4 className="font-serif text-xl font-medium text-foreground">Message from {partner?.name}</h4>
                             </div>
                             <Button variant="outline" className="rounded-full shadow-sm font-bold uppercase tracking-widest text-xs h-10 px-6">
                               Open ✨
                             </Button>
                           </CardContent>
                         </Card>
                       </motion.div>
                     );
                   })
                 )}
              </motion.div>
            )}

            {/* WAITING TAB */}
            {activeTab === 'waiting' && (
              <motion.div key="waiting" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-4">
                 {data?.pending?.length === 0 ? (
                   <div className="col-span-1 sm:col-span-2 text-center py-20 px-4 bg-muted/20 rounded-[3rem] border border-dashed border-border/40">
                      <span className="text-7xl mb-6 block opacity-40 grayscale">✨</span>
                      <h3 className="font-serif text-2xl font-bold mb-2">No notes in transit</h3>
                      <p className="text-muted-foreground font-medium">Send one to surprise them later!</p>
                   </div>
                 ) : (
                   data?.pending?.map((note: any) => {
                     const diff = new Date(note.reveal_at).getTime() - now;
                     const isSoon = diff > 0 && diff < 3600000; // less than 1 hr

                     return (
                       <motion.div key={note.id} layout initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="group">
                         <Card className={`border-border/40 bg-card/60 backdrop-blur-sm rounded-3xl overflow-hidden shadow-sm hover:shadow-lg transition-all ${isSoon ? 'shadow-[0_0_20px_rgba(244,63,94,0.15)] ring-1 ring-rose-500/20' : ''}`}>
                           <CardContent className="p-8 flex flex-col items-center text-center space-y-6">
                             <motion.div 
                                animate={{ y: [-3, 3, -3] }} 
                                transition={{ repeat: Infinity, duration: 4, ease: "easeInOut" }}
                                className="relative"
                             >
                               {/* CSS Folded Envelope graphic */}
                               <div className="w-24 h-16 bg-muted border border-border/50 rounded-md relative shadow-md overflow-hidden flex items-center justify-center">
                                  <div className="absolute top-0 left-0 right-0 border-t-[40px] border-l-[48px] border-r-[48px] border-t-background border-l-transparent border-r-transparent drop-shadow-sm pointer-events-none z-10" />
                                  <div className="absolute bottom-0 left-0 right-0 border-b-[40px] border-l-[48px] border-r-[48px] border-b-muted/80 border-l-transparent border-r-transparent z-0" />
                                  <Heart className={`w-6 h-6 z-20 ${isSoon ? 'text-rose-500 fill-rose-500 animate-pulse' : 'text-muted-foreground/50 fill-muted-foreground/20'}`} />
                               </div>
                               {isSoon && <div className="absolute -inset-4 bg-rose-500/20 animate-ping rounded-full blur-xl -z-10" />}
                             </motion.div>

                             <div className="space-y-2 w-full">
                               <h3 className="font-serif text-lg font-bold text-foreground">A secret is waiting ✨</h3>
                               <div className={`text-xs font-mono font-bold uppercase tracking-widest px-4 py-2 rounded-xl flex items-center justify-center gap-2 ${isSoon ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20' : 'bg-muted text-muted-foreground'}`}>
                                 <Clock className="w-4 h-4" /> {calculateTimeLeft(note.reveal_at)}
                               </div>
                             </div>
                           </CardContent>
                         </Card>
                       </motion.div>
                     );
                   })
                 )}
              </motion.div>
            )}

            {/* SENT TAB */}
            {activeTab === 'sent' && (
              <motion.div key="sent" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }} className="space-y-4 pt-4">
                 {data?.sent?.length === 0 ? (
                   <div className="text-center py-20 px-4 bg-muted/20 rounded-[3rem] border border-dashed border-border/40">
                      <span className="text-7xl mb-6 block opacity-40 grayscale">💌</span>
                      <h3 className="font-serif text-2xl font-bold mb-2">No sent notes</h3>
                      <p className="text-muted-foreground font-medium">Write something beautiful from the heart.</p>
                   </div>
                 ) : (
                   data?.sent?.map((note: any) => {
                     const isDelivered = new Date(note.reveal_at).getTime() <= now;
                     const cleanContent = note.content.replace("[[KISS]]", "").trim();

                     return (
                       <motion.div key={note.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
                         <Card className="border-border/30 bg-muted/30 hover:bg-muted/50 transition-colors backdrop-blur-sm group relative overflow-hidden rounded-3xl">
                           <CardContent className="p-6">
                             <div className="flex justify-between items-start mb-4">
                               <div className="flex items-center gap-2">
                                  {isDelivered ? (
                                    <span className="text-[10px] font-black tracking-widest uppercase bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 px-3 py-1 rounded-md flex items-center gap-1.5 shadow-sm">
                                      <Check className="w-3.5 h-3.5" /> Delivered successfully
                                    </span>
                                  ) : (
                                    <span className="text-[10px] font-black tracking-widest uppercase bg-amber-500/15 text-amber-600 dark:text-amber-400 px-3 py-1 rounded-md flex items-center gap-1.5 shadow-sm">
                                      <Gift className="w-3.5 h-3.5" /> Opens {new Date(note.reveal_at).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                                    </span>
                                  )}
                               </div>
                               <Button variant="ghost" size="icon" onClick={() => deleteNoteMutation.mutate(note.id)} className="w-8 h-8 opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-full transition-all bg-background/50"><Trash2 className="w-4 h-4" /></Button>
                             </div>
                             <p className="font-serif italic text-base text-foreground/70 whitespace-pre-wrap line-clamp-2 md:line-clamp-3 pl-2 border-l-2 border-primary/20">{cleanContent}</p>
                           </CardContent>
                         </Card>
                       </motion.div>
                     );
                   })
                 )}
              </motion.div>
            )}

          </AnimatePresence>
        )}
      </div>

      {/* READ NOTE MODAL (PARCHMENT UI) */}
      <AnimatePresence>
        {openNote && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-md"
          >
            <motion.div
              initial={{ scale: 0.9, y: 20, rotate: -2 }}
              animate={{ scale: 1, y: 0, rotate: 0 }}
              exit={{ scale: 0.9, y: 20, rotate: 2 }}
              transition={{ type: "spring", stiffness: 100, damping: 20 }}
              className="w-full max-w-lg relative"
            >
              {/* Parchment styling */}
              <div className="bg-[#fffdf8] dark:bg-zinc-900 border border-[#e8dfc7] dark:border-zinc-800 shadow-[0_20px_50px_rgba(0,0,0,0.1)] rounded-md overflow-hidden relative">
                <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/cream-paper.png')] opacity-20 pointer-events-none mix-blend-multiply dark:mix-blend-overlay" />
                <div className="px-8 md:px-12 py-16 font-serif relative z-10 text-zinc-900 dark:text-zinc-100 min-h-[300px]">
                  
                  <div className="text-sm font-bold tracking-widest uppercase mb-8 opacity-60 flex justify-between items-center">
                    <span>From: {partner?.name}</span>
                    <span>{new Date(openNote.reveal_at).toLocaleDateString()}</span>
                  </div>

                  <div className="text-xl md:text-2xl leading-relaxed whitespace-pre-wrap font-medium">
                     <TypewriterText text={openNote.cleanContent} delay={300} />
                  </div>

                  {openNote.isKissed && (
                    <motion.div 
                      initial={{ scale: 0, opacity: 0, rotate: -15 }}
                      animate={{ scale: 1, opacity: 1, rotate: -15 }}
                      transition={{ delay: 2, type: "spring" }}
                      className="absolute bottom-12 right-12 text-5xl opacity-80"
                    >
                      💋
                    </motion.div>
                  )}
                </div>

                <div className="bg-muted/10 border-t border-border/20 p-4 flex justify-between items-center relative z-20">
                  <Button variant="ghost" className="text-muted-foreground font-bold uppercase tracking-widest text-xs rounded-full hover:bg-muted/50" onClick={() => setOpenNote(null)}>
                    Close
                  </Button>
                  <Button 
                     className="bg-rose-500 hover:bg-rose-600 text-white font-bold uppercase tracking-widest text-xs rounded-full shadow-md"
                     onClick={() => {
                        throwHearts();
                     }}
                  >
                    Keep Forever 💕
                  </Button>
                </div>
              </div>

              <button 
                className="absolute -top-12 right-0 w-10 h-10 bg-background/50 rounded-full flex items-center justify-center text-muted-foreground hover:bg-background hover:text-foreground transition-all"
                onClick={() => setOpenNote(null)}
              >
                <X className="w-5 h-5" />
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

    </AnimatedPage>
  );
}
