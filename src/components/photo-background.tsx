/**
 * Sfondo fotografico (camerino): versione verticale/orizzontale in base allo schermo e
 * chiara/scura in base al tema. Usa background-image così il browser scarica solo la
 * variante visibile.
 *
 * - `vivid`: foto nitida (pagina di accesso)
 * - `ambient`: foto sfocata e velata, fa da atmosfera dietro ai contenuti dell'app
 */
export function PhotoBackground({ variant = "vivid" }: { variant?: "vivid" | "ambient" }) {
  const ambient = variant === "ambient";
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-background">
      <div
        className={`absolute bg-cover bg-center bg-[url(/brand/login-bg-desktop.webp)] portrait:bg-[url(/brand/login-bg-mobile.webp)] dark:bg-[url(/brand/login-bg-desktop-dark.webp)] dark:portrait:bg-[url(/brand/login-bg-mobile-dark.webp)] ${
          ambient ? "-inset-6 blur-md" : "inset-0"
        }`}
      />
      <div className={`absolute inset-0 ${ambient ? "bg-[var(--veil)]" : "bg-background/15"}`} />
    </div>
  );
}
