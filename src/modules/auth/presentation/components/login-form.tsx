"use client";
import Link from "next/link";
import { useActionState } from "react";
import { Mail } from "lucide-react";
import { Field, Input, Label } from "@/shared/ui/form";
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
          className="h-10"
          required
        />
      </Field>
      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <Label htmlFor="password" className="!mb-0">
            Contraseña
          </Label>
          <Link href="/recuperar" className="text-[13px] font-medium text-brand-600 hover:text-brand-700 hover:underline">
            ¿Olvidó su contraseña?
          </Link>
        </div>
        <PasswordInput id="password" name="password" autoComplete="current-password" placeholder="Ingrese su contraseña" invalid={!!fe?.password} className="h-10" required />
        {fe?.password && <p className="mt-1 text-xs text-red-600">{fe.password}</p>}
      </div>
      <SubmitButton size="lg" className="w-full">
        Ingresar
      </SubmitButton>
    </form>
  );
}
