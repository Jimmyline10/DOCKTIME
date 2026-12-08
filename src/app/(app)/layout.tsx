import { signOutAction } from "@/modules/auth/presentation/actions";
import { requireActiveUser } from "@/shared/server/session";
import { AppShell } from "@/shared/ui/shell/sidebar";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireActiveUser();

  return (
    <AppShell
      role={user.role}
      fullName={user.fullName}
      email={user.email}
      userId={user.id}
      avatarUrl={user.avatarUrl ?? null}
      companyName={user.company?.businessName ?? null}
      signOut={signOutAction}
    >
      {children}
    </AppShell>
  );
}
