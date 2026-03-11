"use client";

import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { useAuthStore } from "@/store/auth.store";
import { Sidebar } from "@/components/layout/Sidebar";
import { TopNav } from "@/components/layout/TopNav";
import { MobileNav } from "@/components/layout/MobileNav";
import { Heart } from "lucide-react";

import { SpicyModeBanner } from "@/components/shared/SpicyModeBanner";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { isAuthenticated, initialize, isLoading, coupleId } = useAuthStore();
  const [isMounted, setIsMounted] = useState(false);

  // /pair is accessible without a coupleId (it's how you GET a coupleId)
  const isPairPage = pathname === "/pair";

  useEffect(() => {
    setIsMounted(true);
    initialize();
  }, [initialize]);

  useEffect(() => {
    if (!isMounted || isLoading) return;

    // Auth Guard
    if (!isAuthenticated) {
      router.replace("/login");
    } else if (!coupleId && !isPairPage) {
      // Only redirect to /pair if NOT already on /pair
      router.replace("/pair");
    }
  }, [isAuthenticated, coupleId, router, isMounted, isLoading, isPairPage]);

  // Show loading spinner ONLY while initializing auth, or if not authenticated and not on /pair
  const shouldShowSpinner = !isMounted || isLoading || (!isAuthenticated) || (!coupleId && !isPairPage);

  if (shouldShowSpinner) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-6">
          <div className="relative">
            <div className="h-16 w-16 bg-primary/10 rounded-2xl flex items-center justify-center animate-pulse">
              <Heart className="h-8 w-8 text-primary fill-primary/20" />
            </div>
            <div className="absolute -inset-2 rounded-3xl border-2 border-primary/20 animate-ping" />
          </div>
          <div className="flex flex-col items-center gap-2">
            <p className="font-serif text-xl font-bold text-foreground">Couple</p>
            <p className="text-sm text-muted-foreground animate-pulse">Loading your space...</p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      {/* Desktop Sidebar */}
      <Sidebar />

      {/* Mobile Top Navigation */}
      <TopNav />

      {/* Main Content Area */}
      <main className="flex-1 md:pl-64 pt-14 md:pt-0 pb-16 md:pb-0 relative min-h-screen overflow-x-hidden">
        {/* Living mesh background */}
        <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden">
          <div className="absolute -top-40 -right-40 w-96 h-96 bg-rose-300/10 dark:bg-rose-900/10 rounded-full blur-[120px]" />
          <div className="absolute top-1/2 -left-40 w-80 h-80 bg-purple-300/10 dark:bg-purple-900/10 rounded-full blur-[100px]" />
          <div className="absolute -bottom-20 right-1/3 w-72 h-72 bg-pink-300/8 dark:bg-pink-900/8 rounded-full blur-[90px]" />
        </div>

        {/* Content Container */}
        <div className="relative z-10 w-full max-w-5xl mx-auto p-4 md:p-8 min-h-full flex flex-col">
          <SpicyModeBanner />
          {children}
        </div>
      </main>

      {/* Mobile Bottom Navigation */}
      <MobileNav />
    </div>
  );
}
