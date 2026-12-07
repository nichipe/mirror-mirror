import type { Metadata } from "next";
import { Code2, LogOut } from "lucide-react";
import { InstallHint } from "@/components/install-hint";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui";
import { getCurrentProfile } from "@/lib/auth";
import { logout } from "../../(auth)/actions";

export const metadata: Metadata = { title: "Profilo" };

export default async function ProfilePage() {
  const profile = await getCurrentProfile();
  return (
    <div className="mx-auto w-full max-w-xl">
      <PageHeader title="Profilo" />
      <dl className="glass divide-y divide-line/70 rounded-3xl shadow-lg shadow-black/5">
        <Row label="Username" value={`@${profile.username}`} />
        <Row label="Email" value={profile.email ?? "—"} />
      </dl>

      <form action={logout} className="mt-8">
        <Button type="submit" className="glass w-full !bg-[var(--glass)] !text-red-600 dark:!text-red-400">
          <LogOut className="size-5" /> Esci
        </Button>
      </form>
      <InstallHint />

      <p className="mt-10 flex items-center justify-center gap-1.5 text-xs text-muted">
        <Code2 className="size-3.5" />
        Mirror Mirror è open source ·
        <a
          href="https://github.com/nichipe/mirror-mirror"
          target="_blank"
          rel="noreferrer"
          className="underline underline-offset-2 hover:text-ink"
        >
          Codice sorgente
        </a>
      </p>
    </div>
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
