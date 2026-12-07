import { MirrorLogo } from "@/components/logo";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <main className="safe-top safe-bottom flex min-h-dvh flex-col items-center justify-center px-6 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center gap-3 text-center">
          <MirrorLogo className="size-16 rounded-2xl ring-1 ring-line" />
          <h1 className="text-2xl font-semibold tracking-tight">Mirror Mirror</h1>
        </div>
        {children}
      </div>
    </main>
  );
}
