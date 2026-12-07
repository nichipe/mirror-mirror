import type { ReactNode } from "react";

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: ReactNode; action?: ReactNode }) {
  return (
    <header className="flex items-end justify-between gap-4 pb-6 pt-6">
      <div>
        {subtitle && <p className="text-sm text-muted">{subtitle}</p>}
        <h1 className="text-[2rem] font-semibold leading-tight tracking-tight">{title}</h1>
      </div>
      {action}
    </header>
  );
}

/** Segnaposto per le sezioni non ancora disponibili. */
export function ComingSoon({ icon, title }: { icon: ReactNode; title: string }) {
  return (
    <div className="glass flex flex-col items-center gap-3 rounded-3xl px-6 py-14 text-center shadow-lg shadow-black/5">
      <div className="text-muted">{icon}</div>
      <h2 className="font-medium">{title}</h2>
      <span className="rounded-full bg-ink/[0.07] px-3 py-1 text-xs font-medium text-muted dark:bg-white/10">
        In arrivo
      </span>
    </div>
  );
}
