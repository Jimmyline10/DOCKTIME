import Link from "next/link";
import type { Metadata } from "next";
import { LoginForm } from "@/modules/auth/presentation/components/login-form";
import { Alert } from "@/shared/ui/primitives";

export const metadata: Metadata = { title: "Iniciar sesión" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const notice = sp.reset
    ? "Su contraseña fue actualizada. Ya puede iniciar sesión."
    : sp.confirmed
      ? "Su correo fue confirmado. Ya puede iniciar sesión."
      : undefined;

  return (
    <div className="animate-fade-in">
      <h2 className="text-2xl font-semibold tracking-tight text-slate-900">Iniciar sesión</h2>
      <p className="mb-8 mt-1.5 text-sm text-slate-500">Ingrese sus credenciales para acceder al sistema.</p>
      {sp.error && (
        <Alert tone="red" className="mb-5">
          El enlace de confirmación es inválido o expiró.
        </Alert>
      )}
      <LoginForm next={sp.next} notice={notice} />
      <p className="mt-8 border-t border-slate-200 pt-6 text-center text-[13px] text-slate-500">
        ¿Su empresa aún no tiene cuenta?{" "}
        <Link href="/registro" className="font-medium text-brand-600 hover:text-brand-700 hover:underline">
          Registrar empresa proveedora
        </Link>
      </p>
    </div>
  );
}
