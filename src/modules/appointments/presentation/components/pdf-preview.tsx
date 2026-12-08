"use client";

import { useEffect, useMemo } from "react";
import { Download, FileText, X } from "lucide-react";
import { formatBytes } from "@/shared/lib/utils";

/**
 * Vista previa local de un PDF ANTES de subirlo: el archivo no sale del equipo,
 * se muestra desde memoria (URL temporal) y se libera al cerrar.
 */
export function PdfPreview({ file, title, onClose }: { file: File | null; title: string; onClose: () => void }) {
  const url = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url]);

  useEffect(() => {
    if (!file) return;
    // Captura Escape antes que el modal de la cita, para cerrar solo la vista previa.
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopImmediatePropagation();
      e.stopPropagation();
      onClose();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [file, onClose]);

  if (!file || !url) return null;

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-6" role="dialog" aria-modal="true" aria-label={`Vista previa: ${file.name}`}>
      <div className="absolute inset-0 animate-fade-in bg-slate-950/70" onClick={onClose} aria-hidden />
      <div className="relative flex h-[min(92dvh,1000px)] w-full max-w-5xl animate-scale-in flex-col overflow-hidden rounded-lg bg-white shadow-[var(--shadow-pop)]">
        <div className="flex items-center gap-3 border-b border-slate-200 px-4 py-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-red-50 text-red-600">
            <FileText className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">Vista previa · {title}</p>
            <p className="truncate text-sm font-semibold text-slate-900" title={file.name}>
              {file.name} <span className="font-normal text-slate-500">· {formatBytes(file.size)}</span>
            </p>
          </div>
          <a
            href={url}
            download={file.name}
            className="hidden h-9 items-center gap-2 rounded-md border border-slate-300 px-3 text-[13px] font-medium text-slate-700 hover:bg-slate-50 sm:flex"
          >
            <Download className="h-4 w-4" /> Descargar
          </a>
          <button type="button" onClick={onClose} className="rounded-md p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900" aria-label="Cerrar vista previa">
            <X className="h-5 w-5" />
          </button>
        </div>
        <iframe src={`${url}#toolbar=1&navpanes=0&view=FitH`} title={`Vista previa de ${file.name}`} className="min-h-0 flex-1 bg-slate-100" />
        <div className="border-t border-slate-200 bg-slate-50 px-4 py-2 text-xs text-slate-500">
          Verifique que el documento sea el correcto. Aún no se ha subido: se enviará al pulsar <b>Programar cita</b>.
        </div>
      </div>
    </div>
  );
}
