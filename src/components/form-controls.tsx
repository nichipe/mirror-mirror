import type { ComponentProps, ReactNode } from "react";

const control =
  "w-full rounded-xl border border-line bg-surface text-base text-ink outline-none transition placeholder:text-muted focus:border-accent focus:ring-2 focus:ring-accent/20";

export function Textarea(props: ComponentProps<"textarea">) {
  return <textarea {...props} className={`${control} min-h-24 px-4 py-3`} />;
}

export function Select({ children, ...props }: ComponentProps<"select">) {
  return (
    <select {...props} className={`${control} h-12 appearance-none px-4`}>
      {children}
    </select>
  );
}

/** Gruppo di campi con titolo, senza <label> (contiene più controlli). */
export function FieldGroup({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: ReactNode;
  error?: string;
  children: ReactNode;
}) {
  return (
    <fieldset className="flex min-w-0 flex-col gap-2 text-sm">
      <legend className="mb-2 flex w-full items-baseline justify-between gap-2 font-medium text-ink">
        {label}
        {hint && <span className="text-xs font-normal text-muted">{hint}</span>}
      </legend>
      {children}
      {error && <span className="text-xs text-red-600 dark:text-red-400">{error}</span>}
    </fieldset>
  );
}

/** Pillola selezionabile: input radio/checkbox nascosto + etichetta. */
export function Chip({
  type = "checkbox",
  children,
  className = "",
  ...input
}: Omit<ComponentProps<"input">, "type"> & { type?: "checkbox" | "radio"; children: ReactNode }) {
  return (
    <label
      className={`inline-flex h-10 cursor-pointer select-none items-center gap-2 rounded-full border border-line bg-surface px-4 text-sm text-ink transition has-[:checked]:border-ink has-[:checked]:bg-ink has-[:checked]:text-background has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent/40 ${className}`}
    >
      <input type={type} className="sr-only" {...input} />
      {children}
    </label>
  );
}

/** Interruttore on/off basato su checkbox. */
export function Toggle({ label, ...input }: Omit<ComponentProps<"input">, "type"> & { label: string }) {
  return (
    <label className="flex h-12 cursor-pointer items-center justify-between gap-3 rounded-xl border border-line bg-surface px-4 text-sm">
      <span className="font-medium">{label}</span>
      <input type="checkbox" className="peer sr-only" {...input} />
      <span className="relative h-7 w-12 rounded-full bg-line transition peer-checked:bg-ink peer-focus-visible:ring-2 peer-focus-visible:ring-accent/40 after:absolute after:left-1 after:top-1 after:size-5 after:rounded-full after:bg-surface after:shadow after:transition peer-checked:after:translate-x-5" />
    </label>
  );
}
