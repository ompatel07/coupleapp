"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, MessageCircle, Smile, Trophy, BrainCircuit, User as UserIcon, LogOut, Heart, ShieldAlert, Dices, ListChecks, Mail } from "lucide-react";
import { useAuthStore } from "@/store/auth.store";
import { cn, calculateMoodStreak } from "@/lib/utils";
import { differenceInDays } from "date-fns";
import { useMood } from "@/hooks/useMood";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";

const navItems = [
  { name: "Dashboard", href: "/dashboard", icon: Home },
  { name: "Questions", href: "/questions", icon: MessageCircle },
  { name: "Mood", href: "/mood", icon: Smile },
  { name: "Challenges", href: "/challenges", icon: Trophy },
  { name: "Truth or Dare", href: "/truth-or-dare", icon: Dices },
  { name: "Bucket List", href: "/bucket-list", icon: ListChecks },
  { name: "Love Notes", href: "/love-notes", icon: Mail },
  { name: "Conflict Solver", href: "/conflict", icon: ShieldAlert },
  { name: "AI Guidance", href: "/ai", icon: BrainCircuit },
];

export function Sidebar() {
  const pathname = usePathname();
  const { user, logout } = useAuthStore();
  const { moodHistoryQuery } = useMood();
  const streak = calculateMoodStreak(moodHistoryQuery.data?.history || []);
  const partnerName = user?.partner?.name ?? "Waiting for partner";
  const partnerAvatar = user?.partner?.avatar;
  const pairedDate = user?.relationshipStartDate ? new Date(user.relationshipStartDate) : null;
  const daysTogether = pairedDate ? differenceInDays(new Date(), pairedDate) : 0;

  return (
    <aside className="hidden md:flex flex-col w-64 h-screen fixed left-0 top-0 border-r border-border/30 bg-gradient-to-b from-rose-50/40 to-transparent dark:from-rose-950/20 backdrop-blur-xl z-30">
      <div className="p-6 pb-2">
        <Link href="/dashboard" className="flex items-center gap-2 group">
          <div className="h-8 w-8 bg-primary rounded-xl flex items-center justify-center shadow-md shadow-primary/20 group-hover:scale-105 transition-transform">
            <Heart className="h-4 w-4 text-white animate-[pulse_3s_ease-in-out_infinite]" />
          </div>
          <span className="text-xl font-serif font-bold text-foreground tracking-wide">Couple</span>
        </Link>
      </div>

      <div className="px-6 py-4 flex items-center gap-3 mb-4">
        {user?.partner ? (
          <>
            <div className="relative">
              <Avatar className="h-10 w-10 border-2 border-background shadow-sm">
                <AvatarImage src={partnerAvatar} />
                <AvatarFallback className="bg-primary/10 text-primary font-medium">{partnerName[0]}</AvatarFallback>
              </Avatar>
              <div
                className="absolute -bottom-1 -right-1 h-4 w-4 bg-green-500 rounded-full border-2 border-background"
                title="Partner active"
              />
            </div>
            <div className="flex flex-col">
              <span className="text-sm font-medium leading-none mb-1">Paired with</span>
              <span className="text-xs text-muted-foreground font-medium">{partnerName}</span>
              {pairedDate && (
                <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold mt-0.5">
                  {daysTogether} {daysTogether === 1 ? 'day' : 'days'} together
                </span>
              )}
            </div>
          </>
        ) : (
          <div className="flex flex-col w-full">
            <span className="text-sm font-medium leading-none mb-2 text-muted-foreground">Not paired yet</span>
            <Link href="/pair">
              <Button variant="outline" size="sm" className="w-full text-xs h-8">Connect a partner</Button>
            </Link>
          </div>
        )}
      </div>

      <div className="px-6 mb-6">
        {streak > 0 && (
          <div className="bg-gradient-to-r from-orange-500/10 to-rose-500/10 rounded-xl p-3 border border-orange-500/20 flex items-center gap-3">
            <span className="text-xl">🔥</span>
            <div className="flex flex-col">
              <span className="text-xs font-semibold text-orange-600 dark:text-orange-400">{streak} Day Streak</span>
              <span className="text-[10px] text-muted-foreground">Keep it up!</span>
            </div>
          </div>
        )}
      </div>

      <nav className="flex-1 px-4 space-y-1">
        {navItems.map((item) => {
          const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.name}
              href={item.href}
              className={cn(
                "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 group relative overflow-hidden",
                isActive
                  ? "text-primary bg-gradient-to-r from-primary/10 to-transparent border-l-2 border-primary"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted/50 hover:border-l-2 hover:border-border/50 border-l-2 border-transparent"
              )}
            >
              {isActive && (
                <div className="absolute left-0 top-0 bottom-0 w-1 bg-primary rounded-r-full shadow-[0_0_8px_rgba(var(--primary),0.5)]" />
              )}
              <item.icon className={cn("h-4 w-4", isActive ? "text-primary" : "group-hover:text-foreground")} />
              {item.name}
            </Link>
          );
        })}
      </nav>

      <div className="p-4 border-t border-border/40 space-y-1">
        <Link
          href="/profile"
          className={cn(
            "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all group",
            pathname === "/profile"
              ? "text-primary bg-primary/10"
              : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
          )}
        >
          <UserIcon className="h-4 w-4" />
          {user?.name || "Profile"}
        </Link>
        <Button
          variant="ghost"
          className="w-full justify-start gap-3 px-3 text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-all duration-200"
          onClick={logout}
        >
          <LogOut className="h-4 w-4" />
          Sign Out
        </Button>
        {partnerName !== "Waiting for partner" && (
          <p className="text-center text-[10px] text-muted-foreground/60 pt-4 font-serif italic">
            You & {partnerName} 💕
          </p>
        )}
      </div>
    </aside>
  );
}
