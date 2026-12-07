"use client";
import Link from "next/link";
import { useActionState, useState } from "react";
import { Building2, Check, MailCheck, Mail, Phone, UserRound } from "lucide-react";
import { Field, Input } from "@/shared/ui/form";
import { Alert } from "@/shared/ui/primitives";
import { cn } from "@/shared/lib/utils";
import { registerAction, type FormState } from "../actions";
import { PasswordInput } from "./password-input";
import { SubmitButton } from "./submit-button";

const RULES = [
  { test: (p: string) => p.length >= 8, label: "8+ caracteres" },
  { test: (p: string) => /[A-Z]/.test(p), label: "Mayúscula" },
  { test: (p: string) => /[a-z]/.test(p), label: "Minúscula" },
  { test: (p: string) => /[0-9]/.test(p), label: "Número" },
];

function Section({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <fieldset className="space-y-4">
      <legend className="mb-1 flex w-full items-center gap-2.5 border-b border-slate-200 pb-2">
        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-brand-600 text-[11px] font-semibold text-white">{n}</span>
        <span className="text-sm font-semibold text-slate-900">{title}</span>
      </legend>
      {children}
    </fieldset>
  );
}

export function RegisterForm() {
  const [state, action] = useActionState<FormState, FormData>(registerAction, null);
  const [password, setPassword] = useState("");
  const fe = state && !state.ok ? state.fieldErrors : undefined;
  const v = state?.values ?? {};

  if (state?.ok) {
    return (
      <div className="text-center">
        <div className="mx-auto mb-5 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
          <MailCheck className="h-6 w-6" />
        </div>
        <h3 className="text-lg font-semibold text-slate-900">Registro recibido</h3>
        <p className="mt-2 text-sm text-slate-500">
          Enviamos un enlace de confirmación a su correo. Confírmelo para activar el acceso de su empresa.
        </p>
        <p className="mt-3 text-xs text-slate-500">
          Si su empresa ya estaba registrada por otro usuario, su cuenta quedará pendiente de aprobación por el administrador.
        </p>
        <Link href="/login" className="mt-6 inline-block text-sm font-medium text-brand-600 hover:text-brand-700 hover:underline">
          Volver al inicio de sesión
        </Link>
      </div>
    );
  }

  return (
    <form action={action} className="space-y-7" noValidate>
      {state && !state.ok && <Alert tone="red">{state.error}</Alert>}

      <Section n={1} title="Datos de la empresa">
        <div className="grid gap-4 sm:grid-cols-[150px_1fr]">
          <Field label="RUC" required htmlFor="ruc" error={fe?.ruc}>
            <Input id="ruc" name="ruc" inputMode="numeric" maxLength={11} placeholder="20123456789" defaultValue={v.ruc} invalid={!!fe?.ruc} />
          </Field>
          <Field label="Razón social" required htmlFor="businessName" error={fe?.businessName}>
            <Input
              id="businessName"
              name="businessName"
              placeholder="Ej. Alimentos del Perú S.A.C."
              defaultValue={v.businessName}
              icon={<Building2 className="h-4 w-4" />}
              invalid={!!fe?.businessName}
            />
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nombre comercial" htmlFor="tradeName">
            <Input id="tradeName" name="tradeName" placeholder="Opcional" defaultValue={v.tradeName} />
          </Field>
          <Field label="Dirección fiscal" htmlFor="address">
            <Input id="address" name="address" placeholder="Opcional" defaultValue={v.address} />
          </Field>
        </div>
      </Section>

      <Section n={2} title="Usuario responsable">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nombres y apellidos" required htmlFor="fullName" error={fe?.fullName}>
            <Input id="fullName" name="fullName" placeholder="Ej. Juan Pérez" defaultValue={v.fullName} icon={<UserRound className="h-4 w-4" />} invalid={!!fe?.fullName} />
          </Field>
          <Field label="Cargo" htmlFor="position">
            <Input id="position" name="position" placeholder="Ej. Jefe de despacho" defaultValue={v.position} />
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Teléfono" required htmlFor="phone" error={fe?.phone}>
            <Input id="phone" name="phone" inputMode="tel" placeholder="999 999 999" defaultValue={v.phone} icon={<Phone className="h-4 w-4" />} invalid={!!fe?.phone} />
          </Field>
          <Field
            label="Correo electrónico"
            required
            htmlFor="email"
            error={fe?.email}
            hint="Corporativo o personal. Aquí recibirá los códigos de recuperación."
          >
            <Input id="email" name="email" type="email" autoComplete="email" placeholder="usuario@empresa.com" defaultValue={v.email} icon={<Mail className="h-4 w-4" />} invalid={!!fe?.email} />
          </Field>
        </div>
      </Section>

      <Section n={3} title="Seguridad de acceso">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Contraseña" required htmlFor="password" error={fe?.password}>
            <PasswordInput
              id="password"
              name="password"
              autoComplete="new-password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              invalid={!!fe?.password}
            />
          </Field>
          <Field label="Confirmar contraseña" required htmlFor="confirmPassword" error={fe?.confirmPassword}>
            <PasswordInput id="confirmPassword" name="confirmPassword" autoComplete="new-password" placeholder="••••••••" invalid={!!fe?.confirmPassword} />
          </Field>
        </div>
        <ul className="flex flex-wrap gap-2">
          {RULES.map((r) => {
            const passed = r.test(password);
            return (
              <li
                key={r.label}
                className={cn(
                  "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset transition-colors",
                  passed ? "bg-emerald-50 text-emerald-700 ring-emerald-600/20" : "bg-slate-50 text-slate-500 ring-slate-300",
                )}
              >
                <Check className="h-3 w-3" /> {r.label}
              </li>
            );
          })}
        </ul>
      </Section>

      <div>
        <label className="flex items-start gap-3 text-[13px] text-slate-600">
          <input type="checkbox" name="acceptTerms" className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-[var(--color-brand-600)]" />
          <span>
            Declaro que represento a la empresa indicada y acepto las políticas de uso y tratamiento de datos del portal.
          </span>
        </label>
        {fe?.acceptTerms && <p className="mt-1 text-xs text-red-600">{fe.acceptTerms}</p>}
      </div>

      <SubmitButton size="lg" className="w-full">
        Registrar empresa
      </SubmitButton>
    </form>
  );
}
