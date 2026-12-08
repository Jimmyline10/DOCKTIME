import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { isStaff } from "@/modules/auth/domain/user";
import { RequestDataForm } from "@/modules/requests/ui/request-data-form";
import { RequestStepper } from "@/modules/requests/ui/request-workspace";
import { getContainer } from "@/shared/server/container";
import { requireActiveUser } from "@/shared/server/session";
import { Card, CardHeader, PageHeader } from "@/shared/ui/primitives";

export const metadata: Metadata = { title: "Nueva solicitud" };

export default async function NewRequestPage() {
  const user = await requireActiveUser();
  if (isStaff(user)) redirect("/solicitudes");
  const { catalog } = await getContainer();
  const categories = (await catalog.categories()).map((c) => c.name);

  return (
    <>
      <Link href="/solicitudes" className="mb-3 inline-flex items-center gap-1.5 text-[13px] font-medium text-slate-500 hover:text-slate-900">
        <ArrowLeft className="h-4 w-4" /> Mis solicitudes
      </Link>
      <PageHeader title="Nueva solicitud de ingreso" description={`${user.company?.businessName ?? ""} · Paso 1: datos de la entrega`} />
      <Card className="mb-4 bg-gradient-to-b from-brand-50 to-white px-3 py-5 sm:px-5">
        <RequestStepper status="draft" step={1} />
      </Card>
      <Card>
        <CardHeader title="Datos de la entrega" subtitle="Luego registrará al conductor, la unidad y adjuntará los documentos." />
        <div className="p-5">
          <RequestDataForm categories={categories} />
        </div>
      </Card>
    </>
  );
}
