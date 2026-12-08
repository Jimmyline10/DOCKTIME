"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { UserPlus } from "lucide-react";
import { Button } from "@/shared/ui/button";
import { Field, Input, Select } from "@/shared/ui/form";
import { Modal } from "@/shared/ui/modal";
import { Alert } from "@/shared/ui/primitives";
import { createStaffUserAction } from "../actions";

export function CreateStaffButton({ available }: { available: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fe, setFe] = useState<Record<string, string>>({});

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await createStaffUserAction(Object.fromEntries(new FormData(e.currentTarget)));
    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      setFe(res.fieldErrors ?? {});
      return;
    }
    toast.success("Usuario interno creado");
    setOpen(false);
    router.refresh();
  }

  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <UserPlus className="h-4 w-4" /> Nuevo usuario interno
      </Button>
      <Modal open={open} onClose={() => setOpen(false)} title="Nuevo usuario interno" subtitle="Administradores y personal de seguridad">
        {!available ? (
          <Alert tone="amber">
            Para crear usuarios desde el panel configure la variable <code>SUPABASE_SERVICE_ROLE_KEY</code> en el servidor (Vercel).
          </Alert>
        ) : (
          <form id="staff-form" onSubmit={onSubmit} className="space-y-4">
            {error && <Alert tone="red">{error}</Alert>}
            <Field label="Nombres y apellidos" required error={fe.fullName}>
              <Input name="fullName" invalid={!!fe.fullName} />
            </Field>
            <Field label="Correo" required error={fe.email}>
              <Input name="email" type="email" invalid={!!fe.email} />
            </Field>
            <Field label="Rol" required error={fe.role} hint="Seguridad solo accede a la app de portería para escanear QR.">
              <Select name="role" defaultValue="admin">
                <option value="admin">Administrador</option>
                <option value="security">Seguridad (portería)</option>
              </Select>
            </Field>
            <Field label="Contraseña temporal" required error={fe.password} hint="Mínimo 8 caracteres, con mayúscula, minúscula, número y símbolo.">
              <Input name="password" type="text" autoComplete="off" invalid={!!fe.password} />
            </Field>
            <div className="flex justify-end gap-3 pt-2">
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit" loading={busy}>
                Crear usuario
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </>
  );
}
