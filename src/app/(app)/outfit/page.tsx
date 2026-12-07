import type { Metadata } from "next";
import { Layers } from "lucide-react";
import { EmptyState, PageHeader } from "@/components/page-header";

export const metadata: Metadata = { title: "Outfit" };

export default function OutfitsPage() {
  return (
    <>
      <PageHeader title="Outfit" />
      <EmptyState icon={<Layers className="size-10" strokeWidth={1.5} />} title="Nessun abbinamento">
        Qui potrai comporre e salvare i tuoi outfit (Fase 2).
      </EmptyState>
    </>
  );
}
