import { describe, expect, it, vi } from "vitest";
import type { SessionUser } from "@/modules/auth/domain/user";
import { AppointmentService } from "../application/appointment.service";
import type { AppointmentReader, AppointmentWriter, AvailabilityReader, DocumentStorage, SlotBlockWriter } from "../application/ports";
import type { AppointmentDetail } from "../domain/appointment";

const COMPANY = "11111111-1111-4111-8111-111111111111";
const UUID = "22222222-2222-4222-8222-222222222222";

const supplier: SessionUser = {
  id: "u1", email: "p@x.com", fullName: "Prov", phone: null, position: null, role: "supplier", status: "active",
  company: { id: COMPANY, ruc: "20123456789", businessName: "ACME", status: "active" },
};
const operator: SessionUser = { ...supplier, id: "u2", role: "operator", company: null };

function makeService(overrides: Partial<AppointmentReader & AppointmentWriter> = {}) {
  const repo = {
    list: vi.fn(async () => []),
    findById: vi.fn(async () => null as AppointmentDetail | null),
    findDocument: vi.fn(async () => null),
    book: vi.fn(async () => "new-id"),
    changeStatus: vi.fn(async () => undefined),
    cancelOwn: vi.fn(async () => undefined),
    ...overrides,
  };
  const availability: AvailabilityReader = { getCells: vi.fn(async () => []) };
  const blocks: SlotBlockWriter = { block: vi.fn(async () => undefined), unblock: vi.fn(async () => undefined) };
  const storage: DocumentStorage = { signedUrl: vi.fn(async () => "https://signed") };
  return { service: new AppointmentService(repo, repo, availability, blocks, storage), repo, blocks };
}

const validBooking = {
  dockId: UUID,
  timeSlotId: UUID,
  slotDate: "2026-12-08",
  vehiclePlate: "abc123",
  driverName: "Juan Pérez",
  driverDocument: "45678912",
  helpers: [{ fullName: "Pedro Ruiz" }],
  palletsQty: "15",
  category: "ABARROTES",
  documents: [
    { docType: "invoice", docNumber: "F001-123", filePath: `${COMPANY}/2026-12/a.pdf`, fileName: "a.pdf", fileSize: 100 },
    { docType: "guide", docNumber: "T001-456", filePath: `${COMPANY}/2026-12/b.pdf`, fileName: "b.pdf", fileSize: 100 },
  ],
};

describe("AppointmentService.book", () => {
  it("registra una cita válida de proveedor y normaliza la placa", async () => {
    const { service, repo } = makeService();
    const res = await service.book(supplier, validBooking);
    expect(res).toEqual({ ok: true, data: { id: "new-id" } });
    expect(repo.book).toHaveBeenCalledWith(expect.objectContaining({ vehiclePlate: "ABC-123", palletsQty: 15, companyId: undefined }));
  });

  it("exige factura y guía al proveedor", async () => {
    const { service, repo } = makeService();
    const res = await service.book(supplier, { ...validBooking, documents: [validBooking.documents[0]] });
    expect(res.ok).toBe(false);
    expect(repo.book).not.toHaveBeenCalled();
  });

  it("exige al menos un estibador al proveedor", async () => {
    const { service } = makeService();
    const res = await service.book(supplier, { ...validBooking, helpers: [] });
    expect(res.ok).toBe(false);
  });

  it("impide adjuntar archivos de otra empresa", async () => {
    const { service } = makeService();
    const docs = validBooking.documents.map((d) => ({ ...d, filePath: `otra/${d.fileName}` }));
    const res = await service.book(supplier, { ...validBooking, documents: docs });
    expect(res.ok).toBe(false);
  });

  it("el operador debe indicar la empresa", async () => {
    const { service } = makeService();
    const res = await service.book(operator, { ...validBooking, documents: [], helpers: [] });
    expect(res.ok).toBe(false);
    const ok = await service.book(operator, { ...validBooking, companyId: COMPANY, documents: [], helpers: [] });
    expect(ok.ok).toBe(true);
  });

  it("traduce errores de concurrencia de la base de datos", async () => {
    const { service } = makeService({ book: vi.fn(async () => Promise.reject({ message: "SLOT_TAKEN" })) });
    const res = await service.book(supplier, validBooking);
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error).toMatch(/reservado/i);
  });
});

describe("AppointmentService.changeStatus", () => {
  it("rechaza a proveedores", async () => {
    const { service } = makeService();
    const res = await service.changeStatus(supplier, { appointmentId: UUID, status: "arrived" });
    expect(res.ok).toBe(false);
  });

  it("valida la transición antes de escribir", async () => {
    const detail = { status: "completed" } as AppointmentDetail;
    const { service, repo } = makeService({ findById: vi.fn(async () => detail) });
    const res = await service.changeStatus(operator, { appointmentId: UUID, status: "arrived" });
    expect(res.ok).toBe(false);
    expect(repo.changeStatus).not.toHaveBeenCalled();
  });

  it("aplica una transición válida", async () => {
    const detail = { status: "scheduled" } as AppointmentDetail;
    const { service, repo } = makeService({ findById: vi.fn(async () => detail) });
    const res = await service.changeStatus(operator, { appointmentId: UUID, status: "arrived" });
    expect(res.ok).toBe(true);
    expect(repo.changeStatus).toHaveBeenCalledWith(UUID, "arrived", undefined);
  });
});
