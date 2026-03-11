"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Heart, MessageCircle, Smile, Trophy, BrainCircuit, Users, MoveRight, Star } from "lucide-react";
import Image from "next/image";

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-background overflow-x-hidden selection:bg-primary/20">
      {/* Navigation */}
      <nav className="fixed top-0 left-0 right-0 z-50 bg-background/80 backdrop-blur-xl border-b border-border/40 transition-all duration-300">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2 group">
            <div className="h-8 w-8 bg-primary rounded-xl flex items-center justify-center shadow-md shadow-primary/20 group-hover:scale-105 transition-transform">
              <Heart className="h-4 w-4 text-white" />
            </div>
            <span className="text-xl font-serif font-bold tracking-tight text-foreground">Couple</span>
          </Link>
          <div className="flex items-center gap-4">
            <Link href="/login" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">
              Sign In
            </Link>
            <Link href="/signup" className={buttonVariants({ className: "rounded-full shadow-sm" })}>Get Started</Link>
          </div>
        </div>
      </nav>

      <main>
        {/* Section 1 - Hero */}
        <section className="relative pt-32 pb-20 md:pt-48 md:pb-32 px-6 flex flex-col items-center justify-center min-h-[90vh]">
          {/* Animated Background Mesh */}
          <div className="absolute inset-0 overflow-hidden pointer-events-none">
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-rose-200/40 dark:bg-rose-900/20 rounded-full blur-[100px] opacity-70 animate-[pulse_8s_ease-in-out_infinite]" />
            <div className="absolute top-1/2 left-1/2 translate-x-1/4 -translate-y-1/4 w-[500px] h-[500px] bg-purple-200/40 dark:bg-purple-900/20 rounded-full blur-[80px] opacity-70 animate-[pulse_10s_ease-in-out_infinite]" />
          </div>

          <div className="relative z-10 text-center max-w-4xl mx-auto space-y-8 flex flex-col items-center">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, ease: "easeOut" }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/50 dark:bg-card/50 border border-border/50 text-sm font-medium text-muted-foreground shadow-sm backdrop-blur-sm"
            >
              <SparklesIcon className="w-4 h-4 text-primary" />
              <span>A new way to connect every day</span>
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.1, ease: "easeOut" }}
              className="text-5xl md:text-7xl lg:text-8xl font-serif font-bold text-foreground leading-[1.1] tracking-tight"
            >
              Your relationship, <br className="hidden md:block" />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-accent relative inline-block">
                deepened daily.
                <svg className="absolute w-full h-3 -bottom-1 left-0 text-primary/30" viewBox="0 0 100 10" preserveAspectRatio="none">
                  <path d="M0,5 Q50,15 100,5" stroke="currentColor" strokeWidth="3" fill="none" />
                </svg>
              </span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.2, ease: "easeOut" }}
              className="text-lg md:text-xl text-muted-foreground max-w-2xl balance-text leading-relaxed font-medium"
            >
              Answer meaningful questions, track your shared moments, and discover AI-guided insights—all in one beautiful space designed for just the two of you.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.3, ease: "easeOut" }}
              className="flex flex-col sm:flex-row gap-4 pt-4 w-full sm:w-auto"
            >
              <Link 
                href="/signup" 
                className={buttonVariants({ size: "lg", className: "rounded-full px-8 h-14 text-lg shadow-lg shadow-primary/25 hover:shadow-primary/40 transition-all font-medium" })}
              >
                Get Started Free
                <MoveRight className="ml-2 h-5 w-5" />
              </Link>
              <Link 
                href="/login" 
                className={buttonVariants({ size: "lg", variant: "outline", className: "rounded-full px-8 h-14 text-lg bg-background/50 backdrop-blur-sm border-border/60 hover:bg-muted font-medium" })}
              >
                Sign In
              </Link>
            </motion.div>

            {/* Floating Hero Card */}
            <motion.div
              initial={{ opacity: 0, y: 40 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 1, delay: 0.5, ease: "easeOut" }}
              className="mt-16 w-full max-w-3xl relative"
            >
              <div className="absolute inset-0 bg-gradient-to-t from-background via-transparent to-transparent z-10 -bottom-8" />
              <Card className="border-0 shadow-2xl bg-white/60 dark:bg-card/60 backdrop-blur-2xl overflow-hidden ring-1 ring-border/50">
                <div className="h-8 bg-muted/30 border-b border-border/40 flex items-center px-4 gap-2">
                  <div className="w-3 h-3 rounded-full bg-red-400/80" />
                  <div className="w-3 h-3 rounded-full bg-amber-400/80" />
                  <div className="w-3 h-3 rounded-full bg-green-400/80" />
                  <div className="mx-auto text-[10px] font-mono text-muted-foreground bg-background px-3 py-1 rounded-full border border-border/50 shadow-sm">
                    couple.app
                  </div>
                </div>
                <CardContent className="p-8 md:p-12 pb-32 flex flex-col items-center text-center space-y-6">
                  <div className="inline-flex items-center justify-center px-3 py-1 rounded-full bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-400 text-xs font-semibold uppercase tracking-wider mb-2">
                    Today's Question
                  </div>
                  <h3 className="text-2xl md:text-4xl font-serif text-foreground leading-tight">
                    What is a small moment from our early dating days that you still think about?
                  </h3>
                  <div className="flex -space-x-4 pt-4">
                    <Image src="https://i.pravatar.cc/100?img=5" alt="Avatar 1" width={48} height={48} className="rounded-full border-4 border-background shadow-md z-10" />
                    <Image src="https://i.pravatar.cc/100?img=12" alt="Avatar 2" width={48} height={48} className="rounded-full border-4 border-background shadow-md" />
                  </div>
                  <p className="text-sm font-medium text-muted-foreground mt-2">Waiting for answers...</p>
                </CardContent>
              </Card>
            </motion.div>
          </div>
        </section>

        {/* Section 2 - How It Works */}
        <section className="py-24 px-6 bg-muted/30 relative">
          <div className="max-w-7xl mx-auto">
            <div className="text-center mb-16">
              <h2 className="text-3xl md:text-5xl font-serif font-bold text-foreground mb-4">Simple, meaningful routine.</h2>
              <p className="text-muted-foreground text-lg max-w-2xl mx-auto">Three steps to building a stronger connection that takes less than five minutes a day.</p>
            </div>

            <div className="grid md:grid-cols-3 gap-8 relative">
              {/* Connector line */}
              <div className="hidden md:block absolute top-[60px] left-[15%] right-[15%] h-[2px] bg-gradient-to-r from-transparent via-border to-transparent -z-10" />
              
              <HowItWorksCard 
                icon={<Users />}
                step="01"
                title="Pair your accounts"
                description="Sign up and share a secure code to link your experiences."
              />
              <HowItWorksCard 
                icon={<MessageCircle />}
                step="02"
                title="Answer daily"
                description="Receive one thoughtfully curated question every morning."
              />
              <HowItWorksCard 
                icon={<Trophy />}
                step="03"
                title="Grow closer"
                description="Unlock each other's answers and build a lasting timeline of memories."
              />
            </div>
          </div>
        </section>

        {/* Section 3 - Highlights */}
        <section className="py-24 px-6">
          <div className="max-w-7xl mx-auto">
            <div className="text-center mb-16">
              <h2 className="text-3xl md:text-5xl font-serif font-bold text-foreground mb-4">Everything you need.</h2>
              <p className="text-muted-foreground text-lg max-w-2xl mx-auto">Not just another to-do list. A dedicated space for the health of your relationship.</p>
            </div>

            <div className="grid sm:grid-cols-2 gap-6 lg:gap-8 max-w-5xl mx-auto">
              <FeatureCard
                icon={<MessageCircle className="w-6 h-6 text-primary" />}
                title="Daily Questions"
                description="Discover new things about your partner, long after you thought you knew everything."
              />
              <FeatureCard
                icon={<Smile className="w-6 h-6 text-accent" />}
                title="Mood Tracking"
                description="Understand each other's emotional rhythms over time without the pressure of a conversation."
              />
              <FeatureCard
                icon={<Trophy className="w-6 h-6 text-orange-500" />}
                title="Relationship Challenges"
                description="Engage in bite-sized, weekly challenges designed by intimacy experts."
              />
              <FeatureCard
                icon={<BrainCircuit className="w-6 h-6 text-blue-500" />}
                title="AI Guided Insights"
                description="Navigate small conflicts and miscommunications with neutral, AI-assisted mediation."
              />
            </div>
          </div>
        </section>

        {/* Section 4 - Social Proof */}
        <section className="py-24 px-6 bg-primary/5 dark:bg-primary/10">
          <div className="max-w-7xl mx-auto text-center">
            <h2 className="text-3xl md:text-5xl font-serif font-bold text-foreground mb-16">Stories from couples.</h2>
            
            <div className="grid md:grid-cols-3 gap-8">
              <TestimonialCard
                quote="We've been married for 5 years, but the daily questions still manage to surprise us. It’s the best part of our morning coffee."
                name="Sarah & Jamie"
                years="Paired for 8 months"
              />
              <TestimonialCard
                quote="The mood tracker acts like a temperature check. When I see he's had a rough day, I know to pour him a glass of wine when he gets home."
                name="Mark & David"
                years="Paired for 1 year"
              />
              <TestimonialCard
                quote="We used the AI conflict resolution when we were stuck arguing about chores. It literally gave us a shared vocabulary to fix it."
                name="Elena & Connor"
                years="Paired for 3 months"
              />
            </div>
          </div>
        </section>

        {/* Section 5 - Final CTA */}
        <section className="py-32 px-6">
          <div className="max-w-4xl mx-auto text-center space-y-8 bg-card border border-border/50 rounded-[3rem] p-12 md:p-20 shadow-2xl relative overflow-hidden">
            <div className="absolute inset-0 bg-gradient-to-br from-primary/10 via-background to-accent/10 pointer-events-none" />
            
            <h2 className="text-4xl md:text-6xl font-serif font-bold text-foreground relative z-10">Start your journey today.</h2>
            <p className="text-xl text-muted-foreground max-w-xl mx-auto relative z-10">Join thousands of couples creating a daily habit of intention and love.</p>
            <Link 
              href="/signup" 
              className={buttonVariants({ size: "lg", className: "rounded-full px-12 h-16 text-xl shadow-xl shadow-primary/20 hover:scale-105 transition-transform relative z-10 mt-4" })}
            >
              Create Free Account
            </Link>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-border/40 py-12 px-6">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-center gap-6">
          <div className="flex items-center gap-2">
            <Heart className="h-5 w-5 text-primary" />
            <span className="font-serif font-bold text-lg">Couple App</span>
          </div>
          <p className="text-sm text-muted-foreground flex items-center gap-1">
            Built with <Heart className="w-3 h-3 text-red-500 fill-red-500" /> for stronger relationships
          </p>
          <div className="flex gap-4 text-sm font-medium text-muted-foreground">
            <Link href="#" className="hover:text-foreground">Privacy</Link>
            <Link href="#" className="hover:text-foreground">Terms</Link>
            <Link href="mailto:hello@example.com" className="hover:text-foreground">Contact</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

