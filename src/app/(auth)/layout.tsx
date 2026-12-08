import Image from "next/image";
import { BarChart3, CalendarCheck2, ClipboardCheck, ShieldCheck } from "lucide-react";
import { LogoMark } from "@/shared/ui/logo";
import loginBg from "../../../public/images/login-bg.png";

const FEATURES = [
  { icon: ClipboardCheck, title: "Solicitud y documentos", text: "Registre su entrega y adjunte la documentación." },
  { icon: BarChart3, title: "Validación en línea", text: "Siga la aprobación de cada documento en tiempo real." },
  { icon: CalendarCheck2, title: "Cupo con código QR", text: "Elija su horario y presente su QR en portería." },
];

/** Panel del formulario (derecha) con borde diagonal hacia la fotografía (lado izquierdo). */
const DIAGONAL = "polygon(12% 0, 100% 0, 100% 100%, 0 100%)";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  const year = new Date().getFullYear();
  return (
    <div className="relative min-h-dvh overflow-hidden bg-slate-900">
      {/* Fotografía del centro de distribución: visible en todas las pantallas */}
      <Image src={loginBg} alt="" fill priority placeholder="blur" sizes="100vw" className="object-cover object-[30%_center]" />
      <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-black/35 lg:bg-gradient-to-r lg:from-black/60 lg:via-black/15 lg:to-transparent" />

      <div className="relative z-10 grid min-h-dvh lg:grid-cols-[1fr_minmax(500px,46%)] has-[.auth-wide]:lg:grid-cols-[1fr_minmax(640px,58%)]">
        {/* Columna del formulario (derecha) */}
        <main className="relative flex flex-col pt-[calc(env(safe-area-inset-top)+22px)] sm:px-10 sm:py-5 lg:order-2 lg:py-8 lg:pl-24 lg:pr-12">
          {/* Franja roja + panel blanco con corte diagonal (solo escritorio) */}
          <div className="absolute inset-0 hidden bg-brand-600 lg:block" style={{ clipPath: DIAGONAL, transform: "translateX(-14px)" }} aria-hidden />
          <div className="absolute inset-0 hidden bg-gradient-to-br from-white via-white to-brand-50 lg:block" style={{ clipPath: DIAGONAL }} aria-hidden />

          <div className="relative flex items-center gap-4 px-6 sm:justify-center sm:px-0 lg:justify-end">
            <div className="flex items-center gap-2.5">
              <LogoMark className="h-11 w-11 rounded-xl shadow-md" />
              <div className="leading-none">
                <p className="text-xl font-extrabold tracking-tight text-white lg:text-slate-900">
                  Vega <span className="text-brand-300 lg:text-brand-600">Connect</span>
                </p>
                <p className="mt-1 text-[12px] text-white/80 lg:text-slate-500">Portal de Proveedores</p>
              </div>
            </div>
          </div>

          {/* Teléfono: mensaje de bienvenida sobre la fotografía, estilo app */}
          <div className="relative px-6 pb-6 pt-8 text-white sm:hidden">
            <p className="inline-flex items-center gap-1.5 rounded-full bg-brand-600/90 px-2.5 py-1 text-[10.5px] font-bold uppercase tracking-wider">
              <ShieldCheck className="h-3.5 w-3.5" /> Centro de distribución Vega
            </p>
            <p className="mt-3 text-[26px] font-extrabold leading-[1.15] tracking-tight drop-shadow">
              Su conexión con Vega, <span className="text-brand-200">de la solicitud a la entrega</span>
            </p>
          </div>

          <div className="relative flex flex-1 items-end justify-center sm:items-center sm:py-6 lg:justify-end">
            <div className="w-full min-h-[64dvh] rounded-t-[30px] bg-white px-6 pb-[calc(env(safe-area-inset-bottom)+20px)] pt-7 shadow-[0_-18px_50px_-20px_rgb(0_0_0/0.6)] sm:min-h-0 sm:max-w-[500px] sm:rounded-2xl sm:border sm:border-white/60 sm:bg-white/[0.97] sm:p-9 sm:shadow-[0_24px_60px_-20px_rgb(0_0_0/0.55)] sm:backdrop-blur lg:border-slate-200/80 lg:shadow-[0_24px_60px_-24px_rgb(15_26_46/0.35)] has-[.auth-wide]:max-w-[700px]">
              <span className="mx-auto -mt-3 mb-5 block h-1.5 w-10 rounded-full bg-slate-200 sm:hidden" />
              <span className="mb-6 hidden h-1 w-14 rounded-full bg-brand-600 sm:block" />
              {children}
              <p className="mt-6 flex items-center justify-center gap-1.5 border-t border-slate-100 pt-4 text-[12px] font-medium text-slate-500">
                <ShieldCheck className="h-4 w-4 text-emerald-600" /> Conexión segura y cifrada
              </p>
              <p className="mt-2 text-center text-[11px] text-slate-400 sm:hidden">© {year} Vega · Vega Connect</p>
            </div>
          </div>

          <p className="relative hidden text-center text-xs text-white/75 sm:block lg:text-right lg:text-slate-400">© {year} Vega · Vega Connect. Todos los derechos reservados.</p>
        </main>

        {/* Columna institucional sobre la fotografía (izquierda) */}
        <aside className="hidden flex-col justify-end px-12 py-12 text-white lg:order-1 lg:flex xl:px-16">
          <div className="mr-auto max-w-xl rounded-2xl border border-white/15 bg-black/35 p-8 backdrop-blur-md">
            <p className="mb-3 inline-flex items-center gap-2 rounded-full bg-brand-600 px-3 py-1 text-[12px] font-bold uppercase tracking-wide">
              <ShieldCheck className="h-4 w-4" /> Centro de distribución Vega
            </p>
            <h1 className="text-[34px] font-bold leading-[1.15] tracking-tight">
              Su conexión con Vega, <span className="text-brand-300">de la solicitud a la entrega</span>
            </h1>
            <ul className="mt-7 space-y-4">
              {FEATURES.map(({ icon: Icon, title, text }) => (
                <li key={title} className="flex items-center gap-4">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-brand-600 shadow-lg shadow-black/30">
                    <Icon className="h-6 w-6 text-white" />
                  </span>
                  <span>
                    <span className="block text-[16px] font-semibold">{title}</span>
                    <span className="block text-sm text-white/75">{text}</span>
                  </span>
                </li>
              ))}
            </ul>
            <div className="mt-7 flex items-center gap-3 border-t border-white/15 pt-5 text-[14px] text-white/85">
              <span>Seguro</span>
              <span className="h-4 w-px bg-white/30" />
              <span>Confiable</span>
              <span className="h-4 w-px bg-white/30" />
              <span>Eficiente</span>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
