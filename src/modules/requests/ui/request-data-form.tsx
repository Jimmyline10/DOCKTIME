"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowRight, Save } from "lucide-react";
import { Button } from "@/shared/ui/button";
import { Field, Input, Select, Textarea } from "@/shared/ui/form";
import { Alert } from "@/shared/ui/primitives";
import { CARGO_TYPES, MOTIVES, UNIT_TYPES } from "../domain/catalog";
import { requestDataSchema } from "../domain/schemas";
import { createRequestAction, updateRequestDataAction } from "../server/actions";

export interface RequestDataValues {
  motive: string;
  category: string;
  cargoType: string;
  unitType: string;
  weightKg: string;
  packagesQty: string;
  palletsQty: string;
  purchaseOrder: string;
  description: string;
}

const EMPTY: RequestDataValues = {
  motive: "Entrega de mercadería",
  category: "",
  cargoType: "normal",
  unitType: "",
  weightKg: "",
  packagesQty: "",
  palletsQty: "0",
  purchaseOrder: "",
  description: "",
};

/** Paso 1 · Datos de la entrega (crear o editar). */
export function RequestDataForm({
  categories,
  requestId,
  initial,
  readOnly,
}: {
  categories: string[];
  requestId?: string;
  initial?: RequestDataValues;
  readOnly?: boolean;
}) {
  const router = useRouter();
  const [values, setValues] = useState<RequestDataValues>(initial ?? EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [tried, setTried] = useState(false);
  const [pending, start] = useTransition();

  const validate = (v: RequestDataValues) => {
    const r = requestDataSchema.safeParse(v);
    const out: Record<string, string> = {};
    if (!r.success) for (const i of r.error.issues) out[String(i.path[0])] ??= i.message;
    return out;
  };

  const set = <K extends keyof RequestDataValues>(k: K, val: string) => {
    const next = { ...values, [k]: val };
    setValues(next);
    if (tried) setErrors(validate(next));
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (readOnly) return;
    setTried(true);
    const errs = validate(values);
    setErrors(errs);
    if (Object.keys(errs).length) {
      toast.error("Revise los campos marcados");
      return;
    }
    start(async () => {
      if (requestId) {
        const res = await updateRequestDataAction(requestId, values);
        if (!res.ok) {
          setErrors(res.fieldErrors ?? {});
          toast.error(res.error);
          return;
        }
        toast.success("Datos actualizados");
        router.refresh();
      } else {
        const res = await createRequestAction(values);
        if (!res.ok) {
          setErrors(res.fieldErrors ?? {});
          toast.error(res.error);
          return;
        }
        toast.success("Solicitud creada. Ahora registre conductor, vehículo y documentos.");
        router.push(`/solicitudes/${res.data.id}`);
      }
    });
  };

  const err = (k: keyof RequestDataValues) => errors[k];

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      <fieldset disabled={readOnly || pending} className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <Field label="Motivo de la visita" required error={err("motive")}>
          <Select value={values.motive} onChange={(e) => set("motive", e.target.value)} invalid={!!err("motive")}>
            {MOTIVES.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Categoría de mercadería" required error={err("category")}>
          <Select value={values.category} onChange={(e) => set("category", e.target.value)} invalid={!!err("category")}>
            <option value="">Seleccione…</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
            {values.category && !categories.includes(values.category) && <option value={values.category}>{values.category}</option>}
          </Select>
        </Field>
        <Field label="Tipo de carga" required error={err("cargoType")}>
          <Select value={values.cargoType} onChange={(e) => set("cargoType", e.target.value)} invalid={!!err("cargoType")}>
            {CARGO_TYPES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Tipo de unidad" required error={err("unitType")}>
          <Select value={values.unitType} onChange={(e) => set("unitType", e.target.value)} invalid={!!err("unitType")}>
            <option value="">Seleccione…</option>
            {UNIT_TYPES.map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="N° de orden de compra" required error={err("purchaseOrder")} hint="Emitida por Vega. Ej. OC-2026-00123">
          <Input
            value={values.purchaseOrder}
            maxLength={20}
            onChange={(e) => set("purchaseOrder", e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, ""))}
            invalid={!!err("purchaseOrder")}
            placeholder="OC-2026-00123"
            className="font-mono uppercase"
          />
        </Field>
        <Field label="Peso total (kg)" required error={err("weightKg")}>
          <Input
            value={values.weightKg}
            inputMode="decimal"
            maxLength={8}
            onChange={(e) => set("weightKg", e.target.value.replace(/[^\d.,]/g, ""))}
            invalid={!!err("weightKg")}
            placeholder="1500"
          />
        </Field>
        <Field label="Cantidad de bultos" required error={err("packagesQty")}>
          <Input
            value={values.packagesQty}
            inputMode="numeric"
            maxLength={6}
            onChange={(e) => set("packagesQty", e.target.value.replace(/\D/g, ""))}
            invalid={!!err("packagesQty")}
            placeholder="120"
          />
        </Field>
        <Field label="Cantidad de pallets" required error={err("palletsQty")}>
          <Input
            value={values.palletsQty}
            inputMode="numeric"
            maxLength={3}
            onChange={(e) => set("palletsQty", e.target.value.replace(/\D/g, ""))}
            invalid={!!err("palletsQty")}
            placeholder="8"
          />
        </Field>
        <Field label="Descripción de la mercadería" error={err("description")} className="md:col-span-2 xl:col-span-3">
          <Textarea
            value={values.description}
            maxLength={500}
            onChange={(e) => set("description", e.target.value)}
            invalid={!!err("description")}
            placeholder="Detalle breve de lo que se entregará (opcional)"
          />
        </Field>
      </fieldset>
      {values.cargoType === "peligrosa" && (
        <Alert tone="amber">Carga peligrosa: el personal de Vega podrá solicitar documentación adicional (hoja MSDS, permisos MATPEL).</Alert>
      )}
      {!readOnly && (
        <div className="flex justify-end">
          <Button type="submit" loading={pending}>
            {requestId ? (
              <>
                <Save className="h-4 w-4" /> Guardar datos
              </>
            ) : (
              <>
                Continuar con documentos <ArrowRight className="h-4 w-4" />
              </>
            )}
          </Button>
        </div>
      )}
    </form>
  );
}
