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
