import type { Metadata } from "next";
import { Shirt } from "lucide-react";
import { EmptyState, PageHeader } from "@/components/page-header";

export const metadata: Metadata = { title: "Armadio" };

export default function WardrobePage() {
  return (
    <>
      <PageHeader title="Armadio" />
      <EmptyState icon={<Shirt className="size-10" strokeWidth={1.5} />} title="Il tuo armadio è vuoto">
        Presto potrai aggiungere vestiti, scarpe e accessori con una foto (Fase 1).
      </EmptyState>
    </>
  );
}
