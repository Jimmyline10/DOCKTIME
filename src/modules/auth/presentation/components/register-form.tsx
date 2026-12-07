"use client";
import Link from "next/link";
import { useActionState, useState } from "react";
import { Building2, Check, Mail, MailCheck, MapPin, Phone, UserRound } from "lucide-react";
import { Field, Input } from "@/shared/ui/form";
import { Alert } from "@/shared/ui/primitives";
import { cn } from "@/shared/lib/utils";
import { PASSWORD_RULES, registerFields, type RegisterField } from "../../domain/schemas";
import { registerAction, type FormState } from "../actions";
import { PasswordInput } from "./password-input";
import { SubmitButton } from "./submit-button";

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

const onlyDigits = (e: React.FormEvent<HTMLInputElement>) => {
  const el = e.currentTarget;
  el.value = el.value.replace(/\D/g, "");
};

export function RegisterForm() {
  const [state, action] = useActionState<FormState, FormData>(registerAction, null);
  const [password, setPassword] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<RegisterField, string>>>({});
  const server = state && !state.ok ? state.fieldErrors : undefined;
  const v = state?.values ?? {};

  /** Validación en vivo con las mismas reglas que el servidor. */
  function check(name: RegisterField, value: string) {
    let message: string | undefined;
    if (name === "confirmPassword") {
      message = !value ? "Confirme su contraseña" : value !== password ? "Las contraseñas no coinciden" : undefined;
    } else {
      const r = registerFields[name].safeParse(value);
      message = r.success ? undefined : r.error.issues[0]?.message;
    }
    setErrors((prev) => ({ ...prev, [name]: message }));
  }

  const err = (name: RegisterField) => errors[name] ?? server?.[name];
  const blur = (name: RegisterField) => (e: React.FocusEvent<HTMLInputElement>) => check(name, e.currentTarget.value);

  if (state?.ok) {
    return (
      <div className="py-4 text-center">
        <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
          <MailCheck className="h-7 w-7" />
        </div>
        <h3 className="text-xl font-semibold text-slate-900">Confirme su correo electrónico</h3>
        <p className="mx-auto mt-2 max-w-md text-sm text-slate-500">
          Enviamos un enlace de confirmación a <strong className="text-slate-800">{state.values?.email}</strong>. Debe abrirlo para activar su
          cuenta; <strong className="text-slate-800">no podrá iniciar sesión hasta confirmarlo</strong>.
        </p>
        <ul className="mx-auto mt-5 max-w-md space-y-1.5 rounded-lg border border-slate-200 bg-slate-50 p-4 text-left text-[13px] text-slate-600">
          <li>• Revise también las carpetas de spam o promociones.</li>
          <li>• El enlace es personal y vence en 24 horas.</li>
          <li>• Si su empresa ya estaba registrada, su acceso quedará pendiente de aprobación por el administrador.</li>
        </ul>
        <Link href="/login" className="mt-6 inline-block text-sm font-medium text-brand-600 hover:text-brand-700 hover:underline">
          Ir al inicio de sesión
        </Link>
      </div>
    );
  }

  return (
    <form
      action={action}
      className="space-y-8"
      noValidate
      onSubmit={(e) => {
        // Valida todo antes de enviar; si hay errores, no envía.
        const fd = new FormData(e.currentTarget);
        const next: Partial<Record<RegisterField, string>> = {};
        (Object.keys(registerFields) as RegisterField[]).forEach((k) => {
          const value = String(fd.get(k) ?? "");
          if (k === "confirmPassword") {
            if (!value) next[k] = "Confirme su contraseña";
            else if (value !== String(fd.get("password") ?? "")) next[k] = "Las contraseñas no coinciden";
            return;
          }
          const r = registerFields[k].safeParse(k === "acceptTerms" ? (fd.get(k) ? "on" : "") : value);
          if (!r.success) next[k] = r.error.issues[0]?.message;
        });
        setErrors(next);
        if (Object.values(next).some(Boolean)) {
          e.preventDefault();
          const first = Object.keys(next).find((k) => next[k as RegisterField]);
          if (first) e.currentTarget.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
        }
      }}
    >
      {state && !state.ok && <Alert tone="red">{state.error}</Alert>}

      <Section n={1} title="Datos de la empresa">
        <div className="grid gap-4 sm:grid-cols-[170px_1fr]">
          <Field label="RUC" required htmlFor="ruc" error={err("ruc")} hint="11 dígitos">
            <Input
              id="ruc"
              name="ruc"
              inputMode="numeric"
              maxLength={11}
              placeholder="20123456789"
              defaultValue={v.ruc}
              onInput={onlyDigits}
              onBlur={blur("ruc")}
              invalid={!!err("ruc")}
              className="font-mono tracking-wide"
            />
          </Field>
          <Field label="Razón social" required htmlFor="businessName" error={err("businessName")}>
            <Input
              id="businessName"
              name="businessName"
              maxLength={200}
              placeholder="Ej. Alimentos del Perú S.A.C."
              defaultValue={v.businessName}
              icon={<Building2 className="h-4 w-4" />}
              onBlur={blur("businessName")}
              invalid={!!err("businessName")}
            />
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nombre comercial" htmlFor="tradeName" error={err("tradeName")}>
            <Input id="tradeName" name="tradeName" maxLength={120} placeholder="Opcional" defaultValue={v.tradeName} onBlur={blur("tradeName")} invalid={!!err("tradeName")} />
          </Field>
          <Field label="Dirección fiscal" htmlFor="address" error={err("address")}>
            <Input
              id="address"
              name="address"
              maxLength={250}
              placeholder="Opcional · Av., número, distrito"
              defaultValue={v.address}
              icon={<MapPin className="h-4 w-4" />}
              onBlur={blur("address")}
              invalid={!!err("address")}
            />
          </Field>
        </div>
      </Section>

      <Section n={2} title="Usuario responsable">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nombres y apellidos" required htmlFor="fullName" error={err("fullName")}>
            <Input
              id="fullName"
              name="fullName"
              maxLength={120}
              autoComplete="name"
              placeholder="Ej. Juan Pérez Gómez"
              defaultValue={v.fullName}
              icon={<UserRound className="h-4 w-4" />}
              onBlur={blur("fullName")}
              invalid={!!err("fullName")}
            />
          </Field>
          <Field label="Cargo" htmlFor="position" error={err("position")}>
            <Input id="position" name="position" maxLength={80} placeholder="Ej. Jefe de despacho" defaultValue={v.position} onBlur={blur("position")} invalid={!!err("position")} />
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Celular" required htmlFor="phone" error={err("phone")} hint="9 dígitos, empieza con 9">
            <Input
              id="phone"
              name="phone"
              inputMode="tel"
              autoComplete="tel"
              maxLength={9}
              placeholder="987654321"
              defaultValue={v.phone}
              icon={<Phone className="h-4 w-4" />}
              onInput={onlyDigits}
              onBlur={blur("phone")}
              invalid={!!err("phone")}
            />
          </Field>
          <Field label="Correo electrónico" required htmlFor="email" error={err("email")} hint="Aquí recibirá la confirmación y los códigos de recuperación.">
            <Input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              maxLength={254}
              placeholder="usuario@empresa.com"
              defaultValue={v.email}
              icon={<Mail className="h-4 w-4" />}
              onBlur={blur("email")}
              invalid={!!err("email")}
            />
          </Field>
        </div>
      </Section>

      <Section n={3} title="Seguridad de acceso">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Contraseña" required htmlFor="password" error={err("password")}>
            <PasswordInput
              id="password"
              name="password"
              autoComplete="new-password"
              maxLength={72}
              placeholder="Cree una contraseña segura"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onBlur={blur("password")}
              invalid={!!err("password")}
            />
          </Field>
          <Field label="Confirmar contraseña" required htmlFor="confirmPassword" error={err("confirmPassword")}>
            <PasswordInput
              id="confirmPassword"
              name="confirmPassword"
              autoComplete="new-password"
              maxLength={72}
              placeholder="Repita la contraseña"
              onBlur={blur("confirmPassword")}
              invalid={!!err("confirmPassword")}
            />
          </Field>
        </div>
        <ul className="flex flex-wrap gap-2" aria-label="Requisitos de la contraseña">
          {PASSWORD_RULES.map((r) => {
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
        <label
          className={cn(
            "flex cursor-pointer items-start gap-3 rounded-lg border p-3.5 text-[13px] transition-colors",
            accepted ? "border-brand-300 bg-brand-50/60 text-slate-700" : err("acceptTerms") ? "border-red-300 bg-red-50/50 text-slate-700" : "border-slate-200 text-slate-600 hover:bg-slate-50",
          )}
        >
          <input
            type="checkbox"
            name="acceptTerms"
            checked={accepted}
            onChange={(e) => {
              setAccepted(e.target.checked);
              if (e.target.checked) setErrors((p) => ({ ...p, acceptTerms: undefined }));
            }}
            className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 accent-[var(--color-brand-600)]"
          />
          <span>
            Declaro que represento a la empresa indicada, que los datos ingresados son verídicos y acepto las políticas de uso y
            tratamiento de datos personales del portal (Ley N.° 29733).
          </span>
        </label>
        {err("acceptTerms") && <p className="mt-1 text-xs text-red-600">{err("acceptTerms")}</p>}
      </div>

      <div>
        <SubmitButton size="lg" className="!h-11 w-full" disabled={!accepted} aria-disabled={!accepted}>
          Registrar empresa
        </SubmitButton>
        {!accepted && <p className="mt-2 text-center text-xs text-slate-500">Marque la casilla de aceptación para habilitar el registro.</p>}
      </div>
    </form>
  );
}
