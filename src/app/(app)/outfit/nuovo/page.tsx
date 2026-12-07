import type { Metadata } from "next";
import { ChevronLeft } from "lucide-react";
import { BackLink } from "@/components/fab";
import { OutfitBuilder } from "@/components/outfit/outfit-builder";
import { PageHeader } from "@/components/page-header";
import { listPickerItems } from "@/lib/outfits";

export const metadata: Metadata = { title: "Nuovo outfit" };

export default async function NewOutfitPage({ searchParams }: PageProps<"/outfit/nuovo">) {
  const sp = await searchParams;
  const itemId = typeof sp.capo === "string" ? sp.capo : undefined;
  const items = await listPickerItems();
  return (
    <>
      <div className="pt-2">
        <BackLink href={itemId ? `/armadio/${itemId}` : "/outfit"}>
          <ChevronLeft className="size-5" /> {itemId ? "Capo" : "Outfit"}
        </BackLink>
      </div>
      <PageHeader title="Nuovo outfit" />
      <OutfitBuilder items={items} initialItemId={itemId} />
    </>
  );
}
