import type { Metadata } from "next";
import {
  Barlow_Condensed,
  Instrument_Serif,
  DM_Sans,
  IBM_Plex_Mono,
} from "next/font/google";
import "./globals.css";

const barlowCondensed = Barlow_Condensed({
  weight: ["700", "800", "900"],
  subsets: ["latin"],
  variable: "--font-display",
  display: "swap",
});

const instrumentSerif = Instrument_Serif({
  weight: "400",
  style: ["normal", "italic"],
  subsets: ["latin"],
  variable: "--font-serif",
  display: "swap",
});

const dmSans = DM_Sans({
  weight: ["400", "500", "600", "700"],
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const ibmPlexMono = IBM_Plex_Mono({
  weight: ["400", "500", "600"],
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});
import { SignalProvider } from "@/components/SignalContext";
import { Navbar } from "@/components/Navbar";
import { MobileNav } from "@/components/MobileNav";
import { PageTransitionWrapper } from "@/components/PageTransitionWrapper";
import { PageTransitionCurtain } from "@/components/PageTransitionCurtain";
import { CookieBanner } from "@/components/CookieBanner";
import { InteractiveCursor } from "@/components/InteractiveCursor";
import Link from "next/link";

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
          <footer className="md:pl-14 bg-[var(--cg-ink)] text-[var(--cg-cream)] px-6 sm:px-10 lg:px-14 py-14 border-t border-white/10">
            <div className="max-w-7xl mx-auto grid md:grid-cols-12 gap-10 items-start">
              <div className="md:col-span-6">
                <div className="font-display text-5xl sm:text-7xl leading-[0.84] text-[var(--cg-cream)]">
                  COMMON
                  <br />
                  GROUND
                </div>
              </div>
              <div className="md:col-span-6 grid sm:grid-cols-2 gap-8 text-sm">
                <div className="space-y-2">
                  <p className="text-xs text-[var(--cg-cream)]/60">Contact & Legal</p>
                  <p className="font-display text-lg tracking-wide">
                    HELLO@COMMONGROUND.ORG
                  </p>
                  <p className="text-xs text-[var(--cg-cream)]/70">
                    Global Open-Space Network · Civic &amp; Operator SaaS
                  </p>
                  <div className="flex flex-wrap gap-4 pt-2 text-xs">
                    <Link href="/privacy" className="underline hover:text-[var(--cg-coral)]">
                      Privacy Policy
                    </Link>
                    <Link href="/terms" className="underline hover:text-[var(--cg-coral)]">
                      Terms &amp; Conditions
                    </Link>
                  </div>
                </div>
                <div className="space-y-2">
                  <p className="text-xs text-[var(--cg-cream)]/60">Explore</p>
                  <ul className="space-y-1 font-display text-lg tracking-wide">
                    <li>
                      <Link href="/explore" className="hover:text-[var(--cg-coral)] transition-colors">
                        EXPLORE
                      </Link>
                    </li>
                    <li>
                      <Link href="/pricing" className="hover:text-[var(--cg-coral)] transition-colors">
                        PRICING
                      </Link>
                    </li>
                    <li>
                      <Link href="/operator" className="hover:text-[var(--cg-coral)] transition-colors">
                        OPERATOR
                      </Link>
                    </li>
                    <li>
                      <Link href="/parkability" className="hover:text-[var(--cg-coral)] transition-colors">
                        PARKABILITY
                      </Link>
                    </li>
                    <li>
                      <Link href="/civicsignal" className="hover:text-[var(--cg-coral)] transition-colors">
                        CIVICSIGNAL
                      </Link>
                    </li>
                    <li>
                      <Link href="/profile" className="hover:text-[var(--cg-coral)] transition-colors">
                        PROFILE
                      </Link>
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          </footer>
          <MobileNav />
          <CookieBanner />
        </SignalProvider>
      </body>
    </html>
  );
}
