import type { MetadataRoute } from "next";

/** Manifiesto PWA: permite instalar Vega Connect como aplicación (escritorio y móvil). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Vega Connect · Portal de proveedores",
    short_name: "Vega Connect",
    description: "Portal de proveedores de Vega: solicitudes, documentos y citas de entrega.",
    lang: "es-PE",
    dir: "ltr",
    start_url: "/inicio",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#ffffff",
    theme_color: "#e30613",
    categories: ["business", "productivity"],
    icons: [
      { src: "/pwa/icon/192?v=3", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/pwa/icon/512?v=3", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/pwa/icon/512?v=3&maskable=1", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    // Capturas para el cuadro de instalación (Chrome / Edge / Android).
    screenshots: [
      { src: "/pwa-screens/wide.png", sizes: "1280x720", type: "image/png", form_factor: "wide", label: "Vega Connect en computadora" },
      { src: "/pwa-screens/mobile.png", sizes: "540x1170", type: "image/png", form_factor: "narrow", label: "Vega Connect en el teléfono" },
    ],
    shortcuts: [
      { name: "Agenda", url: "/agenda", icons: [{ src: "/pwa/icon/192?v=3", sizes: "192x192" }] },
      { name: "Citas", url: "/citas", icons: [{ src: "/pwa/icon/192?v=3", sizes: "192x192" }] },
      { name: "Portería", url: "/porteria", icons: [{ src: "/pwa/icon/192?v=3", sizes: "192x192" }] },
    ],
  };
}
