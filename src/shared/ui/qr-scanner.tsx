"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import jsQR from "jsqr";
import { CameraOff, QrCode, ScanLine } from "lucide-react";
import { cn } from "@/shared/lib/utils";
import { Button } from "./button";
import { Input } from "./form";
import { Modal } from "./modal";

/** Extrae el código de cita de un QR de Vega Connect ("VEGA-CONNECT|CT-2026-000001") o de un texto. */
export function parseAppointmentCode(raw: string): string | null {
  const text = raw.trim().toUpperCase();
  const m = text.match(/^VEGA-CONNECT\|([A-Z0-9-]{4,40})$/) ?? text.match(/\b(CT-\d{4}-\d{3,10})\b/);
  return m ? m[1] : null;
}

/** Botón "Escanear QR": abre la cámara, lee el código de la cita y abre su registro. */
export function ScanQrButton({ className, size = "md" }: { className?: string; size?: "sm" | "md" }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [manual, setManual] = useState("");
  const video = useRef<HTMLVideoElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  const go = (code: string) => {
    setOpen(false);
    router.push(`/citas?q=${encodeURIComponent(code)}`);
  };

  useEffect(() => {
    if (!open) return;
    let stream: MediaStream | null = null;
    let raf = 0;
    let stopped = false;
    setError(null);

    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error("unsupported");
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
        if (stopped || !video.current) return;
        video.current.srcObject = stream;
        await video.current.play();
        const tick = () => {
          if (stopped) return;
          const v = video.current;
          const c = canvas.current;
          if (v && c && v.readyState === v.HAVE_ENOUGH_DATA) {
            const w = (c.width = Math.min(v.videoWidth, 720));
            const h = (c.height = Math.round((v.videoHeight / v.videoWidth) * w));
            const ctx = c.getContext("2d", { willReadFrequently: true });
            if (ctx) {
              ctx.drawImage(v, 0, 0, w, h);
              const qr = jsQR(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: "dontInvert" });
              const code = qr ? parseAppointmentCode(qr.data) : null;
              if (code) {
                navigator.vibrate?.(80);
                go(code);
                return;
              }
            }
          }
          raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      } catch (e) {
        setError(
          e instanceof DOMException && e.name === "NotAllowedError"
            ? "Permiso de cámara denegado. Habilítelo desde el candado de la barra de direcciones."
            : "No se pudo abrir la cámara en este dispositivo. Escriba el código manualmente.",
        );
      }
    })();

    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
      stream?.getTracks().forEach((t) => t.stop());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const submitManual = () => {
    const code = parseAppointmentCode(manual) ?? (/^[A-Z0-9-]{4,40}$/.test(manual.trim().toUpperCase()) ? manual.trim().toUpperCase() : null);
    if (code) go(code);
    else setError("Ingrese un código de cita válido (ej. CT-2026-000001).");
  };

  return (
    <>
      <Button type="button" variant="outline" size={size} onClick={() => setOpen(true)} className={cn("text-slate-700", className)}>
        <QrCode className="h-4 w-4" /> Escanear QR
      </Button>
      <Modal open={open} onClose={() => setOpen(false)} size="sm" title="Escanear código QR" subtitle="Apunte la cámara al QR de la cita">
        <div className="space-y-4">
          <div className="relative aspect-square overflow-hidden rounded-xl bg-slate-900">
            {error ? (
              <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center text-sm text-slate-300">
                <CameraOff className="h-8 w-8" />
                {error}
              </div>
            ) : (
              <>
                <video ref={video} playsInline muted className="h-full w-full object-cover" />
                <div className="pointer-events-none absolute inset-10 rounded-2xl border-4 border-white/80 shadow-[0_0_0_9999px_rgb(0_0_0/0.35)]" />
                <ScanLine className="pointer-events-none absolute left-1/2 top-1/2 h-10 w-10 -translate-x-1/2 -translate-y-1/2 animate-pulse text-brand-400" />
              </>
            )}
            <canvas ref={canvas} className="hidden" />
          </div>
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              submitManual();
            }}
          >
            <Input value={manual} onChange={(e) => setManual(e.target.value.toUpperCase())} maxLength={60} placeholder="O escriba el código: CT-2026-000001" className="font-mono" />
            <Button type="submit" variant="outline">
              Buscar
            </Button>
          </form>
        </div>
      </Modal>
    </>
  );
}
