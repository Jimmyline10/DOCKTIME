import type { Metadata } from "next";
import { CARGO_DOCS, DOC_LABEL, VEHICLE_DOCS, VISITOR_DOCS } from "@/modules/requests/domain/catalog";
import { requireActiveUser } from "@/shared/server/session";
import { PrintButton } from "./print-button";

export const metadata: Metadata = { title: "Requisitos documentarios" };

const GROUPS = [
  { title: "Conductor", docs: VISITOR_DOCS("driver") },
  { title: "Ayudante / estibador", docs: VISITOR_DOCS("helper") },
  { title: "Vehículo (camión, furgón, tracto)", docs: VEHICLE_DOCS("vehiculo") },
  { title: "Acoplado (semirremolque, plataforma)", docs: VEHICLE_DOCS("acoplado") },
  { title: "Mercadería", docs: CARGO_DOCS },
];

export default async function RequirementsPage() {
  await requireActiveUser();
  return (
    <section className="mx-auto max-w-3xl px-4 py-8 print:p-0">
      <div className="mb-6 flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-brand-600">Vega Connect</p>
          <h1 className="text-[24px] font-extrabold tracking-tight text-slate-900">Requisitos documentarios</h1>
          <p className="mt-1 text-sm text-slate-500">Documentos que debe adjuntar en su solicitud. Formatos: PDF, JPG o PNG (máx. 10 MB).</p>
        </div>
        <PrintButton />
      </div>
      <div className="space-y-4">
        {GROUPS.map((g) => (
          <div key={g.title} className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <p className="border-b border-slate-200 bg-brand-600 px-4 py-2 text-[13px] font-bold uppercase text-white print:bg-slate-200 print:text-slate-900">{g.title}</p>
            <ul className="divide-y divide-slate-100">
              {g.docs.map((d) => (
                <li key={d.kind} className="flex items-center justify-between px-4 py-2.5 text-[13.5px]">
                  <span className="text-slate-800">{DOC_LABEL[d.kind]}</span>
                  <span className={d.required ? "font-bold text-brand-700" : "text-slate-400"}>{d.required ? "Obligatorio" : "Opcional"}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <p className="mt-6 text-xs text-slate-500">
        La solicitud se envía a revisión cuando todos los documentos obligatorios están cargados. Vega valida cada documento; si alguno es observado, podrá
        reemplazarlo y reenviar la solicitud.
      </p>
    </section>
  );
}
