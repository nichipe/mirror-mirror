import { Suspense } from "react";
import { cookies } from "next/headers";
import Link from "next/link";
import { Layers, Pencil, Shirt } from "lucide-react";
import { DailyAdvice } from "@/components/advice/daily-advice";
import { LocationGate } from "@/components/advice/location-gate";
import { PageHeader } from "@/components/page-header";
import { ClearWearButton } from "@/components/wear/wear-buttons";
import { normalizeOccasion } from "@/lib/advice";
import { getCurrentProfile } from "@/lib/auth";
import { from, withFrom } from "@/lib/back";
import { GEO_COOKIE, parseGeo } from "@/lib/geo";
import { getWearOn, isoDay } from "@/lib/wear";

export default async function TodayPage({ searchParams }: PageProps<"/">) {
  const [profile, worn, cookieStore, sp] = await Promise.all([
    getCurrentProfile(),
    getWearOn(isoDay()),
    cookies(),
    searchParams,
  ]);
  const geo = parseGeo(cookieStore.get(GEO_COOKIE)?.value);
  const occasion = normalizeOccasion(sp.occasione);
  const today = new Intl.DateTimeFormat("it-IT", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "Europe/Rome",
  }).format(new Date());

  return (
    <>
      <PageHeader
        title={`Ciao, ${profile.display_name ?? profile.username}`}
        subtitle={<span className="capitalize">{today}</span>}
      />

      <div className="flex flex-col gap-5">
        {/* ── Meteo e consigli del giorno (solo con il permesso di posizione) ── */}
        <LocationGate hasPosition={!!geo} />
        {geo && (
          <Suspense key={occasion} fallback={<AdviceSkeleton />}>
            <DailyAdvice coords={geo} occasion={occasion} wornToday={!!worn} />
          </Suspense>
        )}

        {/* ── Cosa indossi oggi ─────────────────────────────── */}
        {worn ? (
          <section className="glass flex flex-col gap-4 rounded-3xl p-4 shadow-lg shadow-black/5">
            <div>
              <p className="text-xs font-medium text-muted">Oggi indossi</p>
              <h2 className="text-lg font-semibold leading-tight">
                {worn.outfit?.name ?? (worn.items.length === 1 ? "1 capo" : `${worn.items.length} capi`)}
              </h2>
            </div>
            <ul className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
              {worn.items.map((i) => (
                <li key={i.id} className="shrink-0">
                  <Link
                    href={withFrom(`/armadio/${i.id}`, from.today)}
                    title={i.name}
                    className="flex size-20 items-center justify-center rounded-2xl bg-ink/[0.03] p-1.5 dark:bg-white/[0.04]"
                  >
                    {i.thumbUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element -- URL firmato temporaneo dello storage
                      <img src={i.thumbUrl} alt={i.name} className="size-full object-contain" />
                    ) : (
                      <Shirt className="size-7 text-muted" strokeWidth={1.25} />
                    )}
                  </Link>
                </li>
              ))}
            </ul>
            <div className="flex gap-2">
              <Link
                href="/indosso"
                className="inline-flex h-10 items-center gap-1.5 rounded-full bg-ink px-4 text-sm font-medium text-background transition active:scale-95"
              >
                <Pencil className="size-4" /> Cambia
              </Link>
              <ClearWearButton />
            </div>
          </section>
        ) : (
          <section className="glass flex flex-col gap-4 rounded-3xl p-5 shadow-lg shadow-black/5">
            <div>
              <h2 className="text-lg font-semibold">{geo ? "Oppure scegli tu" : "Cosa indossi oggi?"}</h2>
              <p className="mt-1 text-sm text-muted">
                Registralo: servirà a tenere traccia dei capi che usi di più e di quelli dimenticati.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Link
                href="/indosso?tab=outfit"
                className="flex h-12 items-center justify-center gap-2 rounded-2xl bg-ink text-sm font-medium text-background transition active:scale-[0.98]"
              >
                <Layers className="size-4" /> Da un outfit
              </Link>
              <Link
                href="/indosso?tab=capi"
                className="flex h-12 items-center justify-center gap-2 rounded-2xl border border-line bg-surface text-sm font-medium transition active:scale-[0.98]"
              >
                <Shirt className="size-4" /> Capo per capo
              </Link>
            </div>
          </section>
        )}
      </div>
    </>
  );
}

function AdviceSkeleton() {
  return (
    <div className="flex animate-pulse flex-col gap-4" aria-label="Caricamento dei consigli">
      <div className="glass h-[4.5rem] rounded-3xl" />
      <div className="-mx-5 flex gap-3 overflow-hidden px-5 md:mx-0 md:px-0 lg:grid lg:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="glass h-[30rem] w-[min(20rem,82vw)] shrink-0 rounded-3xl lg:w-auto" />
        ))}
      </div>
    </div>
  );
}
