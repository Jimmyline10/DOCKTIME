"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Eye, FileText, Loader2 } from "lucide-react";
import { DOC_STATUS_META, type DocKind } from "@/modules/requests/domain/catalog";
import { FilePreview } from "@/modules/requests/ui/file-preview";
import { cn } from "@/shared/lib/utils";
import { gateDocumentUrlAction } from "../actions";
import type { GateDoc } from "../queries";

export const DOC_SHORT: Record<DocKind, string> = {
  dni: "DNI",
  licencia: "Licencia de conducir",
  sctr: "SCTR",
  induccion: "Inducción de seguridad",
  tarjeta_propiedad: "Tarjeta de propiedad",
  soat: "SOAT",
  revision_tecnica: "Revisión técnica",
  guia_remision: "Guía de remisión",
  orden_compra: "Orden de compra",
  factura: "Factura",
  otro: "Otro documento",
};

const STATUS_STYLE = {
  approved: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  in_review: "bg-amber-50 text-amber-700 ring-amber-200",
  rejected: "bg-red-50 text-red-700 ring-red-200",
};

/** Fila de documento en la ficha de portería: tipo, número, estado y botón para verlo. */
export function GateDocRow({ doc }: { doc: GateDoc }) {
  const [url, setUrl] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const open = () =>
    start(async () => {
      const res = await gateDocumentUrlAction(doc.id, doc.source);
      if (res.ok) setUrl(res.data.url);
      else toast.error(res.error);
    });

  return (
    <>
      <button
        type="button"
        onClick={open}
        disabled={pending}
        className="flex w-full items-center gap-3 rounded-xl bg-white px-3 py-2.5 text-left shadow-sm ring-1 ring-slate-200 transition active:scale-[0.99] disabled:opacity-70"
      >
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-red-50 text-red-600">
          <FileText className="h-4 w-4" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[13px] font-bold leading-tight text-slate-900">{DOC_SHORT[doc.kind]}</span>
          <span className="block truncate text-[11.5px] text-slate-500">{doc.number ? <span className="font-mono font-semibold text-slate-700">{doc.number}</span> : doc.file_name}</span>
        </span>
        <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-[10.5px] font-bold ring-1 ring-inset", STATUS_STYLE[doc.status])}>{DOC_STATUS_META[doc.status].label}</span>
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-brand-600">
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Eye className="h-4 w-4" />}
        </span>
      </button>
      {url && <FilePreview url={url} name={doc.file_name} mime={doc.mime} title={DOC_SHORT[doc.kind]} onClose={() => setUrl(null)} />}
    </>
  );
}
