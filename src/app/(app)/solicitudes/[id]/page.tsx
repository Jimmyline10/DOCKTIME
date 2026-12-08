import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { isStaff } from "@/modules/auth/domain/user";
import { getRequest } from "@/modules/requests/server/queries";
import { RequestWorkspace } from "@/modules/requests/ui/request-workspace";
import { formatDateTime } from "@/shared/lib/dates";
import { getContainer } from "@/shared/server/container";
import { requireActiveUser } from "@/shared/server/session";
import { PageHeader } from "@/shared/ui/primitives";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const r = await getRequest(id).catch(() => null);
  return { title: r ? `Solicitud ${r.code}` : "Solicitud" };
}

export default async function RequestDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string | string[] }>;
}) {
  const user = await requireActiveUser();
  const { id } = await params;
  const { tab } = await searchParams;
  const [r, { catalog }] = await Promise.all([getRequest(id), getContainer()]);
  if (!r) notFound();
  const categories = (await catalog.categories()).map((c) => c.name);
  const staff = isStaff(user);

  return (
    <>
      <Link href="/solicitudes" className="mb-3 inline-flex items-center gap-1.5 text-[13px] font-medium text-slate-500 hover:text-slate-900">
        <ArrowLeft className="h-4 w-4" /> {staff ? "Solicitudes" : "Mis solicitudes"}
      </Link>
      <PageHeader
        eyebrow={staff ? `${r.companyName} · RUC ${r.ruc}` : undefined}
        title={
          <span className="flex flex-wrap items-center gap-3">
            Solicitud <span className="font-mono">{r.code}</span>
          </span>
        }
        description={`${r.category} · ${r.motive} · registrada el ${formatDateTime(r.createdAt)}`}
      />
      <RequestWorkspace request={r} staff={staff} categories={categories} initialTab={typeof tab === "string" ? tab : undefined} />
    </>
  );
}
