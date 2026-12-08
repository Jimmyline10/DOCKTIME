/**
 * Catálogo de la solicitud: estados, tipos de documento y reglas de documentos requeridos.
 * Las mismas reglas están en la base de datos (request_missing_items) como fuente de verdad.
 */
import type { BadgeTone } from "@/shared/ui/primitives";

export const REQUEST_STATUSES = ["draft", "in_review", "observed", "approved", "scheduled", "cancelled"] as const;
export type RequestStatus = (typeof REQUEST_STATUSES)[number];

export const REQUEST_STATUS_META: Record<RequestStatus, { label: string; tone: BadgeTone; hint: string }> = {
  draft: { label: "Borrador", tone: "slate", hint: "Complete los datos y documentos, luego envíe a revisión." },
  in_review: { label: "En revisión", tone: "amber", hint: "Vega está validando sus documentos." },
  observed: { label: "Observada", tone: "red", hint: "Corrija los documentos observados y vuelva a enviar." },
  approved: { label: "Aprobada", tone: "green", hint: "Documentación aprobada: ya puede elegir su cupo." },
  scheduled: { label: "Cita programada", tone: "blue", hint: "Cupo reservado. Presente su código QR en portería." },
  cancelled: { label: "Cancelada", tone: "slate", hint: "La solicitud fue cancelada." },
};

export type DocStatus = "in_review" | "approved" | "rejected";
export const DOC_STATUS_META: Record<DocStatus, { label: string; tone: BadgeTone }> = {
  in_review: { label: "En revisión", tone: "amber" },
  approved: { label: "Aprobado", tone: "green" },
  rejected: { label: "Rechazado", tone: "red" },
};

export type OwnerKind = "visitor" | "vehicle" | "cargo";
export type DocKind =
  | "dni"
  | "licencia"
  | "sctr"
  | "induccion"
  | "tarjeta_propiedad"
  | "soat"
  | "revision_tecnica"
  | "guia_remision"
  | "orden_compra"
  | "factura"
  | "otro";

export const DOC_LABEL: Record<DocKind, string> = {
  dni: "Documento Nacional de Identidad (DNI)",
  licencia: "Licencia de conducir",
  sctr: "SCTR (Seguro Complementario de Trabajo de Riesgo)",
  induccion: "Constancia de inducción de seguridad",
  tarjeta_propiedad: "Tarjeta de propiedad / circulación",
  soat: "SOAT",
  revision_tecnica: "Certificado de revisión técnica",
  guia_remision: "Guía de remisión electrónica",
  orden_compra: "Orden de compra",
  factura: "Factura",
  otro: "Otro documento",
};

/** Documentos que pide cada titular. `required` = obligatorio para enviar a revisión. */
export const VISITOR_DOCS = (type: VisitorType): { kind: DocKind; required: boolean }[] => [
  { kind: "dni", required: true },
  ...(type === "driver" ? [{ kind: "licencia" as const, required: true }] : []),
  { kind: "sctr", required: true },
  { kind: "induccion", required: false },
];
export const VEHICLE_DOCS = (kind: VehicleKind): { kind: DocKind; required: boolean }[] => [
  { kind: "tarjeta_propiedad", required: true },
  { kind: "soat", required: kind === "vehiculo" },
  { kind: "revision_tecnica", required: false },
];
export const CARGO_DOCS: { kind: DocKind; required: boolean; numbered: boolean }[] = [
  { kind: "orden_compra", required: true, numbered: true },
  { kind: "guia_remision", required: true, numbered: true },
  { kind: "factura", required: false, numbered: true },
  { kind: "otro", required: false, numbered: false },
];

export type VisitorType = "driver" | "helper";
export const VISITOR_TYPE_LABEL: Record<VisitorType, string> = { driver: "Conductor", helper: "Ayudante / estibador" };

export type VehicleKind = "vehiculo" | "acoplado";
export const VEHICLE_KIND_LABEL: Record<VehicleKind, string> = {
  vehiculo: "Vehículo (camión, furgón, tracto)",
  acoplado: "Acoplado (semirremolque, plataforma)",
};

export const MOTIVES = ["Entrega de mercadería", "Devolución", "Entrega de muestras", "Otro"] as const;
export const UNIT_TYPES = ["Camioneta", "Furgón", "Camión", "Tracto + semirremolque", "Otro"] as const;
export const CARGO_TYPES = [
  { value: "normal", label: "Normal (diversa)" },
  { value: "peligrosa", label: "Peligrosa (MATPEL / IQBF)" },
] as const;

export const ALLOWED_MIME = ["application/pdf", "image/jpeg", "image/png"] as const;
export const MAX_DOC_MB = 10;
export const REQUEST_BUCKET = "request-docs";
