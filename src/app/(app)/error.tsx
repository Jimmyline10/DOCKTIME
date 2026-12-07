"use client";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/shared/ui/button";

export default function AppError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="surface mx-auto mt-10 max-w-lg p-10 text-center">
      <AlertTriangle className="mx-auto mb-4 h-10 w-10 text-amber-400" />
      <p className="text-sm font-bold uppercase tracking-wide text-white">No se pudo cargar la información</p>
      <p className="mt-2 text-sm text-slate-400">Verifique su conexión e intente nuevamente.</p>
      <Button className="mt-6" variant="outline" onClick={reset}>
        Reintentar
      </Button>
    </div>
  );
}
