import type { Metadata } from "next";
import Link from "next/link";
import { Plus, SearchX, Shirt } from "lucide-react";
import { Fab } from "@/components/fab";
import { PageHeader } from "@/components/page-header";
import { ItemCard } from "@/components/wardrobe/item-card";
import { WardrobeFilters } from "@/components/wardrobe/wardrobe-filters";
import { countItems, listItems, listUsedColors } from "@/lib/items";
import { CATEGORY_IDS, COLORS, SEASONS, type Category, type ColorId, type Season } from "@/lib/wardrobe";

export const metadata: Metadata = { title: "Armadio" };

export default async function WardrobePage({ searchParams }: PageProps<"/armadio">) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q : undefined;
  const cat =
    typeof sp.cat === "string" && (CATEGORY_IDS as string[]).includes(sp.cat) ? (sp.cat as Category) : undefined;
  const archived = sp.archived === "1";
  const color = COLORS.find((c) => c.id === sp.colore)?.id as ColorId | undefined;
  const season = SEASONS.find((s) => s.id === sp.stagione)?.id as Season | undefined;

  const [items, counts, colors] = await Promise.all([
    listItems({ q, category: cat, archived, color, season }),
    countItems(),
    listUsedColors(),
  ]);
  const filtered = Boolean(q || cat || archived || color || season);

  return (
    <>
      <PageHeader title="Armadio" subtitle={counts.active === 1 ? "1 capo" : `${counts.active} capi`} />

      {counts.active + counts.archived > 0 && <WardrobeFilters archivedCount={counts.archived} colors={colors} />}

      {items.length > 0 ? (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-4 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
          {items.map((item) => (
            <li key={item.id}>
              <ItemCard item={item} />
            </li>
          ))}
        </ul>
      ) : filtered ? (
        <Empty icon={<SearchX className="size-10" strokeWidth={1.25} />} title="Nessun capo trovato">
          {archived ? "Non hai capi archiviati." : "Prova a cambiare la ricerca o il filtro."}
        </Empty>
      ) : (
        <Empty icon={<Shirt className="size-10" strokeWidth={1.25} />} title="Il tuo armadio è vuoto">
          <Link
            href="/armadio/nuovo"
            className="mt-2 inline-flex h-11 items-center gap-2 rounded-full bg-ink px-5 text-sm font-medium text-background"
          >
            <Plus className="size-4" /> Aggiungi il primo capo
          </Link>
        </Empty>
      )}

      <Fab href="/armadio/nuovo" label="Aggiungi capo">
        <Plus className="size-6" />
      </Fab>
    </>
  );
}

function Empty({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <div className="glass flex flex-col items-center gap-3 rounded-3xl px-6 py-14 text-center text-sm shadow-lg shadow-black/5">
      <div className="text-muted">{icon}</div>
      <h2 className="text-base font-medium">{title}</h2>
      <div className="text-muted">{children}</div>
    </div>
  );
}
