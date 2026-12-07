import { ImageResponse } from "next/og";
import { LOGO_DATA_URI } from "@/shared/ui/logo-svg";

const SIZES = new Set([192, 512]);

/**
 * Íconos PNG de la PWA. `?maskable=1` agrega margen de seguridad (zona segura del 80 %)
 * para que Android pueda recortarlo en círculo sin cortar el isotipo.
 */
export async function GET(req: Request, { params }: { params: Promise<{ size: string }> }) {
  const size = Number((await params).size);
  if (!SIZES.has(size)) return new Response("Not found", { status: 404 });
  const maskable = new URL(req.url).searchParams.has("maskable");
  const inner = maskable ? Math.round(size * 0.72) : size;

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: maskable ? "#1d3274" : "transparent" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={LOGO_DATA_URI} width={inner} height={inner} alt="" />
      </div>
    ),
    { width: size, height: size, headers: { "Cache-Control": "public, max-age=604800, immutable" } },
  );
}
