import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { Toaster } from "sonner";
import { PwaRegister } from "@/shared/ui/pwa-register";
import "./globals.css";

// Fuentes autoalojadas por Next (sin petición bloqueante a Google en el navegador).
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const mono = JetBrains_Mono({ subsets: ["latin"], weight: ["500", "600"], variable: "--font-jetbrains", display: "swap" });

export const metadata: Metadata = {
  title: { default: "DockTime · Gestión de citas de recepción", template: "%s · DockTime" },
  description: "Plataforma empresarial para el agendamiento de citas de recepción de proveedores.",
  robots: { index: false, follow: false },
  applicationName: "DockTime",
  appleWebApp: { capable: true, title: "DockTime", statusBarStyle: "black-translucent" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = { themeColor: "#0f1a2e", width: "device-width", initialScale: 1 };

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
