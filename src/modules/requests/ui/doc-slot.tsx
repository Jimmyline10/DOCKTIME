"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Check, Eye, FileUp, Loader2, Trash2, X } from "lucide-react";
import { getSupabaseBrowserClient } from "@/shared/lib/supabase/browser";
import { cn, formatBytes } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { Field, Input, Textarea } from "@/shared/ui/form";
import { Modal } from "@/shared/ui/modal";
import { Badge } from "@/shared/ui/primitives";
import { DOC_LABEL, DOC_STATUS_META, REQUEST_BUCKET, type DocKind, type OwnerKind } from "../domain/catalog";
import type { RequestDocument } from "../server/queries";
import { deleteDocumentAction, documentUrlAction, registerDocumentAction, reviewDocumentAction } from "../server/actions";
import { FilePreview } from "./file-preview";
import { extFor, validateDocFile, type AllowedMime } from "./file-utils";

export interface DocSlotProps {
  requestId: string;
  companyId: string;
  ownerKind: OwnerKind;
  visitorId?: string;
  vehicleId?: string;
  kind: DocKind;
  required: boolean;
  numbered?: boolean;
  doc?: RequestDocument;
  /** El proveedor puede cargar / reemplazar (solicitud en borrador u observada). */
  editable: boolean;
  /** El administrador puede aprobar / rechazar (solicitud en revisión). */
  reviewable: boolean;
}

