"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  Building2,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  FileCheck2,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  Settings,
  UserCog,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import type { Role } from "@/modules/auth/domain/user";
import { ROLE_LABEL } from "@/modules/auth/domain/user";
import { cn } from "@/shared/lib/utils";
import { Avatar } from "@/shared/ui/avatar";
import { Logo, LogoMark } from "@/shared/ui/logo";
import { NotificationBell } from "@/modules/notifications/bell";
import { Clock } from "./clock";
import { breadcrumbFor, isActivePath, navFor, SECTION_LABEL, type NavIcon } from "./navigation";

const ICONS: Record<NavIcon, LucideIcon> = {
  dashboard: LayoutDashboard,
  requests: FileCheck2,
  calendar: CalendarDays,
  list: ClipboardList,
  building: Building2,
  users: Users,
  settings: Settings,
  profile: UserCog,
};

interface ShellProps {
  userId: string;
  role: Role;
  fullName: string;
  email: string;
  avatarUrl?: string | null;
  companyName: string | null;
  contextLabel: string;
  signOut: () => Promise<void>;
  children: ReactNode;
}

function SidebarContent({ role, companyName, onClose }: { role: Role; companyName: string | null; onClose?: () => void }) {
  const pathname = usePathname();
  const items = navFor(role);
  const sections = (["operacion", "administracion", "cuenta"] as const).filter((s) => items.some((i) => i.section === s));

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-14 items-center justify-between border-b border-white/15 px-4">
        <Logo tone="dark" />
        {onClose && (
          <button className="rounded-md p-1.5 text-white/80 hover:bg-white/10 hover:text-white" onClick={onClose} aria-label="Cerrar menú">
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {companyName && (
        <div className="border-b border-white/15 px-4 py-3">
          <p className="text-[11px] font-medium text-white/65">Empresa</p>
          <p className="mt-0.5 truncate text-[13px] font-semibold text-white" title={companyName}>
            {companyName}
          </p>
        </div>
      )}

      <nav className="flex-1 space-y-5 overflow-y-auto px-2.5 py-4">
        {sections.map((section) => (
          <div key={section}>
            <p className="mb-1 px-2.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-white/60">{SECTION_LABEL[section]}</p>
            <ul className="space-y-0.5">
              {items
                .filter((i) => i.section === section)
                .map((item) => {
                  const Icon = ICONS[item.icon];
                  const active = isActivePath(pathname, item.href);
                  return (
                    <li key={item.href + item.label}>
                      <Link
                        href={item.href}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "relative flex h-9 items-center gap-2.5 rounded-md px-2.5 text-[13px] font-medium transition-colors",
                          active ? "bg-white font-semibold text-brand-700 shadow-sm" : "text-white/85 hover:bg-white/10 hover:text-white",
                        )}
                      >
                        
                        <Icon className={cn("h-4 w-4 shrink-0", active ? "text-brand-600" : "text-white/70")} />
                        {item.label}
                      </Link>
                    </li>
                  );
                })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="border-t border-white/15 px-4 py-3 text-[11px] text-white/60">
        Vega Connect · v2.0
      </div>
    </div>
  );
}

/** Buscador global de la barra superior: busca citas por código, placa o conductor. */
function GlobalSearch() {
  const router = useRouter();
  const [q, setQ] = useState("");
  return (
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        const term = q.trim().slice(0, 60);
        router.push(term ? `/citas?q=${encodeURIComponent(term)}` : "/citas");
      }}
      className="relative hidden w-full max-w-sm md:block"
    >
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
      <input
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        maxLength={60}
        placeholder="Buscar cita por código, placa o conductor…"
        aria-label="Buscar citas"
        className="h-9 w-full rounded-full border border-slate-200 bg-slate-50 pl-9 pr-3 text-[13px] text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-brand-400 focus:bg-white focus:ring-4 focus:ring-brand-100"
      />
    </form>
  );
}

function UserMenu({
  fullName,
  email,
  avatarUrl,
  role,
  signOut,
}: {
  fullName: string;
  email: string;
  avatarUrl?: string | null;
  role: Role;
  signOut: () => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-2.5 rounded-md py-1 pl-1 pr-2 transition hover:bg-slate-100"
        aria-haspopup="menu"
        aria-expanded={open}
      >
        <Avatar name={fullName} url={avatarUrl} className="h-9 w-9 text-xs ring-2 ring-white shadow-sm" />
        <span className="hidden text-left leading-tight md:block">
          <span className="block max-w-[160px] truncate text-[13px] font-medium text-slate-900">{fullName}</span>
          <span className="block text-[11px] text-slate-500">{ROLE_LABEL[role]}</span>
        </span>
        <ChevronDown className="hidden h-4 w-4 text-slate-400 md:block" />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-full z-40 mt-1.5 w-60 animate-scale-in overflow-hidden rounded-lg border border-slate-200 bg-white shadow-[var(--shadow-pop)]">
          <div className="flex items-center gap-3 border-b border-slate-100 px-3.5 py-3">
            <Avatar name={fullName} url={avatarUrl} className="h-10 w-10 text-sm" />
            <div className="min-w-0">
              <p className="truncate text-[13px] font-medium text-slate-900">{fullName}</p>
              <p className="truncate text-xs text-slate-500">{email}</p>
            </div>
          </div>
          <div className="p-1">
            <Link
              href="/perfil"
              role="menuitem"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] text-slate-700 hover:bg-slate-50"
            >
              <UserCog className="h-4 w-4 text-slate-400" /> Mi perfil
            </Link>
            <form action={signOut}>
              <button
                type="submit"
                role="menuitem"
                className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] text-red-600 hover:bg-red-50"
              >
                <LogOut className="h-4 w-4" /> Cerrar sesión
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

/** Estructura de la aplicación: barra lateral, barra superior y área de trabajo. */
export function AppShell({ userId, role, fullName, email, avatarUrl, companyName, contextLabel, signOut, children }: ShellProps) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const crumbs = breadcrumbFor(pathname, role);

  useEffect(() => setOpen(false), [pathname]);

  return (
    <div className="min-h-dvh">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 bg-gradient-to-b from-brand-600 to-brand-800 lg:block">
        <SidebarContent role={role} companyName={companyName} />
      </aside>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 animate-fade-in bg-slate-900/50" onClick={() => setOpen(false)} />
          <aside className="relative h-full w-64 animate-slide-in bg-gradient-to-b from-brand-600 to-brand-800">
            <SidebarContent role={role} companyName={companyName} onClose={() => setOpen(false)} />
          </aside>
        </div>
      )}

      <div className="lg:pl-60">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              onClick={() => setOpen(true)}
              className="-ml-1 rounded-md p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden"
              aria-label="Abrir menú"
            >
              <Menu className="h-5 w-5" />
            </button>
            <LogoMark className="h-7 w-7 lg:hidden" />
            <nav aria-label="Ruta" className="flex min-w-0 items-center gap-1.5 text-[13px]">
              {crumbs.map((c, i) => (
                <span key={c + i} className="flex min-w-0 items-center gap-1.5">
                  {i > 0 && <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-300" />}
                  <span className={cn("truncate", i === crumbs.length - 1 ? "font-medium text-slate-900" : "text-slate-500")}>{c}</span>
                </span>
              ))}
            </nav>
          </div>
          <div className="flex flex-1 justify-center px-2">
            <GlobalSearch />
          </div>
          <div className="flex items-center gap-4">
            <span className="hidden rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-600 xl:inline-block">
              {contextLabel}
            </span>
            <Clock />
            <NotificationBell userId={userId} />
            <span className="hidden h-6 w-px bg-slate-200 sm:block" />
            <UserMenu fullName={fullName} email={email} avatarUrl={avatarUrl} role={role} signOut={signOut} />
          </div>
        </header>
        <main className="px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-[1600px]">{children}</div>
        </main>
      </div>
    </div>
  );
}
