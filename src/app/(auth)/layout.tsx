import { InstallHint } from "@/components/install-hint";
import { MirrorLogo } from "@/components/logo";
import { PhotoBackground } from "@/components/photo-background";
import { ThemeSwitch } from "@/components/theme-switch";
import { getTheme } from "@/lib/theme.server";

export default async function AuthLayout({ children }: LayoutProps<"/">) {
  const theme = await getTheme();

  return (
    <main className="safe-top safe-bottom relative flex min-h-dvh flex-col items-center justify-center px-5 py-16">
      <PhotoBackground />

      <div className="absolute right-4 top-[calc(env(safe-area-inset-top)+1rem)]">
        <ThemeSwitch value={theme} />
      </div>

      <div className="glass w-full max-w-sm rounded-3xl p-6 shadow-2xl shadow-black/10">
        <div className="mb-8 flex flex-col items-center gap-3 text-center">
          <MirrorLogo size={64} />
          <h1 className="text-2xl font-semibold tracking-tight">Mirror Mirror</h1>
        </div>
        {children}
        <InstallHint />
      </div>
    </main>
  );
}
