import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { Geist, Geist_Mono, Martel } from "next/font/google";
import { AuthProvider } from "@/components/Auth";
import { Header } from "@/components/Header";
import { Toaster } from "@/components/ui/Toast";
import { SITE_DESCRIPTION, SITE_NAME, SITE_TITLE, SITE_URL } from "@/lib/site";
import "./globals.css";
import Script from "next/script";

// Martel (Indian Type Foundry): a ledger-like serif with Latin and Devanagari drawn together, for titles and big numbers
const display = Martel({ variable: "--kf-display", subsets: ["latin", "devanagari"], weight: ["400", "700", "800"], display: "swap" });
const body = Geist({ variable: "--kf-body", subsets: ["latin"], display: "swap" });
const mono = Geist_Mono({ variable: "--kf-mono", subsets: ["latin"], display: "swap", preload: false });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: SITE_TITLE, template: "%s · Kosh" },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  keywords: ["Kosh", "Kosh portfolio", "Kosh money", "mutual fund tracker", "portfolio tracker India", "multiple demat accounts", "US stocks tracker India", "Zerodha Groww holdings", "Regular vs Direct plan"],
  alternates: { canonical: "/" },
  openGraph: { type: "website", siteName: SITE_NAME, title: SITE_TITLE, description: SITE_DESCRIPTION, url: "/", locale: "en_IN" },
  twitter: { card: "summary_large_image", title: SITE_TITLE, description: SITE_DESCRIPTION },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 } },
  category: "finance",
  ...(process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION ? { verification: { google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION } } : {}),
};

export const viewport: Viewport = { themeColor: "#f8f4ea", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-IN" className={`${display.variable} ${body.variable} ${mono.variable} antialiased`}>
      <body className="min-h-svh">
        <AuthProvider>
          <Suspense fallback={<div className="sticky top-0 z-50 h-16 border-b border-line/70 bg-paper" />}>
            <Header />
          </Suspense>
          {children}
          <Toaster />
        </AuthProvider>
        <Script src="https://ginti.anmolbisht.workers.dev/g.js" strategy="afterInteractive" />
      </body>
    </html>
  );
}
