import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { Toaster } from "sonner";
import { PwaRegister } from "@/shared/ui/pwa-register";
import "./globals.css";

// Fuentes autoalojadas por Next (sin petición bloqueante a Google en el navegador).
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const mono = JetBrains_Mono({ subsets: ["latin"], weight: ["500", "600"], variable: "--font-jetbrains", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Vega Connect · Portal de proveedores", template: "%s · Vega Connect" },
  description: "Portal de proveedores de Vega: solicitudes, documentos y citas de entrega.",
  robots: { index: false, follow: false },
  applicationName: "Vega Connect",
  appleWebApp: { capable: true, title: "Vega Connect", statusBarStyle: "black-translucent" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = { themeColor: "#e30613", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={`${inter.variable} ${mono.variable}`}>
      <body>
        {children}
        <PwaRegister />
        <Toaster
          theme="light"
          position="top-right"
          richColors
          closeButton
          toastOptions={{ classNames: { toast: "!rounded-lg !border-slate-200 !shadow-[var(--shadow-pop)] !text-[13px]" } }}
        />
      </body>
    </html>
  );
}
