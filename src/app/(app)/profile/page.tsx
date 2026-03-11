"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { format, differenceInDays } from "date-fns";
import { Camera, Unlink, LogOut, Bell, Heart, Calendar, ShieldAlert, Flame } from "lucide-react";
import { toast } from "sonner";

import { useAuthStore } from "@/store/auth.store";
import { useAuth, useSettings, useUpdateSettings } from "@/hooks/useAuth";
import { useMood } from "@/hooks/useMood";
import { useDailyQuestion } from "@/hooks/useDailyQuestion";
import { calculateMoodStreak } from "@/lib/utils";
import { AnimatedPage } from "@/components/shared/AnimatedPage";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogTrigger } from "@/components/ui/dialog";

export default function ProfilePage() {
  const router = useRouter();
  const { user, coupleId, logout, setCoupleId } = useAuthStore();
  const { useUpdateProfile } = useAuth();
  const { mutate: updateProfile, isPending } = useUpdateProfile();

  const { moodHistoryQuery } = useMood();
  const { dailyQuestionQuery } = useDailyQuestion();

  const { data: settings } = useSettings();
  const { mutate: updateSettings, isPending: isUpdatingSettings } = useUpdateSettings();

  const [name, setName] = useState(user?.name || "User");
  const [avatarPreview, setAvatarPreview] = useState(user?.avatar || "");
  const [isSaving, setIsSaving] = useState(false);

  // Avatar is managed by Supabase Storage now
  const [disconnectStep, setDisconnectStep] = useState(0);
  const [showSpicyDialog, setShowSpicyDialog] = useState(false);

  const partnerName = user?.partner?.name ?? "Your Partner";
  const partnerAvatar = user?.partner?.avatar;
  const pairedDate = user?.relationshipStartDate ? new Date(user.relationshipStartDate) : null;
  const joinedDate = user?.relationshipStartDate ? new Date(user.relationshipStartDate) : new Date();

  const handleSaveProfile = async () => {
    setIsSaving(true);
    updateProfile({ name, avatar: avatarPreview }, {
      onSettled: () => setIsSaving(false),
      onSuccess: () => {
        toast.success("Profile updated successfully!");
      }
    });
  };

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        toast.error("Image file must be less than 5MB");
        return;
      }
      if (!file.type.startsWith("image/")) {
        toast.error("Please select a valid image file");
        return;
      }

      const reader = new FileReader();
      reader.onloadend = () => {
        setAvatarPreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleDisconnect = async () => {
    if (disconnectStep === 0) {
      setDisconnectStep(1);
    } else {
      // Simulate API disconnect
      setCoupleId(null);
      toast.info("Disconnected from partner");
      router.push("/pair");
    }
  };

  const handleSignOut = () => {
    logout();
    router.push("/login");
  };

  return (
    <AnimatedPage className="space-y-8 max-w-3xl mx-auto pb-12">
      <h1 className="text-3xl md:text-4xl font-serif font-bold text-foreground">Profile & Settings</h1>

      {/* Section 1: User Profile */}
      <Card className="border-border/40 bg-card/60 backdrop-blur-sm shadow-sm overflow-hidden">
        <div className="h-24 bg-gradient-to-r from-primary/20 via-primary/10 to-transparent w-full" />
        <CardContent className="px-6 sm:px-10 pb-10">
          <div className="flex flex-col sm:flex-row gap-6 items-start sm:items-end -mt-12 mb-8">
            <div className="relative group">
              <div className="absolute -inset-1 rounded-full bg-gradient-to-r from-primary/30 to-rose-500/30 blur-md opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
              <Avatar className="w-24 h-24 sm:w-32 sm:h-32 border-4 border-background relative z-10 shadow-xl group-hover:scale-105 transition-all duration-300">
                <AvatarImage src={avatarPreview || `https://ui-avatars.com/api/?name=${name}`} />
                <AvatarFallback className="text-2xl bg-primary/10 text-primary">{name.charAt(0)}</AvatarFallback>
              </Avatar>
              <label className="absolute bottom-0 right-0 p-2.5 bg-primary text-white rounded-full shadow-lg hover:scale-110 transition-transform hidden group-hover:flex cursor-pointer z-20 hover:bg-primary/90">
                <Camera className="w-4 h-4 animate-[bounce_2s_infinite]" />
                <input type="file" accept="image/*" className="hidden" onChange={handleAvatarUpload} />
              </label>
            </div>
            <div className="flex-1 w-full space-y-1">
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="text-2xl sm:text-3xl font-serif font-bold h-auto px-0 border-transparent focus-visible:ring-0 focus-visible:border-b-primary rounded-none bg-transparent shadow-none"
              />
              <p className="text-muted-foreground">{user?.email || "user@example.com"}</p>
            </div>
            <Button
              onClick={handleSaveProfile}
              disabled={isPending || (name === user?.name && avatarPreview === user?.avatar)}
              className="rounded-full shadow-sm w-full sm:w-auto"
            >
              {isPending ? "Saving..." : "Save Changes"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Section 2 & 4: Partner Info & Stats Grid */}
      <div className="grid sm:grid-cols-2 gap-6">
        {coupleId ? (
          <Card className="border-border/40 bg-card/60 backdrop-blur-sm shadow-sm">
            <CardHeader className="pb-4">
              <CardTitle className="text-lg flex items-center gap-2"><Heart className="w-4 h-4 text-rose-500" /> Relationship</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-4 p-4 bg-gradient-to-r from-muted/40 to-muted/20 rounded-2xl border border-border/50 shadow-inner relative overflow-hidden group">
                <div className="absolute right-0 top-0 bottom-0 w-32 bg-[radial-gradient(circle_at_right,rgba(var(--rose),0.1),transparent)] pointer-events-none" />

                <div className="flex items-center gap-4 w-full relative z-10">
                  <Avatar className="w-14 h-14 border-2 border-background shadow-md group-hover:scale-105 transition-transform">
                    <AvatarImage src={partnerAvatar || `https://ui-avatars.com/api/?name=${partnerName}`} />
                    <AvatarFallback>{partnerName?.[0] || 'P'}</AvatarFallback>
                  </Avatar>

                  {/* Visual Connection Line */}
                  <div className="hidden sm:block absolute left-14 right-0 top-1/2 -translate-y-1/2 h-0.5 border-t-2 border-dashed border-rose-500/20 z-[-1]">
                    <div className="w-2 h-2 rounded-full bg-rose-500 absolute -top-[5px] left-0 animate-[dash_3s_linear_infinite]" />
                  </div>

                  <div className="bg-background/80 backdrop-blur-sm px-3 py-1 rounded-lg">
                    <p className="font-serif text-lg text-foreground">{partnerName}</p>
                    {pairedDate && (
                      <p className="text-[10px] uppercase tracking-wider font-bold text-muted-foreground mt-0.5">
                        Since {format(pairedDate, "MMM yyyy")}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 mt-4">
                <div className="p-5 bg-gradient-to-br from-orange-50 to-rose-50 dark:from-orange-500/10 dark:to-rose-500/10 rounded-2xl border border-orange-100 dark:border-orange-500/20 text-center shadow-sm relative overflow-hidden group">
                  <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(255,255,255,0.4),transparent)] mix-blend-overlay" />
                  <p className="text-3xl font-mono font-bold text-orange-600 drop-shadow-sm relative z-10 group-hover:scale-110 transition-transform">
                    {moodHistoryQuery.data?.history
                      ? calculateMoodStreak(moodHistoryQuery.data.history)
                      : "0"}
                  </p>
                  <p className="text-[10px] font-bold text-orange-800/70 dark:text-orange-300 uppercase tracking-widest mt-2 relative z-10">Day Streak</p>
                </div>

                <div className="p-5 bg-gradient-to-br from-primary/10 to-primary/5 rounded-2xl border border-primary/20 text-center shadow-sm relative overflow-hidden group">
                  <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(255,255,255,0.4),transparent)] mix-blend-overlay" />
                  <p className="text-3xl font-mono font-bold text-primary drop-shadow-sm relative z-10 group-hover:scale-110 transition-transform">
                    {(dailyQuestionQuery.data as any)?.history?.length || "0"}
                  </p>
                  <p className="text-[10px] font-bold text-primary/80 uppercase tracking-widest mt-2 relative z-10">Questions</p>
                </div>
              </div>
            </CardContent>
          </Card>
        ) : (
          <Card className="border-border/40 bg-card/60 backdrop-blur-sm shadow-sm flex flex-col justify-center items-center text-center p-8 space-y-4">
            <div className="w-12 h-12 bg-muted rounded-full flex items-center justify-center">
              <Heart className="w-5 h-5 text-muted-foreground" />
            </div>
            <div>
              <p className="font-semibold">Not Paired Yet</p>
              <p className="text-sm text-muted-foreground max-w-[200px] mt-1">Link with your partner to unlock all daily features.</p>
            </div>
            <Button variant="outline" className="rounded-full mt-2" onClick={() => router.push("/pair")}>
              Pair Now
            </Button>
          </Card>
        )}

        <Card className="border-border/40 bg-card/60 backdrop-blur-sm shadow-sm">
          <CardHeader className="pb-4">
            <CardTitle className="text-lg flex items-center gap-2"><Bell className="w-4 h-4 text-primary" /> Notifications</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex items-center justify-between p-2 rounded-lg hover:bg-muted/30 transition-colors">
              <div className="space-y-1">
                <p className="text-sm font-semibold text-foreground">Daily Reminders</p>
                <p className="text-xs text-muted-foreground md:max-w-xs">Get push notifications when a new question is ready or {partnerName} answers.</p>
              </div>
              <Switch
                disabled={isUpdatingSettings}
                checked={settings?.notifications_enabled ?? true}
                onCheckedChange={(checked) => updateSettings({ notifications_enabled: checked })}
                className="data-[state=checked]:bg-primary shadow-inner"
              />
            </div>

            <Separator className="bg-border/40" />

            <div className="flex items-center justify-between p-2 rounded-lg hover:bg-muted/30 transition-colors">
              <div className="space-y-1">
                <p className="text-sm font-semibold text-rose-500 flex items-center gap-2">Spicy Mode <Flame className="w-3 h-3 animate-pulse" /></p>
                <p className="text-xs text-muted-foreground md:max-w-[250px]">Enable more intimate daily questions. Both partners must opt-in to see them.</p>
              </div>
              <Switch
                disabled={isUpdatingSettings}
                checked={settings?.spicy_mode ?? false}
                onCheckedChange={(checked) => {
                  if (checked) {
                    setShowSpicyDialog(true);
                  } else {
                    updateSettings({ spicy_mode: false });
                  }
                }}
                className="data-[state=checked]:bg-rose-500 shadow-inner"
              />
              <Dialog open={showSpicyDialog} onOpenChange={setShowSpicyDialog}>
                <DialogContent className="sm:max-w-md rounded-2xl">
                  <DialogHeader>
                    <DialogTitle className="text-rose-500 flex items-center gap-2"><Flame className="w-5 h-5 animate-pulse" /> Enable Spicy Mode?</DialogTitle>
                    <DialogDescription className="pt-2">
                      Spicy Mode introduces intimate, bold, and romantic questions to your feed. Both you and your partner must optionally opt-in. Are you sure you want to turn this on?
                    </DialogDescription>
                  </DialogHeader>
                  <DialogFooter className="sm:justify-between mt-4">
                    <Button variant="ghost" className="rounded-full" onClick={() => setShowSpicyDialog(false)}>
                      Cancel
                    </Button>
                    <Button className="bg-gradient-to-r from-rose-500 to-orange-500 text-white rounded-full shadow-md hover:opacity-90 transition-opacity" onClick={() => {
                      updateSettings({ spicy_mode: true });
                      setShowSpicyDialog(false);
                    }}>
                      Yes, Turn it On
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Section 5: Danger Zone */}
      <Card className="border-red-500/20 bg-red-50/50 dark:bg-red-950/10 shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg text-red-600 dark:text-red-400 flex items-center gap-2">
            <ShieldAlert className="w-5 h-5" /> Danger Zone
          </CardTitle>
          <CardDescription>Irreversible actions related to your account pairing.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-4 bg-background/50 rounded-xl border border-red-100 dark:border-red-900/30 gap-4">
            <div>
              <p className="font-semibold text-foreground">Disconnect Partner</p>
              <p className="text-sm text-muted-foreground">Sever the tie between your two accounts. You will lose shared streak data.</p>
            </div>
            <Dialog>
              {/* @ts-ignore */}
              <DialogTrigger asChild>
                <div className="shrink-0 w-full sm:w-auto shadow-sm inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 bg-destructive text-destructive-foreground hover:bg-destructive/90 h-9 px-4 py-2">
                  <Unlink className="w-4 h-4 mr-2" /> Disconnect
                </div>
              </DialogTrigger>
              <DialogContent className="sm:max-w-md rounded-2xl">
                <DialogHeader>
                  <DialogTitle className="text-red-500 flex items-center gap-2"><ShieldAlert className="w-5 h-5" /> Are you absolutely sure?</DialogTitle>
                  <DialogDescription className="pt-2">
                    Disconnecting will instantly remove your access to {partnerName}'s moods, your shared challenge progress, and joint history. This action <strong>cannot</strong> be undone.
                  </DialogDescription>
                </DialogHeader>
                <DialogFooter className="sm:justify-between mt-4">
                  {/* @ts-ignore */}
                  <DialogTrigger asChild>
                    <div className="rounded-full inline-flex items-center justify-center whitespace-nowrap text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 hover:bg-accent hover:text-accent-foreground h-9 px-4 py-2">
                      Cancel
                    </div>
                  </DialogTrigger>
                  <Button variant="destructive" onClick={handleDisconnect} className="rounded-full shadow-md">
                    Yes, Disconnect
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        </CardContent>
      </Card>

      {/* Section 6: Account Actions */}
      <div className="flex flex-col items-center justify-center space-y-4 pt-4">
        <Button variant="ghost" onClick={handleSignOut} className="text-muted-foreground hover:text-foreground">
          <LogOut className="w-4 h-4 mr-2" /> Sign Out
        </Button>
        <p className="text-xs font-mono text-muted-foreground opacity-50">Couple App Config v0.1.0 • Build {new Date().getFullYear()}</p>
      </div>

    </AnimatedPage>
  );
}
