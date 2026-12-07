import { z } from "zod";

const email = z.string().trim().toLowerCase().pipe(z.email("Ingrese un correo válido"));

export const passwordPolicy = z
  .string()
  .min(8, "Mínimo 8 caracteres")
  .max(72, "Máximo 72 caracteres")
  .regex(/[A-Z]/, "Debe incluir una mayúscula")
  .regex(/[a-z]/, "Debe incluir una minúscula")
  .regex(/[0-9]/, "Debe incluir un número");

export const loginSchema = z.object({
  email,
  password: z.string().min(1, "Ingrese su contraseña"),
});

export const registerSchema = z
  .object({
    ruc: z.string().trim().regex(/^(10|15|17|20)\d{9}$/, "RUC inválido (11 dígitos)"),
    businessName: z.string().trim().min(3, "Ingrese la razón social").max(200),
    tradeName: z.string().trim().max(120).optional(),
    address: z.string().trim().max(250).optional(),
    fullName: z.string().trim().min(3, "Ingrese su nombre completo").max(120),
    position: z.string().trim().max(80).optional(),
    phone: z.string().trim().regex(/^[0-9+\s-]{6,20}$/, "Teléfono inválido"),
    email,
    password: passwordPolicy,
    confirmPassword: z.string(),
    acceptTerms: z.literal("on", { error: "Debe aceptar los términos" }),
  })
  .refine((d) => d.password === d.confirmPassword, {
    path: ["confirmPassword"],
    message: "Las contraseñas no coinciden",
  });

export const recoverRequestSchema = z.object({ email });

export const resetPasswordSchema = z
  .object({
    email,
    code: z.string().trim().regex(/^\d{6,10}$/, "Código inválido"),
    password: passwordPolicy,
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    path: ["confirmPassword"],
    message: "Las contraseñas no coinciden",
  });

export const changePasswordSchema = z
  .object({ password: passwordPolicy, confirmPassword: z.string() })
  .refine((d) => d.password === d.confirmPassword, {
    path: ["confirmPassword"],
    message: "Las contraseñas no coinciden",
  });

export const profileSchema = z.object({
  fullName: z.string().trim().min(3, "Ingrese su nombre completo").max(120),
  phone: z.string().trim().max(20).optional(),
  position: z.string().trim().max(80).optional(),
});

export type RegisterInput = z.infer<typeof registerSchema>;
