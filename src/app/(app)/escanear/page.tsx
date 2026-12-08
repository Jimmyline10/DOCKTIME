import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CalendarClock,
  CheckCircle2,
  FileCheck2,
  MapPin,
  Package,
  Phone,
  SearchX,
  ShieldCheck,
  Truck,
  UserRound,
  Users,
  XCircle,
} from "lucide-react";
import { isStaff } from "@/modules/auth/domain/user";
import { STATUS_META, type AppointmentDetail } from "@/modules/appointments/domain/appointment";
import { AppointmentActions } from "@/modules/appointments/presentation/components/appointment-actions";
import { StatusBadge } from "@/modules/appointments/presentation/components/status-badge";
import { DOC_LABEL, DOC_STATUS_META, VISITOR_TYPE_LABEL } from "@/modules/requests/domain/catalog";
import { getRequest, type RequestDetail } from "@/modules/requests/server/queries";
import { formatDateTime, formatLongDate, formatTime, todayISO } from "@/shared/lib/dates";
import { createSupabaseServerClient } from "@/shared/lib/supabase/server";
import { capitalize, cn } from "@/shared/lib/utils";
import { getContainer } from "@/shared/server/container";
import { requireActiveUser } from "@/shared/server/session";
import { Badge, PageHeader } from "@/shared/ui/primitives";
import { ScannerPanel } from "./scanner-panel";

export const metadata: Metadata = { title: "Escanear QR" };

interface CompanyInfo {
  business_name: string;
  trade_name: string | null;
  ruc: string;
  address: string | null;
  phone: string | null;
}

type Lookup =
  | { kind: "none" }
  | { kind: "not_found"; code: string }
  | { kind: "found"; a: AppointmentDetail; company: CompanyInfo | null; request: RequestDetail | null };

async function lookup(code: string | undefined): Promise<Lookup> {
  if (!code) return { kind: "none" };
  const clean = code.trim().toUpperCase();
  if (!/^[A-Z0-9-]{4,40}$/.test(clean)) return { kind: "not_found", code: clean.slice(0, 40) };
  const sb = await createSupabaseServerClient();
  const { data } = await sb.from("appointments").select("id, request_id").eq("code", clean).maybeSingle<{ id: string; request_id: string | null }>();
  if (!data) return { kind: "not_found", code: clean };
  const { appointments } = await getContainer();
  const a = await appointments.getDetail(data.id);
  if (!a) return { kind: "not_found", code: clean };
  const [company, request] = await Promise.all([
    sb.from("companies").select("business_name, trade_name, ruc, address, phone").eq("id", a.companyId).maybeSingle<CompanyInfo>(),
    data.request_id ? getRequest(data.request_id).catch(() => null) : Promise.resolve(null),
  ]);
  return { kind: "found", a, company: company.data ?? null, request };
}

/** Veredicto de portería: ¿puede ingresar ahora? */
function verdict(a: AppointmentDetail): { tone: "ok" | "warn" | "bad"; title: string; text: string } {
  const today = todayISO();
  if (a.status === "cancelled") return { tone: "bad", title: "Cita cancelada", text: "No permitir el ingreso con este código." };
  if (a.status === "no_show") return { tone: "bad", title: "Cita vencida", text: "El proveedor no se presentó en su horario." };
  if (a.status === "completed") return { tone: "warn", title: "Recepción ya finalizada", text: "Este código ya fue utilizado." };
  if (a.status === "arrived" || a.status === "unloading") return { tone: "ok", title: `${STATUS_META[a.status].label}`, text: "El vehículo ya está dentro de las instalaciones." };
  if (a.slotDate !== today)
    return a.slotDate > today
      ? { tone: "warn", title: "La cita es para otro día", text: `Programada para el ${formatLongDate(a.slotDate)}.` }
      : { tone: "bad", title: "La fecha de la cita ya pasó", text: `Era para el ${formatLongDate(a.slotDate)}.` };
  return { tone: "ok", title: "Cita válida para hoy", text: "Puede registrar la llegada del vehículo." };
}

