import { InstallHint } from "@/components/install-hint";
import { MirrorMark } from "@/components/logo";
import { PhotoBackground } from "@/components/photo-background";
import { ThemeToggle } from "@/components/theme-toggle";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <main className="safe-top safe-bottom relative flex min-h-dvh flex-col items-center justify-center px-5 py-12">
      <PhotoBackground />
      <ThemeToggle className="absolute right-4 top-[calc(env(safe-area-inset-top)+1rem)]" />

      <div className="mb-6 flex flex-col items-center text-center">
        <MirrorMark height={132} />
        <h1 className="mt-3 text-3xl font-semibold tracking-tight [text-shadow:0_1px_12px_var(--background)]">
          Mirror Mirror
        </h1>
        <p className="font-script text-[1.75rem] leading-tight text-ink/80 [text-shadow:0_1px_12px_var(--background)]">
          Il tuo armadio nella tua tasca
        </p>
      </div>

      <div className="glass w-full max-w-sm rounded-3xl p-6 shadow-2xl shadow-black/10">
        {children}
        <InstallHint />
      </div>
    </main>
  );
}
