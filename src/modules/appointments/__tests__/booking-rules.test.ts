import { describe, expect, it } from "vitest";
import { dniError, docNumberError, licenseError, notesError, palletsError, personError, plateError } from "../domain/booking-rules";
import { bookingSchema } from "../domain/schemas";

describe("reglas estrictas de la cita", () => {
  it("DNI: exactamente 8 dígitos, no triviales", () => {
    expect(dniError("45678912", true)).toBeNull();
    expect(dniError("", true)).toBe("Ingrese el DNI");
    expect(dniError("", false)).toBeNull();
    expect(dniError("4567891", true)).toMatch(/8 dígitos/);
    expect(dniError("456789123", true)).toMatch(/8 dígitos/);
    expect(dniError("4567A912", true)).toMatch(/números/);
    expect(dniError("00000000", true)).toBe("DNI inválido");
    expect(dniError("12345678", true)).toBe("DNI inválido");
  });

  it("licencia: opcional, 1 letra + 8 dígitos", () => {
    expect(licenseError("")).toBeNull();
    expect(licenseError("Q45678912")).toBeNull();
    expect(licenseError("45678912")).not.toBeNull();
    expect(licenseError("QQ4567891")).not.toBeNull();
  });

  it("nombres: nombre y apellido, solo letras", () => {
    expect(personError("Luis Alberto Quispe Mamani")).toBeNull();
    expect(personError("María-José Pérez")).toBeNull();
    expect(personError("Luis")).toMatch(/apellido/);
    expect(personError("Luis 2")).toMatch(/números/);
    expect(personError("L. Quispe")).not.toBeNull();
  });

  it("placa", () => {
    expect(plateError("ABC-123")).toBeNull();
    expect(plateError("A1B-234")).toBeNull();
    expect(plateError("AB-1234")).toBeNull();
    expect(plateError("123-456")).not.toBeNull();
    expect(plateError("ABC-12")).not.toBeNull();
  });

  it("pallets y observación", () => {
    expect(palletsError("15")).toBeNull();
    expect(palletsError("0")).not.toBeNull();
    expect(palletsError("1000")).not.toBeNull();
    expect(palletsError("1.5")).not.toBeNull();
    expect(notesError("Requiere montacargas, almacén seco.")).toBeNull();
    expect(notesError("<script>alert(1)</script>")).not.toBeNull();
  });

  it("comprobantes SUNAT", () => {
    expect(docNumberError("invoice", "F001-00012345")).toBeNull();
    expect(docNumberError("invoice", "0001-123")).toBeNull();
    expect(docNumberError("invoice", "T001-00012345")).not.toBeNull();
    expect(docNumberError("invoice", "F001-00000000")).not.toBeNull();
    expect(docNumberError("guide", "T001-00004567")).toBeNull();
    expect(docNumberError("guide", "EG07-123")).toBeNull();
    expect(docNumberError("guide", "F001-1")).not.toBeNull();
  });
});

describe("bookingSchema (servidor)", () => {
  const base = {
    dockId: "8c6c1f3e-5b1a-4c55-9a2f-1d2e3f4a5b6c",
    timeSlotId: "9d7d2a4f-6c2b-4d66-8b3a-2e3f4a5b6c7d",
    slotDate: "2026-12-10",
    vehiclePlate: "abc123",
    driverName: "  Luis   Alberto Quispe ",
    driverDocument: "45678912",
    driverLicense: "q45678912",
    helpers: [{ fullName: "Pedro Huamán Rojas", document: "47851236" }],
    palletsQty: "15",
    category: "Abarrotes",
    notes: "",
    documents: [
      { docType: "invoice", docNumber: "f001-00012345", filePath: "x/a.pdf", fileName: "a.pdf", fileSize: 900 },
      { docType: "guide", docNumber: "T001-00004567", filePath: "x/b.pdf", fileName: "b.pdf", fileSize: 900 },
    ],
  };

  it("acepta datos válidos y normaliza", () => {
    const r = bookingSchema.safeParse(base);
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.vehiclePlate).toBe("ABC-123");
      expect(r.data.driverName).toBe("Luis Alberto Quispe");
      expect(r.data.driverLicense).toBe("Q45678912");
      expect(r.data.palletsQty).toBe(15);
      expect(r.data.documents[0].docNumber).toBe("F001-00012345");
    }
  });

  it("rechaza DNI repetido, DNI faltante y comprobantes duplicados", () => {
    expect(bookingSchema.safeParse({ ...base, helpers: [{ fullName: "Pedro Huamán", document: "45678912" }] }).success).toBe(false);
    expect(bookingSchema.safeParse({ ...base, driverDocument: "" }).success).toBe(false);
    expect(bookingSchema.safeParse({ ...base, documents: [base.documents[0], base.documents[0], base.documents[1]] }).success).toBe(false);
    expect(bookingSchema.safeParse({ ...base, documents: [{ ...base.documents[0], fileName: "a.exe" }] }).success).toBe(false);
  });
});
