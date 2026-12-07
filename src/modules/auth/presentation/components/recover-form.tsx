"use client";
import { useActionState, useEffect, useState } from "react";
import { KeyRound, Mail } from "lucide-react";
import { Field, Input } from "@/shared/ui/form";
import { Alert } from "@/shared/ui/primitives";
import { requestRecoveryAction, resetPasswordAction, type FormState } from "../actions";
import { PasswordInput } from "./password-input";
import { SubmitButton } from "./submit-button";

export function RecoverForm() {
  const [requestState, requestAction] = useActionState<FormState, FormData>(requestRecoveryAction, null);
  const [resetState, resetAction] = useActionState<FormState, FormData>(resetPasswordAction, null);
  const [email, setEmail] = useState("");
  const [step, setStep] = useState<"request" | "reset">("request");

  useEffect(() => {
    if (requestState?.ok) {
      setEmail(requestState.values?.email ?? "");
      setStep("reset");
    }
  }, [requestState]);

  if (step === "request") {
    const fe = requestState && !requestState.ok ? requestState.fieldErrors : undefined;
    return (
      <form action={requestAction} className="space-y-5" noValidate>
        {requestState && !requestState.ok && <Alert tone="red">{requestState.error}</Alert>}
        <Field label="Correo registrado" htmlFor="email" error={fe?.email}>
          <Input id="email" name="email" type="email" placeholder="usuario@empresa.com" defaultValue={requestState?.values?.email} icon={<Mail className="h-4 w-4" />} invalid={!!fe?.email} />
        </Field>
        <SubmitButton size="lg" className="w-full">
          Enviar código de verificación
        </SubmitButton>
      </form>
    );
  }

  const fe = resetState && !resetState.ok ? resetState.fieldErrors : undefined;
  return (
    <form action={resetAction} className="space-y-5" noValidate>
      <Alert tone="green">
        Si el correo <strong>{email}</strong> está registrado, recibirá un código de verificación. Revise también su carpeta de spam.
      </Alert>
      {resetState && !resetState.ok && <Alert tone="red">{resetState.error}</Alert>}
      <input type="hidden" name="email" value={email} />
      <Field label="Código de verificación" htmlFor="code" error={fe?.code}>
        <Input
          id="code"
          name="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={10}
          placeholder="000000"
          icon={<KeyRound className="h-4 w-4" />}
          className="font-mono tracking-[0.4em]"
          invalid={!!fe?.code}
        />
      </Field>
      <Field label="Nueva contraseña" htmlFor="password" error={fe?.password} hint="Mínimo 8 caracteres, con mayúscula, minúscula y número.">
        <PasswordInput id="password" name="password" autoComplete="new-password" invalid={!!fe?.password} />
      </Field>
      <Field label="Confirmar contraseña" htmlFor="confirmPassword" error={fe?.confirmPassword}>
        <PasswordInput id="confirmPassword" name="confirmPassword" autoComplete="new-password" invalid={!!fe?.confirmPassword} />
      </Field>
      <SubmitButton size="lg" className="w-full">
        Restablecer contraseña
      </SubmitButton>
      <button type="button" onClick={() => setStep("request")} className="w-full text-xs font-semibold uppercase tracking-wide text-slate-400 hover:text-slate-200">
        Solicitar un nuevo código
      </button>
    </form>
  );
}
