import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createSupabaseAdminClient } from "@/shared/lib/supabase/admin";

/**
 * API de integración (solo lectura) para sistemas externos autorizados, p. ej. ProviControl.
 *
 * Seguridad:
 * - Requiere `Authorization: Bearer <INTEGRATION_API_KEY>` (comparación en tiempo constante).
 * - La clave vive SOLO en servidores (DockTime y la función serverless de ProviControl), nunca en navegadores.
 * - Devuelve únicamente datos de empresa proveedora y contadores; no expone documentos ni datos de citas.
 */
export const dynamic = "force-dynamic";

const querySchema = z.object({
  q: z
    .string()
    .trim()
    .max(80, "Búsqueda demasiado larga")
    .regex(/^[\p{L}\p{N} .,&'\-]*$/u, "La búsqueda contiene caracteres no permitidos")
    .optional()
    .default(""),
  estado: z.enum(["todos", "active", "pending", "suspended"]).optional().default("todos"),
  page: z.coerce.number().int().min(1).max(10_000).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
});

const digest = (s: string) => createHash("sha256").update(s).digest();

function authorized(req: NextRequest, expected: string): boolean {
  const header = req.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!token) return false;
  return timingSafeEqual(digest(token), digest(expected));
}

const json = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

type Row = {
  id: string;
  ruc: string;
  business_name: string;
  trade_name: string | null;
  address: string | null;
  phone: string | null;
  status: "active" | "pending" | "suspended";
  created_at: string;
  profiles: { full_name: string; email: string; phone: string | null; role: string }[];
  appointments: { count: number }[];
};

export async function GET(req: NextRequest) {
  // trim(): tolera espacios o saltos de línea pegados por error en el panel de Vercel.
  const expected = (process.env.INTEGRATION_API_KEY ?? "").trim();
  if (expected.length < 32) return json({ error: "Integración no configurada: falta INTEGRATION_API_KEY en el servidor" }, 503);
  if (!authorized(req, expected)) return json({ error: "No autorizado" }, 401);

  const parsed = querySchema.safeParse(Object.fromEntries(req.nextUrl.searchParams));
  if (!parsed.success) return json({ error: parsed.error.issues[0]?.message ?? "Parámetros inválidos" }, 400);
  const { q, estado, page, limit } = parsed.data;

  const admin = createSupabaseAdminClient();
  if (!admin) return json({ error: "Integración no configurada en el servidor" }, 503);

  let query = admin
    .from("companies")
    .select("id, ruc, business_name, trade_name, address, phone, status, created_at, profiles(full_name, email, phone, role), appointments(count)", {
      count: "exact",
    })
    .order("created_at", { ascending: false })
    .range((page - 1) * limit, page * limit - 1);

  if (estado !== "todos") query = query.eq("status", estado);
  if (q) {
    // El patrón ya está restringido por zod; se escapan comodines de LIKE y comas del filtro OR.
    const term = q.replace(/[%_\\]/g, (c) => `\\${c}`).replace(/,/g, " ");
    query = /^\d+$/.test(q) ? query.like("ruc", `${term}%`) : query.or(`business_name.ilike."%${term}%",trade_name.ilike."%${term}%"`);
  }

  const [{ data, error, count }, stats] = await Promise.all([
    query,
    admin.from("companies").select("status"),
  ]);
  if (error || stats.error) {
    console.error("[integracion/proveedores]", error ?? stats.error);
    return json({ error: "No se pudo consultar la información" }, 500);
  }

  const totals = { total: 0, active: 0, pending: 0, suspended: 0 };
  for (const r of stats.data as { status: keyof typeof totals }[]) {
    totals.total += 1;
    totals[r.status] += 1;
  }

  const items = (data as unknown as Row[]).map((r) => {
    const contact = r.profiles.find((p) => p.role === "supplier") ?? r.profiles[0] ?? null;
    return {
      id: r.id,
      ruc: r.ruc,
      razonSocial: r.business_name,
      nombreComercial: r.trade_name,
      direccion: r.address,
      telefono: r.phone,
      estado: r.status,
      registradoEl: r.created_at,
      usuarios: r.profiles.length,
      citas: r.appointments[0]?.count ?? 0,
      contacto: contact ? { nombre: contact.full_name, correo: contact.email, telefono: contact.phone } : null,
    };
  });

  return json({ items, page, limit, total: count ?? items.length, totals, generadoEl: new Date().toISOString() });
}
