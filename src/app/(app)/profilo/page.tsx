import type { Metadata } from "next";
import { LogOut } from "lucide-react";
import { InstallHint } from "@/components/install-hint";
import { PageHeader } from "@/components/page-header";
import { ThemeSwitch } from "@/components/theme-switch";
import { Button } from "@/components/ui";
import { getCurrentProfile } from "@/lib/auth";
import { getTheme } from "@/lib/theme.server";
import { logout } from "../../(auth)/actions";

export const metadata: Metadata = { title: "Profilo" };

export default async function ProfilePage() {
  const [profile, theme] = await Promise.all([getCurrentProfile(), getTheme()]);
  return (
    <>
      <PageHeader title="Profilo" />
      <dl className="glass divide-y divide-line/70 rounded-3xl shadow-lg shadow-black/5">
        <Row label="Username" value={`@${profile.username}`} />
        <Row label="Email" value={profile.email ?? "—"} />
      </dl>

      <section className="mt-8">
        <h2 className="mb-3 text-sm font-medium text-muted">Tema</h2>
        <ThemeSwitch value={theme} />
      </section>

      <form action={logout} className="mt-8">
        <Button type="submit" className="glass w-full !bg-[var(--glass)] !text-red-600 dark:!text-red-400">
          <LogOut className="size-5" /> Esci
        </Button>
      </form>
      <InstallHint />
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
