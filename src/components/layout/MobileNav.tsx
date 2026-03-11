"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, MessageCircle, Smile, Trophy, BrainCircuit, ShieldAlert, Dices, ListChecks, Mail } from "lucide-react";
import { cn } from "@/lib/utils";

const navItems = [
  { name: "Home", href: "/dashboard", icon: Home },
  { name: "Q's", href: "/questions", icon: MessageCircle },
  { name: "Mood", href: "/mood", icon: Smile },
  { name: "Challenge", href: "/challenges", icon: Trophy },
  { name: "T or D", href: "/truth-or-dare", icon: Dices },
  { name: "Bucket", href: "/bucket-list", icon: ListChecks },
  { name: "Notes", href: "/love-notes", icon: Mail },
  { name: "Solve", href: "/conflict", icon: ShieldAlert },
  { name: "AI", href: "/ai", icon: BrainCircuit },
];

export function MobileNav() {
  const pathname = usePathname();

  return (
    <div className="md:hidden fixed bottom-0 left-0 right-0 h-16 bg-background/80 backdrop-blur-xl border-t border-border/30 flex items-center gap-4 overflow-x-auto overflow-y-hidden z-50 px-4 pb-safe scrollbar-hide shrink-0">
      {navItems.map((item) => {
        const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);

        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "flex flex-col items-center justify-center w-[54px] shrink-0 h-full space-y-1 relative",
              isActive ? "text-primary font-bold" : "text-muted-foreground hover:text-foreground"
            )}
          >
            <div className={cn(
              "flex items-center justify-center rounded-2xl transition-all duration-300",
              isActive ? "bg-primary/15 text-primary w-14 h-8" : "w-10 h-8"
            )}>
              <item.icon className={cn("transition-transform", isActive ? "h-5 w-5 scale-110" : "h-5 w-5")} strokeWidth={isActive ? 2.5 : 2} />
            </div>
            {isActive ? null : <span className="text-[10px] font-medium transition-all">{item.name}</span>}
          </Link>
        );
      })}
    </div>
  );
}
