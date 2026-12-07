"use client";
import type { AccountStatus } from "@/modules/auth/domain/user";
import { ActionButton } from "@/shared/ui/action-button";
import { setCompanyStatusAction } from "../actions";

export function CompanyRowActions({ id, status, canEdit }: { id: string; status: AccountStatus; canEdit: boolean }) {
  if (!canEdit) return null;
  return status === "active" ? (
    <ActionButton
      size="sm"
      variant="outline"
      action={() => setCompanyStatusAction(id, "suspended")}
      success="Empresa suspendida"
      confirm="¿Suspender a esta empresa? Sus usuarios no podrán programar citas."
    >
      Suspender
    </ActionButton>
  ) : (
    <ActionButton size="sm" action={() => setCompanyStatusAction(id, "active")} success="Empresa habilitada">
      Habilitar
    </ActionButton>
  );
}
