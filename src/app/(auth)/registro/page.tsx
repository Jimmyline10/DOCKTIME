import Link from "next/link";
import type { Metadata } from "next";
import { RegisterForm } from "@/modules/auth/presentation/components/register-form";

export const metadata: Metadata = { title: "Registro de proveedor" };

export default function RegisterPage() {
  return (
    <div className="surface animate-scale-in p-8 lg:-mx-16">
      <p className="label-caps text-brand-400">Portal de proveedores</p>
      <h2 className="mt-1 text-2xl font-extrabold uppercase tracking-wide text-white">Registro de empresa</h2>
      <p className="mb-7 mt-1 text-sm text-slate-400">Complete los datos de su empresa y del usuario responsable de las citas.</p>
      <RegisterForm />
      <div className="mt-7 border-t border-ink-700 pt-6 text-center text-sm text-slate-400">
        ¿Ya tiene una cuenta?{" "}
        <Link href="/login" className="font-semibold text-brand-400 hover:text-brand-300">
          Iniciar sesión
        </Link>
      </div>
    </div>
  );
}
