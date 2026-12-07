import { redirect } from "next/navigation";
import { Clock, ShieldAlert } from "lucide-react";
import { canOperate } from "@/modules/auth/domain/user";
import { signOutAction } from "@/modules/auth/presentation/actions";
import { getSessionUser } from "@/shared/server/session";
import { Button } from "@/shared/ui/button";
import { Logo } from "@/shared/ui/logo";

export default async function PendingAccountPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (canOperate(user)) redirect("/panel");

  const suspended = user.status === "suspended" || user.company?.status === "suspended";
  const Icon = suspended ? ShieldAlert : Clock;

  return (
    <div className="grid-bg flex min-h-dvh items-center justify-center p-6">
      <div className="surface w-full max-w-lg p-10 text-center">
        <div className="mb-8 flex justify-center">
          <Logo />
        </div>
        <div className={`mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl ring-1 ${suspended ? "bg-red-500/15 text-red-300 ring-red-500/30" : "bg-amber-500/15 text-amber-300 ring-amber-500/30"}`}>
          <Icon className="h-7 w-7" />
        </div>
        <h1 className="text-xl font-extrabold uppercase tracking-wide text-white">
          {suspended ? "Acceso suspendido" : "Cuenta pendiente de aprobación"}
        </h1>
        <p className="mt-3 text-sm text-slate-400">
          {suspended
            ? "El acceso de su usuario o empresa se encuentra suspendido. Comuníquese con el área de recepción."
            : `Su usuario fue vinculado a ${user.company?.businessName ?? "su empresa"}. Un administrador debe aprobar el acceso antes de que pueda programar citas.`}
        </p>
        <form action={signOutAction} className="mt-8">
          <Button variant="outline">Cerrar sesión</Button>
        </form>
      </div>
    </div>
  );
}
