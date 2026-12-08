import { signOutAction } from "@/modules/auth/presentation/actions";
import { requireActiveUser } from "@/shared/server/session";
import { HubShell } from "@/shared/ui/shell/hub-shell";

export default async function HubLayout({ children }: { children: React.ReactNode }) {
  const user = await requireActiveUser();
  return (
    <HubShell userId={user.id} role={user.role} fullName={user.fullName} email={user.email} avatarUrl={user.avatarUrl ?? null} signOut={signOutAction}>
      {children}
    </HubShell>
  );
}
