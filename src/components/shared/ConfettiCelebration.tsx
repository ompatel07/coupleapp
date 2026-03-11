"use client";

import { useEffect, useState } from "react";
import confetti from "canvas-confetti";

interface ConfettiProps {
  trigger: boolean;
  colors?: string[];
  onComplete?: () => void;
}

export function ConfettiCelebration({ trigger, colors = ["#E8628A", "#7C3AED", "#fbbf24"], onComplete }: ConfettiProps) {
  useEffect(() => {
    if (trigger) {
      const duration = 2500;
      const end = Date.now() + duration;

      const frame = () => {
        confetti({
          particleCount: 5,
          angle: 60,
          spread: 55,
          origin: { x: 0 },
          colors: colors,
          zIndex: 1000,
        });
        confetti({
          particleCount: 5,
          angle: 120,
          spread: 55,
          origin: { x: 1 },
          colors: colors,
          zIndex: 1000,
        });

        if (Date.now() < end) {
          requestAnimationFrame(frame);
        } else if (onComplete) {
          onComplete();
        }
      };
      frame();
    }
  }, [trigger, colors, onComplete]);

  return null;
}
