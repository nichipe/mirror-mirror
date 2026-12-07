import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { BackLink } from "@/components/fab";
import { PageHeader } from "@/components/page-header";
import { ItemEditor } from "@/components/wardrobe/item-editor";
import { getCurrentProfile } from "@/lib/auth";
import { getItem, getItemSuggestions } from "@/lib/items";

export const metadata: Metadata = { title: "Modifica capo" };

export default async function EditItemPage({ params }: PageProps<"/armadio/[id]/modifica">) {
  const { id } = await params;
  const [profile, item, suggestions] = await Promise.all([
    getCurrentProfile(),
    getItem(id),
    getItemSuggestions(),
  ]);
  if (!item) notFound();

  return (
    <>
      <div className="pt-2">
        <BackLink href={`/armadio/${item.id}`}>
          <ChevronLeft className="size-5" /> Annulla
        </BackLink>
      </div>
      <PageHeader title="Modifica capo" />
      <ItemEditor userId={profile.id} item={item} imageUrl={item.imageUrl} suggestions={suggestions} />
    </>
  );
}
