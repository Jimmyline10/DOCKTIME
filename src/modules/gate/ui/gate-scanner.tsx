"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Keyboard, ScanQrCode, Search } from "lucide-react";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/form";
import { parseManualCode, QrCameraView } from "@/shared/ui/qr-scanner";

/** Pantalla principal del vigilante: cámara grande + código manual. */
export function GateScanner({ compact = false }: { compact?: boolean }) {
  const router = useRouter();
  const [active, setActive] = useState(!compact);
  const [manual, setManual] = useState("");
  const [error, setError] = useState<string | null>(null);

  const go = (code: string) => {
    setActive(false);
    setManual("");
    router.push(`/porteria?codigo=${encodeURIComponent(code)}`);
  };

  if (compact && !active) {
    return (
      <Button type="button" size="md" onClick={() => setActive(true)} className="h-12 w-full text-[15px]">
        <ScanQrCode className="h-5 w-5" /> Escanear siguiente
      </Button>
    );
  }

  return (
    <div className="space-y-4">
      {!compact && (
        <div className="text-center">
          <p className="text-[20px] font-extrabold tracking-tight text-slate-900">Escanear código QR</p>
          <p className="text-[13px] text-slate-500">Pida al conductor su QR de Vega Connect y apunte la cámara</p>
        </div>
      )}
      <div className="rounded-3xl bg-white p-3 shadow-[0_12px_32px_-16px_rgb(15_23_42/0.35)] ring-1 ring-slate-200">
        <QrCameraView active={active} onCode={go} className="rounded-2xl" />
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const code = parseManualCode(manual);
          if (code) go(code);
          else setError("Ingrese un código válido (ej. CT-2026-000001).");
        }}
        className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200"
      >
        <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-500">
          <Keyboard className="h-3.5 w-3.5" /> ¿No lee el QR? Escriba el código
        </p>
        <div className="flex gap-2">
          <Input
            value={manual}
            maxLength={60}
            inputMode="text"
            autoCapitalize="characters"
            onChange={(e) => {
              setManual(e.target.value.toUpperCase());
              setError(null);
            }}
            placeholder="CT-2026-000001"
            className="h-11 font-mono"
            invalid={!!error}
          />
          <Button type="submit" className="h-11">
            <Search className="h-4 w-4" /> Buscar
          </Button>
        </div>
        {error && <p className="mt-1.5 text-xs text-red-600">{error}</p>}
      </form>
    </div>
  );
}
