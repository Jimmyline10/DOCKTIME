"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import jsQR from "jsqr";
import { CameraOff, QrCode, RefreshCw, ScanLine } from "lucide-react";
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

/** Código escrito a mano: acepta el QR completo o el código suelto. */
export function parseManualCode(raw: string): string | null {
  const t = raw.trim().toUpperCase();
  return parseAppointmentCode(t) ?? (/^[A-Z0-9-]{4,40}$/.test(t) ? t : null);
}

function cameraError(e: unknown): string {
  if (typeof window !== "undefined" && !window.isSecureContext) return "La cámara solo funciona en una conexión segura (https).";
  if (e instanceof DOMException) {
    if (e.name === "NotAllowedError" || e.name === "SecurityError")
      return "Permiso de cámara denegado. Habilítelo desde el candado de la barra de direcciones y presione Reintentar.";
    if (e.name === "NotFoundError" || e.name === "OverconstrainedError") return "No se encontró una cámara en este dispositivo.";
    if (e.name === "NotReadableError") return "La cámara está siendo usada por otra aplicación. Ciérrela y presione Reintentar.";
  }
  return "No se pudo abrir la cámara. Escriba el código manualmente.";
}

/**
 * Vista de cámara que lee códigos QR de citas. Llama a `onCode` una sola vez por lectura.
 * Mientras `active` sea false la cámara queda apagada.
 */
export function QrCameraView({ active, onCode, className }: { active: boolean; onCode: (code: string) => void; className?: string }) {
  const video = useRef<HTMLVideoElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const onCodeRef = useRef(onCode);
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    onCodeRef.current = onCode;
  }, [onCode]);

  useEffect(() => {
    if (!active) return;
    let stream: MediaStream | null = null;
    let raf = 0;
    let stopped = false;
    setError(null);
    setReady(false);

    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error("unsupported");
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        });
        const v = video.current;
        if (stopped || !v) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        v.srcObject = stream;
        await v.play();
        if (stopped) return;
        setReady(true);
        let frame = 0;
        const tick = () => {
          if (stopped) return;
          const c = canvas.current;
          // Analiza 1 de cada 2 cuadros: suficiente para leer rápido sin calentar el teléfono.
          if (frame++ % 2 === 0 && c && v.readyState === v.HAVE_ENOUGH_DATA && v.videoWidth) {
            const w = (c.width = Math.min(v.videoWidth, 800));
            const h = (c.height = Math.round((v.videoHeight / v.videoWidth) * w));
            const ctx = c.getContext("2d", { willReadFrequently: true });
            if (ctx) {
              ctx.drawImage(v, 0, 0, w, h);
              const qr = jsQR(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: "attemptBoth" });
              const code = qr ? parseAppointmentCode(qr.data) : null;
              if (code) {
                navigator.vibrate?.(80);
                stopped = true;
                stream?.getTracks().forEach((t) => t.stop());
                onCodeRef.current(code);
                return;
              }
            }
          }
          raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      } catch (e) {
        if (!stopped) setError(cameraError(e));
      }
    })();

    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
      stream?.getTracks().forEach((t) => t.stop());
      if (video.current) video.current.srcObject = null;
    };
  }, [active, attempt]);

  return (
    <div className={cn("relative aspect-square overflow-hidden rounded-xl bg-slate-900", className)}>
      {/* El <video> siempre está montado para que la cámara tenga dónde mostrarse. */}
      <video ref={video} playsInline muted className={cn("h-full w-full object-cover", error && "invisible")} />
      <canvas ref={canvas} className="hidden" />
      {error ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center text-sm text-slate-300">
          <CameraOff className="h-9 w-9" />
          <p className="max-w-xs">{error}</p>
          <Button type="button" size="sm" variant="outline" onClick={() => setAttempt((n) => n + 1)}>
            <RefreshCw className="h-4 w-4" /> Reintentar
          </Button>
        </div>
      ) : (
        <>
          <div className="pointer-events-none absolute inset-[14%] rounded-2xl shadow-[0_0_0_9999px_rgb(0_0_0/0.45)]">
            {/* Esquinas del visor */}
            <span className="absolute -left-0.5 -top-0.5 h-8 w-8 rounded-tl-2xl border-l-4 border-t-4 border-white" />
            <span className="absolute -right-0.5 -top-0.5 h-8 w-8 rounded-tr-2xl border-r-4 border-t-4 border-white" />
            <span className="absolute -bottom-0.5 -left-0.5 h-8 w-8 rounded-bl-2xl border-b-4 border-l-4 border-white" />
            <span className="absolute -bottom-0.5 -right-0.5 h-8 w-8 rounded-br-2xl border-b-4 border-r-4 border-white" />
            {ready && <span className="absolute inset-x-3 top-1/2 h-0.5 animate-pulse rounded-full bg-brand-500 shadow-[0_0_12px_2px_rgb(227_6_19/0.7)]" />}
          </div>
          {!ready && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-sm text-slate-300">
              <ScanLine className="h-9 w-9 animate-pulse" />
              Abriendo cámara…
            </div>
          )}
        </>
      )}
    </div>
  );
}

/** Botón "Escanear QR": abre la cámara, lee el código de la cita y abre su información. */
export function ScanQrButton({ className, size = "md" }: { className?: string; size?: "sm" | "md" }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [manual, setManual] = useState("");

  const go = (code: string) => {
    setOpen(false);
    router.push(`/escanear?codigo=${encodeURIComponent(code)}`);
  };

  return (
    <>
      <Button type="button" variant="outline" size={size} onClick={() => setOpen(true)} className={cn("text-slate-700", className)}>
        <QrCode className="h-4 w-4" /> Escanear QR
      </Button>
      <Modal open={open} onClose={() => setOpen(false)} size="sm" title="Escanear código QR" subtitle="Apunte la cámara al QR de la cita">
        <div className="space-y-4">
          <QrCameraView active={open} onCode={go} />
          <form
            className="space-y-1.5"
            onSubmit={(e) => {
              e.preventDefault();
              const code = parseManualCode(manual);
              if (code) go(code);
              else setError("Ingrese un código de cita válido (ej. CT-2026-000001).");
            }}
          >
            <div className="flex gap-2">
              <Input
                value={manual}
                onChange={(e) => {
                  setManual(e.target.value.toUpperCase());
                  setError(null);
                }}
                maxLength={60}
                placeholder="O escriba el código: CT-2026-000001"
                className="font-mono"
              />
              <Button type="submit" variant="outline">
                Buscar
              </Button>
            </div>
            {error && <p className="text-xs text-red-600">{error}</p>}
          </form>
        </div>
      </Modal>
    </>
  );
}
