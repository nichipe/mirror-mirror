import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Archive, ChevronLeft, ChevronRight, Shirt } from "lucide-react";
import { BackLink } from "@/components/fab";
import { OutfitActions, OutfitFavoriteButton } from "@/components/outfit/outfit-actions";
import { OutfitCanvas } from "@/components/outfit/outfit-canvas";
import { WearOutfitButton } from "@/components/wear/wear-buttons";
import { backFrom, from, withFrom } from "@/lib/back";
import { LAYER_SLOTS } from "@/lib/outfit";
import { getOutfit } from "@/lib/outfits";
import { getWearOn, isoDay } from "@/lib/wear";

export async function generateMetadata({ params }: PageProps<"/outfit/[id]">): Promise<Metadata> {
  const outfit = await getOutfit((await params).id);
  return { title: outfit?.name ?? "Outfit" };
}

const slotOrder = (c: string) => LAYER_SLOTS.findIndex((s) => s.id === c);
const slotLabel = (c: string) => LAYER_SLOTS.find((s) => s.id === c)?.label ?? c;

export default async function OutfitPage({ params, searchParams }: PageProps<"/outfit/[id]">) {
  const { id } = await params;
  const back = backFrom((await searchParams).da, { href: "/outfit", label: "Outfit" });
  const [outfit, today] = await Promise.all([getOutfit(id), getWearOn(isoDay())]);
  if (!outfit) notFound();

  const pieces = [...outfit.pieces].sort((a, b) => slotOrder(a.category) - slotOrder(b.category));

  return (
    <article className="flex flex-col gap-5 pt-2">
      <div className="flex items-center justify-between">
        <BackLink href={back.href}>
          <ChevronLeft className="size-5" /> {back.label}
        </BackLink>
        <OutfitFavoriteButton id={outfit.id} favorite={outfit.favorite} />
      </div>

      <div className="flex flex-col gap-5 lg:grid lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:items-start lg:gap-10">
        <div className="glass rounded-[2rem] p-4 shadow-xl shadow-black/10 lg:sticky lg:top-24">
          <OutfitCanvas pieces={outfit.pieces} className="mx-auto max-w-md" />
        </div>

        <div className="flex flex-col gap-5">
          <header>
            <h1 className="text-[1.75rem] font-semibold leading-tight tracking-tight">{outfit.name}</h1>
            <p className="mt-1 text-sm text-muted">
              {[outfit.occasion, pieces.length === 1 ? "1 capo" : `${pieces.length} capi`].filter(Boolean).join(" · ")}
            </p>
          </header>

          <ul className="glass divide-y divide-line/70 rounded-3xl shadow-lg shadow-black/5">
            {pieces.map((p) => (
              <li key={p.item_id}>
                <Link
                  href={withFrom(`/armadio/${p.item_id}`, from.outfit(outfit.id))}
                  className="flex items-center gap-3 px-3 py-2.5 text-sm"
                >
                  <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-ink/[0.03] p-1 dark:bg-white/[0.04]">
                    {p.thumbUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element -- URL firmato temporaneo dello storage
                      <img src={p.thumbUrl} alt="" className="size-full object-contain" />
                    ) : (
                      <Shirt className="size-5 text-muted" strokeWidth={1.25} />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{p.name}</span>
                    <span className="flex items-center gap-1 text-xs text-muted">
                      {slotLabel(p.category)}
                      {p.archived && (
                        <>
                          {" · "}
                          <Archive className="size-3" /> archiviato
                        </>
                      )}
                    </span>
                  </span>
                  <ChevronRight className="size-4 text-muted" />
                </Link>
              </li>
            ))}
          </ul>

          {outfit.notes && (
            <section className="glass rounded-3xl px-4 py-3.5 text-sm shadow-lg shadow-black/5">
              <h2 className="mb-1 text-muted">Note</h2>
              <p className="whitespace-pre-line">{outfit.notes}</p>
            </section>
          )}

          <WearOutfitButton outfitId={outfit.id} wornToday={today?.outfit?.id === outfit.id} />
          <OutfitActions id={outfit.id} />
        </div>
      </div>
    </article>
  );
}
