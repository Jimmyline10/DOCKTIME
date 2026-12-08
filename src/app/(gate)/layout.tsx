import type { Metadata } from "next";
import { ROLE_LABEL } from "@/modules/auth/domain/user";
import { GateShell } from "@/modules/gate/ui/gate-shell";
import { requireGateUser } from "@/shared/server/session";

export const metadata: Metadata = { title: "Portería" };

export default async function GateLayout({ children }: { children: React.ReactNode }) {
  const user = await requireGateUser();
  return (
    <GateShell fullName={user.fullName} roleLabel={ROLE_LABEL[user.role]}>
      {children}
    </GateShell>
  );
}
