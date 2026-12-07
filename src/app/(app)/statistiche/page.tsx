import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, Shirt } from "lucide-react";
import { BackLink } from "@/components/fab";
import { PageHeader } from "@/components/page-header";
import { FORGOTTEN_AFTER_DAYS, daysSince, getWardrobeStats, type StatItem } from "@/lib/wear";

export const metadata: Metadata = { title: "Statistiche" };

const times = (n: number) => (n === 1 ? "1 volta" : `${n} volte`);

function lastWorn(day: string | null) {
  if (!day) return "Mai indossato";
  const d = daysSince(day);
  return d <= 0 ? "Oggi" : d === 1 ? "Ieri" : `${d} giorni fa`;
}

export default async function StatsPage() {
  const stats = await getWardrobeStats();
  const usage = stats.activeItems > 0 ? Math.round((stats.wornItems / stats.activeItems) * 100) : 0;

  return (
    <>
      <div className="pt-2">
        <BackLink href="/">
          <ChevronLeft className="size-5" /> Oggi
        </BackLink>
      </div>
      <PageHeader title="Statistiche" />

      <div className="flex flex-col gap-6">
        <div className="grid grid-cols-3 gap-3">
          <Tile value={stats.daysLogged} label={stats.daysLogged === 1 ? "giorno registrato" : "giorni registrati"} />
          <Tile value={`${stats.wornItems}/${stats.activeItems}`} label="capi indossati" />
          <Tile value={`${usage}%`} label="dell'armadio usato" />
        </div>

        {stats.daysLogged === 0 ? (
          <p className="glass rounded-3xl px-5 py-6 text-center text-sm text-muted shadow-lg shadow-black/5">
            Nessun giorno registrato. Dalla schermata{" "}
            <Link href="/" className="font-medium text-ink underline underline-offset-2">
              Oggi
            </Link>{" "}
            segna cosa indossi: qui vedrai i capi più usati e quelli dimenticati.
          </p>
        ) : (
          <div className="grid gap-6 lg:grid-cols-2">
            <Section title="I più usati" items={stats.mostWorn} detail={(i) => times(i.count)} />
            {stats.leastWorn.length > 0 && (
              <Section title="I meno usati" items={stats.leastWorn} detail={(i) => times(i.count)} />
            )}
          </div>
        )}

        {stats.forgotten.length > 0 && (
          <Section
            title="Dimenticati"
            hint={`mai indossati o fermi da più di ${FORGOTTEN_AFTER_DAYS} giorni · ${stats.forgottenTotal}`}
            items={stats.forgotten}
            detail={(i) => lastWorn(i.lastWornOn)}
            grid
          />
        )}
      </div>
    </>
  );
}

function Tile({ value, label }: { value: string | number; label: string }) {
  return (
    <div className="glass flex flex-col gap-0.5 rounded-3xl px-3 py-4 text-center shadow-lg shadow-black/5">
      <span className="text-2xl font-semibold tabular-nums tracking-tight">{value}</span>
      <span className="text-[11px] leading-tight text-muted">{label}</span>
    </div>
  );
}

function Section({
  title,
  hint,
  items,
  detail,
  grid,
}: {
  title: string;
  hint?: string;
  items: StatItem[];
  detail: (i: StatItem) => string;
  grid?: boolean;
}) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="flex flex-wrap items-baseline gap-x-2 text-sm font-medium">
        {title}
        {hint && <span className="text-xs font-normal text-muted">{hint}</span>}
      </h2>
      {grid ? (
        <ul className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 md:gap-3 lg:grid-cols-6 xl:grid-cols-8">
          {items.map((i) => (
            <li key={i.id}>
              <Link
                href={`/armadio/${i.id}`}
                className="glass flex flex-col overflow-hidden rounded-2xl shadow-md shadow-black/5 transition active:scale-[0.97]"
              >
                <span className="block aspect-square p-2">
                  <Thumb item={i} />
                </span>
                <span className="truncate px-2 text-xs font-medium">{i.name}</span>
                <span className="truncate px-2 pb-2 text-[11px] text-muted">{detail(i)}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <ol className="glass divide-y divide-line/70 rounded-3xl shadow-lg shadow-black/5">
          {items.map((i) => (
            <li key={i.id}>
              <Link href={`/armadio/${i.id}`} className="flex items-center gap-3 px-3 py-2.5 text-sm">
                <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-ink/[0.03] p-1 dark:bg-white/[0.04]">
                  <Thumb item={i} />
                </span>
                <span className="min-w-0 flex-1 truncate font-medium">{i.name}</span>
                <span className="shrink-0 text-xs text-muted">{detail(i)}</span>
              </Link>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function Thumb({ item }: { item: StatItem }) {
  return item.thumbUrl ? (
    // eslint-disable-next-line @next/next/no-img-element -- URL firmato temporaneo dello storage
    <img src={item.thumbUrl} alt="" loading="lazy" className="size-full object-contain" />
  ) : (
    <span className="flex size-full items-center justify-center text-muted">
      <Shirt className="size-6" strokeWidth={1.25} />
    </span>
  );
}
