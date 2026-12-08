"use client";

import { useEffect, useState, useTransition } from "react";
import { UserCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { normalizePlate } from "@/modules/appointments/domain/plate";
import { Button } from "@/shared/ui/button";
import { Field, Input, Select } from "@/shared/ui/form";
import { Modal } from "@/shared/ui/modal";
import { VEHICLE_KIND_LABEL, VISITOR_TYPE_LABEL, type VehicleKind, type VisitorType } from "../domain/catalog";
import { vehicleSchema, visitorSchema } from "../domain/schemas";
import { addVehicleAction, addVisitorAction } from "../server/actions";

function issuesToMap(issues: { path: PropertyKey[]; message: string }[]) {
  const out: Record<string, string> = {};
  for (const i of issues) out[String(i.path[0])] ??= i.message;
  return out;
}

export function VisitorModal({
  requestId,
  open,
  onClose,
  defaultType,
  hasMain,
}: {
  requestId: string;
  open: boolean;
  onClose: () => void;
  defaultType: VisitorType;
  hasMain: boolean;
}) {
  const router = useRouter();
  const blank = { dni: "", fullName: "", phone: "", email: "", visitorType: defaultType as string };
  const [v, setV] = useState(blank);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [tried, setTried] = useState(false);
  const [pending, start] = useTransition();

  const payload = (x = v) => ({ ...x, requestId, isMain: x.visitorType === "driver" && !hasMain });
  const set = (k: keyof typeof blank, val: string) => {
    const next = { ...v, [k]: val };
    setV(next);
    if (tried) {
      const r = visitorSchema.safeParse(payload(next));
      setErrors(r.success ? {} : issuesToMap(r.error.issues));
    }
  };
  const close = () => {
    setV(blank);
    setErrors({});
    setTried(false);
    onClose();
  };

  function save() {
    setTried(true);
    const r = visitorSchema.safeParse(payload());
    if (!r.success) return setErrors(issuesToMap(r.error.issues));
    start(async () => {
      const res = await addVisitorAction(payload());
      if (!res.ok) {
        setErrors(res.fieldErrors ?? {});
        toast.error(res.error);
        return;
      }
      toast.success(`${VISITOR_TYPE_LABEL[v.visitorType as VisitorType]} agregado. Cargue sus documentos.`);
      close();
      router.refresh();
    });
  }

  return (
    <Modal
      open={open}
      onClose={close}
      title="Agregar persona"
      subtitle="Conductor o ayudante que ingresará a las instalaciones de Vega"
      footer={
        <>
          <Button variant="outline" onClick={close}>
            Cancelar
          </Button>
          <Button onClick={save} loading={pending}>
            Agregar
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Tipo" required error={errors.visitorType}>
          <Select value={v.visitorType} onChange={(e) => set("visitorType", e.target.value)}>
            {(Object.keys(VISITOR_TYPE_LABEL) as VisitorType[]).map((t) => (
              <option key={t} value={t}>
                {VISITOR_TYPE_LABEL[t]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="DNI" required error={errors.dni}>
          <Input
            autoFocus
            value={v.dni}
            inputMode="numeric"
            maxLength={8}
            placeholder="45678912"
            onChange={(e) => set("dni", e.target.value.replace(/\D/g, ""))}
            invalid={!!errors.dni}
            className="font-mono"
          />
        </Field>
        <Field label="Nombres y apellidos" required error={errors.fullName} className="sm:col-span-2">
          <Input
            value={v.fullName}
            maxLength={80}
            placeholder="JUAN CARLOS PÉREZ QUISPE"
            onChange={(e) => set("fullName", e.target.value.replace(/[^\p{L} .'-]/gu, ""))}
            invalid={!!errors.fullName}
            className="uppercase"
          />
        </Field>
        <Field label="Celular" error={errors.phone}>
          <Input
            value={v.phone}
            inputMode="tel"
            maxLength={9}
            placeholder="987654321"
            onChange={(e) => set("phone", e.target.value.replace(/\D/g, ""))}
            invalid={!!errors.phone}
          />
        </Field>
        <Field label="Correo" error={errors.email}>
          <Input value={v.email} type="email" maxLength={120} placeholder="conductor@empresa.pe" onChange={(e) => set("email", e.target.value.trim())} invalid={!!errors.email} />
        </Field>
      </div>
    </Modal>
  );
}

export function VehicleModal({
  requestId,
  open,
  onClose,
  drivers,
}: {
  requestId: string;
  open: boolean;
  onClose: () => void;
  /** Conductores de la solicitud (el principal primero) y si ya manejan otro vehículo. */
  drivers: { id: string; fullName: string; busy?: boolean }[];
}) {
  const router = useRouter();
  // Conductor automático: el primero libre (o el principal si todos ya tienen vehículo).
  const autoDriver = (drivers.find((d) => !d.busy) ?? drivers[0])?.id ?? "";
  const blank = { plate: "", vehicleKind: "vehiculo" as string, driverId: autoDriver };
  const [v, setV] = useState(blank);
  useEffect(() => {
    if (open) setV((x) => (x.driverId && drivers.some((d) => d.id === x.driverId) ? x : { ...x, driverId: autoDriver }));
  }, [open, autoDriver, drivers]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [tried, setTried] = useState(false);
  const [pending, start] = useTransition();

  const payload = (x = v) => ({ requestId, plate: x.plate, vehicleKind: x.vehicleKind, driverId: x.driverId || null });
  const set = (k: keyof typeof blank, val: string) => {
    const next = { ...v, [k]: val };
    setV(next);
    if (tried) {
      const r = vehicleSchema.safeParse(payload(next));
      setErrors(r.success ? {} : issuesToMap(r.error.issues));
    }
  };
  const close = () => {
    setV(blank);
    setErrors({});
    setTried(false);
    onClose();
  };

  function save() {
    setTried(true);
    const r = vehicleSchema.safeParse(payload());
    if (!r.success) return setErrors(issuesToMap(r.error.issues));
    start(async () => {
      const res = await addVehicleAction(payload());
      if (!res.ok) {
        setErrors(res.fieldErrors ?? {});
        toast.error(res.error);
        return;
      }
      toast.success("Unidad agregada. Cargue sus documentos.");
      close();
      router.refresh();
    });
  }

  return (
    <Modal
      open={open}
      onClose={close}
      size="sm"
      title="Agregar unidad"
      subtitle="Vehículo o acoplado que ingresará a las instalaciones"
      footer={
        <>
          <Button variant="outline" onClick={close}>
            Cancelar
          </Button>
          <Button onClick={save} loading={pending}>
            Agregar
          </Button>
        </>
      }
    >
      <div className="grid gap-4">
        <Field label="Tipo de unidad" required error={errors.vehicleKind}>
          <Select value={v.vehicleKind} onChange={(e) => set("vehicleKind", e.target.value)}>
            {(Object.keys(VEHICLE_KIND_LABEL) as VehicleKind[]).map((k) => (
              <option key={k} value={k}>
                {VEHICLE_KIND_LABEL[k]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Placa" required error={errors.plate} hint="Formato SUNARP: ABC-123">
          <Input
            autoFocus
            value={v.plate}
            maxLength={8}
            placeholder="ABC-123"
            onChange={(e) => set("plate", normalizePlate(e.target.value))}
            invalid={!!errors.plate}
            className="font-mono uppercase"
          />
        </Field>
        {v.vehicleKind === "vehiculo" &&
          (drivers.length === 1 ? (
            <div className="flex items-center gap-2 rounded-md bg-emerald-50 px-3 py-2.5 text-[13px] text-emerald-900 ring-1 ring-inset ring-emerald-200">
              <UserCheck className="h-4 w-4 shrink-0 text-emerald-600" />
              <span>
                Conductor asignado automáticamente: <b>{drivers[0].fullName}</b>
              </span>
            </div>
          ) : drivers.length > 1 ? (
            <Field label="Conductor asignado" hint="Se asignó automáticamente; cámbielo solo si maneja otro conductor." error={errors.driverId}>
              <Select value={v.driverId} onChange={(e) => set("driverId", e.target.value)}>
                {drivers.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.fullName}
                    {d.busy ? " (ya tiene vehículo)" : ""}
                  </option>
                ))}
              </Select>
            </Field>
          ) : (
            <p className="text-xs text-slate-500">El conductor se asignará automáticamente cuando lo registre en Visitantes.</p>
          ))}
      </div>
    </Modal>
  );
}
