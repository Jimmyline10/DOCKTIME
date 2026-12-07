import type { Metadata } from "next";
import { Filter, Search } from "lucide-react";
import { ACCOUNT_STATUS_LABEL } from "@/modules/auth/domain/user";
import { CreateStaffButton } from "@/modules/users/presentation/components/create-staff-form";
import { UserRoleSelect, UserStatusActions } from "@/modules/users/presentation/components/user-row-actions";
import { formatDateTime } from "@/shared/lib/dates";
import { initials } from "@/shared/lib/utils";
import { getContainer } from "@/shared/server/container";
import { requireAdmin } from "@/shared/server/session";
import { Button } from "@/shared/ui/button";
import { Input, Select } from "@/shared/ui/form";
import { Badge, Card, CardHeader, PageHeader, Table, Td, Th } from "@/shared/ui/primitives";

export const metadata: Metadata = { title: "Usuarios" };

const STATUS_TONE = { active: "green", pending: "amber", suspended: "red" } as const;

export default async function UsersPage({ searchParams }: { searchParams: Promise<{ q?: string; tipo?: string }> }) {
  const user = await requireAdmin();
  const sp = await searchParams;
  const { users } = await getContainer();
  const role = sp.tipo === "staff" || sp.tipo === "supplier" ? sp.tipo : undefined;
  const list = await users.list(user, { role, search: sp.q });

  return (
    <>
      <PageHeader
        title="Usuarios y roles"
        description="Gestione los accesos del personal interno y de los proveedores."
        actions={<CreateStaffButton available={users.canProvision} />}
      />
      <Card className="overflow-hidden">
        <CardHeader
          title="Usuarios registrados"
          subtitle={`${list.length} usuario(s)`}
          actions={
            <form method="get" className="flex flex-wrap gap-2">
              <Select name="tipo" defaultValue={role ?? ""} className="w-44">
                <option value="">Todos los tipos</option>
                <option value="staff">Personal interno</option>
                <option value="supplier">Proveedores</option>
              </Select>
              <Input name="q" defaultValue={sp.q} placeholder="Nombre o correo" icon={<Search className="h-4 w-4" />} className="w-60" />
              <Button type="submit" variant="secondary">
                <Filter className="h-4 w-4" /> Filtrar
              </Button>
            </form>
          }
        />
        <Table>
          <thead>
            <tr>
              <Th>Usuario</Th>
              <Th>Empresa</Th>
              <Th>Rol</Th>
              <Th>Estado</Th>
              <Th>Fecha de alta</Th>
              <Th />
            </tr>
          </thead>
          <tbody>
            {list.map((u) => (
              <tr key={u.id} className="hover:bg-slate-50">
                <Td>
                  <div className="flex items-center gap-3">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-600">
                      {initials(u.fullName) || "U"}
                    </span>
                    <div className="min-w-0">
                      <p className="font-medium text-slate-900">
                        {u.fullName}
                        {u.id === user.id && <span className="ml-2 text-xs font-normal text-slate-400">(usted)</span>}
                      </p>
                      <p className="text-xs text-slate-500">{u.email}</p>
                    </div>
                  </div>
                </Td>
                <Td>{u.companyName ?? <span className="text-slate-500">Centro de distribución</span>}</Td>
                <Td>
                  <UserRoleSelect id={u.id} role={u.role} disabled={u.id === user.id} />
                </Td>
                <Td>
                  <Badge tone={STATUS_TONE[u.status]}>{ACCOUNT_STATUS_LABEL[u.status]}</Badge>
                </Td>
                <Td className="whitespace-nowrap tabular-nums">{formatDateTime(u.createdAt)}</Td>
                <Td className="text-right">{u.id !== user.id && <UserStatusActions id={u.id} status={u.status} />}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Card>
    </>
  );
}
