import { SITE_URL } from "@/lib/site";
import type { Metadata, Viewport } from "next";
import { Inter, Lora } from "next/font/google";
import "./globals.css";
import SessionProvider from "@/components/SessionProvider";
import { ThemeProvider } from "@/components/ThemeProvider";
import Sidebar from "@/components/Sidebar";
import DesktopHeader from "@/components/DesktopHeader";
import PushNotificationSetup from "@/components/PushNotificationSetup";
import MobileTabBar from "@/components/MobileTabBar";
import { Toaster } from "sonner";

const inter = Inter({ subsets: ["latin"], variable: "--font-sans" });
const lora = Lora({ subsets: ["latin"], variable: "--font-serif" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "Selapp — Sermones y Reflexiones",
  description:
    "Tu fe continúa después del amén. Organiza tus sermones, versículos y reflexiones.",
  manifest: "/manifest.json",
  icons: {
    icon: [{url:"/vuelo/favicon.svg",type:"image/svg+xml"},{url:"/vuelo/favicon-32.png",sizes:"32x32",type:"image/png"}],
    apple: "/vuelo/apple-touch-180.png",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FCF9F2" },
    { media: "(prefers-color-scheme: dark)", color: "#171818" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" suppressHydrationWarning>
      <body
        className={`${inter.variable} ${lora.variable} font-sans min-h-screen flex flex-col bg-background text-foreground antialiased selection:bg-accent/20 selection:text-foreground transition-colors duration-200`}
      >
        <SessionProvider>
          <ThemeProvider
            attribute="class"
            defaultTheme="system"
            enableSystem
            disableTransitionOnChange
          >
            <Sidebar />
            <DesktopHeader />
            <PushNotificationSetup />
            <div className="flex-1 pb-20 sm:pb-0">
              {children}
            </div>
            <MobileTabBar />
            <Toaster
              richColors
              position="top-right"
              closeButton
              toastOptions={{
                classNames: {
                  toast: "font-sans border-border shadow-lg rounded-xl",
                  description: "text-muted-foreground",
                  actionButton: "bg-primary text-primary-foreground font-medium",
                  cancelButton: "bg-muted text-muted-foreground",
                  closeButton: "border-border text-foreground hover:bg-muted",
                },
              }}
            />
          </ThemeProvider>
        </SessionProvider>
      </body>
    </html>
  );
}
