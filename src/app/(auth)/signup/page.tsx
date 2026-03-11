"use client";

import { useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useSignup } from "@/hooks/useAuth";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, Heart } from "lucide-react";

const signupSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  email: z.string().email("Please enter a valid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  confirmPassword: z.string(),
  relationshipStartDate: z.string().optional(),
}).refine((data) => data.password === data.confirmPassword, {
  message: "Passwords do not match",
  path: ["confirmPassword"],
});

type SignupFormValues = z.infer<typeof signupSchema>;

export default function SignupPage() {
  const signupMutation = useSignup();
  const [errorInfo, setErrorInfo] = useState<string | null>(null);

  const form = useForm<SignupFormValues>({
    resolver: zodResolver(signupSchema),
    defaultValues: { name: "", email: "", password: "", confirmPassword: "", relationshipStartDate: "" },
  });

  const onSubmit = async (data: SignupFormValues) => {
    // Prevent double-submit
    if (signupMutation.isPending) return
    setErrorInfo(null);
    try {
      await signupMutation.mutateAsync({
        name: data.name,
        email: data.email,
        password: data.password,
        relationshipStartDate: data.relationshipStartDate || undefined,
      });
      // Routing to /pair handled by useSignup onSuccess
    } catch (err: any) {
      // Make sure we show the actual error message clearly
      const message = err?.message || "Failed to create account. Please try again.";
      setErrorInfo(message);
    }
  };

  return (
    <div className="w-full animate-in fade-in zoom-in-95 duration-500 py-8">
      <div className="flex justify-center mb-6">
        <div className="h-12 w-12 bg-primary rounded-2xl flex items-center justify-center shadow-lg shadow-primary/20">
          <Heart className="text-white h-6 w-6" />
        </div>
      </div>

      <Card className="border-0 shadow-xl bg-white/80 dark:bg-card/80 backdrop-blur-xl">
        <CardHeader className="space-y-1 text-center pb-6">
          <CardTitle className="text-3xl font-serif text-foreground">Begin your journey</CardTitle>
          <CardDescription className="text-muted-foreground text-sm">
            Create an account to connect with your partner
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">Your Name</Label>
              <Input
                id="name"
                placeholder="Your Name"
                {...form.register("name")}
                className="bg-background/50"
              />
              {form.formState.errors.name && (
                <p className="text-xs text-destructive">{form.formState.errors.name.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="you@example.com"
                {...form.register("email")}
                className="bg-background/50"
              />
              {form.formState.errors.email && (
                <p className="text-xs text-destructive">{form.formState.errors.email.message}</p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  {...form.register("password")}
                  className="bg-background/50"
                />
                {form.formState.errors.password && (
                  <p className="text-xs text-destructive">{form.formState.errors.password.message}</p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="confirmPassword">Confirm</Label>
                <Input
                  id="confirmPassword"
                  type="password"
                  {...form.register("confirmPassword")}
                  className="bg-background/50"
                />
                {form.formState.errors.confirmPassword && (
                  <p className="text-xs text-destructive">{form.formState.errors.confirmPassword.message}</p>
                )}
              </div>
            </div>

            <div className="space-y-2 pt-2">
              <Label htmlFor="relationshipStartDate" className="text-muted-foreground text-xs font-normal uppercase tracking-wider">
                Relationship Start Date (Optional)
              </Label>
              <Input
                id="relationshipStartDate"
                type="date"
                {...form.register("relationshipStartDate")}
                className="bg-background/50 text-foreground cursor-pointer"
              />
            </div>

            {errorInfo && (
              <div className="p-3 rounded-lg bg-destructive/10 text-destructive text-sm border border-destructive/20 text-center">
                {errorInfo}
              </div>
            )}

            <Button
              type="submit"
              className="w-full h-11 text-base shadow-md transition-all hover:shadow-lg mt-4"
              disabled={signupMutation.isPending}
            >
              {signupMutation.isPending ? <Loader2 className="animate-spin h-5 w-5" /> : "Create Account"}
            </Button>
          </form>
        </CardContent>
        <CardFooter className="justify-center border-t border-border/40 pt-6">
          <p className="text-sm text-muted-foreground">
            Already have an account?{" "}
            <Link href="/login" className="text-primary font-semibold hover:underline transition-all">
              Sign in
            </Link>
          </p>
        </CardFooter>
      </Card>
    </div>
  );
}
