import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { BackLink } from "@/components/fab";
import { OutfitBuilder } from "@/components/outfit/outfit-builder";
import { PageHeader } from "@/components/page-header";
import { getOutfit, listPickerItems } from "@/lib/outfits";

export const metadata: Metadata = { title: "Modifica outfit" };

export default async function EditOutfitPage({ params }: PageProps<"/outfit/[id]/modifica">) {
  const { id } = await params;
  const [outfit, active] = await Promise.all([getOutfit(id), listPickerItems()]);
  if (!outfit) notFound();

  // I capi archiviati dell'outfit restano disponibili, così non spariscono salvando
  const known = new Set(active.map((i) => i.id));
  const items = [
    ...active,
    ...outfit.pieces
      .filter((p) => !known.has(p.item_id))
      .map((p) => ({ id: p.item_id, name: p.name, category: p.category, subcategory: null, thumbUrl: p.thumbUrl })),
  ];

  return (
    <>
      <div className="pt-2">
        <BackLink href={`/outfit/${outfit.id}`}>
          <ChevronLeft className="size-5" /> Annulla
        </BackLink>
      </div>
      <PageHeader title="Modifica outfit" />
      <OutfitBuilder items={items} outfit={outfit} />
    </>
  );
}
