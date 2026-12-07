import type { Metadata } from "next";
import { LogOut } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui";
import { getCurrentProfile } from "@/lib/auth";
import { logout } from "../../(auth)/actions";

export const metadata: Metadata = { title: "Profilo" };

export default async function ProfilePage() {
  const profile = await getCurrentProfile();
  return (
    <>
      <PageHeader title="Profilo" />
      <dl className="divide-y divide-line rounded-2xl border border-line bg-surface">
        <Row label="Username" value={`@${profile.username}`} />
        <Row label="Email" value={profile.email ?? "—"} />
      </dl>
      <form action={logout} className="mt-8">
        <Button type="submit" className="w-full bg-transparent !text-red-600 ring-1 ring-line">
          <LogOut className="size-5" /> Esci
        </Button>
      </form>
    </>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 px-4 py-3.5 text-sm">
      <dt className="text-muted">{label}</dt>
      <dd className="truncate font-medium">{value}</dd>
    </div>
  );
}
