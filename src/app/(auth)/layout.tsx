import { Check } from "lucide-react";
import { Logo } from "@/shared/ui/logo";

const FEATURES = [
  "Agenda de andenes con disponibilidad en tiempo real",
  "Adjunto de facturas y guías de remisión en PDF",
  "Control de placa, conductor y personal de descarga",
  "Trazabilidad completa de cada recepción",
];

/** Patrón técnico sutil (plano de andenes) para el panel institucional. */
function DockPattern() {
  return (
    <svg className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.07]" aria-hidden>
      <defs>
        <pattern id="dock-grid" width="56" height="56" patternUnits="userSpaceOnUse">
          <path d="M56 0H0v56" fill="none" stroke="white" strokeWidth="1" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#dock-grid)" />
    </svg>
  );
}

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  const year = new Date().getFullYear();
  return (
    <div className="grid min-h-dvh bg-white lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] xl:grid-cols-[560px_1fr] lg:has-[.auth-wide]:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] xl:has-[.auth-wide]:grid-cols-[780px_1fr]">
      <main className="flex flex-col px-6 py-8 sm:px-12">
        <Logo />
        <div className="flex flex-1 items-center justify-center py-10">
          <div className="w-full max-w-[400px] has-[.auth-wide]:max-w-[640px]">{children}</div>
        </div>
        <p className="text-xs text-slate-400">© {year} DockTime · Acceso exclusivo para personal autorizado y proveedores registrados.</p>
      </main>

      <aside className="relative hidden overflow-hidden bg-navy-900 lg:flex lg:flex-col lg:justify-between lg:p-14">
        <DockPattern />
        <div className="absolute inset-x-0 top-0 h-1 bg-brand-500" />
        <p className="relative text-xs font-medium uppercase tracking-[0.12em] text-slate-400">Portal de recepción de proveedores</p>

        <div className="relative max-w-lg">
          <h1 className="text-[32px] font-semibold leading-[1.2] tracking-tight text-white">
            Gestión de citas de recepción para su centro de distribución.
          </h1>
          <p className="mt-4 text-[15px] leading-relaxed text-slate-400">
            Coordine las entregas de sus proveedores, evite colas en portería y mantenga el control de cada andén desde un solo lugar.
          </p>
          <ul className="mt-8 space-y-3">
            {FEATURES.map((f) => (
              <li key={f} className="flex items-start gap-3 text-sm text-slate-300">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-500/20 text-brand-300">
                  <Check className="h-3 w-3" strokeWidth={3} />
                </span>
                {f}
              </li>
            ))}
          </ul>
        </div>

        <dl className="relative grid max-w-lg grid-cols-3 gap-6 border-t border-white/10 pt-6">
          {[
            ["24/7", "Reservas en línea"],
            ["PDF", "Documentación digital"],
            ["100%", "Trazabilidad"],
          ].map(([v, l]) => (
            <div key={l}>
              <dt className="text-xl font-semibold text-white">{v}</dt>
              <dd className="mt-0.5 text-xs text-slate-400">{l}</dd>
            </div>
          ))}
        </dl>
      </aside>
    </div>
  );
}
