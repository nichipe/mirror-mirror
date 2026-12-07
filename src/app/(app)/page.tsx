import { CloudSun } from "lucide-react";
import { ComingSoon, PageHeader } from "@/components/page-header";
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
      <ComingSoon icon={<CloudSun className="size-10" strokeWidth={1.5} />} title="Il tuo outfit del giorno" />
    </>
  );
}
