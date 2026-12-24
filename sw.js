/* Plazir-15 Fan Codex — sw.js (plazir15-v6)
   Offline copy of the codex, never a source of stale pages: networkFirst for
   this repo's own paths, cache only when the network fails. Sibling project
   sites on the same origin (/xbrd-spark/, /plazir-27-website/, …) and the
   multi-megabyte /demos/ exports and /showcase/ videos are not intercepted.
   Deploys need no version bump; bump CACHE only to discard old entries. */
const CACHE = "plazir15-v6";
const PRECACHE = [
  "/", "/404.html", "/styles.css", "/main.js", "/assets/favicon.svg",
  "/assets/fonts/JetBrainsMonoNLNerdFontMono-Regular.woff2",
  "/assets/fonts/JetBrainsMonoNLNerdFontMono-Medium.woff2",
  "/assets/fonts/JetBrainsMonoNLNerdFontMono-Bold.woff2",
  "/images/hero-domes.avif"
];
const OWN = /^\/(?:$|(?:index|404)\.html$|styles\.css$|main\.js$|(?:assets|images|1337b|512qa|iqrunway|showcase(?!\/.*\.mp4$)|siduri|snake|speedrun|tetris)\/)/;

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => k.startsWith("plazir15-") && k !== CACHE).map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

async function networkFirst(e) {
  const { request } = e;
  try {
    const res = await fetch(request);
    if (res.status === 200) {
      const copy = res.clone();
      e.waitUntil(caches.open(CACHE).then((c) => c.put(request, copy)).catch(() => {}));
    }
    return res;
  } catch (err) {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(request, { ignoreSearch: true })
      || (request.mode === "navigate" && await cache.match("/404.html"));
    if (hit) return hit;
    throw err;
  }
}

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method === "GET" && url.origin === self.location.origin && OWN.test(url.pathname)) {
    e.respondWith(networkFirst(e));
  }
});
