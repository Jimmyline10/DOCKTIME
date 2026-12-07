import Link from "next/link";
import { Button } from "@/shared/ui/button";
import { Logo } from "@/shared/ui/logo";

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-3 bg-canvas p-6 text-center">
      <Logo className="mb-6" />
      <p className="text-sm font-semibold text-brand-600">Error 404</p>
      <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Página no encontrada</h1>
      <p className="max-w-sm text-sm text-slate-500">El recurso solicitado no existe o no tiene permisos para verlo.</p>
      <Link href="/panel" className="mt-3">
        <Button variant="outline">Volver al panel</Button>
      </Link>
    </div>
  );
}
