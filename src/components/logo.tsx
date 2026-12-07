/** Icona dell'app (specchio) — stessa grafica di public/icon.svg. */
export function MirrorLogo({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 512 512" aria-hidden="true" className={className}>
      <rect width="512" height="512" rx="112" fill="#1c1917" />
      <g fill="none" stroke="#f7f5f2" strokeLinecap="round" strokeLinejoin="round">
        <ellipse cx="248" cy="226" rx="86" ry="116" strokeWidth="22" />
        <path d="M214 178l-26 34M242 182l-48 64" strokeWidth="16" opacity=".55" />
        <path d="M248 342v42M196 396h104" strokeWidth="22" />
      </g>
      <path d="M362 112l9 25 25 9-25 9-9 25-9-25-25-9 25-9z" fill="#f59e0b" />
    </svg>
  );
}
