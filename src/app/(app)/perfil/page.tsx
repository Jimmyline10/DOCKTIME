import type { Metadata } from "next";
import { Building2, KeyRound, UserCog } from "lucide-react";
import { ACCOUNT_STATUS_LABEL, ROLE_LABEL } from "@/modules/auth/domain/user";
import { ChangePasswordForm, ProfileForm } from "@/modules/auth/presentation/components/profile-forms";
import { requireActiveUser } from "@/shared/server/session";
import { Badge, Card, CardHeader, PageHeader } from "@/shared/ui/primitives";

export const metadata: Metadata = { title: "Mi perfil" };

export default async function ProfilePage() {
  const user = await requireActiveUser();
  return (
    <>
      <PageHeader icon={<UserCog className="h-6 w-6" />} title="Mi perfil" description="Datos de su cuenta y seguridad de acceso." />
      <div className="grid gap-6 xl:grid-cols-[1fr_1fr_360px]">
        <Card>
          <CardHeader icon={<UserCog className="h-4 w-4" />} title="Datos personales" subtitle={user.email} />
          <div className="p-5">
            <ProfileForm fullName={user.fullName} phone={user.phone ?? ""} position={user.position ?? ""} />
          </div>
        </Card>
        <Card>
          <CardHeader icon={<KeyRound className="h-4 w-4" />} title="Cambiar contraseña" />
          <div className="p-5">
            <ChangePasswordForm />
          </div>
        </Card>
        <Card>
          <CardHeader icon={<Building2 className="h-4 w-4" />} title="Cuenta" />
          <dl className="space-y-4 p-5 text-sm">
            <div>
              <dt className="label-caps !text-[10px]">Rol</dt>
              <dd className="mt-1">
                <Badge tone="blue">{ROLE_LABEL[user.role]}</Badge>
              </dd>
            </div>
            <div>
              <dt className="label-caps !text-[10px]">Estado</dt>
              <dd className="mt-1">
                <Badge tone="green">{ACCOUNT_STATUS_LABEL[user.status]}</Badge>
              </dd>
            </div>
            {user.company && (
              <>
                <div>
                  <dt className="label-caps !text-[10px]">Empresa</dt>
                  <dd className="mt-1 font-bold uppercase text-slate-100">{user.company.businessName}</dd>
                </div>
                <div>
                  <dt className="label-caps !text-[10px]">RUC</dt>
                  <dd className="mt-1 font-mono text-slate-200">{user.company.ruc}</dd>
                </div>
              </>
            )}
          </dl>
        </Card>
      </div>
    </>
  );
}
