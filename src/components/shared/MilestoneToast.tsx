"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ConfettiCelebration } from "./ConfettiCelebration";
import { Trophy, Star, Sparkles } from "lucide-react";

// In a real app, this would listen to an event bus or context to trigger
// For this frontend implementation, we export a singleton helper to trigger it.

interface MilestoneEvent {
  title: string;
  description: string;
  icon: "trophy" | "star" | "sparkles";
}

let milestoneTrigger: ((event: MilestoneEvent) => void) | null = null;

export const triggerMilestone = (event: MilestoneEvent) => {
  if (milestoneTrigger) milestoneTrigger(event);
};

export function MilestoneToastListener() {
  const [showConfetti, setShowConfetti] = useState(false);

  useEffect(() => {
    milestoneTrigger = (event: MilestoneEvent) => {
      setShowConfetti(true);
      
      const IconMap = {
        trophy: <Trophy className="w-5 h-5 text-amber-500" />,
        star: <Star className="w-5 h-5 text-yellow-500" />,
        sparkles: <Sparkles className="w-5 h-5 text-purple-500" />
      };

      toast(event.title, {
        description: event.description,
        icon: IconMap[event.icon],
        duration: 5000,
        className: "border-primary/20 bg-card/80 backdrop-blur-md shadow-xl rounded-2xl",
      });
    };

    return () => { milestoneTrigger = null };
  }, []);

  return <ConfettiCelebration trigger={showConfetti} onComplete={() => setShowConfetti(false)} />;
}
