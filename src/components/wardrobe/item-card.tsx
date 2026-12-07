import Link from "next/link";
import { Heart, Shirt } from "lucide-react";
import { categoryLabel, colorById, type ItemWithImages } from "@/lib/wardrobe";

export function ItemCard({ item }: { item: ItemWithImages }) {
  return (
    <Link
      href={`/armadio/${item.id}`}
      className="glass group flex flex-col overflow-hidden rounded-3xl shadow-lg shadow-black/5 transition active:scale-[0.98]"
    >
      <div className="relative aspect-[4/5] bg-ink/[0.02] dark:bg-white/[0.03]">
        {item.thumbUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- URL firmato temporaneo dello storage
          <img
            src={item.thumbUrl}
            alt=""
            loading="lazy"
            className="size-full object-contain p-3 drop-shadow-[0_8px_12px_rgb(0_0_0/0.12)] transition group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex size-full items-center justify-center text-muted">
            <Shirt className="size-10" strokeWidth={1.25} />
          </div>
        )}
        {item.favorite && (
          <Heart className="absolute right-3 top-3 size-4 fill-accent text-accent" aria-label="Preferito" />
        )}
      </div>
      <div className="flex flex-col gap-1 px-3.5 pb-3.5 pt-1">
        <p className="truncate text-sm font-medium">{item.name}</p>
        <div className="flex items-center gap-1.5">
          <span className="truncate text-xs text-muted">{item.subcategory ?? categoryLabel(item.category)}</span>
          <span className="ml-auto flex -space-x-1">
            {item.colors.slice(0, 3).map((id) => (
              <span
                key={id}
                className="size-3 rounded-full border border-black/10 dark:border-white/20"
                style={{ background: colorById(id)?.hex }}
              />
            ))}
          </span>
        </div>
      </div>
    </Link>
  );
}
