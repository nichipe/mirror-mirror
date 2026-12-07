import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { ServiceWorkerRegister } from "@/components/sw-register";
import { ThemeToggle } from "@/components/theme-toggle";
import { THEME_COLOR } from "@/lib/theme";
import { getTheme } from "@/lib/theme.server";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Mirror Mirror", template: "%s · Mirror Mirror" },
  description: "Organizza il tuo guardaroba, crea abbinamenti e ricevi l'outfit del giorno.",
  applicationName: "Mirror Mirror",
  appleWebApp: { capable: true, title: "Mirror Mirror", statusBarStyle: "default" },
  formatDetection: { telephone: false },
  icons: {
    icon: [{ url: "/icons/favicon-48.png", sizes: "48x48", type: "image/png" }],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
  },
};

export async function generateViewport(): Promise<Viewport> {
  const theme = await getTheme();
  return {
    width: "device-width",
    initialScale: 1,
    viewportFit: "cover",
    themeColor: theme
      ? THEME_COLOR[theme]
      : [
          { media: "(prefers-color-scheme: light)", color: THEME_COLOR.light },
          { media: "(prefers-color-scheme: dark)", color: THEME_COLOR.dark },
        ],
  };
}

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const theme = await getTheme();
  return (
    <html
      lang="it"
      data-theme={theme}
      className={`${geistSans.variable} ${geistMono.variable} antialiased`}
    >
      <body className="min-h-dvh font-sans">
        {children}
        <ThemeToggle className="fixed right-4 top-[calc(env(safe-area-inset-top)+1rem)] z-30" />
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
