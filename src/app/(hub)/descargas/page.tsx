import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  ClipboardList,
  Download,
  FileCheck2,
  FileSpreadsheet,
  FolderDown,
  ListChecks,
  QrCode,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/shared/lib/utils";
import { requireActiveUser } from "@/shared/server/session";

export const metadata: Metadata = { title: "Descargas" };

const TONES = {
  green: { band: "from-emerald-500 to-teal-600", soft: "bg-emerald-50 text-emerald-700 ring-emerald-200", btn: "bg-emerald-600 hover:bg-emerald-700 shadow-emerald-600/25" },
  blue: { band: "from-sky-500 to-blue-600", soft: "bg-sky-50 text-sky-700 ring-sky-200", btn: "bg-sky-600 hover:bg-sky-700 shadow-sky-600/25" },
  amber: { band: "from-amber-400 to-orange-500", soft: "bg-amber-50 text-amber-700 ring-amber-200", btn: "bg-orange-500 hover:bg-orange-600 shadow-orange-500/25" },
  violet: { band: "from-violet-500 to-purple-600", soft: "bg-violet-50 text-violet-700 ring-violet-200", btn: "bg-violet-600 hover:bg-violet-700 shadow-violet-600/25" },
  red: { band: "from-brand-500 to-brand-700", soft: "bg-brand-50 text-brand-700 ring-brand-200", btn: "bg-brand-600 hover:bg-brand-700 shadow-brand-600/25" },
};
type Tone = keyof typeof TONES;

/** Reporte descargable: tarjeta grande con franja de color y botón de descarga. */
function ReportCard({ href, icon: Icon, title, text, tag, tone, fields }: { href: string; icon: LucideIcon; title: string; text: string; tag: string; tone: Tone; fields: string[] }) {
  const t = TONES[tone];
  return (
    <div className="group relative flex flex-col overflow-hidden rounded-2xl bg-white shadow-[var(--shadow-card)] ring-1 ring-slate-200 transition hover:-translate-y-0.5 hover:shadow-lg">
      <div className={cn("relative flex items-center gap-3 bg-gradient-to-br px-5 py-4 text-white", t.band)}>
        <span className="pointer-events-none absolute -right-6 -top-8 h-24 w-24 rounded-full bg-white/15" aria-hidden />
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white/20 ring-1 ring-inset ring-white/30">
          <Icon className="h-6 w-6" />
        </span>
        <div className="relative min-w-0 flex-1">
          <p className="text-[16px] font-extrabold leading-tight">{title}</p>
          <p className="text-[12px] text-white/85">{text}</p>
        </div>
        <span className="relative rounded-full bg-white/95 px-2.5 py-1 text-[10.5px] font-extrabold uppercase tracking-wide text-slate-800">{tag}</span>
      </div>
      <div className="flex flex-1 flex-col gap-4 p-5">
        <div>
          <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">Incluye</p>
          <div className="flex flex-wrap gap-1.5">
            {fields.map((f) => (
              <span key={f} className={cn("rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold ring-1 ring-inset", t.soft)}>
                {f}
              </span>
            ))}
          </div>
        </div>
        <a
          href={href}
          download
          className={cn("mt-auto inline-flex h-11 items-center justify-center gap-2 rounded-xl text-[14px] font-bold text-white shadow-md transition", t.btn)}
        >
          <Download className="h-4 w-4" /> Descargar Excel
        </a>
      </div>
    </div>
  );
}

/** Acceso rápido: tarjeta compacta con ícono de color. */
function LinkCard({ href, icon: Icon, title, text, tag, tone }: { href: string; icon: LucideIcon; title: string; text: string; tag: string; tone: Tone }) {
  const t = TONES[tone];
  return (
    <Link
      href={href}
      className="group flex items-center gap-4 rounded-2xl bg-white p-4 shadow-[var(--shadow-card)] ring-1 ring-slate-200 transition hover:-translate-y-0.5 hover:shadow-lg hover:ring-slate-300"
    >
      <span className={cn("flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-white shadow-md", t.band)}>
        <Icon className="h-6 w-6" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="text-[14.5px] font-extrabold text-slate-900">{title}</span>
          <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase ring-1 ring-inset", t.soft)}>{tag}</span>
        </span>
        <span className="mt-0.5 block text-[12.5px] leading-snug text-slate-500">{text}</span>
      </span>
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-500 transition group-hover:bg-brand-600 group-hover:text-white">
        <ArrowRight className="h-4 w-4" />
      </span>
    </Link>
  );
}

