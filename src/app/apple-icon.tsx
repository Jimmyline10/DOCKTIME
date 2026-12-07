import { ImageResponse } from "next/og";
import { LOGO_DATA_URI } from "@/shared/ui/logo-svg";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

/** Ícono para "Agregar a inicio" en iPhone/iPad (fondo sólido, sin transparencia). */
export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#1d3274" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={LOGO_DATA_URI} width={150} height={150} alt="" />
      </div>
    ),
    size,
  );
}
