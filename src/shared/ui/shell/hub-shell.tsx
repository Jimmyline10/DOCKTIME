"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { CalendarCheck2, Download, House, type LucideIcon } from "lucide-react";
import type { Role } from "@/modules/auth/domain/user";
import { NotificationBell } from "@/modules/notifications/bell";
import { cn } from "@/shared/lib/utils";
import { LogoMark } from "@/shared/ui/logo";
import { BottomTabBar } from "./bottom-tabs";
import { mobileTabsFor } from "./navigation";
import { ICONS, UserMenu } from "./sidebar";

const RAIL: { href: string; label: string; icon: LucideIcon }[] = [
  { href: "/inicio", label: "Inicio", icon: House },
  { href: "/panel", label: "Portal de citas", icon: CalendarCheck2 },
  { href: "/descargas", label: "Descargas", icon: Download },
];

/** Estructura del inicio del proveedor: barra roja de servicios y barra superior mínima. */
export function HubShell({
  userId,
  role,
  fullName,
  email,
  avatarUrl,
  signOut,
  children,
}: {
  userId: string;
  role: Role;
  fullName: string;
  email: string;
  avatarUrl?: string | null;
  signOut: () => Promise<void>;
  children: ReactNode;
}) {
  const pathname = usePathname();
  return (
    <div className="min-h-dvh bg-[#f6f6f7]">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-16 flex-col print:!hidden items-center bg-gradient-to-b from-brand-600 to-brand-800 py-3 sm:flex">
        <LogoMark className="h-10 w-10 rounded-xl ring-2 ring-white/30" />
        <nav className="mt-6 flex flex-col gap-2">
          {RAIL.map(({ href, label, icon: Icon }) => {
            const active = pathname === href || pathname.startsWith(`${href}/`);
            return (
              <Link
                key={href}
                href={href}
                title={label}
                aria-label={label}
                className={cn(
                  "flex h-11 w-11 items-center justify-center rounded-xl transition",
                  active ? "bg-white text-brand-700 shadow" : "text-white/85 hover:bg-white/15 hover:text-white",
                )}
              >
                <Icon className="h-5 w-5" />
              </Link>
            );
          })}
        </nav>
      </aside>

      <div className="sm:pl-16 print:pl-0">
        <header className="sticky top-0 z-20 flex h-14 print:hidden items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-3 backdrop-blur sm:px-6">
          <Link href="/inicio" className="flex items-center gap-2.5">
            <LogoMark className="h-8 w-8 sm:hidden" />
            <span className="text-[17px] font-extrabold tracking-tight text-slate-900">
              Vega <span className="text-brand-600">Connect</span>
            </span>
          </Link>
          <div className="flex items-center gap-1.5 sm:gap-3">
            <NotificationBell userId={userId} />
            <span className="hidden h-6 w-px bg-slate-200 sm:block" />
            <UserMenu fullName={fullName} email={email} avatarUrl={avatarUrl} role={role} signOut={signOut} />
          </div>
        </header>
        <main className="pb-28 sm:pb-0">{children}</main>
        <BottomTabBar
          className="sm:hidden print:hidden"
          tabs={[
            ...mobileTabsFor(role).slice(0, 2).map((t) => ({ ...t, icon: ICONS[t.icon] })),
            { href: "/descargas", label: "Descargas", icon: Download },
            { href: "/perfil", label: "Perfil", icon: ICONS.profile },
          ]}
        />
      </div>
    </div>
  );
}
