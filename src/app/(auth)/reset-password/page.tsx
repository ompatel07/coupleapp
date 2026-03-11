"use client";

import Link from "next/link";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Heart } from "lucide-react";

export default function ResetPasswordPage() {
    return (
        <div className="w-full animate-in fade-in zoom-in-95 duration-500">
            <div className="flex justify-center mb-8">
                <div className="h-12 w-12 bg-primary rounded-2xl flex items-center justify-center shadow-lg shadow-primary/20">
                    <Heart className="text-white h-6 w-6" />
                </div>
            </div>

            <Card className="border-0 shadow-xl bg-white/80 dark:bg-card/80 backdrop-blur-xl">
                <CardHeader className="space-y-2 text-center pb-6">
                    <CardTitle className="text-3xl font-serif text-foreground">Set New Password</CardTitle>
                    <CardDescription className="text-muted-foreground text-sm">
                        Please enter your new password below.
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <div className="space-y-4">
                        <div className="space-y-2">
                            <Label htmlFor="password" className="text-foreground font-medium">New Password</Label>
                            <Input
                                id="password"
                                type="password"
                                placeholder="••••••••"
                                className="bg-background/50 h-11"
                            />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="confirmPassword" className="text-foreground font-medium">Confirm Password</Label>
                            <Input
                                id="confirmPassword"
                                type="password"
                                placeholder="••••••••"
                                className="bg-background/50 h-11"
                            />
                        </div>
                        <Button
                            className="w-full h-11 text-base shadow-md transition-all hover:shadow-lg mt-2"
                            onClick={() => alert("Password reset functionality is not fully implemented in this demo.")}
                        >
                            Update Password
                        </Button>
                    </div>
                </CardContent>
                <CardFooter className="justify-center border-t border-border/40 pt-6">
                    <Link href="/login" className="text-sm text-primary font-semibold hover:underline transition-all">
                        Back to login
                    </Link>
                </CardFooter>
            </Card>
        </div>
    );
}
