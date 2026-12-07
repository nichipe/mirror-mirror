import { CloudSun } from "lucide-react";
import { EmptyState, PageHeader } from "@/components/page-header";
import { getCurrentProfile } from "@/lib/auth";

export default async function TodayPage() {
  const profile = await getCurrentProfile();
  const today = new Intl.DateTimeFormat("it-IT", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "Europe/Rome",
  }).format(new Date());

  return (
    <>
      <PageHeader title={`Ciao, ${profile.display_name ?? profile.username}`} subtitle={<span className="capitalize">{today}</span>} />
      <EmptyState icon={<CloudSun className="size-10" strokeWidth={1.5} />} title="Il tuo outfit del giorno">
        Qui troverai i consigli basati su meteo e rotazione dei capi (Fase 4).
      </EmptyState>
    </>
  );
}
