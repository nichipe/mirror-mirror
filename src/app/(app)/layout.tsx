import { AppTopBar } from "@/components/app-top-bar";
import { PhotoBackground } from "@/components/photo-background";
import { PushSync } from "@/components/push-sync";
import { TabBar } from "@/components/tab-bar";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <PhotoBackground variant="ambient" />
      <AppTopBar />
      <main className="min-h-dvh px-5 pb-[calc(6rem+max(0.75rem,env(safe-area-inset-bottom)))] md:px-8">
        {children}
      </main>
      <TabBar />
      <PushSync />
    </>
  );
}
