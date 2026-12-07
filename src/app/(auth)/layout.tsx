import { InstallHint } from "@/components/install-hint";
import { MirrorMark } from "@/components/logo";
import { PhotoBackground } from "@/components/photo-background";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <main className="safe-top safe-bottom relative flex min-h-dvh flex-col items-center justify-center px-5 py-12">
      <PhotoBackground />

      <div className="mb-6 flex flex-col items-center gap-3 text-center">
        <MirrorMark height={132} />
        <h1 className="text-3xl font-semibold tracking-tight [text-shadow:0_1px_12px_var(--background)]">
          Mirror Mirror
        </h1>
      </div>

      <div className="glass w-full max-w-sm rounded-3xl p-6 shadow-2xl shadow-black/10">
        {children}
        <InstallHint />
      </div>
    </main>
  );
}