export default async function DownloadsPage() {
  const user = await requireActiveUser();
  return (
    <section className="mx-auto max-w-5xl px-4 py-6 sm:py-8">
      <Link href="/inicio" className="mb-4 inline-flex items-center gap-1.5 text-[13px] font-medium text-slate-500 hover:text-slate-900">
        <ArrowLeft className="h-4 w-4" /> Inicio
      </Link>

      {/* Encabezado */}
      <div className="relative mb-7 overflow-hidden rounded-3xl bg-gradient-to-br from-brand-600 via-brand-700 to-brand-900 px-6 py-7 text-white shadow-xl shadow-brand-900/20 sm:px-8">
        <span className="pointer-events-none absolute -right-10 -top-16 h-56 w-56 rounded-full bg-white/10" aria-hidden />
        <span className="pointer-events-none absolute -bottom-20 right-32 h-44 w-44 rounded-full bg-white/[0.06]" aria-hidden />
        <FolderDown className="pointer-events-none absolute bottom-3 right-6 hidden h-28 w-28 text-white/10 sm:block" aria-hidden />
        <div className="relative flex items-center gap-4">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/20 ring-1 ring-inset ring-white/30">
            <FolderDown className="h-7 w-7" />
          </span>
          <div className="min-w-0">
            <h1 className="text-[26px] font-extrabold leading-tight tracking-tight">Centro de descargas</h1>
            <p className="text-[13.5px] text-white/85">Reportes de su empresa y documentos de referencia de Vega.</p>
          </div>
        </div>
        <div className="relative mt-5 flex flex-wrap gap-2 text-[12px] font-semibold">
          {user.company && <span className="rounded-full bg-white/15 px-3 py-1 ring-1 ring-inset ring-white/25">{user.company.businessName}</span>}
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 ring-1 ring-inset ring-white/25">
            <ShieldCheck className="h-3.5 w-3.5" /> Solo datos de su empresa
          </span>
        </div>
      </div>

      {/* Reportes */}
      <h2 className="mb-3 flex items-center gap-2 text-[13px] font-extrabold uppercase tracking-wider text-slate-500">
        <span className="h-4 w-1 rounded-full bg-brand-600" /> Reportes en Excel
      </h2>
      <div className="mb-8 grid gap-4 md:grid-cols-2">
        <ReportCard
          href="/api/exportar/citas"
          icon={FileSpreadsheet}
          title="Reporte de citas"
          text="Últimos 90 días y próximas"
          tag="Excel"
          tone="green"
          fields={["N° de cita", "Fecha y horario", "Estado", "Andén", "Placa", "Conductor y DNI", "Pallets"]}
        />
        <ReportCard
          href="/api/exportar/solicitudes"
          icon={FileCheck2}
          title="Reporte de solicitudes"
          text="Estado y documentación"
          tag="Excel"
          tone="blue"
          fields={["N° de solicitud", "Estado", "Motivo", "Categoría", "Documentos aprobados", "Fechas"]}
        />
      </div>

      {/* Accesos */}
      <h2 className="mb-3 flex items-center gap-2 text-[13px] font-extrabold uppercase tracking-wider text-slate-500">
        <span className="h-4 w-1 rounded-full bg-brand-600" /> Documentos y accesos
      </h2>
      <div className="grid gap-3 md:grid-cols-3">
        <LinkCard href="/descargas/requisitos" icon={ListChecks} title="Requisitos" text="Documentos que pide Vega por persona, vehículo y carga." tag="PDF" tone="amber" />
        <LinkCard href="/citas" icon={QrCode} title="Códigos QR" text="Abra una cita para descargar su QR de ingreso." tag="QR" tone="violet" />
        <LinkCard href="/solicitudes" icon={ClipboardList} title="Mis solicitudes" text="Documentos cargados y su estado de validación." tag="Portal" tone="red" />
      </div>
    </section>
  );
}
