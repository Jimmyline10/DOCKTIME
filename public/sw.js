/*
 * Service worker de Vega Connect (PWA).
 * Estrategia conservadora: los datos SIEMPRE vienen de la red (nunca se muestran
 * citas desactualizadas). Solo se guarda una página "sin conexión" para cuando
 * no hay internet al navegar.
 */
const CACHE = "vegaconnect-v4";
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

/* ---------------------------------------------------------------------------
 * Notificaciones push: llegan aunque la aplicación esté cerrada.
 * El sonido lo reproduce el sistema operativo (configuración del dispositivo).
 * ------------------------------------------------------------------------- */
self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { title: "Vega Connect", body: event.data ? event.data.text() : "" };
  }
  const title = data.title || "Vega Connect";
  const options = {
    body: data.body || "",
    icon: "/brand/icon-192.png",
    badge: "/brand/icon-192.png",
    tag: data.tag || "vega-connect",
    renotify: true,
    requireInteraction: false,
    vibrate: [180, 80, 180],
    silent: false,
    data: { link: data.link || "/panel" },
  };
  event.waitUntil(
    self.registration.showNotification(title, options).then(() =>
      // Avisa a las pestañas abiertas para que actualicen la bandeja.
      self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => list.forEach((c) => c.postMessage({ type: "vc:push" }))),
    ),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const link = (event.notification.data && event.notification.data.link) || "/panel";
  const target = new URL(link, self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      for (const c of list) {
        if (c.url.startsWith(self.location.origin) && "focus" in c) {
          c.navigate(target);
          return c.focus();
        }
      }
      return self.clients.openWindow(target);
    }),
  );
});
