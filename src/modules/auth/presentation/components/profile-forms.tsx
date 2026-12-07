"use client";
import { useActionState, useEffect, useRef } from "react";
import { toast } from "sonner";
import { Field, Input } from "@/shared/ui/form";
import { changePasswordAction, updateProfileAction, type FormState } from "../actions";
import { PasswordInput } from "./password-input";
import { SubmitButton } from "./submit-button";

function useToast(state: FormState, msg: string, onOk?: () => void) {
  useEffect(() => {
    if (!state) return;
    if (state.ok) {
      toast.success(msg);
      onOk?.();
    } else toast.error(state.error);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);
}

export function ProfileForm({ fullName, phone, position }: { fullName: string; phone: string; position: string }) {
  const [state, action] = useActionState<FormState, FormData>(updateProfileAction, null);
  useToast(state, "Perfil actualizado");
  const fe = state && !state.ok ? state.fieldErrors : undefined;
  return (
    <form action={action} className="space-y-4">
      <Field label="Nombres y apellidos" required error={fe?.fullName}>
        <Input name="fullName" defaultValue={fullName} invalid={!!fe?.fullName} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Teléfono">
          <Input name="phone" defaultValue={phone} />
        </Field>
        <Field label="Cargo">
          <Input name="position" defaultValue={position} />
        </Field>
      </div>
      <SubmitButton>Guardar cambios</SubmitButton>
    </form>
  );
}

export function ChangePasswordForm() {
  const ref = useRef<HTMLFormElement>(null);
  const [state, action] = useActionState<FormState, FormData>(changePasswordAction, null);
  useToast(state, "Contraseña actualizada", () => ref.current?.reset());
  const fe = state && !state.ok ? state.fieldErrors : undefined;
  return (
    <form ref={ref} action={action} className="space-y-4">
      <Field label="Nueva contraseña" required error={fe?.password} hint="Mínimo 8 caracteres, con mayúscula, minúscula, número y símbolo.">
        <PasswordInput name="password" autoComplete="new-password" invalid={!!fe?.password} />
      </Field>
      <Field label="Confirmar contraseña" required error={fe?.confirmPassword}>
        <PasswordInput name="confirmPassword" autoComplete="new-password" invalid={!!fe?.confirmPassword} />
      </Field>
      <SubmitButton variant="secondary">Actualizar contraseña</SubmitButton>
    </form>
  );
}
