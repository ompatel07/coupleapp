"use client";

import Link from "next/link";
import { Heart } from "lucide-react";
import { NotificationBell } from "./NotificationBell";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useAuthStore } from "@/store/auth.store";

export function TopNav() {
  const { user } = useAuthStore();
  const userInitial = user?.name?.[0]?.toUpperCase() ?? "?";
  const userAvatar = user?.avatar ?? "";

  return (
    <header className="md:hidden fixed top-0 left-0 right-0 h-14 bg-background/80 backdrop-blur-xl border-b border-border/40 flex items-center justify-between px-4 z-40">
      <Link href="/profile">
        <Avatar className="h-8 w-8">
          <AvatarImage src={userAvatar} />
          <AvatarFallback className="bg-primary/10 text-primary text-xs">{userInitial}</AvatarFallback>
        </Avatar>
      </Link>

      <Link href="/dashboard" className="flex items-center gap-2">
        <Heart className="h-5 w-5 text-primary fill-primary/20" />
        <span className="font-serif font-bold text-lg tracking-tight">Couple</span>
      </Link>

      <NotificationBell />
    </header>
  );
}
