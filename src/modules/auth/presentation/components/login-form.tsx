"use client";
import Link from "next/link";
import { useActionState } from "react";
import { Mail } from "lucide-react";
import { Field, Input } from "@/shared/ui/form";
import { Alert } from "@/shared/ui/primitives";
import { signInAction, type FormState } from "../actions";
import { PasswordInput } from "./password-input";
import { SubmitButton } from "./submit-button";

export function LoginForm({ next, notice }: { next?: string; notice?: string }) {
  const [state, action] = useActionState<FormState, FormData>(signInAction, null);
  const fe = state && !state.ok ? state.fieldErrors : undefined;

  return (
    <form action={action} className="space-y-5" noValidate>
      <input type="hidden" name="next" value={next ?? ""} />
      {notice && <Alert tone="green">{notice}</Alert>}
      {state && !state.ok && <Alert tone="red">{state.error}</Alert>}
      <Field label="Correo electrónico" htmlFor="email" error={fe?.email}>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="usuario@empresa.com"
          defaultValue={state?.values?.email}
          icon={<Mail className="h-4 w-4" />}
          invalid={!!fe?.email}
          required
        />
      </Field>
      <Field label="Contraseña" htmlFor="password" error={fe?.password}>
        <PasswordInput id="password" name="password" autoComplete="current-password" placeholder="••••••••" invalid={!!fe?.password} required />
      </Field>
      <div className="flex justify-end">
        <Link href="/recuperar" className="text-xs font-semibold uppercase tracking-wide text-accent-400 hover:text-accent-300">
          ¿Olvidó su contraseña?
        </Link>
      </div>
      <SubmitButton size="lg" className="w-full">
        Ingresar al sistema
      </SubmitButton>
    </form>
  );
}
