"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Layers, Shirt, Sun, UserRound } from "lucide-react";

const TABS = [
  { href: "/", label: "Oggi", icon: Sun },
  { href: "/armadio", label: "Armadio", icon: Shirt },
  { href: "/outfit", label: "Outfit", icon: Layers },
  { href: "/profilo", label: "Profilo", icon: UserRound },
];

export function TabBar() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Navigazione principale"
      className="safe-bottom fixed inset-x-0 bottom-0 z-20 border-t border-line bg-background/90 backdrop-blur-lg"
    >
      <ul className="mx-auto grid max-w-lg grid-cols-4">
        {TABS.map(({ href, label, icon: Icon }) => {
          const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium transition ${
                  active ? "text-ink" : "text-muted"
                }`}
              >
                <Icon className="size-6" strokeWidth={active ? 2.25 : 1.75} />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
