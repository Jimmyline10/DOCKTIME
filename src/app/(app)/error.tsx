"use client";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/shared/ui/button";

export default function AppError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="surface mx-auto mt-10 max-w-lg p-10 text-center">
      <div className="mx-auto mb-4 flex h-11 w-11 items-center justify-center rounded-full bg-amber-50 text-amber-600">
        <AlertTriangle className="h-5 w-5" />
      </div>
      <p className="text-sm font-semibold text-slate-900">No se pudo cargar la información</p>
      <p className="mt-1 text-[13px] text-slate-500">Verifique su conexión e intente nuevamente.</p>
      <Button className="mt-6" variant="outline" onClick={reset}>
        Reintentar
      </Button>
    </div>
  );
}