function SparklesIcon(props: any) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z" />
      <path d="M5 3v4" />
      <path d="M19 17v4" />
      <path d="M3 5h4" />
      <path d="M17 19h4" />
    </svg>
  );
}

function HowItWorksCard({ icon, step, title, description }: { icon: React.ReactNode, step: string, title: string, description: string }) {
  return (
    <div className="flex flex-col items-center text-center space-y-4 p-6 relative">
      <div className="w-20 h-20 bg-background rounded-2xl flex items-center justify-center shadow-xl shadow-black/5 ring-1 ring-border/50 text-primary relative z-10 group hover:scale-110 transition-transform duration-300">
        <div className="absolute -top-3 -left-3 w-8 h-8 rounded-full bg-primary text-white flex items-center justify-center text-xs font-bold shadow-sm">
          {step}
        </div>
        <div className=" [&>svg]:w-8 [&>svg]:h-8 [&>svg]:stroke-[1.5]">
          {icon}
        </div>
      </div>
      <h3 className="text-2xl font-serif font-medium pt-2">{title}</h3>
      <p className="text-muted-foreground leading-relaxed">{description}</p>
    </div>
  );
}

function FeatureCard({ icon, title, description }: { icon: React.ReactNode, title: string, description: string }) {
  return (
    <Card className="border-border/40 shadow-sm hover:shadow-lg transition-all duration-300 bg-white/50 dark:bg-card/50 backdrop-blur-sm group">
      <CardContent className="p-8 space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-muted/50 flex items-center justify-center group-hover:scale-110 transition-transform duration-300 ring-1 ring-border">
          {icon}
        </div>
        <h3 className="text-xl font-serif font-semibold">{title}</h3>
        <p className="text-muted-foreground leading-relaxed">{description}</p>
      </CardContent>
    </Card>
  );
}

function TestimonialCard({ quote, name, years }: { quote: string, name: string, years: string }) {
  return (
    <div className="flex flex-col items-center text-center space-y-4 p-8 bg-background rounded-3xl shadow-sm ring-1 ring-border/50">
      <div className="flex gap-1 text-amber-400 mb-2">
        <Star className="w-4 h-4 fill-amber-400" />
        <Star className="w-4 h-4 fill-amber-400" />
        <Star className="w-4 h-4 fill-amber-400" />
        <Star className="w-4 h-4 fill-amber-400" />
        <Star className="w-4 h-4 fill-amber-400" />
      </div>
      <p className="text-lg italic font-medium text-foreground leading-relaxed">"{quote}"</p>
      <div className="pt-4">
        <p className="font-semibold">{name}</p>
        <p className="text-sm text-muted-foreground">{years}</p>
      </div>
    </div>
  );
}
