import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, Building2 } from "lucide-react";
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
      <h2 className="text-[34px] font-bold leading-tight tracking-tight text-slate-900">Iniciar sesión</h2>
      <p className="mb-8 mt-2 text-[15px] leading-relaxed text-slate-500">
        Ingrese sus credenciales para acceder al sistema de gestión de recepción.
      </p>
      {sp.error && (
        <Alert tone="red" className="mb-5">
          El enlace de confirmación es inválido o expiró.
        </Alert>
      )}
      <LoginForm next={sp.next} notice={notice} />

      <div className="mt-8 flex items-center gap-4 text-sm text-slate-500">
        <span className="h-px flex-1 bg-slate-200" />
        ¿Su empresa aún no tiene cuenta?
        <span className="h-px flex-1 bg-slate-200" />
      </div>
      <Link
        href="/registro"
        className="mt-4 flex items-center justify-center gap-2 text-[15px] font-medium text-brand-600 hover:text-brand-700 hover:underline"
      >
        <Building2 className="h-[18px] w-[18px]" /> Registrar empresa proveedora <ArrowRight className="h-4 w-4" />
      </Link>
    </div>
  );
}
