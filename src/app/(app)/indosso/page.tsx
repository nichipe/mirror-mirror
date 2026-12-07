import type { Metadata } from "next";
import { ChevronLeft } from "lucide-react";
import { BackLink } from "@/components/fab";
import { PageHeader } from "@/components/page-header";
import { WearPicker, type DaySelection } from "@/components/wear/wear-picker";
import { listOutfits, listPickerItems } from "@/lib/outfits";
import { getWearOn, isoDay, type WearEntry } from "@/lib/wear";

export const metadata: Metadata = { title: "Cosa indossi" };

const toSelection = (e: WearEntry | null): DaySelection =>
  e ? { outfitId: e.outfit?.id ?? null, itemIds: e.items.map((i) => i.id) } : null;

export default async function WearPage({ searchParams }: PageProps<"/indosso">) {
  const sp = await searchParams;
  const tab = sp.tab === "capi" ? "items" : sp.tab === "outfit" ? "outfit" : undefined;
  const outfitId = typeof sp.outfit === "string" ? sp.outfit : undefined;
  const day = sp.giorno === "ieri" ? "yesterday" : "today";

  const [outfits, items, today, yesterday] = await Promise.all([
    listOutfits(),
    listPickerItems(),
    getWearOn(isoDay()),
    getWearOn(isoDay(-1)),
  ]);

  return (
    <>
      <div className="pt-2">
        <BackLink href="/">
          <ChevronLeft className="size-5" /> Oggi
        </BackLink>
      </div>
      <PageHeader title="Cosa indossi?" />
      <WearPicker
        outfits={outfits}
        items={items}
        entries={{ today: toSelection(today), yesterday: toSelection(yesterday) }}
        initialDay={day}
        initialTab={tab}
        initialOutfitId={outfitId}
      />
    </>
  );
}
