"use client";

import { ReactNode } from "react";
import { Button } from "@/components/ui/button";

interface EmptyStateProps {
  icon: ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyState({ icon, title, description, actionLabel, onAction }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center text-center p-8 h-[300px] animate-in fade-in zoom-in-95 duration-500">
      <div className="h-20 w-20 bg-primary/10 rounded-full flex items-center justify-center text-primary mb-6 animate-[bounce_3s_ease-in-out_infinite]">
        {icon}
      </div>
      <h3 className="text-xl font-serif font-medium text-foreground mb-2">{title}</h3>
      <p className="text-muted-foreground text-sm max-w-sm mb-6">{description}</p>
      {actionLabel && onAction && (
        <Button onClick={onAction} className="rounded-full px-8 shadow-sm">
          {actionLabel}
        </Button>
      )}
    </div>
  );
}
