"use client";

import { Bell } from "lucide-react";
import { useState } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { useAuthStore } from "@/store/auth.store";

export function NotificationBell() {
  const { user } = useAuthStore();
  const partnerName = user?.partner?.name || "your partner";
  const [hasUnread, setHasUnread] = useState(true);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="relative h-10 w-10 flex items-center justify-center rounded-full hover:bg-muted outline-none ring-primary/50 focus-visible:ring-2"
      >
        <Bell className="h-5 w-5 text-muted-foreground" />
        {hasUnread && (
          <span className="absolute top-2 right-2 flex h-2.5 w-2.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-primary border-2 border-background"></span>
          </span>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80">
        <DropdownMenuLabel className="flex justify-between items-center">
          <span>Notifications</span>
          <Button variant="ghost" size="xs" onClick={() => setHasUnread(false)} className="text-xs text-primary h-auto p-0">
            Mark all read
          </Button>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <div className="max-h-[300px] overflow-auto">
          <DropdownMenuItem className="p-3 cursor-pointer items-start gap-3">
            <div className="h-2 w-2 mt-1.5 rounded-full bg-primary flex-shrink-0" />
            <div>
              <p className="text-sm font-medium">Partner answered!</p>
              <p className="text-xs text-muted-foreground">{partnerName} just answered today's question. See if you match 👀</p>
              <p className="text-[10px] text-muted-foreground mt-1">2 hours ago</p>
            </div>
          </DropdownMenuItem>
          <DropdownMenuItem className="p-3 cursor-pointer items-start gap-3">
            <div className="h-2 w-2 mt-1.5 rounded-full bg-transparent flex-shrink-0" />
            <div>
              <p className="text-sm font-medium text-foreground/80">Challenge Reminder</p>
              <p className="text-xs text-muted-foreground">Day 3 task is waiting for you and {partnerName}!</p>
              <p className="text-[10px] text-muted-foreground mt-1">Yesterday</p>
            </div>
          </DropdownMenuItem>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
