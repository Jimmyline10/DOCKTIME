import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, CalendarCheck2, Download, type LucideIcon } from "lucide-react";
import { isStaff } from "@/modules/auth/domain/user";
import { listRequests } from "@/modules/requests/server/queries";
import { capitalize } from "@/shared/lib/utils";
import { requireActiveUser } from "@/shared/server/session";
import loginBg from "../../../../public/images/login-bg.png";

export const metadata: Metadata = { title: "Inicio" };

function ServiceCard({ href, icon: Icon, title, text, badge }: { href: string; icon: LucideIcon; title: string; text: string; badge?: string }) {
  return (
    <Link
      href={href}
      className="group relative flex w-full flex-col items-center overflow-hidden rounded-2xl border border-slate-200 bg-white px-6 pb-6 pt-8 text-center shadow-[0_10px_30px_-12px_rgb(15_23_42/0.25)] transition duration-200 hover:-translate-y-1.5 hover:border-brand-300 hover:shadow-[0_20px_40px_-14px_rgb(227_6_19/0.35)] sm:w-64"
    >
      <span className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-brand-500 to-brand-700" />
      {badge && <span className="absolute right-3 top-4 rounded-full bg-brand-600 px-2 py-0.5 text-[11px] font-bold text-white">{badge}</span>}
      <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-50 text-brand-600 ring-1 ring-brand-100 transition group-hover:scale-110 group-hover:bg-brand-600 group-hover:text-white">
        <Icon className="h-8 w-8" />
      </span>
      <span className="mt-4 text-[17px] font-bold text-slate-900">{title}</span>
      <span className="mt-1 text-[13px] text-slate-500">{text}</span>
      <span className="mt-4 inline-flex items-center gap-1 text-[13px] font-semibold text-brand-600 opacity-80 transition group-hover:gap-2 group-hover:opacity-100">
        Ingresar <ArrowRight className="h-4 w-4" />
      </span>
    </Link>
  );
}

export default async function HubPage() {
  const user = await requireActiveUser();
  if (isStaff(user)) redirect("/panel");
  const requests = await listRequests().catch(() => []);
  const ready = requests.filter((r) => r.status === "approved" || r.status === "observed").length;
  const name = user.fullName
    .split(" ")
    .slice(0, 2)
    .map((w) => capitalize(w.toLowerCase()))
    .join(" ");

  return (
    <>
      <section className="relative h-44 overflow-hidden sm:h-60">
        <Image src={loginBg} alt="" fill priority placeholder="blur" sizes="100vw" className="object-cover object-[center_65%]" />
        <div className="absolute inset-0 bg-gradient-to-r from-black/45 via-black/10 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 h-1.5 bg-brand-600" />
        <div className="relative mx-auto flex h-full max-w-6xl flex-col items-start justify-center gap-1.5 px-5 sm:items-end sm:px-10">
          <span className="rounded-md bg-brand-600 px-3 py-1 text-xl font-extrabold text-white shadow-lg sm:px-4 sm:text-[34px] sm:leading-[1.25]">Trazabilidad en tiempo real</span>
          <span className="rounded-md bg-brand-600 px-3 py-1 text-xl font-extrabold text-white shadow-lg sm:px-4 sm:text-[34px] sm:leading-[1.25]">de sus entregas</span>
        </div>
      </section>

      <section className="mx-auto max-w-4xl px-4 pb-14 pt-8 text-center sm:pt-10">
        <h1 className="text-[26px] font-extrabold tracking-tight text-brand-700 sm:text-[32px]">¡Le damos la bienvenida!</h1>
        <p className="mt-1.5 text-[15px] font-medium text-slate-800">Hola {name} 👋</p>
        <p className="mt-1 text-[14px] font-medium text-brand-600">Seleccione el servicio con el que desea iniciar</p>
        {user.company && <p className="mt-1 text-xs text-slate-500">{user.company.businessName}</p>}

        <div className="mt-8 flex flex-col items-center justify-center gap-5 sm:flex-row sm:items-stretch">
          <ServiceCard
            href="/panel"
            icon={CalendarCheck2}
            title="Portal de citas"
            text="Solicitudes, documentos, agenda y códigos QR"
            badge={ready ? `${ready} pendiente${ready > 1 ? "s" : ""}` : undefined}
          />
          <ServiceCard href="/descargas" icon={Download} title="Descargas" text="Reportes en Excel y requisitos documentarios" />
        </div>
      </section>
    </>
  );
}
