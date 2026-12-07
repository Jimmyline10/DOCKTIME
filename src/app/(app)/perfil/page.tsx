import type { Metadata } from "next";
import { ACCOUNT_STATUS_LABEL, ROLE_LABEL } from "@/modules/auth/domain/user";
import { ChangePasswordForm, ProfileForm } from "@/modules/auth/presentation/components/profile-forms";
import { initials } from "@/shared/lib/utils";
import { requireActiveUser } from "@/shared/server/session";
import { Badge, Card, CardHeader, DataItem, PageHeader } from "@/shared/ui/primitives";

export const metadata: Metadata = { title: "Mi perfil" };

export default async function ProfilePage() {
  const user = await requireActiveUser();
  return (
    <>
      <PageHeader title="Mi perfil" description="Datos de su cuenta y seguridad de acceso." />
      <div className="grid gap-5 xl:grid-cols-[320px_minmax(0,1fr)]">
        <Card className="h-fit">
          <div className="flex flex-col items-center border-b border-slate-200 px-5 py-6 text-center">
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-navy-800 text-lg font-semibold text-white">
              {initials(user.fullName) || "U"}
            </span>
            <p className="mt-3 text-[15px] font-semibold text-slate-900">{user.fullName}</p>
            <p className="text-[13px] text-slate-500">{user.email}</p>
            <div className="mt-3 flex gap-2">
              <Badge tone="blue" dot={false}>
                {ROLE_LABEL[user.role]}
              </Badge>
              <Badge tone="green">{ACCOUNT_STATUS_LABEL[user.status]}</Badge>
            </div>
          </div>
          <dl className="space-y-4 p-5">
            <DataItem label="Cargo" value={user.position} />
            <DataItem label="Teléfono" value={user.phone} />
            {user.company && (
              <>
                <DataItem label="Empresa" value={user.company.businessName} />
                <DataItem label="RUC" value={user.company.ruc} mono />
              </>
            )}
          </dl>
        </Card>

        <div className="space-y-5">
          <Card>
            <CardHeader title="Datos personales" subtitle="Información de contacto visible para el centro de distribución" />
            <div className="p-5">
              <ProfileForm fullName={user.fullName} phone={user.phone ?? ""} position={user.position ?? ""} />
            </div>
          </Card>
          <Card>
            <CardHeader title="Cambiar contraseña" subtitle="Use una contraseña segura que no utilice en otros sistemas" />
            <div className="max-w-xl p-5">
              <ChangePasswordForm />
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}
