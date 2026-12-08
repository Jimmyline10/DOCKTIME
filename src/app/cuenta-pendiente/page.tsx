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
  if (canOperate(user)) redirect("/inicio");

  const suspended = user.status === "suspended" || user.company?.status === "suspended";
  const Icon = suspended ? ShieldAlert : Clock;

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-canvas p-6">
      <Logo className="mb-8" />
      <div className="surface w-full max-w-lg p-10 text-center">
        <div className={`mx-auto mb-5 flex h-12 w-12 items-center justify-center rounded-full ${suspended ? "bg-red-50 text-red-600" : "bg-amber-50 text-amber-600"}`}>
          <Icon className="h-6 w-6" />
        </div>
        <h1 className="text-lg font-semibold text-slate-900">{suspended ? "Acceso suspendido" : "Cuenta pendiente de aprobación"}</h1>
        <p className="mt-2 text-sm text-slate-500">
          {suspended
            ? "El acceso de su usuario o empresa se encuentra suspendido. Comuníquese con el área de recepción."
            : `Su usuario fue vinculado a ${user.company?.businessName ?? "su empresa"}. Un administrador debe aprobar el acceso antes de que pueda programar citas.`}
        </p>
        <form action={signOutAction} className="mt-8">
          <Button type="submit" variant="outline">
            Cerrar sesión
          </Button>
        </form>
      </div>
    </div>
  );
}
