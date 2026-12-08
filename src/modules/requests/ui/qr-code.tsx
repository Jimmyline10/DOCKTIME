"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Download } from "lucide-react";

/** Código QR de la cita (se presenta en portería). Generado en el navegador, sin servicios externos. */
export function AppointmentQr({ code, subtitle, size = 220 }: { code: string; subtitle?: string; size?: number }) {
  const [src, setSrc] = useState<string | null>(null);

  useEffect(() => {
    QRCode.toDataURL(`VEGA-CONNECT|${code}`, { width: 600, margin: 1, errorCorrectionLevel: "M", color: { dark: "#1f0306", light: "#ffffff" } })
      .then(setSrc)
      .catch(() => setSrc(null));
  }, [code]);

  return (
    <div className="flex flex-col items-center text-center">
      <div className="rounded-xl border-4 border-brand-600 bg-white p-2 shadow-sm">
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element -- imagen generada localmente
          <img src={src} alt={`Código QR de la cita ${code}`} width={size} height={size} />
        ) : (
          <div style={{ width: size, height: size }} className="animate-pulse rounded bg-slate-100" />
        )}
      </div>
      <p className="mt-3 text-xs font-medium uppercase tracking-wider text-slate-500">Código QR de su cita</p>
      <p className="font-mono text-lg font-bold text-slate-900">{code}</p>
      {subtitle && <p className="mt-0.5 text-[13px] text-slate-600">{subtitle}</p>}
      {src && (
        <a
          href={src}
          download={`QR-${code}.png`}
          className="mt-3 inline-flex h-9 items-center gap-2 rounded-md border border-slate-300 bg-white px-3 text-[13px] font-medium text-slate-700 shadow-[var(--shadow-xs)] hover:bg-slate-50"
        >
          <Download className="h-4 w-4" /> Descargar QR
        </a>
      )}
    </div>
  );
}
