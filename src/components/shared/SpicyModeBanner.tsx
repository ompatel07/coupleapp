"use client";
import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useSettings } from "@/hooks/useAuth";
import { X, Flame } from "lucide-react";

export function SpicyModeBanner() {
  const { data: settings } = useSettings();
  const [dismissed, setDismissed] = useState(false);
  
  return (
    <AnimatePresence>
      {settings?.spicy_mode && !dismissed && (
        <motion.div
          initial={{ opacity: 0, y: -20, height: 0 }}
          animate={{ opacity: 1, y: 0, height: 'auto' }}
          exit={{ opacity: 0, y: -20, height: 0 }}
          className="w-full flex justify-center z-40 mb-6"
        >
          <div className="px-5 py-2 bg-gradient-to-r from-rose-500/80 to-orange-500/80 backdrop-blur-md rounded-full text-white text-xs font-bold tracking-wider shadow-lg flex items-center justify-between gap-4 border border-white/20">
            <div className="flex items-center gap-2">
              <Flame className="w-4 h-4 text-orange-200 animate-pulse" />
              <span>SPICY MODE ON</span>
            </div>
            <button 
              onClick={() => setDismissed(true)} 
              className="text-white/70 hover:text-white transition-colors bg-white/20 hover:bg-white/30 p-1 rounded-full"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