/** Una fila de documento: cargar con vista previa, ver, eliminar y revisar. */
export function DocSlot(p: DocSlotProps) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [pick, setPick] = useState<{ file: File; mime: AllowedMime } | null>(null);
  const [docNumber, setDocNumber] = useState("");
  const [numberError, setNumberError] = useState<string>();
  const [view, setView] = useState<string | null>(null);
  const [reject, setReject] = useState(false);
  const [reason, setReason] = useState("");
  const [uploading, setUploading] = useState(false);
  const [pending, start] = useTransition();

  const doc = p.doc;
  const canReplace = p.editable && (!doc || doc.status !== "approved");

  async function onPick(file: File | undefined) {
    if (input.current) input.current.value = "";
    if (!file) return;
    const v = await validateDocFile(file);
    if (!v.ok) return void toast.error(v.error);
    setDocNumber("");
    setNumberError(undefined);
    setPick({ file, mime: v.mime });
  }

  async function upload() {
    if (!pick) return;
    const num = docNumber.trim().toUpperCase();
    if (p.numbered && !/^[A-Z0-9-]{3,30}$/.test(num)) {
      setNumberError("Ingrese el número del documento (3 a 30 caracteres: letras, números y guiones)");
      return;
    }
    setUploading(true);
    const sb = getSupabaseBrowserClient();
    try {
      const path = `${p.companyId}/${p.requestId}/${crypto.randomUUID()}.${extFor(pick.mime)}`;
      const up = await sb.storage.from(REQUEST_BUCKET).upload(path, pick.file, { contentType: pick.mime, upsert: false, cacheControl: "3600" });
      if (up.error) throw new Error("No se pudo subir el archivo. Verifique su conexión e intente nuevamente.");
      // Reemplazo: el archivo nuevo ya está arriba; recién ahora se retira el anterior (si no está aprobado).
      if (doc) {
        const del = await deleteDocumentAction(p.requestId, doc.id);
        if (!del.ok) {
          await sb.storage.from(REQUEST_BUCKET).remove([path]);
          throw new Error(del.error);
        }
      }
      const res = await registerDocumentAction({
        requestId: p.requestId,
        ownerKind: p.ownerKind,
        visitorId: p.visitorId ?? null,
        vehicleId: p.vehicleId ?? null,
        docKind: p.kind,
        docNumber: num || undefined,
        filePath: path,
        fileName: pick.file.name.slice(0, 200),
        fileSize: pick.file.size,
        mimeType: pick.mime,
      });
      if (!res.ok) {
        await sb.storage.from(REQUEST_BUCKET).remove([path]);
        throw new Error(res.error);
      }
      toast.success(`${DOC_LABEL[p.kind]} cargado`);
      setPick(null);
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo cargar el documento");
    } finally {
      setUploading(false);
    }
  }

  function open() {
    if (!doc) return;
    start(async () => {
      const res = await documentUrlAction(doc.id);
      if (res.ok) setView(res.data.url);
      else toast.error(res.error);
    });
  }

  function remove() {
    if (!doc || !window.confirm(`¿Eliminar ${DOC_LABEL[p.kind]}?`)) return;
    start(async () => {
      const res = await deleteDocumentAction(p.requestId, doc.id);
      if (res.ok) {
        toast.success("Documento eliminado");
        router.refresh();
      } else toast.error(res.error);
    });
  }

  function review(approve: boolean) {
    if (!doc) return;
    start(async () => {
      const res = await reviewDocumentAction(p.requestId, doc.id, approve, approve ? undefined : reason);
      if (res.ok) {
        toast.success(approve ? "Documento aprobado" : "Documento rechazado");
        setReject(false);
        setReason("");
        setView(null);
        router.refresh();
      } else toast.error(res.error);
    });
  }

  const status = doc ? DOC_STATUS_META[doc.status] : null;

  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-3 rounded-md border px-3 py-2.5",
        doc?.status === "rejected" ? "border-red-200 bg-red-50/50" : doc?.status === "approved" ? "border-emerald-200 bg-emerald-50/40" : "border-slate-200 bg-white",
      )}
    >
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-medium text-slate-800">
          {DOC_LABEL[p.kind]}
          {p.required ? <span className="ml-0.5 text-red-500">*</span> : <span className="ml-1.5 text-xs font-normal text-slate-400">(opcional)</span>}
        </p>
        {doc ? (
          <p className="truncate text-xs text-slate-500" title={doc.fileName}>
            {doc.docNumber && <span className="mr-1.5 font-mono font-semibold text-slate-700">{doc.docNumber}</span>}
            {doc.fileName} · {formatBytes(doc.fileSize)}
          </p>
        ) : (
          <p className="text-xs text-slate-400">Sin archivo · PDF, JPG o PNG hasta 10 MB</p>
        )}
        {doc?.status === "rejected" && doc.rejectReason && <p className="mt-0.5 text-xs font-medium text-red-700">Motivo: {doc.rejectReason}</p>}
      </div>

      {status && <Badge tone={status.tone}>{status.label}</Badge>}

      <div className="flex items-center gap-1.5">
        {doc && (
          <Button type="button" variant="outline" size="sm" onClick={open} disabled={pending} aria-label="Ver documento">
            {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Eye className="h-3.5 w-3.5" />} Ver
          </Button>
        )}
        {canReplace && (
          <>
            <input
              ref={input}
              type="file"
              accept="application/pdf,image/jpeg,image/png,.pdf,.jpg,.jpeg,.png"
              className="hidden"
              onChange={(e) => onPick(e.target.files?.[0])}
            />
            <Button type="button" variant={doc ? "outline" : "primary"} size="sm" onClick={() => input.current?.click()}>
              <FileUp className="h-3.5 w-3.5" /> {doc ? "Reemplazar" : "Cargar"}
            </Button>
          </>
        )}
        {doc && canReplace && (
          <Button type="button" variant="ghost" size="sm" onClick={remove} disabled={pending} aria-label="Eliminar documento" className="!px-2 text-red-600 hover:!bg-red-50">
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        )}
        {doc && p.reviewable && doc.status !== "approved" && (
          <Button type="button" size="sm" onClick={() => review(true)} disabled={pending} className="!bg-emerald-600 hover:!bg-emerald-700">
            <Check className="h-3.5 w-3.5" /> Aprobar
          </Button>
        )}
        {doc && p.reviewable && doc.status !== "rejected" && (
          <Button type="button" variant="outline" size="sm" onClick={() => setReject(true)} disabled={pending} className="text-red-700">
            <X className="h-3.5 w-3.5" /> Rechazar
          </Button>
        )}
      </div>

      {pick && (
        <FilePreview
          file={pick.file}
          name={pick.file.name}
          mime={pick.mime}
          title={`Vista previa · ${DOC_LABEL[p.kind]}`}
          onClose={() => !uploading && setPick(null)}
          footer={
            <>
              {p.numbered && (
                <div className="mr-auto w-full sm:w-72">
                  <Field error={numberError}>
                    <Input
                      autoFocus
                      value={docNumber}
                      maxLength={30}
                      placeholder={p.kind === "guia_remision" ? "N° de guía · T001-00004567" : p.kind === "factura" ? "N° de factura · F001-00012345" : "N° de orden de compra"}
                      onChange={(e) => {
                        setDocNumber(e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, ""));
                        setNumberError(undefined);
                      }}
                      invalid={!!numberError}
                      className="font-mono"
                    />
                  </Field>
                </div>
              )}
              <Button type="button" variant="outline" onClick={() => setPick(null)} disabled={uploading}>
                Elegir otro
              </Button>
              <Button type="button" onClick={upload} loading={uploading}>
                <FileUp className="h-4 w-4" /> Confirmar y subir
              </Button>
            </>
          }
        />
      )}

      {view && doc && (
        <FilePreview
          url={view}
          name={doc.fileName}
          mime={doc.mimeType}
          title={DOC_LABEL[p.kind]}
          onClose={() => setView(null)}
          footer={
            p.reviewable ? (
              <>
                {doc.status !== "rejected" && (
                  <Button type="button" variant="outline" onClick={() => setReject(true)} className="text-red-700">
                    <X className="h-4 w-4" /> Rechazar
                  </Button>
                )}
                {doc.status !== "approved" && (
                  <Button type="button" onClick={() => review(true)} loading={pending} className="!bg-emerald-600 hover:!bg-emerald-700">
                    <Check className="h-4 w-4" /> Aprobar documento
                  </Button>
                )}
              </>
            ) : undefined
          }
        />
      )}

      <Modal
        open={reject}
        onClose={() => setReject(false)}
        size="sm"
        title="Rechazar documento"
        subtitle={DOC_LABEL[p.kind]}
        footer={
          <>
            <Button variant="outline" onClick={() => setReject(false)}>
              Cancelar
            </Button>
            <Button variant="danger" loading={pending} disabled={reason.trim().length < 5} onClick={() => review(false)}>
              Rechazar
            </Button>
          </>
        }
      >
        <Field label="Motivo del rechazo" required hint="El proveedor verá este mensaje (mínimo 5 caracteres).">
          <Textarea autoFocus value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} placeholder="Ej. Documento ilegible o vencido" />
        </Field>
      </Modal>
    </div>
  );
}
