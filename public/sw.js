// Pages come from the network first (so friends always share one version); art and code are kept for offline play.
const C = 'dbc-1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== C).map((x) => caches.delete(x)))).then(() => clients.claim())));
self.addEventListener('fetch', (e) => {
  const r = e.request, u = new URL(r.url); if (r.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/download/') || r.headers.has('range')) return;
  const net = () => fetch(r).then((p) => { if (p.ok) { const c = p.clone(); caches.open(C).then((k) => k.put(r.mode === 'navigate' ? '/' : r, c)); } return p; });
  if (u.pathname.startsWith('/assets/')) e.respondWith(caches.match(r).then((m) => m || net()));
  else e.respondWith(net().catch(() => caches.match(r.mode === 'navigate' ? '/' : r).then((m) => m || Response.error())));
});
