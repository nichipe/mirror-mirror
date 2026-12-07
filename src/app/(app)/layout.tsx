import { PhotoBackground } from "@/components/photo-background";
import { TabBar } from "@/components/tab-bar";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <PhotoBackground variant="ambient" />
      <main className="safe-top mx-auto min-h-dvh max-w-lg px-5 pb-[calc(6rem+max(0.75rem,env(safe-area-inset-bottom)))]">
        {children}
      </main>
      <TabBar />
    </>
  );
}
