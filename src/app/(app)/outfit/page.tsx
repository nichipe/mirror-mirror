import type { Metadata } from "next";
import { Layers } from "lucide-react";
import { ComingSoon, PageHeader } from "@/components/page-header";

export const metadata: Metadata = { title: "Outfit" };

export default function OutfitsPage() {
  return (
    <>
      <PageHeader title="Outfit" />
      <ComingSoon icon={<Layers className="size-10" strokeWidth={1.5} />} title="Abbinamenti" />
    </>
  );
}
