import type { Metadata } from "next";
import Link from "next/link";
import { Layers, Plus, SearchX } from "lucide-react";
import { Fab } from "@/components/fab";
import { OutfitCard } from "@/components/outfit/outfit-canvas";
import { PageHeader } from "@/components/page-header";
import { listOutfitOccasions, listOutfits } from "@/lib/outfits";

export const metadata: Metadata = { title: "Outfit" };

export default async function OutfitsPage({ searchParams }: PageProps<"/outfit">) {
  const sp = await searchParams;
  const occasion = typeof sp.occasione === "string" ? sp.occasione : undefined;
  const favorites = sp.preferiti === "1";

  const [outfits, occasions] = await Promise.all([listOutfits({ occasion, favorites }), listOutfitOccasions()]);
  const filtered = Boolean(occasion || favorites);

  const href = (params: { occasione?: string; preferiti?: boolean }) => {
    const q = new URLSearchParams();
    if (params.occasione) q.set("occasione", params.occasione);
    if (params.preferiti) q.set("preferiti", "1");
    const s = q.toString();
    return s ? `/outfit?${s}` : "/outfit";
  };
  const chip = (active: boolean) =>
    `inline-flex h-9 shrink-0 items-center rounded-full border px-4 text-sm transition ${
      active ? "border-ink bg-ink text-background" : "glass border-transparent text-ink"
    }`;

  return (
    <>
      <PageHeader
        title="Outfit"
        subtitle={filtered ? "Filtrati" : outfits.length === 1 ? "1 outfit" : `${outfits.length} outfit`}
      />

      {(outfits.length > 0 || filtered) && (
        <nav
          aria-label="Filtra outfit"
          className="-mx-5 mb-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none] md:-mx-8 md:px-8"
        >
          <Link href={href({})} scroll={false} className={chip(!filtered)}>
            Tutti
          </Link>
          <Link href={href({ occasione: occasion, preferiti: !favorites })} scroll={false} className={chip(favorites)}>
            Preferiti
          </Link>
          {occasions.map((o) => (
            <Link
              key={o}
              href={href({ occasione: occasion === o ? undefined : o, preferiti: favorites })}
              scroll={false}
              className={chip(occasion === o)}
            >
              {o}
            </Link>
          ))}
        </nav>
      )}

      {outfits.length > 0 ? (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-4 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
          {outfits.map((o) => (
            <li key={o.id}>
              <OutfitCard outfit={o} />
            </li>
          ))}
        </ul>
      ) : filtered ? (
        <Empty icon={<SearchX className="size-10" strokeWidth={1.25} />} title="Nessun outfit trovato">
          Prova a cambiare il filtro.
        </Empty>
      ) : (
        <Empty icon={<Layers className="size-10" strokeWidth={1.25} />} title="Nessun outfit, per ora">
          <p>Componi i tuoi abbinamenti scegliendo i capi strato per strato.</p>
          <Link
            href="/outfit/nuovo"
            className="mt-2 inline-flex h-11 items-center gap-2 rounded-full bg-ink px-5 text-sm font-medium text-background"
          >
            <Plus className="size-4" /> Crea il primo outfit
          </Link>
        </Empty>
      )}

      <Fab href="/outfit/nuovo" label="Nuovo outfit">
        <Plus className="size-6" />
      </Fab>
    </>
  );
}

function Empty({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <div className="glass flex flex-col items-center gap-2 rounded-3xl px-6 py-14 text-center text-sm text-muted shadow-lg shadow-black/5">
      <div className="mb-1">{icon}</div>
      <h2 className="text-base font-medium text-ink">{title}</h2>
      {children}
    </div>
  );
}
