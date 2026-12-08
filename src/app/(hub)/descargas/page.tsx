import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ClipboardList, FileCheck2, FileSpreadsheet, ListChecks, QrCode, type LucideIcon } from "lucide-react";
import { requireActiveUser } from "@/shared/server/session";

export const metadata: Metadata = { title: "Descargas" };

function Item({ href, icon: Icon, title, text, tag, download }: { href: string; icon: LucideIcon; title: string; text: string; tag: string; download?: boolean }) {
  return (
    <a
      href={href}
      {...(download ? { download: true } : {})}
      className="group flex items-center gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-[var(--shadow-card)] transition hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-md"
    >
      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600 transition group-hover:bg-brand-600 group-hover:text-white">
        <Icon className="h-6 w-6" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[14px] font-bold text-slate-900">{title}</span>
        <span className="block text-[12.5px] text-slate-500">{text}</span>
      </span>
      <span className="rounded-md bg-slate-100 px-2 py-1 text-[11px] font-bold uppercase text-slate-600">{tag}</span>
    </a>
  );
}

export default async function DownloadsPage() {
  await requireActiveUser();
  return (
    <section className="mx-auto max-w-3xl px-4 py-8">
      <Link href="/inicio" className="mb-4 inline-flex items-center gap-1.5 text-[13px] font-medium text-slate-500 hover:text-slate-900">
        <ArrowLeft className="h-4 w-4" /> Inicio
      </Link>
      <h1 className="text-[24px] font-extrabold tracking-tight text-slate-900">Descargas</h1>
      <p className="mb-6 mt-1 text-sm text-slate-500">Reportes de su empresa y documentos de referencia.</p>
      <div className="space-y-3">
        <Item href="/api/exportar/citas" download icon={FileSpreadsheet} title="Reporte de citas" text="Citas de los últimos 90 días y próximas (fecha, horario, andén, placa, conductor)." tag="Excel" />
        <Item href="/api/exportar/solicitudes" download icon={FileCheck2} title="Reporte de solicitudes" text="Estado de cada solicitud y de su documentación." tag="Excel" />
        <Item href="/descargas/requisitos" icon={ListChecks} title="Requisitos documentarios" text="Lista de documentos que solicita Vega por persona, vehículo y carga." tag="PDF" />
        <Item href="/citas" icon={QrCode} title="Códigos QR de mis citas" text="Abra una cita para descargar su código QR de ingreso." tag="QR" />
        <Item href="/solicitudes" icon={ClipboardList} title="Mis solicitudes" text="Documentos cargados y su estado de validación." tag="Portal" />
      </div>
    </section>
  );
}
