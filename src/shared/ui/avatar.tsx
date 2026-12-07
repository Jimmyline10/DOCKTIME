import { cn, initials } from "@/shared/lib/utils";

/** Foto de perfil con respaldo de iniciales. */
export function Avatar({ name, url, className }: { name: string; url?: string | null; className?: string }) {
  const base = "flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-navy-800 font-semibold text-white";
  if (url) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- imagen de Storage ya optimizada (máx. 2 MB)
      <img src={url} alt={`Foto de ${name}`} className={cn(base, "object-cover", className ?? "h-8 w-8")} referrerPolicy="no-referrer" />
    );
  }
  return (
    <span className={cn(base, className ?? "h-8 w-8 text-xs")} aria-hidden>
      {initials(name) || "U"}
    </span>
  );
}
