import { z } from "zod";
import { collapse, dniError, notesError, personError, plateError } from "@/modules/appointments/domain/booking-rules";
import { normalizePlate } from "@/modules/appointments/domain/plate";
import { CARGO_TYPES, MOTIVES, UNIT_TYPES } from "./catalog";

const rule = (check: (v: string) => string | null) =>
  z.string().superRefine((v, ctx) => {
    const msg = check(v);
    if (msg) ctx.addIssue({ code: "custom", message: msg });
  });

const intIn = (min: number, max: number, label: string) =>
  z
    .union([z.string(), z.number()])
    .transform((v) => String(v).trim())
    .pipe(
      z
        .string()
        .min(1, `Ingrese ${label}`)
        .regex(/^\d+$/, "Solo números enteros")
        .transform(Number)
        .pipe(z.number().min(min, `Mínimo ${min}`).max(max, `Máximo ${max.toLocaleString("es-PE")}`)),
    );

/** Paso 1 · Datos de la entrega. */
export const requestDataSchema = z.object({
  motive: z.enum(MOTIVES, { error: "Seleccione el motivo" }),
  category: z.string().trim().min(2, "Seleccione la categoría").max(60),
  cargoType: z.enum(CARGO_TYPES.map((c) => c.value) as ["normal", "peligrosa"], { error: "Seleccione el tipo de carga" }),
  unitType: z.enum(UNIT_TYPES, { error: "Seleccione el tipo de unidad" }),
  weightKg: z
    .union([z.string(), z.number()])
    .transform((v) => String(v).trim().replace(",", "."))
    .pipe(
      z
        .string()
        .min(1, "Ingrese el peso")
        .regex(/^\d{1,5}(\.\d{1,2})?$/, "Peso inválido (máx. 2 decimales)")
        .transform(Number)
        .pipe(z.number().gt(0, "Debe ser mayor a 0").max(60000, "Máximo 60 000 kg")),
    ),
  packagesQty: intIn(1, 100000, "la cantidad de bultos"),
  palletsQty: intIn(0, 999, "la cantidad de pallets"),
  purchaseOrder: z
    .string()
    .trim()
    .toUpperCase()
    .min(3, "Ingrese el N° de orden de compra")
    .max(20, "Máximo 20 caracteres")
    .regex(/^[A-Z0-9-]+$/, "Solo letras, números y guiones"),
  description: z
    .string()
    .optional()
    .transform((v) => v?.trim() ?? "")
    .pipe(rule(notesError))
    .transform((v) => v || null),
});
export type RequestDataInput = z.infer<typeof requestDataSchema>;

/** Visitante (conductor o ayudante). */
export const visitorSchema = z.object({
  requestId: z.uuid(),
  dni: z.string().trim().pipe(rule((v) => dniError(v, true))),
  fullName: z.string().transform(collapse).pipe(rule((v) => personError(v, "el nombre completo"))),
  phone: z
    .string()
    .optional()
    .transform((v) => (v ?? "").replace(/\D/g, ""))
    .pipe(z.string().regex(/^$|^9\d{8}$/, "Celular: 9 dígitos y empieza con 9"))
    .transform((v) => v || null),
  email: z
    .string()
    .optional()
    .transform((v) => (v ?? "").trim().toLowerCase())
    .pipe(z.union([z.literal(""), z.email("Correo inválido").max(120)]))
    .transform((v) => v || null),
  visitorType: z.enum(["driver", "helper"], { error: "Seleccione el tipo de visitante" }),
  isMain: z.boolean().default(false),
});
export type VisitorInput = z.infer<typeof visitorSchema>;

/** Vehículo o acoplado. */
export const vehicleSchema = z.object({
  requestId: z.uuid(),
  plate: z.string().transform(normalizePlate).pipe(rule(plateError)),
  vehicleKind: z.enum(["vehiculo", "acoplado"], { error: "Seleccione el tipo" }),
  driverId: z.uuid().nullable().optional(),
});
export type VehicleInput = z.infer<typeof vehicleSchema>;

/** Metadatos del documento ya subido a Storage (se registra en la base de datos). */
export const documentSchema = z
  .object({
    requestId: z.uuid(),
    ownerKind: z.enum(["visitor", "vehicle", "cargo"]),
    visitorId: z.uuid().nullable().optional(),
    vehicleId: z.uuid().nullable().optional(),
    docKind: z.enum([
      "dni",
      "licencia",
      "sctr",
      "induccion",
      "tarjeta_propiedad",
      "soat",
      "revision_tecnica",
      "guia_remision",
      "orden_compra",
      "factura",
      "otro",
    ]),
    docNumber: z
      .string()
      .optional()
      .transform((v) => (v ?? "").trim().toUpperCase())
      .pipe(z.string().regex(/^$|^[A-Z0-9-]{3,30}$/, "N° inválido: solo letras, números y guiones"))
      .transform((v) => v || null),
    filePath: z.string().min(10).max(300),
    fileName: z.string().min(1).max(200),
    fileSize: z.number().int().positive().max(10 * 1024 * 1024, "Máximo 10 MB"),
    mimeType: z.enum(["application/pdf", "image/jpeg", "image/png"], { error: "Solo PDF, JPG o PNG" }),
  })
  .superRefine((d, ctx) => {
    if (d.ownerKind === "visitor" && !d.visitorId) ctx.addIssue({ code: "custom", message: "Falta el visitante" });
    if (d.ownerKind === "vehicle" && !d.vehicleId) ctx.addIssue({ code: "custom", message: "Falta el vehículo" });
    if (["guia_remision", "orden_compra", "factura"].includes(d.docKind) && !d.docNumber)
      ctx.addIssue({ code: "custom", path: ["docNumber"], message: "Ingrese el número del documento" });
  });
export type DocumentInput = z.infer<typeof documentSchema>;

export const reasonSchema = z.string().trim().min(5, "Indique el motivo (mínimo 5 caracteres)").max(300, "Máximo 300 caracteres");
