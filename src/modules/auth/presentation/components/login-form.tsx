"use client";
import Link from "next/link";
import { useActionState } from "react";
import { ArrowRight, LogIn, Mail } from "lucide-react";
import { Input, Label } from "@/shared/ui/form";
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

      <div>
        <Label htmlFor="email" className="!mb-2 !text-[15px] !font-semibold !text-slate-900">
          Correo electrónico
        </Label>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="usuario@empresa.com"
          defaultValue={state?.values?.email}
          icon={<Mail />}
          segmented
          invalid={!!fe?.email}
          required
        />
        {fe?.email && <p className="mt-1 text-xs text-red-600">{fe.email}</p>}
      </div>

      <div>
        <Label htmlFor="password" className="!mb-2 !text-[15px] !font-semibold !text-slate-900">
          Contraseña
        </Label>
        <PasswordInput id="password" name="password" autoComplete="current-password" placeholder="Ingrese su contraseña" segmented invalid={!!fe?.password} required />
        {fe?.password && <p className="mt-1 text-xs text-red-600">{fe.password}</p>}
      </div>

      <div className="flex justify-end">
        <Link href="/recuperar" className="text-sm font-medium text-brand-600 hover:text-brand-700 hover:underline">
          ¿Olvidó su contraseña?
        </Link>
      </div>

      <SubmitButton size="lg" className="!h-12 w-full !rounded-lg !bg-brand-700 !text-base shadow-lg shadow-brand-700/25 hover:!bg-brand-800">
        <LogIn className="h-[18px] w-[18px]" /> Ingresar <ArrowRight className="h-4 w-4" />
      </SubmitButton>
    </form>
  );
}