const VERDICT_STYLE = {
  ok: { box: "from-emerald-600 to-teal-700", icon: CheckCircle2 },
  warn: { box: "from-amber-500 to-orange-600", icon: AlertTriangle },
  bad: { box: "from-brand-600 to-brand-800", icon: XCircle },
};

export default async function ScanPage({ searchParams }: { searchParams: Promise<{ codigo?: string | string[] }> }) {
  const user = await requireActiveUser();
  const sp = await searchParams;
  const code = typeof sp.codigo === "string" ? sp.codigo : undefined;
  // El proveedor no usa la portería: su búsqueda va a "Mis citas".
  if (!isStaff(user)) redirect(code ? `/citas?q=${encodeURIComponent(code.slice(0, 40))}` : "/citas");

  const res = await lookup(code);

  return (
    <>
      <PageHeader title="Escanear QR" description="Lea el código QR del proveedor en portería para validar su cita y ver toda su información." />
      <div className="grid items-start gap-5 lg:grid-cols-[360px_minmax(0,1fr)] xl:grid-cols-[400px_minmax(0,1fr)]">
        {/* En el teléfono el resultado va primero; el lector queda debajo para escanear otra cita. */}
        <div className={cn("lg:sticky lg:top-20", res.kind !== "none" && "order-2 lg:order-none")}>
          <ScannerPanel key={res.kind === "found" ? res.a.id : res.kind} hasResult={res.kind !== "none"} />
        </div>
        <div className="min-w-0">
          {res.kind === "none" && <Waiting />}
          {res.kind === "not_found" && <NotFound code={res.code} />}
          {res.kind === "found" && <Result a={res.a} company={res.company} request={res.request} />}
        </div>
      </div>
    </>
  );
}

function Waiting() {
  return (
    <div className="flex min-h-[420px] flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
      <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
        <ShieldCheck className="h-8 w-8" />
      </span>
      <p className="mt-4 text-[15px] font-bold text-slate-900">Esperando lectura</p>
      <p className="mt-1 max-w-sm text-[13px] text-slate-500">
        Al escanear el QR verá aquí si la cita es válida, los datos del proveedor, el conductor, el vehículo y la carga.
      </p>
    </div>
  );
}

function NotFound({ code }: { code: string }) {
  return (
    <div className="flex min-h-[420px] flex-col items-center justify-center rounded-xl border border-red-200 bg-red-50/60 px-6 py-12 text-center">
      <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-red-100 text-red-600">
        <SearchX className="h-8 w-8" />
      </span>
      <p className="mt-4 text-[15px] font-bold text-red-900">Código no encontrado</p>
      <p className="mt-1 font-mono text-sm text-red-700">{code}</p>
      <p className="mt-2 max-w-sm text-[13px] text-red-800/80">Verifique que el QR sea de Vega Connect o escriba el código nuevamente.</p>
    </div>
  );
}

