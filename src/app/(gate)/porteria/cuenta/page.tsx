import Link from "next/link";
import { LayoutDashboard, LogOut, Mail, ShieldCheck } from "lucide-react";
import { isStaff, ROLE_LABEL } from "@/modules/auth/domain/user";
import { signOutAction } from "@/modules/auth/presentation/actions";
import { requireGateUser } from "@/shared/server/session";

export default async function GateAccountPage() {
  const user = await requireGateUser();
  const initials = user.fullName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();

  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-3xl bg-white text-center shadow-sm ring-1 ring-slate-200">
        <div className="h-20 bg-gradient-to-r from-brand-600 to-brand-800" />
        <span className="mx-auto -mt-10 flex h-20 w-20 items-center justify-center rounded-full bg-white text-2xl font-extrabold text-brand-700 shadow-lg ring-4 ring-white">
          {initials}
        </span>
        <div className="px-5 pb-6 pt-3">
          <p className="text-lg font-extrabold text-slate-900">{user.fullName}</p>
          <p className="mt-0.5 flex items-center justify-center gap-1.5 text-[13px] text-slate-500">
            <Mail className="h-3.5 w-3.5" /> {user.email}
          </p>
          <span className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-[12px] font-bold text-brand-700 ring-1 ring-brand-100">
            <ShieldCheck className="h-3.5 w-3.5" /> {ROLE_LABEL[user.role]}
          </span>
        </div>
      </div>

      {isStaff(user) && (
        <Link href="/panel" className="flex items-center gap-3 rounded-2xl bg-white p-4 font-semibold text-slate-800 shadow-sm ring-1 ring-slate-200">
          <LayoutDashboard className="h-5 w-5 text-brand-600" /> Volver al panel de administración
        </Link>
      )}

      <form action={signOutAction}>
        <button type="submit" className="flex w-full items-center justify-center gap-2 rounded-2xl bg-white p-4 font-bold text-red-600 shadow-sm ring-1 ring-red-200 transition active:scale-[0.99]">
          <LogOut className="h-5 w-5" /> Cerrar sesión
        </button>
      </form>

      <p className="text-center text-[11px] text-slate-400">Vega Connect · Portería</p>
    </div>
  );
}
