import type { MetadataRoute } from "next";

/** Manifiesto PWA: permite instalar DockTime como aplicación (escritorio y móvil). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "DockTime · Gestión de citas de recepción",
    short_name: "DockTime",
    description: "Agendamiento de citas de recepción de proveedores para centros de distribución.",
    lang: "es-PE",
    dir: "ltr",
    start_url: "/panel",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#f3f5f9",
    theme_color: "#0f1a2e",
    categories: ["business", "productivity"],
    icons: [
      { src: "/pwa/icon/192", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/pwa/icon/512", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/pwa/icon/512?maskable=1", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Agenda", url: "/agenda", icons: [{ src: "/pwa/icon/192", sizes: "192x192" }] },
      { name: "Citas", url: "/citas", icons: [{ src: "/pwa/icon/192", sizes: "192x192" }] },
    ],
  };
}
