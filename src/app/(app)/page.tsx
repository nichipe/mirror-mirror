import Link from "next/link";
import { BarChart3, ChevronRight, CloudSun, Layers, Pencil, Shirt } from "lucide-react";
import { ComingSoon, PageHeader } from "@/components/page-header";
import { ClearWearButton } from "@/components/wear/wear-buttons";
import { getCurrentProfile } from "@/lib/auth";
import { getWearOn, isoDay } from "@/lib/wear";

export default async function TodayPage() {
  const [profile, worn] = await Promise.all([getCurrentProfile(), getWearOn(isoDay())]);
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

      <div className="grid gap-5 lg:grid-cols-2 lg:items-start">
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
                    href={`/armadio/${i.id}`}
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
              <h2 className="text-lg font-semibold">Cosa indossi oggi?</h2>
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

        <div className="flex flex-col gap-5">
          <Link
            href="/statistiche"
            className="glass flex items-center gap-3 rounded-3xl p-4 shadow-lg shadow-black/5 transition active:scale-[0.99]"
          >
            <span className="flex size-10 items-center justify-center rounded-full bg-ink/[0.06] dark:bg-white/10">
              <BarChart3 className="size-5" />
            </span>
            <span className="flex-1">
              <span className="block text-sm font-medium">Statistiche</span>
              <span className="block text-xs text-muted">Capi più usati, meno usati e dimenticati</span>
            </span>
            <ChevronRight className="size-4 text-muted" />
          </Link>
          <ComingSoon icon={<CloudSun className="size-10" strokeWidth={1.5} />} title="Il tuo outfit del giorno" />
        </div>
      </div>
    </>
  );
}
