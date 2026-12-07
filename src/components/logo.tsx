import Image from "next/image";

// I loghi sono già webp della misura giusta (scripts/generate-brand.mjs): serviti così come
// sono, senza l'ottimizzatore di Next, che ne terrebbe in cache le vecchie versioni.

/** Specchio con la scritta "Mirror mirror…" sul vetro (pagine di accesso). */
export function MirrorLoginLogo({ height = 200, className = "" }: { height?: number; className?: string }) {
  return (
    <Image
      src="/brand/logo-login.webp"
      alt="Mirror Mirror"
      width={Math.round((height * 404) / 640)}
      height={height}
      priority
      unoptimized
      className={`drop-shadow-[0_16px_28px_rgb(0_0_0/0.2)] ${className}`}
    />
  );
}

/**
 * Specchio con la scritta a lato, per la barra in alto dell'app. Nel tema chiaro la scritta
 * è in bronzo scuro (più leggibile), nel tema scuro dorata.
 */
export function MirrorHeaderLogo({ height = 32, className = "" }: { height?: number; className?: string }) {
  const width = Math.round((height * 880) / 153);
  const common = `drop-shadow-[0_6px_12px_rgb(0_0_0/0.15)] ${className}`;
  return (
    <>
      <Image
        src="/brand/logo-header-light.webp"
        alt="Mirror Mirror"
        width={width}
        height={height}
        priority
        unoptimized
        className={`dark:hidden ${common}`}
      />
      <Image
        src="/brand/logo-header.webp"
        alt="Mirror Mirror"
        width={width}
        height={height}
        priority
        unoptimized
        className={`hidden dark:block ${common}`}
      />
    </>
  );
}
