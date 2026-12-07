"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Building2,
  CalendarDays,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  UserCog,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import type { Role } from "@/modules/auth/domain/user";
import { ROLE_LABEL } from "@/modules/auth/domain/user";
import { cn, initials } from "@/shared/lib/utils";
import { Logo } from "@/shared/ui/logo";
import { navFor, SECTION_LABEL, type NavIcon } from "./navigation";

const ICONS: Record<NavIcon, LucideIcon> = {
  dashboard: LayoutDashboard,
  calendar: CalendarDays,
  list: ClipboardList,
  building: Building2,
  users: Users,
  settings: Settings,
  profile: UserCog,
};

interface Props {
  role: Role;
  fullName: string;
  email: string;
  companyName: string | null;
  signOut: () => Promise<void>;
}

export function Sidebar({ role, fullName, email, companyName, signOut }: Props) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const items = navFor(role);
  const sections = (["operacion", "administracion", "cuenta"] as const).filter((s) => items.some((i) => i.section === s));

  useEffect(() => setOpen(false), [pathname]);

  const content = (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between px-5 py-5">
        <Logo />
        <button className="text-slate-400 lg:hidden" onClick={() => setOpen(false)} aria-label="Cerrar menú">
          <X className="h-5 w-5" />
        </button>
      </div>

      {companyName && (
        <div className="mx-4 mb-2 rounded-lg border border-ink-700 bg-ink-800/60 px-3 py-2.5">
          <p className="label-caps !text-[10px]">Empresa</p>
          <p className="truncate text-xs font-bold uppercase text-slate-100" title={companyName}>
            {companyName}
          </p>
        </div>
      )}

      <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-4">
        {sections.map((section) => (
          <div key={section}>
            <p className="label-caps mb-2 px-3 !text-[10px] !text-slate-500">{SECTION_LABEL[section]}</p>
            <ul className="space-y-1">
              {items
                .filter((i) => i.section === section)
                .map((item) => {
                  const Icon = ICONS[item.icon];
                  const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                  return (
                    <li key={item.href + item.label}>
                      <Link
                        href={item.href}
                        className={cn(
                          "group flex items-center gap-3 rounded-lg px-3 py-2.5 text-[13px] font-semibold uppercase tracking-wide transition-all",
                          active
                            ? "bg-gradient-to-r from-brand-600 to-brand-500 text-white shadow-[var(--shadow-glow)]"
                            : "text-slate-400 hover:bg-ink-750 hover:text-slate-100",
                        )}
                      >
                        <Icon className={cn("h-[18px] w-[18px]", active ? "text-white" : "text-slate-500 group-hover:text-brand-400")} />
                        {item.label}
                      </Link>
                    </li>
                  );
                })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="border-t border-ink-700 p-4">
        <div className="flex items-center gap-3 rounded-xl bg-ink-800/70 p-3 ring-1 ring-ink-700">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-accent-400 to-accent-600 text-xs font-bold text-white">
            {initials(fullName) || "U"}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-bold uppercase text-slate-100" title={email}>
              {fullName}
            </p>
            <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
              <span className="h-1.5 w-1.5 rounded-full bg-brand-400 shadow-[0_0_6px] shadow-brand-400" />
              {ROLE_LABEL[role]}
            </p>
          </div>
          <form action={signOut}>
            <button
              type="submit"
              title="Cerrar sesión"
              className="rounded-md p-1.5 text-slate-400 transition hover:bg-ink-700 hover:text-red-300"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="fixed left-4 top-4 z-40 rounded-lg border border-ink-600 bg-ink-850 p-2 text-slate-200 lg:hidden"
        aria-label="Abrir menú"
      >
        <Menu className="h-5 w-5" />
      </button>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-ink-700 bg-ink-900/95 lg:block">{content}</aside>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-ink-950/80 backdrop-blur-sm" onClick={() => setOpen(false)} />
          <aside className="relative h-full w-72 animate-scale-in border-r border-ink-700 bg-ink-900">{content}</aside>
        </div>
      )}
    </>
  );
}
