import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { SignalProvider } from "@/components/SignalContext";
import { Navbar } from "@/components/Navbar";
import { MobileNav } from "@/components/MobileNav";
import { PageTransitionWrapper } from "@/components/PageTransitionWrapper";
import { PageTransitionCurtain } from "@/components/PageTransitionCurtain";
import { CookieBanner } from "@/components/CookieBanner";
import { InteractiveCursor } from "@/components/InteractiveCursor";
import { Footer } from "@/components/Footer";

const barlowCondensed = localFont({
  src: [
    {
      path: "./fonts/barlow-condensed-700.woff2",
      weight: "700",
      style: "normal",
    },
    {
      path: "./fonts/barlow-condensed-800.woff2",
      weight: "800",
      style: "normal",
    },
    {
      path: "./fonts/barlow-condensed-900.woff2",
      weight: "900",
      style: "normal",
    },
  ],
  variable: "--font-display",
  display: "swap",
});

const instrumentSerif = localFont({
  src: [
    {
      path: "./fonts/instrument-serif-400.woff2",
      weight: "400",
      style: "normal",
    },
    {
      path: "./fonts/instrument-serif-400-italic.woff2",
      weight: "400",
      style: "italic",
    },
  ],
  variable: "--font-serif",
  display: "swap",
});

const dmSans = localFont({
  src: [
    {
      path: "./fonts/dm-sans-latin.woff2",
      weight: "400 700",
      style: "normal",
    },
  ],
  variable: "--font-sans",
  display: "swap",
});

const ibmPlexMono = localFont({
  src: [
    {
      path: "./fonts/ibm-plex-mono-400.woff2",
      weight: "400",
      style: "normal",
    },
    {
      path: "./fonts/ibm-plex-mono-500.woff2",
      weight: "500",
      style: "normal",
    },
    {
      path: "./fonts/ibm-plex-mono-600.woff2",
      weight: "600",
      style: "normal",
    },
  ],
  variable: "--font-mono",
  display: "swap",
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "CommonGround — Find your space. Plan your time. Make it yours.",
    template: "%s | CommonGround",
  },
  description:
    "Discover parks, open grounds, waterfronts, and community spaces worldwide with live occupancy, visit planning, passes, and host operations.",
  openGraph: {
    title: "CommonGround — Find your space. Plan your time. Make it yours.",
    description:
      "Discover global open spaces, track real-time capacity, book slots or day passes, and contribute civic intelligence.",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`h-full antialiased ${barlowCondensed.variable} ${instrumentSerif.variable} ${dmSans.variable} ${ibmPlexMono.variable}`}
    >
      <body className="min-h-full flex flex-col bg-[var(--cg-cream)] text-[var(--cg-ink)] selection:bg-[var(--cg-coral)] selection:text-[var(--cg-cream)]">
        <SignalProvider>
          <PageTransitionCurtain />
          <InteractiveCursor />
          <Navbar />
          <main className="flex-1 md:pl-14 pb-20 md:pb-0">
            <PageTransitionWrapper>{children}</PageTransitionWrapper>
          </main>
          <Footer />
          <MobileNav />
          <CookieBanner />
        </SignalProvider>
      </body>
    </html>
  );
}
