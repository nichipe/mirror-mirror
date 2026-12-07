import Link from "next/link";
import { Heart, Shirt } from "lucide-react";
import { withFrom } from "@/lib/back";
import { CANVAS_RATIO, type Outfit, type OutfitPiece } from "@/lib/outfit";

/** Stile del riquadro (quadrato, lato w) di un capo nella tela, in percentuale. */
export function pieceBox(p: Pick<OutfitPiece, "x" | "y" | "w" | "z">) {
  const h = p.w * CANVAS_RATIO; // lato del quadrato rispetto all'altezza della tela
  return {
    left: `${(p.x - p.w / 2) * 100}%`,
    top: `${(p.y - h / 2) * 100}%`,
    width: `${p.w * 100}%`,
    height: `${h * 100}%`,
    zIndex: p.z,
  };
}

/** Composizione dell'outfit (solo visualizzazione). */
export function OutfitCanvas({
  pieces,
  className = "",
  lazy = false,
}: {
  pieces: OutfitPiece[];
  className?: string;
  lazy?: boolean;
}) {
  return (
    <div className={`relative aspect-[3/4] w-full overflow-hidden ${className}`}>
      {pieces.map((p) => (
        <div key={p.item_id} className="absolute" style={pieceBox(p)}>
          {p.thumbUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- URL firmato temporaneo dello storage
            <img
              src={p.thumbUrl}
              alt={p.name}
              loading={lazy ? "lazy" : undefined}
              draggable={false}
              className="size-full object-contain drop-shadow-[0_10px_14px_rgb(0_0_0/0.16)]"
            />
          ) : (
            <div className="flex size-full items-center justify-center text-muted">
              <Shirt className="size-1/3" strokeWidth={1} />
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

export function OutfitCard({ outfit, da }: { outfit: Outfit; da?: string }) {
  return (
    <Link
      href={withFrom(`/outfit/${outfit.id}`, da)}
      className="glass group flex flex-col overflow-hidden rounded-3xl shadow-lg shadow-black/5 transition active:scale-[0.98]"
    >
      <div className="relative bg-ink/[0.02] p-2 dark:bg-white/[0.03]">
        <OutfitCanvas pieces={outfit.pieces} lazy className="transition group-hover:scale-[1.02]" />
        {outfit.favorite && (
          <Heart className="absolute right-3 top-3 size-4 fill-accent text-accent" aria-label="Preferito" />
        )}
      </div>
      <div className="flex flex-col gap-0.5 px-3.5 pb-3.5 pt-1">
        <p className="truncate text-sm font-medium">{outfit.name}</p>
        <p className="truncate text-xs text-muted">
          {[outfit.occasion, outfit.pieces.length === 1 ? "1 capo" : `${outfit.pieces.length} capi`]
            .filter(Boolean)
            .join(" · ")}
        </p>
      </div>
    </Link>
  );
}
