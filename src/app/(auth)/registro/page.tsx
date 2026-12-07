import Link from "next/link";
import type { Metadata } from "next";
import { RegisterForm } from "@/modules/auth/presentation/components/register-form";

export const metadata: Metadata = { title: "Registro de proveedor" };

export default function RegisterPage() {
  return (
    <div className="auth-wide animate-fade-in">
      <h2 className="text-[28px] font-bold leading-tight tracking-tight text-slate-900">Registro de empresa proveedora</h2>
      <p className="mb-8 mt-2 text-[15px] leading-relaxed text-slate-500">Complete los datos de su empresa y del usuario responsable de las citas.</p>
      <RegisterForm />
      <p className="mt-8 border-t border-slate-200 pt-6 text-center text-[13px] text-slate-500">
        ¿Ya tiene una cuenta?{" "}
        <Link href="/login" className="font-medium text-brand-600 hover:text-brand-700 hover:underline">
          Iniciar sesión
        </Link>
      </p>
    </div>
  );
}
