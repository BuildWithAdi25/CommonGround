"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Compass, Map, CalendarCheck, Users, User } from "lucide-react";

export function MobileNav() {
  const pathname = usePathname();

  const items = [
    { href: "/", label: "Discover", icon: Compass },
    { href: "/explore", label: "Explore", icon: Map },
    { href: "/visits", label: "My Visits", icon: CalendarCheck },
    { href: "/community", label: "Community", icon: Users },
    { href: "/profile", label: "Profile", icon: User },
  ];

  return (
    <nav
      aria-label="Mobile navigation"
      className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-[var(--cg-ink)] text-[var(--cg-cream)] border-t border-white/10"
    >
      <div className="grid grid-cols-5 h-16">
        {items.map(({ href, label, icon: Icon }) => {
          const active = pathname === href;
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
                active
                  ? "text-[var(--cg-coral)]"
                  : "text-[var(--cg-cream)]/70 hover:text-[var(--cg-cream)]"
              }`}
            >
              <Icon className="w-4 h-4" aria-hidden="true" />
              <span>{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
