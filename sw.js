// ============================================================
// MuroLibre (ML) - sw.js (Service Worker)
// Yo uso "red primero": siempre intento bajar la versión nueva y
// solo uso la copia guardada si no hay internet.
// ============================================================

// Yo cambio este número cada vez que quiero limpiar cachés viejas
const CACHE = "murolibre-v2";

const ARCHIVOS = [
  "./",
  "index.html",
  "style.css",
  "app.js",
  "manifest.json",
  "logo.png",
  "icon-192.png",
  "icon-512.png"
];

// Al instalar, yo guardo los archivos base (si alguno falta, no rompo la instalación)
self.addEventListener("install", (evento) => {
  evento.waitUntil(
    caches.open(CACHE).then((cache) =>
      Promise.allSettled(ARCHIVOS.map((a) => cache.add(a)))
    ).then(() => self.skipWaiting())
  );
});

// Al activarse, yo borro las cachés de versiones anteriores
self.addEventListener("activate", (evento) => {
  evento.waitUntil(
    caches.keys()
      .then((claves) => Promise.all(claves.filter((c) => c !== CACHE).map((c) => caches.delete(c))))
      .then(() => self.clients.claim())
  );
});

// Yo intercepto SOLO archivos de mi propio sitio.
// Firebase, gstatic y Google no pasan por aquí, así evito errores de red y CORS.
self.addEventListener("fetch", (evento) => {
  const peticion = evento.request;
  if (peticion.method !== "GET") return;
  if (new URL(peticion.url).origin !== self.location.origin) return;

  evento.respondWith(
    fetch(peticion)
      .then((respuesta) => {
        const copia = respuesta.clone();
        caches.open(CACHE).then((cache) => cache.put(peticion, copia));
        return respuesta;
      })
      .catch(() => caches.match(peticion))
  );
});