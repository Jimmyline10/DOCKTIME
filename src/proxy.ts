import type { NextRequest } from "next/server";
import { updateSession } from "@/shared/lib/supabase/proxy-session";

export async function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  // Excluye estáticos y recursos PWA (manifiesto, service worker, íconos, página offline).
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|icon.svg|apple-icon|manifest.webmanifest|sw.js|offline.html|pwa/|brand/|icon.png|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|js|html)$).*)",
  ],
};
