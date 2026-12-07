import { InstallHint } from "@/components/install-hint";
import { LoginBackground } from "@/components/login-background";
import { LookSwitch } from "@/components/look-switch";
import { MirrorLogo } from "@/components/logo";
import { getLook } from "@/lib/look.server";

export default async function AuthLayout({ children }: LayoutProps<"/">) {
  const look = await getLook();
  const photo = look === "photo";

  return (
    <main className="safe-top safe-bottom relative flex min-h-dvh flex-col items-center justify-center px-5 py-16">
      {photo && <LoginBackground />}

      <div className="absolute right-4 top-[calc(env(safe-area-inset-top)+1rem)]">
        <LookSwitch value={look} />
      </div>

      <div
        className={`w-full max-w-sm ${
          photo
            ? "rounded-3xl border border-white/40 bg-surface/75 p-6 shadow-2xl shadow-black/10 backdrop-blur-xl dark:border-white/10 dark:bg-surface/70"
            : ""
        }`}
      >
        <div className="mb-8 flex flex-col items-center gap-3 text-center">
          <MirrorLogo size={64} className={photo ? "" : "ring-1 ring-line"} />
          <h1 className="text-2xl font-semibold tracking-tight">Mirror Mirror</h1>
        </div>
        {children}
        <InstallHint />
      </div>
    </main>
  );
}
