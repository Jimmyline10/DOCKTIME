import { isStaff, type SessionUser } from "@/modules/auth/domain/user";
import { toUserMessage } from "@/shared/lib/errors";
import { fail, ok, zodFieldErrors, type Result } from "@/shared/lib/result";
import { canTransition, type AppointmentFilters } from "../domain/appointment";
import { blockSchema, bookingSchema, cancelSchema, statusChangeSchema } from "../domain/schemas";
import type {
  AppointmentReader,
  AppointmentWriter,
  AvailabilityReader,
  DocumentStorage,
  SlotBlockWriter,
} from "./ports";

/**
 * Casos de uso de citas. Depende únicamente de abstracciones (puertos),
 * por lo que puede probarse con implementaciones en memoria.
 */
export class AppointmentService {
  constructor(
    private readonly reader: AppointmentReader,
    private readonly writer: AppointmentWriter,
    private readonly availability: AvailabilityReader,
    private readonly blocks: SlotBlockWriter,
    private readonly storage: DocumentStorage,
  ) {}

  getAvailability(from: string, to: string) {
    return this.availability.getCells(from, to);
  }

  list(filters: AppointmentFilters) {
    return this.reader.list(filters);
  }

  getDetail(id: string) {
    return this.reader.findById(id);
  }

  async book(actor: SessionUser, raw: unknown): Promise<Result<{ id: string }>> {
    const parsed = bookingSchema.safeParse(raw);
    if (!parsed.success) return fail("Revise los datos del formulario", zodFieldErrors(parsed.error.issues));
    const input = parsed.data;
    const staff = isStaff(actor);

    // Reglas de negocio para proveedores (también se validan en la base de datos).
    if (!staff) {
      if (!actor.company) return fail(toUserMessage("NO_COMPANY"));
      if (input.helpers.length < 1) return fail(toUserMessage("HELPERS_REQUIRED"), { helpers: "Requerido" });
      if (!input.documents.some((d) => d.docType === "invoice")) return fail(toUserMessage("INVOICE_REQUIRED"));
      if (!input.documents.some((d) => d.docType === "guide")) return fail(toUserMessage("GUIDE_REQUIRED"));
      input.companyId = undefined; // el proveedor siempre reserva para su empresa
    } else if (!input.companyId) {
      return fail("Seleccione la empresa proveedora", { companyId: "Requerido" });
    }

    const companyId = staff ? input.companyId! : actor.company!.id;
    if (input.documents.some((d) => !d.filePath.startsWith(`${companyId}/`))) {
      return fail(toUserMessage("INVALID_DOCUMENT_PATH"));
    }

    try {
      const id = await this.writer.book(input);
      return ok({ id });
    } catch (e) {
      return fail(toUserMessage(e, "No se pudo registrar la cita."));
    }
  }

  async changeStatus(actor: SessionUser, raw: unknown): Promise<Result> {
    if (!isStaff(actor)) return fail(toUserMessage("FORBIDDEN"));
    const parsed = statusChangeSchema.safeParse(raw);
    if (!parsed.success) return fail("Datos inválidos", zodFieldErrors(parsed.error.issues));

    const current = await this.reader.findById(parsed.data.appointmentId);
    if (!current) return fail(toUserMessage("NOT_FOUND"));
    if (!canTransition(current.status, parsed.data.status)) return fail(toUserMessage("INVALID_TRANSITION"));
    if (parsed.data.status === "cancelled" && (parsed.data.note?.length ?? 0) < 5) {
      return fail(toUserMessage("REASON_REQUIRED"), { note: "Requerido" });
    }

    try {
      await this.writer.changeStatus(parsed.data.appointmentId, parsed.data.status, parsed.data.note);
      return ok(undefined);
    } catch (e) {
      return fail(toUserMessage(e));
    }
  }

  async cancelOwn(raw: unknown): Promise<Result> {
    const parsed = cancelSchema.safeParse(raw);
    if (!parsed.success) return fail("Datos inválidos", zodFieldErrors(parsed.error.issues));
    try {
      await this.writer.cancelOwn(parsed.data.appointmentId, parsed.data.reason);
      return ok(undefined);
    } catch (e) {
      return fail(toUserMessage(e));
    }
  }

  async blockSlot(actor: SessionUser, raw: unknown): Promise<Result> {
    if (!isStaff(actor)) return fail(toUserMessage("FORBIDDEN"));
    const parsed = blockSchema.safeParse(raw);
    if (!parsed.success) return fail("Datos inválidos", zodFieldErrors(parsed.error.issues));
    try {
      await this.blocks.block({ ...parsed.data, createdBy: actor.id });
      return ok(undefined);
    } catch (e) {
      return fail(toUserMessage(e));
    }
  }

  async unblockSlot(actor: SessionUser, id: string): Promise<Result> {
    if (!isStaff(actor)) return fail(toUserMessage("FORBIDDEN"));
    try {
      await this.blocks.unblock(id);
      return ok(undefined);
    } catch (e) {
      return fail(toUserMessage(e));
    }
  }

  /** URL temporal de descarga. La visibilidad del registro la garantiza RLS. */
  async documentUrl(documentId: string): Promise<string | null> {
    const doc = await this.reader.findDocument(documentId);
    if (!doc) return null;
    return this.storage.signedUrl(doc.filePath, 60, doc.fileName);
  }
}
