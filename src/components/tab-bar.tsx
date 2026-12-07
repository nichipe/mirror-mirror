"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, Layers, Shirt, Sun } from "lucide-react";

const TABS = [
  { href: "/", label: "Oggi", icon: Sun },
  { href: "/armadio", label: "Armadio", icon: Shirt },
  { href: "/outfit", label: "Outfit", icon: Layers },
  { href: "/statistiche", label: "Statistiche", icon: BarChart3 },
];

export function TabBar() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Navigazione principale"
      className="glass fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-20 mx-auto max-w-sm rounded-[1.75rem] shadow-xl shadow-black/10"
    >
      <ul className="grid grid-cols-4 px-1">
        {TABS.map(({ href, label, icon: Icon }) => {
          const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`my-1.5 flex h-14 flex-col items-center justify-center gap-0.5 rounded-3xl text-[11px] font-medium transition ${
                  active ? "bg-ink/[0.07] text-ink dark:bg-white/10" : "text-muted"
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
