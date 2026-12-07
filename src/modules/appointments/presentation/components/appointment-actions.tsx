"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CheckCircle2, LogIn, PackageOpen, UserX, XCircle, type LucideIcon } from "lucide-react";
import { cn } from "@/shared/lib/utils";
import { Button, type ButtonProps } from "@/shared/ui/button";
import { Field, Textarea } from "@/shared/ui/form";
import { Modal } from "@/shared/ui/modal";
import { STATUS_META, STATUS_TRANSITIONS, type AppointmentStatus } from "../../domain/appointment";
import { cancelOwnAppointmentAction, changeStatusAction } from "../actions";

const ACTION_UI: Partial<Record<AppointmentStatus, { icon: LucideIcon; variant: ButtonProps["variant"] }>> = {
  arrived: { icon: LogIn, variant: "primary" },
  unloading: { icon: PackageOpen, variant: "primary" },
  completed: { icon: CheckCircle2, variant: "primary" },
  no_show: { icon: UserX, variant: "outline" },
  cancelled: { icon: XCircle, variant: "outline" },
};

const NEEDS_NOTE: AppointmentStatus[] = ["cancelled", "no_show"];

export function AppointmentActions({
  appointmentId,
  status,
  mode,
  canCancel,
}: {
  appointmentId: string;
  status: AppointmentStatus;
  mode: "staff" | "supplier";
  canCancel: boolean;
}) {
  const router = useRouter();
  const [target, setTarget] = useState<AppointmentStatus | null>(null);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const options: AppointmentStatus[] = mode === "staff" ? [...STATUS_TRANSITIONS[status]] : canCancel ? ["cancelled"] : [];

  async function run(to: AppointmentStatus, withNote?: string) {
    setBusy(true);
    setError(null);
    const res =
      mode === "staff"
        ? await changeStatusAction({ appointmentId, status: to, note: withNote })
        : await cancelOwnAppointmentAction({ appointmentId, reason: withNote ?? "" });
    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      if (!target) toast.error(res.error);
      return;
    }
    toast.success(`Estado actualizado: ${STATUS_META[to].label}`);
    setTarget(null);
    setNote("");
    router.refresh();
  }

  if (options.length === 0) {
    return <p className="text-[13px] text-slate-500">No hay acciones disponibles para el estado actual.</p>;
  }

  return (
    <>
      <div className="grid gap-2">
        {options.map((to, i) => {
          const ui = ACTION_UI[to];
          const Icon = ui?.icon ?? CheckCircle2;
          // Solo la acción principal del flujo se resalta; el resto queda como secundaria.
          const variant = i === 0 && to !== "cancelled" ? "primary" : (ui?.variant === "primary" ? "outline" : ui?.variant);
          return (
            <Button
              key={to}
              variant={variant}
              className={cn("w-full justify-start", to === "cancelled" && "text-red-600 hover:bg-red-50 hover:text-red-700")}
              loading={busy && target === null}
              onClick={() => (NEEDS_NOTE.includes(to) || mode === "supplier" ? setTarget(to) : run(to))}
            >
              <Icon className="h-4 w-4" /> {STATUS_META[to].actionLabel}
            </Button>
          );
        })}
      </div>

      <Modal
        open={!!target}
        onClose={() => setTarget(null)}
        size="sm"
        title={target ? STATUS_META[target].actionLabel : ""}
        subtitle="Esta acción quedará registrada en la trazabilidad de la cita."
        footer={
          <>
            <Button variant="outline" onClick={() => setTarget(null)}>
              Volver
            </Button>
            <Button variant="danger" loading={busy} onClick={() => target && run(target, note)}>
              Confirmar
            </Button>
          </>
        }
      >
        <Field label="Motivo" required error={error ?? undefined}>
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} maxLength={300} placeholder="Describa el motivo" />
        </Field>
      </Modal>
    </>
  );
}
