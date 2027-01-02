// Hält Nova auf der Brille vor: Die App geht sofort auf, statt jedes Mal neu zu laden.
// Alle Dateien einer Fassung gehören zusammen; die Nummer setzt veroeffentlichen.sh (sonst merkt die Brille nichts Neues).
const FASSUNG = "19dbb5fcbf94";
const DATEIEN = ["./", "index.html", "nova.css", "nova.js", "krypto.js", "aufnahme.js", "freihand.js", "leitung.js", "direkt.js", "handy.js", "wetter.js", "schnell.js"];

self.addEventListener("install", (e) => e.waitUntil((async () => {
  const c = await caches.open(`nova-${FASSUNG}`);
  // Am Zwischenspeicher vorbei, damit nie alte und neue Dateien gemischt werden
  await c.addAll(DATEIEN.map((d) => new Request(d, { cache: "reload" })));
  await self.skipWaiting();
})()));

self.addEventListener("activate", (e) => e.waitUntil((async () => {
  for (const n of await caches.keys()) if (n.startsWith("nova-") && n !== `nova-${FASSUNG}`) await caches.delete(n);
  await self.clients.claim();
})()));

self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  // Nur die App selbst. Gespräche, Wetter, Widget, Manifest und Symbole laufen ganz normal
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(`nova-${FASSUNG}`);
    return (await c.match(u.origin + u.pathname)) || fetch(e.request);
  })());
});
