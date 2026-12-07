"use client";
import { AlertTriangle, LogOut, RotateCw } from "lucide-react";
import { signOutAction } from "@/modules/auth/presentation/actions";
import { Button } from "@/shared/ui/button";
import { Logo } from "@/shared/ui/logo";

/**
 * Límite de error raíz: captura fallos del layout de la aplicación (p. ej. perfil
 * no disponible) y ofrece salir de la sesión en lugar de quedar en un bucle.
 */
export default function RootError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-canvas p-6">
      <Logo className="mb-8" />
      <div className="surface w-full max-w-md p-8 text-center">
        <div className="mx-auto mb-4 flex h-11 w-11 items-center justify-center rounded-full bg-amber-50 text-amber-600">
          <AlertTriangle className="h-5 w-5" />
        </div>
        <h1 className="text-base font-semibold text-slate-900">No se pudo cargar su cuenta</h1>
        <p className="mt-2 text-[13px] text-slate-500">
          Su sesión es válida, pero el sistema no pudo obtener los datos de su perfil. Intente nuevamente o cierre sesión y vuelva a
          ingresar. Si el problema continúa, comuníquese con el administrador.
        </p>
        <div className="mt-6 flex justify-center gap-2">
          <Button variant="outline" onClick={reset}>
            <RotateCw className="h-4 w-4" /> Reintentar
          </Button>
          <form action={signOutAction}>
            <Button type="submit">
              <LogOut className="h-4 w-4" /> Cerrar sesión
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
