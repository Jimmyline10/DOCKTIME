import Link from "next/link";
import { Button } from "@/shared/ui/button";

export default function NotFound() {
  return (
    <div className="grid-bg flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center">
      <p className="font-mono text-6xl font-black text-brand-400">404</p>
      <p className="text-sm font-bold uppercase tracking-wide text-slate-200">Página no encontrada</p>
      <p className="max-w-sm text-sm text-slate-400">El recurso solicitado no existe o no tiene permisos para verlo.</p>
      <Link href="/panel">
        <Button variant="outline">Volver al panel</Button>
      </Link>
    </div>
  );
}
