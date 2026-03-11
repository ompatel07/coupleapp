"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import { motion } from "framer-motion";
import { Copy, CheckCircle2, QrCode, HeartHandshake, Link as LinkIcon, Sparkles } from "lucide-react";
import { toast } from "sonner";

import { useAuthStore } from "@/store/auth.store";
import { useGenerateInvite, useAcceptInvite } from "@/hooks/useAuth";
import { AnimatedPage } from "@/components/shared/AnimatedPage";
import { ConfettiCelebration } from "@/components/shared/ConfettiCelebration";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function PairPage() {
  const router = useRouter();
  const { setCoupleId } = useAuthStore();
  const generateInviteMutation = useGenerateInvite();
  const acceptInviteMutation = useAcceptInvite();

  const [inviteCode, setInviteCode] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [partnerCodeInput, setPartnerCodeInput] = useState("");
  const [showConfetti, setShowConfetti] = useState(false);

  // Generate a code
  const handleGenerate = async () => {
    try {
      const result = await generateInviteMutation.mutateAsync();
      setInviteCode(result.code);
      toast.success("Invite code generated!");
    } catch (error: any) {
      toast.error(error.message || "Failed to generate code.");
    }
  };

  // Copy code
  const copyToClipboard = () => {
    if (!inviteCode) return;
    navigator.clipboard.writeText(inviteCode);
    setCopied(true);
    toast.success("Code copied to clipboard!");
    setTimeout(() => setCopied(false), 2000);
  };

  // Submit partner's code
  const handleConnect = async () => {
    if (partnerCodeInput.length < 5) return;
    try {
      await acceptInviteMutation.mutateAsync(partnerCodeInput.toUpperCase());
      setShowConfetti(true);
      // The hook handles the toast and router push
    } catch (err: any) {
      // The hook handles error toast
    }
  };

  return (
    <AnimatedPage className="min-h-[80vh] flex flex-col justify-center max-w-5xl mx-auto py-8">
      <ConfettiCelebration trigger={showConfetti} />

      <div className="text-center mb-12 space-y-4">
        <div className="inline-flex items-center justify-center p-3 bg-rose-100 dark:bg-rose-900/30 rounded-full mb-2">
          <HeartHandshake className="w-8 h-8 text-rose-500" />
        </div>
        <h1 className="text-4xl md:text-5xl font-serif font-bold text-foreground">Connect with your partner</h1>
        <p className="text-muted-foreground text-lg max-w-xl mx-auto">
          Share your unique code or enter the one they gave you to link your accounts together.
        </p>
      </div>

      <div className="grid md:grid-cols-2 gap-8 lg:gap-12 relative">
        <div className="hidden md:flex absolute left-1/2 top-[10%] bottom-[10%] w-px bg-border/60 -translate-x-1/2 flex-col items-center justify-center">
          <div className="bg-background border border-border/60 rounded-full px-3 py-1 text-xs font-medium text-muted-foreground">OR</div>
        </div>

        {/* LEFT: Generate Code */}
        <Card className="border-border/40 shadow-xl bg-card/60 backdrop-blur-sm relative overflow-hidden group">
          <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-rose-400 to-orange-400" />
          <CardHeader>
            <CardTitle className="text-2xl font-serif flex items-center gap-2">
              <QrCode className="w-5 h-5 text-rose-500" /> Generate Your Code
            </CardTitle>
            <CardDescription>Create a secure invite link to send to your partner.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6 flex flex-col items-center justify-center min-h-[250px]">
            {!inviteCode ? (
              <Button
                onClick={handleGenerate}
                disabled={generateInviteMutation.isPending}
                size="lg"
                className="rounded-full px-8 shadow-md hover:scale-105 transition-transform"
              >
                {generateInviteMutation.isPending ? "Generating..." : "Generate Invite Code"}
              </Button>
            ) : (
              <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="space-y-6 flex flex-col items-center w-full">
                <div className="p-4 bg-white rounded-2xl shadow-sm border border-border/50">
                  <QRCodeSVG
                    value={`https://couple.app/join?code=${inviteCode}`}
                    size={160}
                    bgColor={"#ffffff"}
                    fgColor={"#000000"}
                    level={"Q"}
                  />
                </div>

                <div className="w-full relative">
                  <div className="font-mono text-3xl font-bold tracking-widest text-center py-4 bg-muted/40 rounded-xl border border-border/50 w-full">
                    {inviteCode}
                  </div>
                  <Button
                    onClick={copyToClipboard}
                    variant="outline"
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full px-4 border-muted-foreground/20 hover:bg-background"
                  >
                    {copied ? <CheckCircle2 className="w-4 h-4 text-green-500 mr-2" /> : <Copy className="w-4 h-4 mr-2" />}
                    {copied ? "Copied!" : "Copy"}
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground text-center animate-pulse">
                  This code expires in 24 hours.
                </p>
              </motion.div>
            )}
          </CardContent>
        </Card>

        {/* RIGHT: Enter Code */}
        <Card className="border-border/40 shadow-xl bg-card/60 backdrop-blur-sm relative overflow-hidden">
          <div className="absolute top-0 right-0 w-full h-1 bg-gradient-to-l from-purple-400 to-indigo-400" />
          <CardHeader>
            <CardTitle className="text-2xl font-serif flex items-center gap-2">
              <LinkIcon className="w-5 h-5 text-purple-500" /> Have a code?
            </CardTitle>
            <CardDescription>Enter the code your partner shared with you.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6 flex flex-col justify-center min-h-[250px]">
            <div className="space-y-4">
              <label className="text-sm font-semibold text-muted-foreground uppercase tracking-wider pl-2">Partner Code</label>
              <Input
                placeholder="e.g. A1B2-C3D4"
                className="h-16 text-center text-2xl tracking-[0.2em] font-mono uppercase bg-background/50 border-2 focus-visible:ring-purple-500/30 rounded-2xl"
                value={partnerCodeInput}
                onChange={(e) => setPartnerCodeInput(e.target.value.toUpperCase())}
                maxLength={9}
              />
            </div>
            <Button
              size="lg"
              disabled={partnerCodeInput.length < 5 || acceptInviteMutation.isPending}
              onClick={handleConnect}
              className="w-full rounded-full h-14 text-lg bg-purple-600 hover:bg-purple-700 text-white shadow-xl shadow-purple-500/20"
            >
              {acceptInviteMutation.isPending ? "Connecting..." : "Connect Accounts"}
            </Button>
            {acceptInviteMutation.isError && (
              <p className="text-sm text-red-500 text-center font-medium">
                Hmm, that code is invalid or expired.
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* How Pairing Works */}
      <div className="mt-20 pt-12 border-t border-border/40 max-w-3xl mx-auto text-center space-y-8">
        <h3 className="text-2xl font-serif font-medium">How Pairing Works</h3>
        <div className="grid sm:grid-cols-3 gap-6">
          <div className="flex flex-col items-center p-4">
            <div className="w-12 h-12 rounded-full bg-muted/50 flex items-center justify-center mb-4 text-foreground/70 ring-1 ring-border/50">1</div>
            <h4 className="font-semibold mb-2">Generate</h4>
            <p className="text-sm text-muted-foreground">One of you generates a secure, temporary code.</p>
          </div>
          <div className="flex flex-col items-center p-4">
            <div className="w-12 h-12 rounded-full bg-muted/50 flex items-center justify-center mb-4 text-foreground/70 ring-1 ring-border/50">2</div>
            <h4 className="font-semibold mb-2">Share</h4>
            <p className="text-sm text-muted-foreground">Send the code via text, or scan the QR screen-to-screen.</p>
          </div>
          <div className="flex flex-col items-center p-4">
            <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center mb-4 text-primary ring-1 ring-primary/20">
              <Sparkles className="w-5 h-5" />
            </div>
            <h4 className="font-semibold mb-2">Connect</h4>
            <p className="text-sm text-muted-foreground">Enter the code and start your journey together.</p>
          </div>
        </div>
      </div>

    </AnimatedPage>
  );
}