function Result({ a, company, request }: { a: AppointmentDetail; company: CompanyInfo | null; request: RequestDetail | null }) {
  const v = verdict(a);
  const VIcon = VERDICT_STYLE[v.tone].icon;
  const name = company?.business_name ?? a.companyName ?? "Proveedor";
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("");
  const docs = request?.documents ?? [];
  const approvedDocs = docs.filter((d) => d.status === "approved").length;
  const visitors = request?.visitors ?? [];

  return (
    <div className="space-y-4">
      {/* Veredicto */}
      <div className={cn("relative overflow-hidden rounded-xl bg-gradient-to-br p-5 text-white shadow-lg", VERDICT_STYLE[v.tone].box)}>
        <span className="pointer-events-none absolute -right-10 -top-12 h-40 w-40 rounded-full bg-white/10" aria-hidden />
        <div className="relative flex flex-wrap items-center gap-4">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/20 ring-1 ring-inset ring-white/30">
            <VIcon className="h-8 w-8" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-xl font-extrabold leading-tight">{v.title}</p>
            <p className="text-[13px] text-white/85">{v.text}</p>
          </div>
          <div className="w-full border-t border-white/20 pt-3 sm:w-auto sm:border-0 sm:pt-0 sm:text-right">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-white/75">Código</p>
            <p className="font-mono text-lg font-bold">{a.code}</p>
          </div>
        </div>
      </div>

      {/* Proveedor + horario */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[var(--shadow-card)]">
        <div className="flex flex-wrap items-center gap-4 border-b border-slate-100 p-5">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-600 to-brand-800 text-lg font-extrabold text-white shadow-md shadow-brand-600/30">
            {initials.toUpperCase()}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-bold uppercase tracking-wider text-brand-600">Proveedor</p>
            <p className="truncate text-lg font-extrabold text-slate-900">{name}</p>
            <p className="text-[13px] text-slate-500">
              RUC <span className="font-mono font-semibold text-slate-700">{company?.ruc ?? a.companyRuc ?? "—"}</span>
              {company?.trade_name && <> · {company.trade_name}</>}
            </p>
          </div>
          <StatusBadge status={a.status} />
        </div>
        <div className="grid gap-px bg-slate-100 sm:grid-cols-2 2xl:grid-cols-4">
          <Info icon={<CalendarClock />} tone="sky" label="Fecha y hora" value={`${capitalize(formatLongDate(a.slotDate))}`} sub={`${formatTime(a.startTime)} – ${formatTime(a.endTime)}`} />
          <Info icon={<MapPin />} tone="violet" label="Andén asignado" value={a.dockName ?? "—"} sub="Dirigir al vehículo" />
          <Info icon={<Phone />} tone="emerald" label="Teléfono" value={company?.phone ?? "—"} sub="Contacto del proveedor" />
          <Info icon={<Building2 />} tone="amber" label="Dirección" value={company?.address ?? "—"} sub="Domicilio fiscal" />
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        {/* Transporte */}
        <Section icon={<Truck className="h-4 w-4" />} title="Vehículo y conductor">
          <div className="flex flex-wrap items-center gap-4">
            <div className="rounded-lg border-[3px] border-slate-900 bg-white px-4 py-2 text-center shadow-sm">
              <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-slate-500">Perú</p>
              <p className="font-mono text-2xl font-extrabold tracking-widest text-slate-900">{a.vehiclePlate}</p>
            </div>
            <dl className="grid min-w-0 flex-1 gap-2 text-[13px]">
              <Row label="Conductor" value={a.driverName} strong />
              <Row label="DNI" value={a.driverDocument ?? "—"} mono />
              <Row label="Licencia" value={a.driverLicense ?? "—"} mono />
            </dl>
          </div>
        </Section>

        {/* Carga */}
        <Section icon={<Package className="h-4 w-4" />} title="Carga">
          <div className="grid grid-cols-3 gap-3">
            <Metric label="Pallets" value={a.palletsQty ?? "—"} />
            <Metric label="Bultos" value={request?.packagesQty ?? "—"} />
            <Metric label="Peso (kg)" value={request ? request.weightKg.toLocaleString("es-PE") : "—"} />
          </div>
          <dl className="mt-3 grid gap-2 text-[13px]">
            <Row label="Categoría" value={a.category ?? "—"} />
            {request && <Row label="Tipo de carga" value={request.cargoType === "peligrosa" ? "Peligrosa (MATPEL)" : "Normal"} />}
            {request && <Row label="Solicitud" value={request.code} mono />}
          </dl>
        </Section>
      </div>

      {request && (
        <div className="grid gap-4 xl:grid-cols-2">
          <Section icon={<Users className="h-4 w-4" />} title={`Personas autorizadas (${visitors.length})`}>
            {visitors.length === 0 ? (
              <p className="text-[13px] text-slate-500">Sin personas registradas.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {visitors.map((p) => (
                  <li key={p.id} className="flex items-center gap-3 py-2">
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-500">
                      <UserRound className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-semibold text-slate-900">{p.fullName}</p>
                      <p className="text-xs text-slate-500">
                        DNI <span className="font-mono">{p.dni}</span>
                      </p>
                    </div>
                    <Badge tone={p.visitorType === "driver" ? "blue" : "slate"}>{VISITOR_TYPE_LABEL[p.visitorType]}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </Section>

          <Section
            icon={<FileCheck2 className="h-4 w-4" />}
            title="Documentos validados"
            aside={
              <span className={cn("text-xs font-bold", approvedDocs === docs.length && docs.length ? "text-emerald-600" : "text-amber-600")}>
                {approvedDocs}/{docs.length} aprobados
              </span>
            }
          >
            {docs.length === 0 ? (
              <p className="text-[13px] text-slate-500">Sin documentos.</p>
            ) : (
              <ul className="max-h-64 divide-y divide-slate-100 overflow-y-auto pr-1">
                {docs.map((d) => {
                  const owner = d.visitorId
                    ? visitors.find((x) => x.id === d.visitorId)?.fullName
                    : d.vehicleId
                      ? request.vehicles.find((x) => x.id === d.vehicleId)?.plate
                      : "Mercadería";
                  return (
                    <li key={d.id} className="flex items-center gap-3 py-2">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-semibold text-slate-800">
                          {DOC_LABEL[d.docKind]}
                          {d.docNumber && <span className="ml-1.5 font-mono text-xs font-normal text-slate-500">{d.docNumber}</span>}
                        </p>
                        <p className="truncate text-xs text-slate-500">{owner}</p>
                      </div>
                      <Badge tone={DOC_STATUS_META[d.status].tone}>{DOC_STATUS_META[d.status].label}</Badge>
                    </li>
                  );
                })}
              </ul>
            )}
          </Section>
        </div>
      )}

      {/* Acciones de portería */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-[var(--shadow-card)]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3">
          <div>
            <p className="text-[14px] font-bold text-slate-900">Acciones de portería</p>
            <p className="text-xs text-slate-500">Cita registrada el {formatDateTime(a.createdAt)}</p>
          </div>
          <Link
          href={`/citas/${a.id}`}
          className="inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 text-[13px] font-medium text-slate-700 hover:bg-slate-50"
        >
            Ver detalle completo <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        <div className="p-5">
          <AppointmentActions appointmentId={a.id} status={a.status} mode="staff" canCancel={false} />
        </div>
      </div>
    </div>
  );
}

const INFO_TONE = {
  sky: "bg-sky-100 text-sky-700",
  violet: "bg-violet-100 text-violet-700",
  emerald: "bg-emerald-100 text-emerald-700",
  amber: "bg-amber-100 text-amber-700",
};

function Info({ icon, label, value, sub, tone }: { icon: ReactNode; label: string; value: ReactNode; sub?: string; tone: keyof typeof INFO_TONE }) {
  return (
    <div className="flex items-start gap-3 bg-white p-4">
      <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-lg [&_svg]:h-4 [&_svg]:w-4", INFO_TONE[tone])}>{icon}</span>
      <div className="min-w-0">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</p>
        <p className="break-words text-[13.5px] font-bold text-slate-900">{value}</p>
        {sub && <p className="text-xs text-slate-500">{sub}</p>}
      </div>
    </div>
  );
}

function Section({ icon, title, aside, children }: { icon: ReactNode; title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white shadow-[var(--shadow-card)]">
      <header className="flex items-center gap-2 border-b border-slate-100 px-5 py-3">
        <span className="flex h-7 w-7 items-center justify-center rounded-md bg-brand-50 text-brand-600">{icon}</span>
        <h2 className="flex-1 text-[14px] font-bold text-slate-900">{title}</h2>
        {aside}
      </header>
      <div className="p-5">{children}</div>
    </section>
  );
}

function Row({ label, value, mono, strong }: { label: string; value: ReactNode; mono?: boolean; strong?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-slate-500">{label}</dt>
      <dd className={cn("min-w-0 truncate text-right text-slate-900", mono && "font-mono", strong && "font-bold")}>{value}</dd>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="rounded-lg bg-slate-50 px-3 py-2.5 text-center ring-1 ring-inset ring-slate-200">
      <p className="text-xl font-extrabold tabular-nums text-slate-900">{value}</p>
      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</p>
    </div>
  );
}
