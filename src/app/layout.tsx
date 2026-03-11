import type { Metadata } from 'next';
import './globals.css';
import { ReactQueryProvider } from "@/components/providers/QueryProvider";
import { Toaster } from 'sonner';

import { ErrorBoundary } from '@/components/shared/ErrorBoundary';
import { MilestoneToastListener } from '@/components/shared/MilestoneToast';
import { OnboardingModal } from '@/components/onboarding/OnboardingModal';

const playfair = { variable: 'font-sans' };
const dmSans = { variable: 'font-sans' };
const jetbrains = { variable: 'font-mono' };

export const metadata: Metadata = {
  title: 'Couple App | Your Relationship Companion',
  description: 'Deepen your relationship in 5 minutes a day.',
  openGraph: {
    title: 'Couple App | Your Relationship Companion',
    description: 'Deepen your relationship in 5 minutes a day.',
    url: 'https://couple.app',
    siteName: 'Couple App',
    locale: 'en_US',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Couple App | Your Relationship Companion',
    description: 'Deepen your relationship in 5 minutes a day.',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${playfair.variable} ${dmSans.variable} ${jetbrains.variable}`}>
      <body className="font-sans antialiased text-foreground bg-background selection:bg-primary/20" suppressHydrationWarning={true}>
        <ErrorBoundary>
          <ReactQueryProvider>
            {children}
            <Toaster position="top-center" richColors closeButton />
            <MilestoneToastListener />
            <OnboardingModal />
          </ReactQueryProvider>
        </ErrorBoundary>
      </body>
    </html>
  );
}
