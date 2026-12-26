const prefix = 'kaxel-voice:' + self.registration.scope + ':';
const version = prefix + 'v1';
const files = [
  './',
  './index.html',
  './style.css',
  './app.js',
  './room.js',
  './ui.js',
  './config.js',
  './manifest.webmanifest',
  './assets/peerjs.min.js',
  './assets/dm-sans.woff2',
  './assets/space-grotesk.woff2',
  './assets/night.webp',
  './assets/icon.svg',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './assets/maskable.png',
];
const assets = new Set(files.map((f) => new URL(f, self.registration.scope).href));
self.addEventListener('install', (e) => e.waitUntil(caches.open(version).then((c) => c.addAll(files))));
self.addEventListener('activate', (e) =>
  e.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith(prefix) && key !== version) await caches.delete(key);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  url.search = '';
  url.hash = '';
  if (!assets.has(url.href)) return;
  e.respondWith(
    (async () => {
      const cache = await caches.open(version);
      try {
        const res = await fetch(req);
        if (res.ok) return res;
        return (await cache.match(url.href)) || res;
      } catch {
        return (await cache.match(url.href)) || Response.error();
      }
    })(),
  );
});
