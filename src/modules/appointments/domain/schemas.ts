import { z } from "zod";
import { APPOINTMENT_STATUSES } from "./appointment";
import { normalizePlate } from "./plate";
import { collapse, dniError, docNumberError, licenseError, notesError, palletsError, personError, plateError } from "./booking-rules";

const optionalText = (max: number) => z.string().trim().max(max).optional().or(z.literal("").transform(() => undefined));

/** Convierte una regla "devuelve mensaje o null" en una validación zod. */
const rule = (check: (v: string) => string | null) =>
  z.string().superRefine((v, ctx) => {
    const msg = check(v);
    if (msg) ctx.addIssue({ code: "custom", message: msg });
  });

const optionalDni = z
  .string()
  .optional()
  .transform((v) => v?.trim() ?? "")
  .pipe(rule((v) => dniError(v, false)))
  .transform((v) => v || undefined);

export const bookingDocumentSchema = z
  .object({
    docType: z.enum(["invoice", "guide"]),
    docNumber: z.string().trim().toUpperCase(),
    filePath: z.string().min(1).max(300),
    fileName: z.string().min(1).max(200).regex(/\.pdf$/i, "Solo archivos PDF"),
    fileSize: z.number().int().positive("El archivo está vacío"),
  })
  .superRefine((d, ctx) => {
    const msg = docNumberError(d.docType, d.docNumber);
    if (msg) ctx.addIssue({ code: "custom", path: ["docNumber"], message: msg });
  });

export const bookingSchema = z
  .object({
    dockId: z.uuid(),
    timeSlotId: z.uuid(),
    slotDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    companyId: z.uuid().optional(),
    vehiclePlate: z.string().transform(normalizePlate).pipe(rule(plateError)),
    driverName: z.string().transform(collapse).pipe(rule((v) => personError(v, "el nombre del conductor"))),
    driverDocument: z.string().trim().pipe(rule((v) => dniError(v, true))),
    driverLicense: z
      .string()
      .optional()
      .transform((v) => v?.trim().toUpperCase() ?? "")
      .pipe(rule(licenseError))
      .transform((v) => v || undefined),
    helpers: z
      .array(
        z.object({
          fullName: z.string().transform(collapse).pipe(rule((v) => personError(v, "el nombre del estibador"))),
          document: optionalDni,
        }),
      )
      .max(10, "Máximo 10 estibadores"),
    palletsQty: z.union([z.string(), z.number()]).transform(String).pipe(rule(palletsError)).transform(Number),
    category: z.string().trim().min(2, "Seleccione una categoría").max(60),
    notes: z.string().optional().transform((v) => v?.trim() ?? "").pipe(rule(notesError)).transform((v) => v || undefined),
    documents: z.array(bookingDocumentSchema).max(20, "Máximo 20 documentos"),
  })
  .superRefine((d, ctx) => {
    // Sin DNI repetidos entre conductor y estibadores.
    const dnis = [d.driverDocument, ...d.helpers.map((h) => h.document)].filter(Boolean);
    if (new Set(dnis).size !== dnis.length) ctx.addIssue({ code: "custom", path: ["helpers"], message: "Hay DNI repetidos entre conductor y estibadores" });
    // Sin estibadores repetidos.
    const names = d.helpers.map((h) => h.fullName.toUpperCase());
    if (new Set(names).size !== names.length) ctx.addIssue({ code: "custom", path: ["helpers"], message: "Hay estibadores repetidos" });
    // Sin comprobantes repetidos.
    const docs = d.documents.map((x) => `${x.docType}:${x.docNumber}`);
    if (new Set(docs).size !== docs.length) ctx.addIssue({ code: "custom", path: ["documents"], message: "Hay comprobantes repetidos" });
  });

export type BookingInput = z.infer<typeof bookingSchema>;

export const statusChangeSchema = z.object({
  appointmentId: z.uuid(),
  status: z.enum(APPOINTMENT_STATUSES),
  note: optionalText(300),
});

export const cancelSchema = z.object({
  appointmentId: z.uuid(),
  reason: z.string().trim().min(5, "Indique el motivo (mínimo 5 caracteres)").max(300),
});

export const blockSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  timeSlotId: z.uuid().optional(),
  dockId: z.uuid().optional(),
  reason: z.string().trim().min(3, "Indique el motivo").max(200),
});
