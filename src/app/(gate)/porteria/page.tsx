import Link from "next/link";
import { AlertTriangle, ArrowLeft, CheckCircle2, ClipboardList, Clock3, FileCheck2, MapPin, Package, Phone, SearchX, Truck, UserRound, Users, XCircle } from "lucide-react";
import type { ReactNode } from "react";
import { STATUS_META } from "@/modules/appointments/domain/appointment";
import { StatusBadge } from "@/modules/appointments/presentation/components/status-badge";
import { gateLookup, type GateCard, type GateDoc } from "@/modules/gate/queries";
import { GateDocRow } from "@/modules/gate/ui/gate-doc";
import { GateRegisterButton } from "@/modules/gate/ui/gate-register-button";
import { GateScanner } from "@/modules/gate/ui/gate-scanner";
import { formatLongDate, formatTime, todayISO } from "@/shared/lib/dates";
import { capitalize, cn } from "@/shared/lib/utils";

export const dynamic = "force-dynamic";

type Outcome = { kind: "scan" } | { kind: "error"; code: string } | { kind: "missing"; code: string } | { kind: "card"; card: GateCard };

async function load(code?: string): Promise<Outcome> {
  if (!code) return { kind: "scan" };
  try {
    const card = await gateLookup(code);
    return card ? { kind: "card", card } : { kind: "missing", code: code.toUpperCase().slice(0, 40) };
  } catch {
    return { kind: "error", code: code.toUpperCase().slice(0, 40) };
  }
}

export default async function GatePage({ searchParams }: { searchParams: Promise<{ codigo?: string | string[] }> }) {
  const sp = await searchParams;
  const out = await load(typeof sp.codigo === "string" ? sp.codigo : undefined);

  if (out.kind === "scan") return <GateScanner />;

  return (
    <div className="space-y-4">
      <Link href="/porteria" className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-slate-500">
        <ArrowLeft className="h-4 w-4" /> Volver a escanear
      </Link>
      {out.kind === "card" ? (
        <Ticket c={out.card} />
      ) : (
        <div className="rounded-3xl bg-white p-8 text-center shadow-sm ring-1 ring-slate-200">
          <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-red-50 text-red-600">
            {out.kind === "missing" ? <SearchX className="h-8 w-8" /> : <AlertTriangle className="h-8 w-8" />}
          </span>
          <p className="mt-4 text-lg font-extrabold text-slate-900">{out.kind === "missing" ? "Código no encontrado" : "No se pudo consultar"}</p>
          <p className="mt-1 font-mono text-sm text-slate-500">{out.code}</p>
          <p className="mt-2 text-[13px] text-slate-500">
            {out.kind === "missing" ? "Verifique que el QR sea de Vega Connect o escriba el código nuevamente." : "Revise su conexión o avise al administrador del sistema."}
          </p>
        </div>
      )}
      <GateScanner compact />
    </div>
  );
}

function verdict(c: GateCard) {
  const today = todayISO();
  if (c.status === "cancelled") return { tone: "bad", title: "Cita cancelada", text: "No permitir el ingreso." } as const;
  if (c.status === "no_show") return { tone: "bad", title: "Cita vencida", text: "El proveedor no se presentó a tiempo." } as const;
  if (c.status === "completed") return { tone: "warn", title: "Recepción finalizada", text: "Este código ya fue utilizado." } as const;
  if (c.status === "arrived" || c.status === "unloading") return { tone: "ok", title: STATUS_META[c.status].label, text: "El vehículo está dentro. Registre la salida al terminar." } as const;
  if (c.slot_date > today) return { tone: "warn", title: "Cita para otro día", text: `Programada para el ${formatLongDate(c.slot_date)}.` } as const;
  if (c.slot_date < today) return { tone: "bad", title: "Fecha vencida", text: `Era para el ${formatLongDate(c.slot_date)}.` } as const;
  return { tone: "ok", title: "Puede ingresar", text: "Cita válida para hoy." } as const;
}

const TONE = {
  ok: { box: "from-emerald-500 to-teal-700", icon: CheckCircle2 },
  warn: { box: "from-amber-500 to-orange-600", icon: AlertTriangle },
  bad: { box: "from-brand-600 to-brand-800", icon: XCircle },
};

