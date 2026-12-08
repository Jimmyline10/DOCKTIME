"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CalendarCheck, ClipboardList, FilePlus2 } from "lucide-react";
import { formatLongDate, formatTime } from "@/shared/lib/dates";
import { capitalize } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { Field, Select } from "@/shared/ui/form";
import { Modal } from "@/shared/ui/modal";
import { Alert } from "@/shared/ui/primitives";
import { scheduleRequestAction } from "../server/actions";
import { AppointmentQr } from "./qr-code";

export interface ApprovedRequestOption {
  id: string;
  code: string;
  purchaseOrder: string;
}

export interface ScheduleSlot {
  date: string;
  slot: { id: string; startTime: string; endTime: string };
  dock: { id: string; code: string; name: string };
}

/** Paso final del proveedor: reservar el cupo elegido para una solicitud aprobada y obtener el QR. */
export function ScheduleRequestModal({
  selected,
  requests,
  activeRequestId,
  onClose,
}: {
  selected: ScheduleSlot | null;
  requests: ApprovedRequestOption[];
  activeRequestId: string | null;
  onClose: () => void;
}) {
  const router = useRouter();
  const [requestId, setRequestId] = useState("");
  const [done, setDone] = useState<{ appointmentId: string; code: string } | null>(null);
  const [pending, start] = useTransition();

  useEffect(() => {
    if (selected) {
      setDone(null);
      setRequestId(activeRequestId && requests.some((r) => r.id === activeRequestId) ? activeRequestId : (requests[0]?.id ?? ""));
    }
  }, [selected, activeRequestId, requests]);

  if (!selected) return null;
  const when = `${capitalize(formatLongDate(selected.date))} · ${formatTime(selected.slot.startTime)} – ${formatTime(selected.slot.endTime)}`;
  const req = requests.find((r) => r.id === requestId);

  const close = () => {
    if (done) router.push(`/citas/${done.appointmentId}`);
    onClose();
  };

  function confirm() {
    if (!req) return;
    start(async () => {
      const res = await scheduleRequestAction({ requestId: req.id, dockId: selected!.dock.id, timeSlotId: selected!.slot.id, slotDate: selected!.date });
      if (!res.ok) {
        toast.error(res.error);
        router.refresh();
        return;
      }
      toast.success(`Cita ${res.data.code} reservada`);
      setDone(res.data);
      router.refresh();
    });
  }

  if (requests.length === 0) {
    return (
      <Modal open onClose={onClose} size="sm" title="Primero registre una solicitud">
        <div className="space-y-3 text-[13px] text-slate-600">
          <p>
            En Vega Connect el cupo se reserva <b>después</b> de que Vega apruebe su documentación:
          </p>
          <ol className="ml-5 list-decimal space-y-1">
            <li>Registre una solicitud con los datos de la entrega.</li>
            <li>Agregue conductor, unidad y adjunte los documentos.</li>
            <li>Envíela a revisión y espere la aprobación (le llegará una notificación).</li>
            <li>Vuelva aquí y elija su cupo.</li>
          </ol>
          <div className="flex flex-wrap gap-2 pt-1">
            <Link
              href="/solicitudes/nueva"
              className="inline-flex h-9 items-center gap-2 rounded-md bg-brand-600 px-3.5 text-[13px] font-medium text-white hover:bg-brand-700"
            >
              <FilePlus2 className="h-4 w-4" /> Nueva solicitud
            </Link>
            <Link
              href="/solicitudes"
              className="inline-flex h-9 items-center gap-2 rounded-md border border-slate-300 bg-white px-3.5 text-[13px] font-medium text-slate-700 hover:bg-slate-50"
            >
              <ClipboardList className="h-4 w-4" /> Mis solicitudes
            </Link>
          </div>
        </div>
      </Modal>
    );
  }

  return (
    <Modal
      open
      onClose={close}
      size="sm"
      closeOnBackdrop={!pending && !done}
      title={done ? "¡Cita reservada!" : "Confirmar cupo"}
      subtitle={done ? "Presente este código QR en la portería de Vega" : "Revise los datos antes de confirmar"}
      footer={
        done ? (
          <Button onClick={close}>
            <CalendarCheck className="h-4 w-4" /> Ver mi cita
          </Button>
        ) : (
          <>
            <Button variant="outline" onClick={onClose} disabled={pending}>
              Cancelar
            </Button>
            <Button onClick={confirm} loading={pending} disabled={!req}>
              Reservar cupo
            </Button>
          </>
        )
      }
    >
      {done ? (
        <AppointmentQr code={done.code} subtitle={when} />
      ) : (
        <div className="space-y-4">
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 rounded-md bg-slate-50 px-4 py-3 text-[13px]">
            <dt className="text-slate-500">Fecha y hora</dt>
            <dd className="font-semibold text-slate-900">{when}</dd>
            <dt className="text-slate-500">Andén</dt>
            <dd className="font-semibold text-slate-900">
              {selected.dock.code} · {selected.dock.name}
            </dd>
          </dl>
          <Field label="Solicitud aprobada" required>
            <Select value={requestId} onChange={(e) => setRequestId(e.target.value)}>
              {requests.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.code} · OC {r.purchaseOrder}
                </option>
              ))}
            </Select>
          </Field>
          <Alert tone="slate">El conductor, la unidad y los documentos se toman de la solicitud aprobada.</Alert>
        </div>
      )}
    </Modal>
  );
}
