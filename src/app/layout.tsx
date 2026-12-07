import type { Metadata, Viewport } from "next";
import { Toaster } from "sonner";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "DockTime · Gestión de citas de recepción", template: "%s · DockTime" },
  description: "Plataforma empresarial para el agendamiento de citas de recepción de proveedores.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#0f1a2e" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body>
        {children}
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
