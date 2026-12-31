// Keeps the app itself for use without internet: the program, its pictures
// and letters. Never records, and never anything from another address, so no
// sign-in, record or question to Companion passes through here.
'use strict';
const VERSION = '2.0.0-beta.16-be24516f2087';
const FILES = {
 "app.webmanifest": "sha256-hvTuwXy6jw3lnI0YMyYRfdTz21mT5KVyNNof9OTOJvI=",
 "assets/AssetManifest.bin": "sha256-0b0SFZ4KklH+w5z7xrJjaGUtb9t4X/N7J1WZ1FmjYFE=",
 "assets/AssetManifest.bin.json": "sha256-SeLYeAxl8jHPJE5F3clBUtjFRyku0Jo9dkqYml4KhZQ=",
 "assets/FontManifest.json": "sha256-36guiVzVDb7FwCTDiLJPKK+vWa51M+SkUBvVBpkuBhA=",
 "assets/NOTICES": "sha256-n4jHAh2XhQRpD4qpPLtS+g5RrwW06px0Cm0p2PinBjk=",
 "assets/assets/fonts/NotoSans-Bold.ttf": "sha256-HfB1o4D8fLiYrPZMH3s7TdeA3jyqhgF4v5Kd41gXqRM=",
 "assets/assets/fonts/NotoSans-Regular.ttf": "sha256-R4xVjqcWAzzWDANDj2KN+nVpTc9rX21QWi8F/StPOCM=",
 "assets/assets/fonts/OFL-NotoSans.txt": "sha256-zumJL58MyP6ILJ6VN+5qiWIdhu586vcLAuKyscJcBho=",
 "assets/assets/fonts/OFL-Outfit.txt": "sha256-xnY1G/hXa5q6dDzV6qjA5+4NUfgF1yBEe0303bai5BY=",
 "assets/assets/fonts/Outfit.ttf": "sha256-/HKHJz5mkpd24rpU8UT+aZCAvsKfYb9knXDYcUaK6t4=",
 "assets/assets/legal/privacy.txt": "sha256-D7VgjpHGqgDjzyNAuPe85HY3vP+tnk2Hz9aeIeaz1oM=",
 "assets/assets/legal/terms.txt": "sha256-iG2E3+oj1JipXult1WsKSxKhpDjwOc3YxOuOT93/+vQ=",
 "assets/assets/sync_setup.sql": "sha256-si7PNoOTK9st2hGeTLVf4+sRQCktsqbJOCTDbe1vIA0=",
 "assets/fonts/MaterialIcons-Regular.otf": "sha256-MlDi7kJ2P0r2/FNuuFHcYItuoEkNaBpQrCkpuTOZ4es=",
 "assets/fonts/fallback/Roboto-Regular.ttf": "sha256-eehRQEZX2sIQaz0irSVtR4JKmldlRY7bcskQKkWBbZU=",
 "assets/packages/flutter_local_notifications_web/web/notifications_service_worker.js": "sha256-HDHRhOef0fJ8EJsNjUvjNVDu4u4H5Go9bPM3sqWsuvc=",
 "assets/packages/material_ui/shaders/ink_sparkle.frag": "sha256-LcpauT1Owp6WP5lvORYyC6YIJelTffsUmmgAjHoWsCY=",
 "assets/shaders/ink_sparkle.frag": "sha256-LcpauT1Owp6WP5lvORYyC6YIJelTffsUmmgAjHoWsCY=",
 "assets/shaders/stretch_effect.frag": "sha256-q0EvB6W5tQtnqIWyTb4Wkpc4rihjBAfWSQySTK8KMiA=",
 "boot.js": "sha256-Vy6znqpj3jZq5zrEHiDRO47l+8vSN7IUnEAsJ/cxz5U=",
 "canvaskit/canvaskit.js": "sha256-Rxm1HI4qTiNxw7NShtsDnv33bc90WfuBC/X8yqIu42w=",
 "canvaskit/canvaskit.wasm": "sha256-88L/Fk8yQhfr4dhJABEOQlwBlfxj806LWN6EKgR+DBw=",
 "engine.js": "sha256-LcgPz5lnjUAHJ2cDdoFHesCESQaGZAtAuNUx+/cBCfQ=",
 "icons/icon-180.png": "sha256-/bs5xTrChwJQ1dM7XZjSgU2FZi6W1l0xIrarlRP6sl0=",
 "icons/icon-192.png": "sha256-1HYNEJRiUpSXVnBpjhrF3qRHvEzXAmYRr+89sAu428Q=",
 "icons/icon-512.png": "sha256-SJTa1P9WnpOakO9rXHsyEzGIHrE342slARled3VNJII=",
 "icons/maskable-512.png": "sha256-WpYs8vA6lhHSL27NzBdflKJ0iMxU+VD6G/HTEIFtssc=",
 "index.html": "sha256-50RdrhWiMv5icwUlnYdzLzTJeLo/e/6l7+QKcBloGBU=",
 "main.dart.js": "sha256-ws2wHJnMFwTDd9zr924CDe7HzBb1JlRvTJ1Wtq5/5cA=",
 "sqlite3mc.wasm": "sha256-kvTQWpGzqJttaHIM0WxGwaRVwj9KXC5EclnthMFouy8=",
 "start.css": "sha256-6PlF5YPPa08h0eyRmmM/6izFweNlHhqQoNlxO4as+i8="
};
const NOW = 'lc-app-' + VERSION, LETTERS = 'lc-letters';
const base = new URL('./', self.location).pathname;

self.addEventListener('install', (e) => e.waitUntil((async () => {
  const cache = await caches.open(NOW);
  const names = Object.keys(FILES);
  try {
    // Each file must be exactly the one this version was built with. A server
    // that is halfway through an update can't give a mixture.
    for (let i = 0; i < names.length; i += 4) {
      await Promise.all(names.slice(i, i + 4).map(async (n) => {
        const r = await fetch(new Request(base + n, { integrity: FILES[n], cache: 'no-cache', credentials: 'omit' }));
        if (!r.ok) throw new Error(String(r.status));
        await cache.put(base + n, r);
      }));
    }
  } catch (x) {
    await caches.delete(NOW);
    throw x;
  }
})()));

self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) {
    if (k.startsWith('lc-app-') && k !== NOW) await caches.delete(k);
  }
  await self.clients.claim();
})()));

self.addEventListener('message', (e) => {
  if (e.data === 'take over') self.skipWaiting();
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin || !url.pathname.startsWith(base)) return;
  const name = url.pathname.slice(base.length);
  if (e.request.mode === 'navigate') {
    return e.respondWith(caches.open(NOW).then((c) => c.match(base + 'index.html')).then((r) => r ?? fetch(e.request)));
  }
  if (name in FILES) return e.respondWith(caches.open(NOW).then((c) => c.match(base + name)).then((r) => r ?? fetch(e.request)));
  // Letters of other alphabets and emoji: kept once they were needed.
  if (name.startsWith('letters/')) {
    e.respondWith((async () => {
      const cache = await caches.open(LETTERS), kept = await cache.match(url.pathname);
      if (kept) return kept;
      const r = await fetch(e.request);
      if (r.ok) await cache.put(url.pathname, r.clone());
      return r;
    })());
  }
});
