import type { Metadata } from "next";
import { Suspense } from "react";
import { Inter } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/providers/theme-provider";
import { InstituteProvider } from "@/components/providers/institute-provider";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/sonner";
import { AppShell } from "@/components/shell/app-shell";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "ClassFlow — White-Label Student Management System",
  description:
    "Modern student management platform for home tuitions, coaching institutes, and small-to-mid schools.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={inter.variable}
      suppressHydrationWarning
    >
      <body className="font-sans antialiased bg-background text-foreground">
        <ThemeProvider
          attribute="class"
          defaultTheme="light"
          enableSystem={false}
          disableTransitionOnChange
        >
          <InstituteProvider>
            <TooltipProvider delayDuration={150}>
              <Suspense fallback={<div className="min-h-dvh bg-background" />}>
                <AppShell>{children}</AppShell>
              </Suspense>
              <Toaster />
            </TooltipProvider>
          </InstituteProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
