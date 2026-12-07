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
