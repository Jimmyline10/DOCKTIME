import Image from "next/image";
import { BarChart3, CalendarCheck2, ClipboardCheck, ShieldCheck } from "lucide-react";
import { LogoMark } from "@/shared/ui/logo";
import loginBg from "../../../public/images/login-bg.png";

const FEATURES = [
  { icon: ClipboardCheck, title: "Solicitud y documentos", text: "Registre su entrega y adjunte la documentación." },
  { icon: BarChart3, title: "Validación en línea", text: "Siga la aprobación de cada documento en tiempo real." },
  { icon: CalendarCheck2, title: "Cupo con código QR", text: "Elija su horario y presente su QR en portería." },
];

/** Recorte diagonal del panel del formulario sobre la fotografía. */
const DIAGONAL = "polygon(16% 0, 100% 0, 100% 100%, 0 100%)";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  const year = new Date().getFullYear();
  return (
    <div className="relative min-h-dvh overflow-hidden bg-slate-50">
      {/* Fotografía institucional con velo rojo oscuro Vega */}
      <div className="absolute inset-y-0 left-0 hidden w-[64%] lg:block">
        <Image src={loginBg} alt="" fill priority placeholder="blur" sizes="64vw" className="object-cover object-left" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#1a0205]/95 via-[#3d050c]/85 to-brand-900/35" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/40" />
      </div>

      {/* Franja roja y panel claro con corte diagonal */}
      <div
        className="absolute inset-y-0 right-0 hidden w-[56%] bg-gradient-to-b from-brand-500 via-brand-600 to-brand-400/0 lg:block"
        style={{ clipPath: DIAGONAL, transform: "translateX(-14px)" }}
        aria-hidden
      />
      <div
        className="absolute inset-y-0 right-0 hidden w-[56%] bg-gradient-to-br from-slate-50 via-white to-brand-50/60 lg:block"
        style={{ clipPath: DIAGONAL }}
        aria-hidden
      />

      <div className="relative z-10 grid min-h-dvh lg:grid-cols-[1.12fr_1fr] has-[.auth-wide]:lg:grid-cols-[0.9fr_1.1fr]">
        {/* Columna institucional */}
        <aside className="hidden flex-col justify-between px-12 py-12 text-white lg:flex xl:px-16">
          <div className="flex items-center gap-4">
            <LogoMark className="h-14 w-14 rounded-xl shadow-lg shadow-black/40 ring-2 ring-white/20" />
            <div>
              <p className="text-[34px] font-bold leading-none tracking-tight">
                Vega <span className="font-semibold text-brand-300">Connect</span>
              </p>
              <p className="mt-1.5 text-[15px] text-slate-300">Portal de Proveedores</p>
            </div>
          </div>

          <div className="max-w-xl">
            <h1 className="text-[40px] font-bold leading-[1.15] tracking-tight">
              Su conexión con Vega, <span className="text-brand-300">de la solicitud a la entrega</span>
            </h1>
            <p className="mt-4 max-w-lg text-[17px] leading-relaxed text-slate-300">
              Registre su solicitud, cargue sus documentos y reserve su cupo de entrega en nuestro centro de distribución, todo en un solo lugar.
            </p>
            <ul className="mt-10 space-y-4">
              {FEATURES.map(({ icon: Icon, title, text }) => (
                <li key={title} className="flex items-center gap-4">
                  <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/10 backdrop-blur-sm">
                    <Icon className="h-6 w-6 text-white" />
                  </span>
                  <span>
                    <span className="block text-[17px] font-semibold">{title}</span>
                    <span className="block text-sm text-slate-300">{text}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="flex items-center gap-3 text-[15px] text-slate-200">
            <ShieldCheck className="h-5 w-5" />
            <span>Seguro</span>
            <span className="h-4 w-px bg-white/30" />
            <span>Confiable</span>
            <span className="h-4 w-px bg-white/30" />
            <span>Eficiente</span>
          </div>
        </aside>

        {/* Columna del formulario */}
        <main className="flex flex-col px-5 py-6 sm:px-10 lg:py-8">
          <div className="flex items-center justify-between gap-4 lg:justify-end">
            <div className="flex items-center gap-2.5 lg:hidden">
              <LogoMark />
              <span className="text-lg font-bold tracking-tight text-slate-900">
                Vega <span className="text-brand-600">Connect</span>
              </span>
            </div>
            <p className="flex items-center gap-2 text-[13px] text-slate-500">
              <ShieldCheck className="h-4 w-4" /> Acceso seguro al sistema
            </p>
          </div>

          <div className="flex flex-1 items-center justify-center py-8 lg:justify-end lg:pl-10 xl:pr-6">
            <div className="w-full max-w-[520px] rounded-2xl border border-slate-200/80 bg-white p-7 shadow-[0_24px_60px_-24px_rgb(15_26_46/0.35)] sm:p-10 has-[.auth-wide]:max-w-[700px]">
              <span className="mb-7 block h-1 w-14 rounded-full bg-brand-600" />
              {children}
            </div>
          </div>

          <p className="text-center text-xs text-slate-400 lg:text-right">© {year} Vega · Vega Connect. Todos los derechos reservados.</p>
        </main>
      </div>
    </div>
  );
}