function Ticket({ c }: { c: GateCard }) {
  const v = verdict(c);
  const VIcon = TONE[v.tone].icon;
  const action = c.status === "scheduled" && c.slot_date === todayISO() ? "arrive" : c.status === "arrived" || c.status === "unloading" ? "exit" : null;
  const docs = c.documents ?? [];
  const docsTotal = c.request?.docs_total ?? docs.length;
  const docsOkN = c.request?.docs_ok ?? docs.filter((d) => d.status === "approved").length;
  const docsOk = docsTotal > 0 && docsOkN === docsTotal;
  const people = c.people.length ? c.people : [{ id: undefined, name: c.driver_name, dni: c.driver_document, phone: null, type: "driver" as const }];
  const docsOf = (pred: (d: GateDoc) => boolean) => docs.filter(pred);
  const cargoDocs = docsOf((d) => d.owner === "cargo");
  const vehicles = c.vehicles ?? [];

  return (
    <article className="overflow-hidden rounded-3xl bg-white shadow-[0_16px_40px_-18px_rgb(15_23_42/0.4)] ring-1 ring-slate-200">
      {/* Veredicto */}
      <div className={cn("relative overflow-hidden bg-gradient-to-br px-5 pb-6 pt-5 text-white", TONE[v.tone].box)}>
        <span className="pointer-events-none absolute -right-12 -top-14 h-44 w-44 rounded-full bg-white/10" aria-hidden />
        <div className="relative flex items-center gap-3">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/20 ring-1 ring-inset ring-white/30">
            <VIcon className="h-8 w-8" />
          </span>
          <div className="min-w-0">
            <p className="text-[22px] font-extrabold leading-tight">{v.title}</p>
            <p className="text-[13px] text-white/85">{v.text}</p>
          </div>
        </div>
        <div className="relative mt-4 flex items-center justify-between rounded-2xl bg-black/15 px-4 py-2.5">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-white/75">Código</span>
          <span className="font-mono text-[15px] font-bold">{c.code}</span>
        </div>
      </div>

      {/* Placa */}
      <div className="-mt-3 flex justify-center">
        <div className="relative rounded-xl border-[3px] border-slate-900 bg-white px-6 py-2 text-center shadow-lg">
          <p className="text-[9px] font-bold uppercase tracking-[0.25em] text-slate-500">Perú</p>
          <p className="font-mono text-[30px] font-extrabold leading-none tracking-widest text-slate-900">{c.plate}</p>
        </div>
      </div>

      <div className="space-y-4 p-5">
        {/* Proveedor */}
        <div className="text-center">
          <p className="text-[11px] font-bold uppercase tracking-wider text-brand-600">Proveedor</p>
          <p className="text-[19px] font-extrabold leading-tight text-slate-900">{c.company.name}</p>
          <p className="text-[13px] text-slate-500">
            RUC <span className="font-mono font-semibold text-slate-700">{c.company.ruc}</span>
          </p>
          <div className="mt-2 flex justify-center">
            <StatusBadge status={c.status} />
          </div>
        </div>

        {/* Datos rápidos */}
        <div className="grid grid-cols-2 gap-2.5">
          <Tile icon={<Clock3 />} tone="bg-sky-100 text-sky-700" label="Horario" value={`${formatTime(c.start_time)} – ${formatTime(c.end_time)}`} sub={capitalize(formatLongDate(c.slot_date))} />
          <Tile icon={<MapPin />} tone="bg-violet-100 text-violet-700" label="Andén" value={c.dock} sub="Dirigir al vehículo" />
          <Tile icon={<Package />} tone="bg-amber-100 text-amber-700" label="Carga" value={`${c.pallets ?? 0} pallets`} sub={c.category ?? "—"} />
          <Tile
            icon={<FileCheck2 />}
            tone={docsOk ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-600"}
            label="Documentos"
            value={docsTotal ? `${docsOkN}/${docsTotal} aprobados` : "Sin documentos"}
            sub={c.request?.cargo_type === "peligrosa" ? "Carga peligrosa" : "Validados por Vega"}
          />
        </div>

        {/* Datos de la entrega */}
        <Block icon={<ClipboardList />} title="Datos de la entrega" aside={c.request?.code}>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-[13px]">
            <Pair label="Motivo" value={c.request?.motive ?? "Entrega de mercadería"} />
            <Pair label="Tipo de unidad" value={c.request?.unit_type ?? "—"} />
            <Pair label="Peso total" value={c.request ? `${Number(c.request.weight).toLocaleString("es-PE")} kg` : "—"} />
            <Pair label="Bultos" value={c.request?.packages ?? "—"} />
            <Pair label="Pallets" value={c.pallets ?? 0} />
            <Pair
              label="Tipo de carga"
              value={c.request?.cargo_type === "peligrosa" ? <span className="font-bold text-red-600">Peligrosa (MATPEL)</span> : "Normal"}
            />
          </dl>
          {(c.request?.description || c.notes) && (
            <p className="mt-3 rounded-xl bg-slate-50 px-3 py-2 text-[12.5px] text-slate-600 ring-1 ring-inset ring-slate-200">{c.request?.description || c.notes}</p>
          )}
        </Block>

        {/* Personas y sus documentos */}
        <Block icon={<Users />} title={`Personas autorizadas (${people.length})`}>
          <ul className="space-y-3">
            {people.map((p, i) => {
              const pd = p.id ? docsOf((d) => d.visitor_id === p.id) : [];
              return (
                <li key={p.id ?? i} className="rounded-2xl bg-slate-50 p-2.5 ring-1 ring-inset ring-slate-200">
                  <div className="flex items-center gap-3 px-1">
                    <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-full", p.type === "driver" ? "bg-brand-600 text-white" : "bg-slate-200 text-slate-600")}>
                      <UserRound className="h-5 w-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[14px] font-extrabold text-slate-900">{p.name}</p>
                      <p className="text-xs text-slate-500">
                        DNI <span className="font-mono font-semibold text-slate-700">{p.dni ?? "—"}</span>
                        {p.phone && <> · {p.phone}</>}
                      </p>
                    </div>
                    <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-bold", p.type === "driver" ? "bg-brand-600 text-white" : "bg-slate-200 text-slate-600")}>
                      {p.type === "driver" ? "Conductor" : "Ayudante"}
                    </span>
                  </div>
                  {pd.length > 0 && (
                    <div className="mt-2 space-y-1.5">
                      {pd.map((d) => (
                        <GateDocRow key={d.id} doc={d} />
                      ))}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </Block>

        {/* Vehículos y sus documentos */}
        {vehicles.length > 0 && (
          <Block icon={<Truck />} title={`Vehículos (${vehicles.length})`}>
            <ul className="space-y-3">
              {vehicles.map((v) => {
                const vd = docsOf((d) => d.vehicle_id === v.id);
                return (
                  <li key={v.id} className="rounded-2xl bg-slate-50 p-2.5 ring-1 ring-inset ring-slate-200">
                    <div className="flex items-center gap-3 px-1">
                      <span className="rounded-md border-2 border-slate-900 bg-white px-2 py-0.5 font-mono text-[15px] font-extrabold tracking-wider text-slate-900">{v.plate}</span>
                      <div className="min-w-0 flex-1 text-xs text-slate-500">
                        <p className="font-bold text-slate-800">{v.kind === "acoplado" ? "Acoplado / remolque" : "Vehículo"}</p>
                        {v.driver && <p className="truncate">Conductor: {v.driver}</p>}
                      </div>
                    </div>
                    {vd.length > 0 && (
                      <div className="mt-2 space-y-1.5">
                        {vd.map((d) => (
                          <GateDocRow key={d.id} doc={d} />
                        ))}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </Block>
        )}

        {/* Documentos de la mercadería */}
        {cargoDocs.length > 0 && (
          <Block icon={<FileCheck2 />} title="Documentos de la mercadería" aside={`${cargoDocs.length}`}>
            <div className="space-y-1.5">
              {cargoDocs.map((d) => (
                <GateDocRow key={d.id} doc={d} />
              ))}
            </div>
          </Block>
        )}

        {c.company.phone && (
          <a href={`tel:${c.company.phone}`} className="flex items-center justify-center gap-2 rounded-xl py-2 text-[13px] font-semibold text-slate-600 ring-1 ring-slate-200">
            <Phone className="h-4 w-4" /> Llamar al proveedor · {c.company.phone}
          </a>
        )}

        {action && <GateRegisterButton id={c.id} action={action} plate={c.plate} />}
      </div>
    </article>
  );
}

function Tile({ icon, tone, label, value, sub }: { icon: ReactNode; tone: string; label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-2xl bg-white p-3 ring-1 ring-slate-200">
      <span className={cn("mb-2 flex h-8 w-8 items-center justify-center rounded-lg [&_svg]:h-4 [&_svg]:w-4", tone)}>{icon}</span>
      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</p>
      <p className="truncate text-[14px] font-extrabold text-slate-900">{value}</p>
      {sub && <p className="truncate text-[11.5px] text-slate-500">{sub}</p>}
    </div>
  );
}

function Block({ icon, title, aside, children }: { icon: ReactNode; title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section>
      <header className="mb-2 flex items-center gap-2 px-1">
        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-50 text-brand-600 [&_svg]:h-4 [&_svg]:w-4">{icon}</span>
        <h2 className="flex-1 text-[14px] font-extrabold text-slate-900">{title}</h2>
        {aside && <span className="font-mono text-[11.5px] font-semibold text-slate-400">{aside}</span>}
      </header>
      {children}
    </section>
  );
}

function Pair({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</dt>
      <dd className="truncate font-bold text-slate-900">{value}</dd>
    </div>
  );
}
