import type { Metadata } from "next";
import { ChevronLeft } from "lucide-react";
import { BackLink } from "@/components/fab";
import { PageHeader } from "@/components/page-header";
import { ItemEditor } from "@/components/wardrobe/item-editor";
import { getCurrentProfile } from "@/lib/auth";

export const metadata: Metadata = { title: "Nuovo capo" };

export default async function NewItemPage() {
  const profile = await getCurrentProfile();
  return (
    <>
      <div className="pt-4">
        <BackLink href="/armadio">
          <ChevronLeft className="size-5" /> Armadio
        </BackLink>
      </div>
      <PageHeader title="Nuovo capo" />
      <ItemEditor userId={profile.id} />
    </>
  );
}
