import { CalendarCheck2, FileCheck2, ShieldCheck, Truck } from "lucide-react";
import { Logo } from "@/shared/ui/logo";

const FEATURES = [
  { icon: CalendarCheck2, title: "Agenda en tiempo real", text: "Visualice los espacios libres de recepción y reserve en segundos." },
  { icon: FileCheck2, title: "Documentación digital", text: "Adjunte facturas y guías de remisión en PDF antes de su llegada." },
  { icon: Truck, title: "Control de transporte", text: "Registre placa, conductor y estibadores para un ingreso ágil." },
  { icon: ShieldCheck, title: "Acceso seguro por empresa", text: "Cada proveedor accede únicamente a la información de su empresa." },
];

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      <aside className="grid-bg relative hidden overflow-hidden border-r border-ink-700 bg-ink-900 lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div className="pointer-events-none absolute -left-40 top-20 h-[480px] w-[480px] rounded-full bg-brand-500/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-40 right-0 h-[420px] w-[420px] rounded-full bg-accent-500/10 blur-3xl" />
        <div className="relative">
          <Logo />
        </div>
        <div className="relative max-w-lg">
          <p className="label-caps text-brand-400">Portal de proveedores</p>
          <h1 className="mt-3 text-4xl font-black leading-tight text-white">
            Programe sus entregas con <span className="text-brand-400">precisión</span> y sin esperas.
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-slate-400">
            DockTime centraliza el agendamiento de citas de recepción entre su empresa y nuestro centro de distribución.
          </p>
          <ul className="mt-10 grid gap-5">
            {FEATURES.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex gap-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-ink-800 text-brand-400 ring-1 ring-ink-600">
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-bold uppercase tracking-wide text-slate-100">{title}</p>
                  <p className="text-sm text-slate-400">{text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-xs text-slate-500">© {new Date().getFullYear()} DockTime · Plataforma B2B de gestión de recepción</p>
      </aside>
      <main className="flex items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-md">
          <div className="mb-8 lg:hidden">
            <Logo />
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}
