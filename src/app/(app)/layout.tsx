import { signOutAction } from "@/modules/auth/presentation/actions";
import { requireActiveUser } from "@/shared/server/session";
import { Sidebar } from "@/shared/ui/shell/sidebar";
import { Clock } from "@/shared/ui/shell/clock";
import { Badge } from "@/shared/ui/primitives";
import { isStaff } from "@/modules/auth/domain/user";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireActiveUser();

  return (
    <div className="min-h-dvh">
      <Sidebar
        role={user.role}
        fullName={user.fullName}
        email={user.email}
        companyName={user.company?.businessName ?? null}
        signOut={signOutAction}
      />
      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-ink-700 bg-ink-950/80 px-4 pl-16 backdrop-blur-md sm:px-8 lg:pl-8">
          <div className="flex items-center gap-3">
            {isStaff(user) ? (
              <Badge tone="green">Centro de distribución</Badge>
            ) : (
              <Badge tone="blue">Portal proveedor · RUC {user.company?.ruc}</Badge>
            )}
          </div>
          <Clock />
        </header>
        <main className="grid-bg min-h-[calc(100dvh-4rem)] px-4 py-6 sm:px-8 sm:py-8">
          <div className="mx-auto max-w-[1600px]">{children}</div>
        </main>
      </div>
    </div>
  );
}
