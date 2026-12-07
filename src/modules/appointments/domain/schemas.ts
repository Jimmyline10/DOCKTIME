import { z } from "zod";
import { APPOINTMENT_STATUSES } from "./appointment";
import { isValidPlate, normalizePlate } from "./plate";

const optionalText = (max: number) => z.string().trim().max(max).optional().or(z.literal("").transform(() => undefined));

export const bookingDocumentSchema = z.object({
  docType: z.enum(["invoice", "guide"]),
  docNumber: z
    .string()
    .trim()
    .toUpperCase()
    .min(4, "Número de documento inválido")
    .max(30)
    .regex(/^[A-Z0-9-]+$/, "Use solo letras, números y guiones (ej. F001-00012345)"),
  filePath: z.string().min(1),
  fileName: z.string().min(1).max(200),
  fileSize: z.number().int().nonnegative(),
});

export const bookingSchema = z.object({
  dockId: z.uuid(),
  timeSlotId: z.uuid(),
  slotDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  companyId: z.uuid().optional(),
  vehiclePlate: z
    .string()
    .transform(normalizePlate)
    .refine(isValidPlate, "Placa inválida (ej. ABC-123)"),
  driverName: z.string().trim().min(3, "Ingrese el nombre del conductor").max(120),
  driverDocument: optionalText(15),
  helpers: z
    .array(
      z.object({
        fullName: z.string().trim().min(3, "Ingrese el nombre del estibador").max(120),
        document: optionalText(15),
      }),
    )
    .max(10, "Máximo 10 estibadores"),
  palletsQty: z.coerce.number().int("Debe ser un número entero").min(1, "Mínimo 1").max(999, "Máximo 999"),
  category: z.string().trim().min(2, "Seleccione una categoría").max(60),
  notes: optionalText(500),
  documents: z.array(bookingDocumentSchema).max(20, "Máximo 20 documentos"),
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
