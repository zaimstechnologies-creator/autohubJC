import type { Metadata } from 'next';
import { ThemeProvider } from '@/components/ThemeProvider';
import './globals.css';
import { Geist } from "next/font/google";
import { cn } from "@/lib/utils";
const geist = Geist({subsets:['latin'],variable:'--font-sans'});

export const metadata: Metadata = {
  title: 'Al Shaheen Auto Hub - Enterprise Workshop, AI Diagnostics & Lounge TV System',
  description: 'Premier automotive precision engineering, AI mechanical diagnostics, 60" lounge TV broadcast with smart audio ducking, and mobile vehicle tracking in Lahore, Pakistan.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={cn("font-sans", geist.variable)} suppressHydrationWarning>
      <body
        className="min-h-screen bg-background text-foreground transition-colors duration-200"
      >
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
