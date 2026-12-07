import Link from "next/link";
import {
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSnow,
  CloudSun,
  Droplets,
  Sun,
  Wind,
} from "lucide-react";
import { ResetRejectedButton } from "@/components/advice/reset-rejected-button";
import { SuggestionCard } from "@/components/advice/suggestion-card";
import { getDailyAdvice } from "@/lib/advice";
import { ADVICE_OCCASIONS } from "@/lib/advice-engine";
import type { Coords } from "@/lib/geo";
import type { Weather } from "@/lib/weather";

function WeatherIcon({ code, className }: { code: number; className?: string }) {
  const Icon =
    code === 0
      ? Sun
      : code <= 2
        ? CloudSun
        : code === 3
          ? Cloud
          : code <= 48
            ? CloudFog
            : code <= 57
              ? CloudDrizzle
              : code <= 67 || (code >= 80 && code <= 82)
                ? CloudRain
                : code <= 86
                  ? CloudSnow
                  : CloudLightning;
  return <Icon className={className} strokeWidth={1.5} />;
}

const deg = (n: number) => `${Math.round(n)}°`;

export function WeatherStrip({ weather }: { weather: Weather }) {
  return (
    <div className="glass flex items-center gap-4 rounded-3xl px-4 py-3.5 shadow-lg shadow-black/5">
      <WeatherIcon code={weather.code} className="size-11 shrink-0 text-accent" />
      <div className="min-w-0 flex-1">
        <p className="flex items-baseline gap-2">
          <span className="text-2xl font-semibold tabular-nums tracking-tight">{deg(weather.now)}</span>
          <span className="truncate text-sm">{weather.label}</span>
        </p>
        <p className="flex flex-wrap gap-x-3 text-xs text-muted">
          <span className="tabular-nums">
            {deg(weather.min)} / {deg(weather.max)}
          </span>
          <span>percepiti {deg(weather.feelsNow)}</span>
          <span className="inline-flex items-center gap-0.5 tabular-nums">
            <Droplets className="size-3" /> {Math.round(weather.rainChance)}%
          </span>
          <span className="inline-flex items-center gap-0.5 tabular-nums">
            <Wind className="size-3" /> {Math.round(weather.wind)} km/h
          </span>
        </p>
      </div>
    </div>
  );
}

/** Meteo della posizione attuale e le proposte del giorno. */
export async function DailyAdvice({
  coords,
  occasion,
  wornToday,
}: {
  coords: Coords;
  occasion: string;
  wornToday: boolean;
}) {
  const advice = await getDailyAdvice(coords, occasion);

  if (advice.status === "no-weather") {
    return (
      <p className="glass rounded-3xl px-5 py-6 text-center text-sm text-muted shadow-lg shadow-black/5">
        Meteo non disponibile in questo momento: i consigli del giorno torneranno appena possibile.
      </p>
    );
  }

  return (
    <section className="flex flex-col gap-4">
      <WeatherStrip weather={advice.weather} />

      {wornToday ? null : advice.missing ? (
        <p className="glass rounded-3xl px-5 py-6 text-center text-sm text-muted shadow-lg shadow-black/5">
          {advice.missing}
        </p>
      ) : (
        <>
          <div className="flex flex-col gap-2">
            <h2 className="text-sm font-medium">Il tuo outfit del giorno</h2>
            <nav
              aria-label="Occasione"
              className="-mx-5 flex gap-1.5 overflow-x-auto px-5 [scrollbar-width:none] md:mx-0 md:px-0"
            >
              {ADVICE_OCCASIONS.map((o) => (
                <Link
                  key={o}
                  href={o === "Tutti i giorni" ? "/" : `/?occasione=${encodeURIComponent(o)}`}
                  replace
                  scroll={false}
                  aria-current={o === advice.occasion ? "true" : undefined}
                  className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                    o === advice.occasion ? "bg-ink text-background" : "glass shadow-sm"
                  }`}
                >
                  {o}
                </Link>
              ))}
            </nav>
          </div>

          {advice.suggestions.length === 0 ? (
            <div className="glass flex flex-col items-center gap-3 rounded-3xl px-5 py-6 text-center text-sm text-muted shadow-lg shadow-black/5">
              Hai scartato tutte le combinazioni possibili per oggi.
              <ResetRejectedButton />
            </div>
          ) : (
            <div className="-mx-5 flex snap-x snap-mandatory gap-3 overflow-x-auto px-5 pb-2 [scrollbar-width:none] md:mx-0 md:px-0 lg:grid lg:grid-cols-3 lg:overflow-visible">
              {advice.suggestions.map((s, i) => (
                <SuggestionCard
                  key={s.key}
                  index={i}
                  items={s.items}
                  outfit={s.outfit}
                  reasons={s.reasons}
                  alternatives={advice.alternatives}
                />
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}
