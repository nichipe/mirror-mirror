import Image from "next/image";

/** Logo dell'app (generato da design/brand/logo.jpeg con scripts/generate-brand.mjs). */
export function MirrorLogo({ size = 64, className = "" }: { size?: number; className?: string }) {
  return (
    <Image
      src="/brand/logo.webp"
      alt=""
      width={size}
      height={size}
      priority
      className={`rounded-[22%] ring-1 ring-black/5 dark:ring-white/15 ${className}`}
    />
  );
}

/** Solo il simbolo (specchio scontornato, sfondo trasparente): da appoggiare sulle foto. */
export function MirrorMark({ height = 128, className = "" }: { height?: number; className?: string }) {
  const width = Math.round((height * 307) / 480);
  return (
    <Image
      src="/brand/logo-mark.webp"
      alt=""
      width={width}
      height={height}
      priority
      className={`drop-shadow-[0_12px_24px_rgb(0_0_0/0.18)] ${className}`}
    />
  );
}

/** Specchio con la scritta "Mirror mirror…" sul vetro (pagine di accesso). */
export function MirrorLoginLogo({ height = 200, className = "" }: { height?: number; className?: string }) {
  return (
    <Image
      src="/brand/logo-login.webp"
      alt="Mirror Mirror"
      width={Math.round((height * 404) / 640)}
      height={height}
      priority
      className={`drop-shadow-[0_16px_28px_rgb(0_0_0/0.2)] ${className}`}
    />
  );
}

/**
 * Specchio con la scritta a lato, per la barra in alto dell'app. Nel tema chiaro la scritta
 * è in bronzo scuro (più leggibile), nel tema scuro dorata.
 */
export function MirrorHeaderLogo({ height = 28, className = "" }: { height?: number; className?: string }) {
  const width = Math.round((height * 956) / 120);
  const common = `drop-shadow-[0_6px_12px_rgb(0_0_0/0.15)] ${className}`;
  return (
    <>
      <Image
        src="/brand/logo-header-light.webp"
        alt="Mirror Mirror"
        width={width}
        height={height}
        priority
        className={`dark:hidden ${common}`}
      />
      <Image
        src="/brand/logo-header.webp"
        alt="Mirror Mirror"
        width={width}
        height={height}
        priority
        className={`hidden dark:block ${common}`}
      />
    </>
  );
}
