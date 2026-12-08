import type { Role } from "@/modules/auth/domain/user";

export type NavIcon = "home" | "download" | "scan" | "requests" | "dashboard" | "calendar" | "list" | "building" | "users" | "settings" | "profile";

export interface NavItem {
  href: string;
  label: string;
  icon: NavIcon;
  roles: Role[];
  section: "operacion" | "administracion" | "cuenta";
}

/** Menú declarativo: agregar una opción no requiere modificar componentes (OCP). */
export const NAV_ITEMS: NavItem[] = [
  { href: "/inicio", label: "Inicio", icon: "home", roles: ["supplier"], section: "operacion" },
  { href: "/panel", label: "Panel principal", icon: "dashboard", roles: ["admin", "operator"], section: "operacion" },
  { href: "/panel", label: "Portal de citas", icon: "dashboard", roles: ["supplier"], section: "operacion" },
  { href: "/solicitudes", label: "Solicitudes", icon: "requests", roles: ["admin", "operator"], section: "operacion" },
  { href: "/solicitudes", label: "Mis solicitudes", icon: "requests", roles: ["supplier"], section: "operacion" },
  { href: "/agenda", label: "Agenda", icon: "calendar", roles: ["admin", "operator", "supplier"], section: "operacion" },
  { href: "/citas", label: "Citas", icon: "list", roles: ["admin", "operator"], section: "operacion" },
  { href: "/escanear", label: "Escanear QR", icon: "scan", roles: ["admin", "operator"], section: "operacion" },
  { href: "/citas", label: "Mis citas", icon: "list", roles: ["supplier"], section: "operacion" },
  { href: "/proveedores", label: "Proveedores", icon: "building", roles: ["admin", "operator"], section: "administracion" },
  { href: "/usuarios", label: "Usuarios", icon: "users", roles: ["admin"], section: "administracion" },
  { href: "/configuracion", label: "Configuración", icon: "settings", roles: ["admin"], section: "administracion" },
  { href: "/descargas", label: "Descargas", icon: "download", roles: ["supplier"], section: "cuenta" },
  { href: "/perfil", label: "Mi perfil", icon: "profile", roles: ["admin", "operator", "supplier"], section: "cuenta" },
];

export const SECTION_LABEL = {
  operacion: "Operación",
  administracion: "Administración",
  cuenta: "Cuenta",
} as const;

/** Pestañas inferiores en el teléfono (el resto del menú queda en "Más"). */
export const MOBILE_TABS: Record<"staff" | "supplier", { href: string; label: string; icon: NavIcon; exact?: boolean }[]> = {
  staff: [
    { href: "/panel", label: "Panel", icon: "dashboard" },
    { href: "/solicitudes", label: "Solicitudes", icon: "requests" },
    { href: "/agenda", label: "Agenda", icon: "calendar" },
    { href: "/escanear", label: "Escanear", icon: "scan" },
  ],
  supplier: [
    { href: "/inicio", label: "Inicio", icon: "home" },
    { href: "/panel", label: "Citas", icon: "dashboard" },
    { href: "/solicitudes", label: "Solicitudes", icon: "requests" },
    { href: "/citas", label: "Mis citas", icon: "list" },
  ],
};

export const mobileTabsFor = (role: Role) => MOBILE_TABS[role === "supplier" ? "supplier" : "staff"];

export function navFor(role: Role) {
  return NAV_ITEMS.filter((i) => i.roles.includes(role));
}

export function isActivePath(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** Migas de pan derivadas del menú: [sección, página, (detalle)]. */
export function breadcrumbFor(pathname: string, role: Role): string[] {
  const item = navFor(role).find((i) => isActivePath(pathname, i.href));
  if (!item) return [];
  const crumbs: string[] = [SECTION_LABEL[item.section], item.label];
  if (pathname !== item.href && item.href === "/citas") crumbs.push("Detalle");
  return crumbs;
}
