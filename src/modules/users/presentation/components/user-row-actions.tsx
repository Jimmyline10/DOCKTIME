"use client";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";
import { ROLE_LABEL, ROLES, type AccountStatus, type Role } from "@/modules/auth/domain/user";
import { ActionButton } from "@/shared/ui/action-button";
import { setUserRoleAction, setUserStatusAction } from "../actions";

export function UserStatusActions({ id, status }: { id: string; status: AccountStatus }) {
  if (status === "pending") {
    return (
      <div className="flex justify-end gap-2">
        <ActionButton size="sm" action={() => setUserStatusAction(id, "active")} success="Usuario aprobado">
          Aprobar
        </ActionButton>
        <ActionButton size="sm" variant="outline" action={() => setUserStatusAction(id, "suspended")} success="Solicitud rechazada">
          Rechazar
        </ActionButton>
      </div>
    );
  }
  return status === "active" ? (
    <ActionButton size="sm" variant="outline" action={() => setUserStatusAction(id, "suspended")} success="Usuario suspendido" confirm="¿Suspender el acceso de este usuario?">
      Suspender
    </ActionButton>
  ) : (
    <ActionButton size="sm" action={() => setUserStatusAction(id, "active")} success="Usuario habilitado">
      Habilitar
    </ActionButton>
  );
}

export function UserRoleSelect({ id, role, disabled }: { id: string; role: Role; disabled?: boolean }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <select
      defaultValue={role}
      disabled={disabled || pending}
      onChange={(e) => {
        const next = e.target.value as Role;
        start(async () => {
          const res = await setUserRoleAction(id, next);
          if (res.ok) {
            toast.success("Rol actualizado");
            router.refresh();
          } else {
            toast.error(res.error);
            e.target.value = role;
          }
        });
      }}
      className="h-8 rounded-md border border-ink-600 bg-ink-900 px-2 text-xs font-semibold uppercase text-slate-200 disabled:opacity-50 [&>option]:bg-ink-850"
    >
      {ROLES.map((r) => (
        <option key={r} value={r}>
          {ROLE_LABEL[r]}
        </option>
      ))}
    </select>
  );
}
