import Link from "next/link";
import type { Metadata } from "next";
import { RecoverForm } from "@/modules/auth/presentation/components/recover-form";

export const metadata: Metadata = { title: "Recuperar contraseña" };

export default function RecoverPage() {
  return (
    <div className="surface animate-scale-in p-8">
      <p className="label-caps text-brand-400">Seguridad</p>
      <h2 className="mt-1 text-2xl font-extrabold uppercase tracking-wide text-white">Recuperar acceso</h2>
      <p className="mb-7 mt-1 text-sm text-slate-400">
        Le enviaremos un código de verificación al correo registrado para restablecer su contraseña.
      </p>
      <RecoverForm />
      <div className="mt-7 border-t border-ink-700 pt-6 text-center text-sm">
        <Link href="/login" className="font-semibold text-brand-400 hover:text-brand-300">
          Volver al inicio de sesión
        </Link>
      </div>
    </div>
  );
}
