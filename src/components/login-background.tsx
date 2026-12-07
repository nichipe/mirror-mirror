/**
 * Foto di sfondo della pagina di accesso: versione orizzontale/verticale in base allo
 * schermo e chiara/scura in base al tema del sistema.
 */
export function LoginBackground() {
  return (
    <div aria-hidden className="fixed inset-0 -z-10 overflow-hidden bg-background">
      <picture>
        <source
          media="(orientation: portrait) and (prefers-color-scheme: dark)"
          srcSet="/brand/login-bg-mobile-dark.webp"
        />
        <source media="(orientation: portrait)" srcSet="/brand/login-bg-mobile.webp" />
        <source media="(prefers-color-scheme: dark)" srcSet="/brand/login-bg-desktop-dark.webp" />
        <img
          src="/brand/login-bg-desktop.webp"
          alt=""
          fetchPriority="high"
          className="size-full object-cover"
        />
      </picture>
      {/* Velo leggero per uniformare il contrasto dietro al modulo */}
      <div className="absolute inset-0 bg-background/20" />
    </div>
  );
}
