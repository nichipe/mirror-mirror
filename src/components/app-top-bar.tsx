"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { UserRound } from "lucide-react";
import { MirrorHeaderLogo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";

/** Barra in alto: logo a sinistra (torna a Oggi), tema e profilo a destra. */
export function AppTopBar() {
  const pathname = usePathname();
  const onProfile = pathname.startsWith("/profilo");

  return (
    <header className="sticky top-0 z-30 bg-gradient-to-b from-background/85 via-background/55 to-transparent px-5 pb-3 md:px-8 pt-[calc(env(safe-area-inset-top)+0.75rem)] backdrop-blur-md [mask-image:linear-gradient(to_bottom,black_75%,transparent)]">
      <div className="flex items-center justify-between gap-3">
        <Link href="/" aria-label="Mirror Mirror, vai a Oggi" className="flex items-center">
          <MirrorHeaderLogo height={56} className="h-14 w-auto md:h-16" />
        </Link>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <Link
            href="/profilo"
            aria-label="Profilo"
            aria-current={onProfile ? "page" : undefined}
            className={`flex size-10 items-center justify-center rounded-full shadow-lg shadow-black/5 transition active:scale-95 ${
              onProfile ? "bg-ink text-background" : "glass text-ink"
            }`}
          >
            <UserRound className="size-[18px]" strokeWidth={1.9} />
          </Link>
        </div>
      </div>
    </header>
  );
}
