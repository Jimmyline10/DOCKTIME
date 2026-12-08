"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/shared/lib/utils";

export interface BottomTab {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Coincidencia exacta de ruta (por defecto también marca subrutas). */
  exact?: boolean;
}

/**
 * Barra de pestañas inferior estilo app (solo teléfono / tablet).
 * Respeta la zona segura del iPhone y deja el botón "Más" opcional para el resto del menú.
 */
export function BottomTabBar({ tabs, more, className }: { tabs: BottomTab[]; more?: { label: string; icon: LucideIcon; onClick: () => void }; className?: string }) {
  const pathname = usePathname();
  const isActive = (t: BottomTab) => (t.exact ? pathname === t.href : pathname === t.href || pathname.startsWith(`${t.href}/`));
  const cols = tabs.length + (more ? 1 : 0);

  return (
    <nav
      aria-label="Navegación principal"
      className={cn(
        "fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_24px_-12px_rgb(15_23_42/0.18)] backdrop-blur",
        className,
      )}
    >
      <ul className="mx-auto grid max-w-xl px-1.5" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
        {tabs.map((t) => {
          const active = isActive(t);
          const Icon = t.icon;
          return (
            <li key={t.href + t.label}>
              <Link
                href={t.href}
                aria-current={active ? "page" : undefined}
                className="flex flex-col items-center gap-0.5 px-1 pb-2 pt-1.5 text-[11px] font-semibold"
              >
                <span
                  className={cn(
                    "relative flex h-8 w-14 items-center justify-center rounded-full transition",
                    active ? "bg-brand-50 text-brand-600" : "text-slate-500",
                  )}
                >
                  {active && <span className="absolute -top-1.5 h-[3px] w-8 rounded-full bg-brand-600" />}
                  <Icon className="h-[22px] w-[22px]" strokeWidth={active ? 2.3 : 1.8} />
                </span>
                <span className={cn("max-w-full truncate", active ? "text-brand-700" : "text-slate-500")}>{t.label}</span>
              </Link>
            </li>
          );
        })}
        {more && (
          <li>
            <button type="button" onClick={more.onClick} className="flex w-full flex-col items-center gap-0.5 px-1 pb-2 pt-1.5 text-[11px] font-semibold text-slate-500">
              <span className="flex h-8 w-14 items-center justify-center rounded-full">
                <more.icon className="h-[22px] w-[22px]" strokeWidth={1.8} />
              </span>
              <span>{more.label}</span>
            </button>
          </li>
        )}
      </ul>
    </nav>
  );
}
