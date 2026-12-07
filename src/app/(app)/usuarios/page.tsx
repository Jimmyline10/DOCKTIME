import type { Metadata } from "next";
import { Search, Users } from "lucide-react";
import { ACCOUNT_STATUS_LABEL } from "@/modules/auth/domain/user";
import { CreateStaffButton } from "@/modules/users/presentation/components/create-staff-form";
import { UserRoleSelect, UserStatusActions } from "@/modules/users/presentation/components/user-row-actions";
import { formatDateTime } from "@/shared/lib/dates";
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
        icon={<Users className="h-6 w-6" />}
        title="Usuarios y roles"
        description="Gestione los accesos del personal interno y de los proveedores."
        actions={<CreateStaffButton available={users.canProvision} />}
      />
      <Card>
        <CardHeader
          title="Usuarios registrados"
          subtitle={`${list.length} usuario(s)`}
          actions={
            <form method="get" className="flex flex-wrap gap-2">
              <Select name="tipo" defaultValue={role ?? ""} className="w-44">
                <option value="">Todos</option>
                <option value="staff">Personal interno</option>
                <option value="supplier">Proveedores</option>
              </Select>
              <Input name="q" defaultValue={sp.q} placeholder="Nombre o correo" icon={<Search className="h-4 w-4" />} className="w-56" />
              <Button type="submit" variant="secondary">
                Filtrar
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
              <Th>Alta</Th>
              <Th />
            </tr>
          </thead>
          <tbody>
            {list.map((u) => (
              <tr key={u.id} className="hover:bg-ink-800/50">
                <Td>
                  <p className="text-sm font-bold uppercase text-slate-100">{u.fullName}</p>
                  <p className="text-xs text-slate-500">{u.email}</p>
                </Td>
                <Td className="text-xs uppercase">{u.companyName ?? <span className="text-slate-500">Centro de distribución</span>}</Td>
                <Td>
                  <UserRoleSelect id={u.id} role={u.role} disabled={u.id === user.id} />
                </Td>
                <Td>
                  <Badge tone={STATUS_TONE[u.status]}>{ACCOUNT_STATUS_LABEL[u.status]}</Badge>
                </Td>
                <Td className="text-xs tabular-nums">{formatDateTime(u.createdAt)}</Td>
                <Td className="text-right">{u.id !== user.id && <UserStatusActions id={u.id} status={u.status} />}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Card>
    </>
  );
}
