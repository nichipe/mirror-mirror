import type { Metadata } from "next";
import { Shirt } from "lucide-react";
import { ComingSoon, PageHeader } from "@/components/page-header";

export const metadata: Metadata = { title: "Armadio" };

export default function WardrobePage() {
  return (
    <>
      <PageHeader title="Armadio" />
      <ComingSoon icon={<Shirt className="size-10" strokeWidth={1.5} />} title="Vestiti, scarpe e accessori" />
    </>
  );
}
