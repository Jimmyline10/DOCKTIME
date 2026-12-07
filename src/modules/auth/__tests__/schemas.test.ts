import { describe, expect, it } from "vitest";
import { isValidRuc, normalizePhone, registerSchema, registerFields } from "../domain/schemas";

const valid = {
  ruc: "20131312955",
  businessName: "Alimentos del Perú S.A.C.",
  tradeName: "",
  address: "",
  fullName: "Juan Pérez Gómez",
  position: "Jefe de despacho",
  phone: "987 654 321",
  email: " Juan@Empresa.com ",
  password: "Segura#2026",
  confirmPassword: "Segura#2026",
  acceptTerms: "on",
};

describe("isValidRuc (SUNAT módulo 11)", () => {
  it("acepta RUC reales", () => {
    expect(isValidRuc("20131312955")).toBe(true); // SUNAT
    expect(isValidRuc("20100070970")).toBe(true);
  });
  it("rechaza dígito verificador, prefijo o longitud incorrectos", () => {
    expect(isValidRuc("20131312956")).toBe(false);
    expect(isValidRuc("24545454545")).toBe(false);
    expect(isValidRuc("2013131295")).toBe(false);
  });
});

describe("registerSchema", () => {
  it("acepta un registro válido y normaliza datos", () => {
    const r = registerSchema.safeParse(valid);
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.email).toBe("juan@empresa.com");
      expect(r.data.phone).toBe("987654321");
      expect(r.data.tradeName).toBeUndefined();
    }
  });
  it("exige aceptar las políticas", () => {
    expect(registerSchema.safeParse({ ...valid, acceptTerms: undefined }).success).toBe(false);
  });
  it("rechaza contraseñas que no coinciden o sin símbolo", () => {
    expect(registerSchema.safeParse({ ...valid, confirmPassword: "Otra#2026" }).success).toBe(false);
    expect(registerFields.password.safeParse("Segura2026").success).toBe(false);
  });
  it("valida celular peruano, nombres y razón social", () => {
    expect(normalizePhone("+51 987-654-321")).toBe("987654321");
    expect(registerFields.phone.safeParse("12345").success).toBe(false);
    expect(registerFields.phone.safeParse("887654321").success).toBe(false);
    expect(registerFields.fullName.safeParse("Juan").success).toBe(false);
    expect(registerFields.fullName.safeParse("Juan P3rez").success).toBe(false);
    expect(registerFields.businessName.safeParse("12345").success).toBe(false);
    expect(registerFields.ruc.safeParse("2013131295A").success).toBe(false);
  });
});
