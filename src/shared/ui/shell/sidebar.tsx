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
  Download,
  House,
  FileCheck2,
  LayoutDashboard,
  LayoutGrid,
  LogOut,
  Menu,
  ScanQrCode,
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
import { LogoMark } from "@/shared/ui/logo";
import { NotificationBell } from "@/modules/notifications/bell";
import { Clock } from "./clock";
import { BottomTabBar } from "./bottom-tabs";
import { breadcrumbFor, isActivePath, mobileTabsFor, navFor, SECTION_LABEL, type NavIcon } from "./navigation";

export const ICONS: Record<NavIcon, LucideIcon> = {
  home: House,
  download: Download,
  scan: ScanQrCode,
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
  /** Se conserva por compatibilidad (ya no se muestra en la barra superior). */
  contextLabel?: string;
  signOut: () => Promise<void>;
  children: ReactNode;
}

function SidebarContent({
  role,
  companyName,
  collapsed = false,
  mobile = false,
  onClose,
}: {
  role: Role;
  companyName: string | null;
  collapsed?: boolean;
  mobile?: boolean;
  onClose?: () => void;
}) {
  const pathname = usePathname();
  const items = navFor(role);
  const sections = (["operacion", "administracion", "cuenta"] as const).filter((s) => items.some((i) => i.section === s));

  return (
    <div className="flex h-full flex-col">
      {/* Marca */}
      <div className={cn("relative border-b border-slate-200", collapsed ? "px-3 py-4" : "px-4 py-5")}>
        {onClose && (
          <button className="absolute right-2 top-2 rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700" onClick={onClose} aria-label="Cerrar menú">
            <X className="h-4 w-4" />
          </button>
        )}
        {collapsed ? (
          <LogoMark className="mx-auto h-11 w-11 rounded-xl" />
        ) : (
          <div className="flex flex-col items-center text-center">
            <LogoMark className="h-[72px] w-[72px] rounded-2xl shadow-md shadow-brand-900/20" />
            <p className="mt-2.5 text-[17px] font-extrabold leading-none tracking-tight text-slate-900">
              Vega <span className="text-brand-600">Connect</span>
            </p>
            <p className="mt-1 text-[11px] font-medium uppercase tracking-[0.12em] text-slate-400">Portal de proveedores</p>
            {companyName && (
              <p className="mt-3 w-full truncate rounded-md bg-brand-50 px-2.5 py-1.5 text-[12px] font-semibold text-brand-800 ring-1 ring-brand-100" title={companyName}>
                {companyName}
              </p>
            )}
          </div>
        )}
      </div>

      <nav className={cn("flex-1 space-y-5 overflow-y-auto py-4", collapsed ? "px-2.5" : "px-3")}>
        {sections.map((section) => (
          <div key={section}>
            {collapsed ? (
              <span className="mx-auto mb-2 block h-px w-8 bg-slate-200" />
            ) : (
              <p className="mb-1.5 px-3 text-[11px] font-bold uppercase tracking-[0.1em] text-slate-400">{SECTION_LABEL[section]}</p>
            )}
            <ul className="space-y-1">
              {items
                .filter((i) => i.section === section)
                .map((item) => {
                  const Icon = ICONS[item.icon];
                  const active = isActivePath(pathname, item.href);
                  return (
                    <li key={item.href + item.label}>
                      <Link
                        href={item.href}
                        title={collapsed ? item.label : undefined}
                        aria-label={collapsed ? item.label : undefined}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "flex h-10 items-center rounded-lg text-[13.5px] font-medium transition-colors",
                          collapsed ? "justify-center" : "gap-3 px-3",
                          active ? "bg-brand-600 font-semibold text-white shadow-sm shadow-brand-900/25" : "text-slate-600 hover:bg-brand-50 hover:text-brand-700",
                        )}
                      >
                        <Icon className={cn("h-[18px] w-[18px] shrink-0", active ? "text-white" : "text-slate-400")} />
                        {!collapsed && <span className="truncate">{item.label}</span>}
                      </Link>
                    </li>
                  );
                })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Pie: hora de Lima (no se muestra en el teléfono) */}
      <div className={cn("border-t border-slate-200", collapsed ? "px-2 py-3" : "p-3")}>
        {!mobile && <Clock compact={collapsed} />}
        {!collapsed && <p className="mt-2 text-center text-[10.5px] text-slate-400">Vega Connect · v2.0</p>}
      </div>
    </div>
  );
}

export function UserMenu({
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

const COLLAPSE_KEY = "vc-sidebar-collapsed";

/** Teléfono: hoja inferior "Más" con todos los módulos en cuadrícula (estilo app nativa). */
function MoreSheet({
  role,
  companyName,
  fullName,
  signOut,
  onClose,
}: {
  role: Role;
  companyName: string | null;
  fullName: string;
  signOut: () => Promise<void>;
  onClose: () => void;
}) {
  const pathname = usePathname();
  const items = navFor(role);
  const sections = (["operacion", "administracion", "cuenta"] as const).filter((sec) => items.some((i) => i.section === sec));
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Más opciones">
      <div className="absolute inset-0 animate-fade-in bg-slate-900/45" onClick={onClose} />
      <div className="absolute inset-x-0 bottom-0 max-h-[85dvh] animate-sheet-up overflow-y-auto rounded-t-[28px] bg-white pb-[calc(env(safe-area-inset-bottom)+16px)] shadow-2xl">
        <div className="sticky top-0 z-10 bg-white/95 px-5 pb-3 pt-2.5 backdrop-blur">
          <span className="mx-auto mb-3 block h-1.5 w-10 rounded-full bg-slate-300" />
          <div className="flex items-center gap-3">
            <LogoMark className="h-11 w-11 rounded-xl" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[15px] font-extrabold text-slate-900">{fullName}</p>
              <p className="truncate text-[12px] text-slate-500">{companyName ?? ROLE_LABEL[role]}</p>
            </div>
            <button onClick={onClose} className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-slate-500" aria-label="Cerrar">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
        <div className="space-y-5 px-5 pt-2">
          {sections.map((sec) => (
            <div key={sec}>
              <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.1em] text-slate-400">{SECTION_LABEL[sec]}</p>
              <ul className="grid grid-cols-4 gap-2">
                {items
                  .filter((i) => i.section === sec)
                  .map((item) => {
                    const Icon = ICONS[item.icon];
                    const active = isActivePath(pathname, item.href);
                    return (
                      <li key={item.href + item.label}>
                        <Link href={item.href} onClick={onClose} className="flex flex-col items-center gap-1.5 rounded-2xl py-2 text-center active:bg-slate-100">
                          <span
                            className={cn(
                              "flex h-12 w-12 items-center justify-center rounded-2xl",
                              active ? "bg-brand-600 text-white shadow-md shadow-brand-600/30" : "bg-brand-50 text-brand-600",
                            )}
                          >
                            <Icon className="h-[22px] w-[22px]" />
                          </span>
                          <span className={cn("line-clamp-2 text-[11.5px] font-semibold leading-tight", active ? "text-brand-700" : "text-slate-700")}>{item.label}</span>
                        </Link>
                      </li>
                    );
                  })}
              </ul>
            </div>
          ))}
          <form action={signOut}>
            <button type="submit" className="flex w-full items-center justify-center gap-2 rounded-2xl bg-red-50 py-3.5 text-[14px] font-bold text-red-600 active:bg-red-100">
              <LogOut className="h-4 w-4" /> Cerrar sesión
            </button>
          </form>
          <p className="text-center text-[11px] text-slate-400">Vega Connect · v2.0</p>
        </div>
      </div>
    </div>
  );
}

/** Estructura de la aplicación: barra lateral (ocultable), barra superior y área de trabajo. */
export function AppShell({ userId, role, fullName, email, avatarUrl, companyName, signOut, children }: ShellProps) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const crumbs = breadcrumbFor(pathname, role);

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (localStorage.getItem(COLLAPSE_KEY) === "1") setCollapsed(true);
  }, []);

  const toggle = () => {
    if (window.matchMedia("(min-width: 1024px)").matches) {
      setCollapsed((c) => {
        localStorage.setItem(COLLAPSE_KEY, c ? "0" : "1");
        return !c;
      });
    } else setOpen(true);
  };

  return (
    <div className="min-h-dvh">
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-30 hidden border-r border-slate-200 bg-white shadow-[2px_0_12px_-6px_rgb(15_23_42/0.12)] transition-[width] duration-200 lg:block",
          collapsed ? "w-[76px]" : "w-64",
        )}
      >
        <SidebarContent role={role} companyName={companyName} collapsed={collapsed} />
      </aside>
      {open && <MoreSheet role={role} companyName={companyName} fullName={fullName} signOut={signOut} onClose={() => setOpen(false)} />}

      <div className={cn("transition-[padding] duration-200", collapsed ? "lg:pl-[76px]" : "lg:pl-64")}>
        <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 pt-[env(safe-area-inset-top)] backdrop-blur">
          <div className="flex h-14 items-center justify-between gap-3 px-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <button
              onClick={toggle}
              className="hidden rounded-md p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900 lg:inline-flex"
              aria-label="Mostrar u ocultar menú"
              title="Mostrar u ocultar menú"
            >
              <Menu className="h-5 w-5" />
            </button>
            <LogoMark className="h-8 w-8 lg:hidden" />
            <nav aria-label="Ruta" className="hidden min-w-0 items-center gap-1.5 text-[13px] sm:flex">
              {crumbs.map((c, i) => (
                <span key={c + i} className="flex min-w-0 items-center gap-1.5">
                  {i > 0 && <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-300" />}
                  <span className={cn("truncate", i === crumbs.length - 1 ? "font-semibold text-slate-900" : "text-slate-500")}>{c}</span>
                </span>
              ))}
            </nav>
            {/* Teléfono: marca y sección actual */}
            <span className="min-w-0 sm:hidden">
              <span className="block text-[17px] font-extrabold leading-tight tracking-tight text-slate-900">
                Vega <span className="text-brand-600">Connect</span>
              </span>
              <span className="block truncate text-[11px] font-medium text-slate-500">{crumbs.length ? crumbs.join(" · ") : "Portal de proveedores"}</span>
            </span>
          </div>
          <div className="flex items-center gap-1.5 sm:gap-3">
            <NotificationBell userId={userId} />
            <span className="hidden h-6 w-px bg-slate-200 sm:block" />
            <UserMenu fullName={fullName} email={email} avatarUrl={avatarUrl} role={role} signOut={signOut} />
          </div>
          </div>
        </header>
        <main className="px-3 pb-28 pt-5 sm:px-6 sm:pt-6 lg:px-8 lg:pb-6">
          <div className="mx-auto max-w-[1600px]">{children}</div>
        </main>
        {/* Teléfono: navegación inferior tipo app */}
        <BottomTabBar
          className="lg:hidden print:hidden"
          tabs={mobileTabsFor(role).map((t) => ({ ...t, icon: ICONS[t.icon] }))}
          more={{ label: "Más", icon: LayoutGrid, onClick: () => setOpen(true) }}
        />
      </div>
    </div>
  );
}
