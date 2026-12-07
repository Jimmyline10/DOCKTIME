import Link from "next/link";
import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import { RecoverForm } from "@/modules/auth/presentation/components/recover-form";

export const metadata: Metadata = { title: "Recuperar contraseña" };

export default function RecoverPage() {
  return (
    <div className="animate-fade-in">
      <Link href="/login" className="mb-6 inline-flex items-center gap-1.5 text-[13px] font-medium text-slate-500 hover:text-slate-900">
        <ArrowLeft className="h-4 w-4" /> Volver al inicio de sesión
      </Link>
      <h2 className="text-[28px] font-bold leading-tight tracking-tight text-slate-900">Recuperar contraseña</h2>
      <p className="mb-8 mt-2 text-[15px] leading-relaxed text-slate-500">
        Le enviaremos un código de verificación al correo registrado para restablecer su contraseña.
      </p>
      <RecoverForm />
    </div>
  );
}
