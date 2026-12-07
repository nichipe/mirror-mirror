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

export function EmptyState({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <div className="glass flex flex-col items-center gap-3 rounded-3xl px-6 py-14 text-center shadow-lg shadow-black/5">
      <div className="text-muted">{icon}</div>
      <h2 className="font-medium">{title}</h2>
      <p className="max-w-xs text-sm text-muted">{children}</p>
    </div>
  );
}
