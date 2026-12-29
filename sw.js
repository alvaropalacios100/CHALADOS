// CHALADOS PWA. Scope-relative paths also work under a GitHub Pages project directory.
const ROOT = new URL('./', self.location.href);
const PREFIX = 'chalados-pwa:' + ROOT.href + ':';
const CACHE = PREFIX + '0.10.1';
const HOME = new URL('index.html', ROOT).href;
const ASSETS = ['index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-maskable.png'].map(path => new URL(path, ROOT).href);
const ASSET_SET = new Set(ASSETS);

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(ASSETS.map(url => new Request(url, {cache:'reload'})));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith(PREFIX) && name !== CACHE).map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});
async function navigation(request) {
  const cache = await caches.open(CACHE);
  const saved = await cache.match(HOME);
  const controller = new AbortController();
  const timer = saved ? setTimeout(() => controller.abort(), 3500) : null;
  try {
    const response = await fetch(request, {cache:'no-cache', signal:controller.signal});
    if (response.ok && response.headers.get('content-type')?.includes('text/html')) {
      try { await cache.put(HOME, response.clone()); } catch (_) { /* Storage can be full; still open the game. */ }
      return response;
    }
    return saved || response;
  } catch (error) {
    if (saved) return saved;
    return new Response('No hay conexión. Abre CHALADOS en línea una vez para activar el modo sin conexión.', {status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}});
  } finally { if (timer !== null) clearTimeout(timer); }
}
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== ROOT.origin || !url.pathname.startsWith(ROOT.pathname)) return;
  if (request.mode === 'navigate' && (url.pathname === ROOT.pathname || url.pathname === new URL(HOME).pathname)) {
    event.respondWith(navigation(request));
    return;
  }
  if (ASSET_SET.has(url.href)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      try {
        const response = await fetch(request);
        if (response.ok) {
          try { await cache.put(request, response.clone()); } catch (_) {}
          return response;
        }
        return await cache.match(request) || response;
      } catch (error) {
        return await cache.match(request) || Response.error();
      }
    })());
  }
});
