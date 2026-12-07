import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Archive, ChevronLeft, Droplets, Shirt } from "lucide-react";
import { BackLink } from "@/components/fab";
import { FavoriteButton, ItemActions } from "@/components/wardrobe/item-actions";
import { getItem } from "@/lib/items";
import {
  FORMALITY_LABELS,
  WARMTH_LABELS,
  categoryLabel,
  colorById,
  seasonLabel,
} from "@/lib/wardrobe";

export async function generateMetadata({ params }: PageProps<"/armadio/[id]">): Promise<Metadata> {
  const item = await getItem((await params).id);
  return { title: item?.name ?? "Capo" };
}

const euro = new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR" });
const date = new Intl.DateTimeFormat("it-IT", { day: "numeric", month: "long", year: "numeric" });

export default async function ItemPage({ params }: PageProps<"/armadio/[id]">) {
  const { id } = await params;
  const item = await getItem(id);
  if (!item) notFound();

  const subtitle = [item.subcategory ?? categoryLabel(item.category), item.brand].filter(Boolean).join(" · ");
  const details: [string, React.ReactNode][] = [
    ["Categoria", categoryLabel(item.category)],
    ["Calore", <Meter key="w" value={item.warmth} label={WARMTH_LABELS[item.warmth - 1]} />],
    ["Stile", <Meter key="f" value={item.formality} label={FORMALITY_LABELS[item.formality - 1]} />],
  ];
  if (item.pattern) details.push(["Fantasia", item.pattern]);
  if (item.material) details.push(["Materiale", item.material]);
  if (item.size) details.push(["Taglia", item.size]);
  if (item.price != null) details.push(["Prezzo", euro.format(Number(item.price))]);
  if (item.purchased_on) details.push(["Acquistato il", date.format(new Date(item.purchased_on))]);

  return (
    <article className="flex flex-col gap-5 pt-4">
      <div className="flex items-center justify-between pr-12">
        <BackLink href="/armadio">
          <ChevronLeft className="size-5" /> Armadio
        </BackLink>
        <FavoriteButton id={item.id} favorite={item.favorite} />
      </div>

      <div className="glass relative aspect-square overflow-hidden rounded-[2rem] shadow-xl shadow-black/10">
        {item.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- URL firmato temporaneo dello storage
          <img
            src={item.imageUrl}
            alt={item.name}
            className="size-full object-contain p-6 drop-shadow-[0_16px_24px_rgb(0_0_0/0.15)]"
          />
        ) : (
          <div className="flex size-full items-center justify-center text-muted">
            <Shirt className="size-16" strokeWidth={1} />
          </div>
        )}
        {item.archived_at && (
          <span className="glass absolute left-4 top-4 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium">
            <Archive className="size-3.5" /> Archiviato
          </span>
        )}
      </div>

      <header>
        <h1 className="text-[1.75rem] font-semibold leading-tight tracking-tight">{item.name}</h1>
        <p className="mt-1 text-sm text-muted">{subtitle}</p>
      </header>

      {(item.colors.length > 0 || item.seasons.length > 0 || item.waterproof) && (
        <div className="flex flex-wrap gap-2">
          {item.colors.map((id) => {
            const c = colorById(id);
            return (
              <span key={id} className="glass inline-flex h-8 items-center gap-2 rounded-full pl-1.5 pr-3 text-xs">
                <span
                  className="size-5 rounded-full border border-black/10 dark:border-white/20"
                  style={{ background: c?.hex }}
                />
                {c?.label ?? id}
              </span>
            );
          })}
          {item.seasons.map((s) => (
            <span key={s} className="glass inline-flex h-8 items-center rounded-full px-3 text-xs">
              {seasonLabel(s)}
            </span>
          ))}
          {item.waterproof && (
            <span className="glass inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs">
              <Droplets className="size-3.5" /> Impermeabile
            </span>
          )}
        </div>
      )}

      <dl className="glass divide-y divide-line/70 rounded-3xl shadow-lg shadow-black/5">
        {details.map(([label, value]) => (
          <div key={label} className="flex items-center justify-between gap-4 px-4 py-3.5 text-sm">
            <dt className="text-muted">{label}</dt>
            <dd className="text-right font-medium">{value}</dd>
          </div>
        ))}
      </dl>

      {item.notes && (
        <section className="glass rounded-3xl px-4 py-3.5 text-sm shadow-lg shadow-black/5">
          <h2 className="mb-1 text-muted">Note</h2>
          <p className="whitespace-pre-line">{item.notes}</p>
        </section>
      )}

      <section className="glass flex items-center justify-between rounded-3xl px-4 py-3.5 text-sm shadow-lg shadow-black/5">
        <span className="text-muted">Utilizzi e costo per utilizzo</span>
        <span className="rounded-full bg-ink/[0.07] px-3 py-1 text-xs font-medium text-muted dark:bg-white/10">
          In arrivo
        </span>
      </section>

      <ItemActions id={item.id} archived={Boolean(item.archived_at)} />
    </article>
  );
}

function Meter({ value, label }: { value: number; label: string }) {
  return (
    <span className="inline-flex items-center gap-2">
      {label}
      <span className="flex gap-0.5" aria-hidden>
        {[1, 2, 3, 4, 5].map((i) => (
          <span key={i} className={`h-1.5 w-3 rounded-full ${i <= value ? "bg-ink" : "bg-line"}`} />
        ))}
      </span>
    </span>
  );
}
