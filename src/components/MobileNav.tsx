"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Compass,
  Map,
  CalendarCheck,
  CreditCard,
  Building2,
  Users,
  User,
  ShieldCheck,
} from "lucide-react";
import { useSignals } from "./SignalContext";

export function MobileNav() {
  const pathname = usePathname();
  const { user } = useSignals();

  const items = useMemo(() => {
    const base = [
      { href: "/", label: "Discover", icon: Compass },
      { href: "/explore", label: "Explore", icon: Map },
      { href: "/visits", label: "Visits", icon: CalendarCheck },
      { href: "/pricing", label: "Pricing", icon: CreditCard },
      { href: "/operator", label: "Operator", icon: Building2 },
      { href: "/community", label: "Community", icon: Users },
      { href: "/profile", label: "Profile", icon: User },
    ];
    if (user?.role === "admin") {
      base.push({ href: "/admin", label: "Admin", icon: ShieldCheck });
    }
    return base;
  }, [user]);

  return (
    <nav
      aria-label="Mobile navigation"
      className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-[var(--cg-ink)] text-[var(--cg-cream)] border-t border-white/10"
    >
      <div className="grid grid-flow-col auto-cols-[minmax(56px,1fr)] overflow-x-auto h-16">
        {items.map(({ href, label, icon: Icon }) => {
          const active = pathname === href;
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={`flex flex-col items-center justify-center gap-1 px-1.5 text-[10px] font-medium transition-colors whitespace-nowrap ${
                active
                  ? "text-[var(--cg-coral)]"
                  : "text-[var(--cg-cream)]/70 hover:text-[var(--cg-cream)]"
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
