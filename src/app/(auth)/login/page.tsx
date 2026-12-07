import Link from "next/link";
import type { Metadata } from "next";
import { LoginForm } from "@/modules/auth/presentation/components/login-form";

export const metadata: Metadata = { title: "Iniciar sesión" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const notice = sp.reset
    ? "Su contraseña fue actualizada. Ya puede iniciar sesión."
    : sp.confirmed
      ? "Su correo fue confirmado. Ya puede iniciar sesión."
      : sp.error
        ? undefined
        : undefined;

  return (
    <div className="surface animate-scale-in p-8">
      <p className="label-caps text-brand-400">Bienvenido</p>
      <h2 className="mt-1 text-2xl font-extrabold uppercase tracking-wide text-white">Iniciar sesión</h2>
      <p className="mt-1 mb-7 text-sm text-slate-400">Ingrese con las credenciales de su empresa.</p>
      {sp.error && (
        <p className="mb-4 rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-300 ring-1 ring-red-500/30">
          El enlace de confirmación es inválido o expiró.
        </p>
      )}
      <LoginForm next={sp.next} notice={notice} />
      <div className="mt-7 border-t border-ink-700 pt-6 text-center text-sm text-slate-400">
        ¿Su empresa aún no tiene cuenta?{" "}
        <Link href="/registro" className="font-semibold text-brand-400 hover:text-brand-300">
          Registrar empresa
        </Link>
      </div>
    </div>
  );
}
