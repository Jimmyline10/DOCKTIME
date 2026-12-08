"use client";

import type { ReactNode } from "react";
import { ListChecks, ScanQrCode, UserRound } from "lucide-react";
import { LogoMark } from "@/shared/ui/logo";
import { BottomTabBar } from "@/shared/ui/shell/bottom-tabs";

const TABS = [
  { href: "/porteria", label: "Escanear", icon: ScanQrCode, exact: true },
  { href: "/porteria/hoy", label: "Llegadas hoy", icon: ListChecks },
  { href: "/porteria/cuenta", label: "Mi cuenta", icon: UserRound },
];

/** App de portería: barra superior roja, contenido tipo tarjeta y pestañas inferiores (también en PC). */
export function GateShell({ fullName, roleLabel, children }: { fullName: string; roleLabel: string; children: ReactNode }) {
  const initials = fullName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
  return (
    <div className="min-h-dvh bg-[#f4f5f7]">
      <header className="sticky top-0 z-20 bg-gradient-to-r from-brand-600 to-brand-800 pt-[env(safe-area-inset-top)] text-white shadow-md">
        <div className="mx-auto flex h-14 max-w-xl items-center gap-3 px-4">
          <LogoMark className="h-9 w-9 rounded-xl ring-2 ring-white/30" />
          <div className="min-w-0 flex-1 leading-tight">
            <p className="text-[15px] font-extrabold tracking-tight">Vega Connect</p>
            <p className="text-[11px] font-medium text-white/80">Portería · Control de ingreso</p>
          </div>
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/20 text-[13px] font-bold ring-1 ring-white/30" title={`${fullName} · ${roleLabel}`}>
            {initials}
          </span>
        </div>
      </header>
      <main className="mx-auto max-w-xl px-4 pb-28 pt-4">{children}</main>
      <BottomTabBar tabs={TABS} />
    </div>
  );
}
