"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Keyboard, ScanQrCode, Search } from "lucide-react";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/form";
import { parseManualCode, QrCameraView } from "@/shared/ui/qr-scanner";

/** Lector de la portería: cámara + ingreso manual. Al leer un código muestra la ficha de la cita. */
export function ScannerPanel({ hasResult }: { hasResult: boolean }) {
  const router = useRouter();
  const [active, setActive] = useState(!hasResult);
  const [manual, setManual] = useState("");
  const [error, setError] = useState<string | null>(null);

  const go = (code: string) => {
    setActive(false);
    setManual("");
    router.push(`/escanear?codigo=${encodeURIComponent(code)}`, { scroll: false });
  };

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[var(--shadow-card)]">
      <div className="flex items-center gap-3 bg-gradient-to-r from-brand-600 to-brand-800 px-4 py-3 text-white">
        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/20 ring-1 ring-inset ring-white/30">
          <ScanQrCode className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <p className="text-[14px] font-bold leading-tight">Lector de portería</p>
          <p className="text-[12px] text-white/80">Apunte la cámara al QR del proveedor</p>
        </div>
      </div>

      <div className="space-y-4 p-4">
        {active ? (
          <QrCameraView active={active} onCode={go} />
        ) : (
          <button
            type="button"
            onClick={() => setActive(true)}
            className="group flex aspect-[4/3] w-full flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed border-brand-200 bg-brand-50/50 text-brand-700 transition hover:border-brand-400 hover:bg-brand-50"
          >
            <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-600 text-white shadow-lg shadow-brand-600/30 transition group-hover:scale-105">
              <ScanQrCode className="h-8 w-8" />
            </span>
            <span className="text-[14px] font-bold">{hasResult ? "Escanear otra cita" : "Abrir cámara"}</span>
            <span className="text-xs text-slate-500">Se solicitará permiso para usar la cámara</span>
          </button>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            const code = parseManualCode(manual);
            if (code) go(code);
            else setError("Ingrese un código válido (ej. CT-2026-000001).");
          }}
          className="space-y-1.5"
        >
          <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
            <Keyboard className="h-3.5 w-3.5" /> ¿No lee el QR? Escriba el código
          </p>
          <div className="flex gap-2">
            <Input
              value={manual}
              maxLength={60}
              onChange={(e) => {
                setManual(e.target.value.toUpperCase());
                setError(null);
              }}
              placeholder="CT-2026-000001"
              className="font-mono"
              invalid={!!error}
            />
            <Button type="submit">
              <Search className="h-4 w-4" /> Buscar
            </Button>
          </div>
          {error && <p className="text-xs text-red-600">{error}</p>}
        </form>
      </div>
    </div>
  );
}
