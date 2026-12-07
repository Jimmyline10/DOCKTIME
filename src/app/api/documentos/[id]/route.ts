import { NextResponse, type NextRequest } from "next/server";
import { getContainer } from "@/shared/server/container";
import { getSessionUser } from "@/shared/server/session";

/**
 * Descarga segura: la fila del documento se consulta con la sesión del usuario
 * (RLS) y se genera una URL firmada de corta duración.
 */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  const { id } = await params;
  const { appointments } = await getContainer();
  try {
    const url = await appointments.documentUrl(id);
    if (!url) return NextResponse.json({ error: "Documento no encontrado" }, { status: 404 });
    return NextResponse.redirect(url);
  } catch {
    return NextResponse.json({ error: "No se pudo generar el enlace" }, { status: 500 });
  }
}
