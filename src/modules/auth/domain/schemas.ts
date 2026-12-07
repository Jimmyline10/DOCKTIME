import { z } from "zod";

/* -----------------------------------------------------------------------------
 * Validadores de dominio (puros: se usan en el navegador y en el servidor)
 * -------------------------------------------------------------------------- */

/** Dígito verificador oficial SUNAT (módulo 11). */
export function isValidRuc(ruc: string): boolean {
  if (!/^(10|15|16|17|20)\d{9}$/.test(ruc)) return false;
  const weights = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];
  const sum = weights.reduce((acc, w, i) => acc + w * Number(ruc[i]), 0);
  const r = 11 - (sum % 11);
  const check = r === 10 ? 0 : r === 11 ? 1 : r;
  return check === Number(ruc[10]);
}

/** Normaliza un celular peruano: quita espacios/guiones y el prefijo +51. */
export function normalizePhone(value: string): string {
  return value.replace(/[\s()-]/g, "").replace(/^(\+?51)(?=9\d{8}$)/, "");
}

const LETTERS = "A-Za-zÁÉÍÓÚÜÑáéíóúüñ";
const PERSON_NAME = new RegExp(`^[${LETTERS}]+(?:[ '.-][${LETTERS}]+)*\\.?$`);
const COMPANY_NAME = new RegExp(`^[${LETTERS}0-9&.,'()/+ -]+$`);
const FREE_TEXT = new RegExp(`^[${LETTERS}0-9#°º&.,;:'()/+ -]+$`);

const collapse = (s: string) => s.trim().replace(/\s+/g, " ");
const optionalText = (schema: z.ZodString) =>
  z
    .string()
    .transform(collapse)
    .pipe(z.union([z.literal(""), schema]))
    .optional()
    .transform((v) => (v ? v : undefined));

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, "Ingrese su correo electrónico")
  .max(254, "El correo es demasiado largo")
  .pipe(z.email("Ingrese un correo válido (ej. usuario@empresa.com)"));

export const passwordPolicy = z
  .string()
  .min(8, "Mínimo 8 caracteres")
  .max(72, "Máximo 72 caracteres")
  .regex(/[A-Z]/, "Debe incluir una letra mayúscula")
  .regex(/[a-z]/, "Debe incluir una letra minúscula")
  .regex(/[0-9]/, "Debe incluir un número")
  .regex(/[^A-Za-z0-9]/, "Debe incluir un símbolo (ej. * # @ !)")
  .refine((p) => !/\s/.test(p), "No debe contener espacios");

/** Reglas de contraseña mostradas en vivo en los formularios. */
export const PASSWORD_RULES = [
  { test: (p: string) => p.length >= 8, label: "8+ caracteres" },
  { test: (p: string) => /[A-Z]/.test(p), label: "Mayúscula" },
  { test: (p: string) => /[a-z]/.test(p), label: "Minúscula" },
  { test: (p: string) => /[0-9]/.test(p), label: "Número" },
  { test: (p: string) => /[^A-Za-z0-9]/.test(p), label: "Símbolo" },
];

export const personNameSchema = z
  .string()
  .transform(collapse)
  .pipe(
    z
      .string()
      .min(5, "Ingrese nombres y apellidos")
      .max(120, "Máximo 120 caracteres")
      .regex(PERSON_NAME, "Solo letras, espacios y apóstrofes")
      .refine((v) => v.split(" ").length >= 2, "Ingrese al menos un nombre y un apellido"),
  );

export const phoneSchema = z
  .string()
  .transform(normalizePhone)
  .pipe(z.string().min(1, "Ingrese su teléfono").regex(/^9\d{8}$/, "Celular inválido: 9 dígitos y empieza con 9 (ej. 987654321)"));

const positionSchema = optionalText(
  z.string().min(2, "Mínimo 2 caracteres").max(80, "Máximo 80 caracteres").regex(new RegExp(`^[${LETTERS} .,/-]+$`), "Solo letras"),
);

/* -----------------------------------------------------------------------------
 * Formularios
 * -------------------------------------------------------------------------- */

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Ingrese su contraseña").max(72, "Contraseña inválida"),
});

export const registerFields = {
  ruc: z
    .string()
    .trim()
    .min(1, "Ingrese el RUC")
    .regex(/^\d+$/, "El RUC solo contiene números")
    .length(11, "El RUC tiene 11 dígitos")
    .regex(/^(10|15|16|17|20)/, "El RUC debe empezar con 10, 15, 16, 17 o 20")
    .refine(isValidRuc, "RUC inválido: el dígito verificador no corresponde"),
  businessName: z
    .string()
    .transform(collapse)
    .pipe(
      z
        .string()
        .min(3, "Ingrese la razón social")
        .max(200, "Máximo 200 caracteres")
        .regex(COMPANY_NAME, "Contiene caracteres no permitidos")
        .refine((v) => new RegExp(`[${LETTERS}]`).test(v), "Debe contener letras"),
    ),
  tradeName: optionalText(z.string().min(2, "Mínimo 2 caracteres").max(120, "Máximo 120 caracteres").regex(COMPANY_NAME, "Contiene caracteres no permitidos")),
  address: optionalText(z.string().min(8, "Ingrese una dirección completa").max(250, "Máximo 250 caracteres").regex(FREE_TEXT, "Contiene caracteres no permitidos")),
  fullName: personNameSchema,
  position: positionSchema,
  phone: phoneSchema,
  email: emailSchema,
  password: passwordPolicy,
  confirmPassword: z.string().min(1, "Confirme su contraseña"),
  acceptTerms: z.literal("on", { error: "Debe aceptar las políticas para registrarse" }),
};

export const registerSchema = z.object(registerFields).refine((d) => d.password === d.confirmPassword, {
  path: ["confirmPassword"],
  message: "Las contraseñas no coinciden",
});

export const recoverRequestSchema = z.object({ email: emailSchema });

export const resetPasswordSchema = z
  .object({
    email: emailSchema,
    code: z.string().trim().regex(/^\d{6,10}$/, "Ingrese el código numérico recibido por correo"),
    password: passwordPolicy,
    confirmPassword: z.string().min(1, "Confirme su contraseña"),
  })
  .refine((d) => d.password === d.confirmPassword, {
    path: ["confirmPassword"],
    message: "Las contraseñas no coinciden",
  });

export const changePasswordSchema = z
  .object({ password: passwordPolicy, confirmPassword: z.string().min(1, "Confirme su contraseña") })
  .refine((d) => d.password === d.confirmPassword, {
    path: ["confirmPassword"],
    message: "Las contraseñas no coinciden",
  });

export const profileSchema = z.object({
  fullName: personNameSchema,
  phone: z
    .string()
    .transform(normalizePhone)
    .pipe(z.union([z.literal(""), z.string().regex(/^9\d{8}$/, "Celular inválido: 9 dígitos y empieza con 9")]))
    .optional(),
  position: positionSchema,
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type RegisterField = keyof typeof registerFields;
