"use client";

import { useEffect, useMemo, type ReactNode } from "react";
import { FileText, X } from "lucide-react";
import { formatBytes } from "@/shared/lib/utils";

/**
 * Visor de documentos (PDF o imagen) a pantalla casi completa.
 * Acepta un archivo local (antes de subir) o una URL temporal firmada (ya subido).
 */
export function FilePreview({
  file,
  url,
  name,
  title,
  mime,
  footer,
  onClose,
}: {
  file?: File | null;
  url?: string | null;
  name: string;
  title: string;
  mime: string;
  footer?: ReactNode;
  onClose: () => void;
}) {
  const localUrl = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => void (localUrl && URL.revokeObjectURL(localUrl)), [localUrl]);
  const src = localUrl ?? url ?? null;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopImmediatePropagation();
      onClose();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);

  if (!src) return null;
  const isImage = mime.startsWith("image/");

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-6" role="dialog" aria-modal="true" aria-label={`Vista previa: ${name}`}>
      <div className="absolute inset-0 animate-fade-in bg-slate-950/70" onClick={onClose} aria-hidden />
      <div className="relative flex h-[min(92dvh,1000px)] w-full max-w-5xl animate-scale-in flex-col overflow-hidden rounded-lg bg-white shadow-[var(--shadow-pop)]">
        <div className="flex items-center gap-3 border-b border-slate-200 px-4 py-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-brand-50 text-brand-600">
            <FileText className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">{title}</p>
            <p className="truncate text-sm font-semibold text-slate-900" title={name}>
              {name}
              {file && <span className="font-normal text-slate-500"> · {formatBytes(file.size)}</span>}
            </p>
          </div>
          <button type="button" onClick={onClose} className="rounded-md p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900" aria-label="Cerrar vista previa">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="min-h-0 flex-1 bg-slate-100">
          {isImage ? (
            // eslint-disable-next-line @next/next/no-img-element -- vista previa local/firmada
            <img src={src} alt={name} className="h-full w-full object-contain" />
          ) : (
            <iframe src={`${src}#toolbar=1&navpanes=0&view=FitH`} title={name} className="h-full w-full" />
          )}
        </div>
        {footer && <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-4 py-3">{footer}</div>}
      </div>
    </div>
  );
}
