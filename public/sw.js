/*
 * Service worker de Vega Connect (PWA).
 * Estrategia conservadora: los datos SIEMPRE vienen de la red (nunca se muestran
 * citas desactualizadas). Solo se guarda una página "sin conexión" para cuando
 * no hay internet al navegar.
 */
const CACHE = "vegaconnect-v1";
const OFFLINE_URL = "/offline.html";

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.add(OFFLINE_URL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.mode !== "navigate") return; // todo lo demás: red directa
  event.respondWith(fetch(req).catch(() => caches.match(OFFLINE_URL)));
});
