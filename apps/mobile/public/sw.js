/**
 * Service worker simples do "Na Mulada Receitas" (PWA).
 *
 * Objetivo: abrir o app mesmo sem rede (os dados já estão em localStorage).
 * Estratégia:
 *  - Navegações (HTML): network-first com fallback ao app shell em cache, para
 *    o app abrir offline e atualizar quando houver rede.
 *  - Demais GETs do mesmo domínio (JS/CSS/imagens do bundle): stale-while-
 *    revalidate — serve do cache na hora e atualiza em segundo plano.
 *  - Requisições à API de IA e cross-origin: passam direto (não cacheamos IA).
 */
const CACHE = 'namulada-shell-v1';
const APP_SHELL = ['/', '/index.html', '/manifest.json'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(APP_SHELL).catch(() => undefined))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  // Só lidamos com o mesmo domínio (deixa a API de IA e CDNs passarem direto).
  if (url.origin !== self.location.origin) return;

  // Navegações (abrir/atualizar a página): network-first → cache → app shell.
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put('/index.html', copy));
          return res;
        })
        .catch(() => caches.match('/index.html').then((r) => r || caches.match('/'))),
    );
    return;
  }

  // Assets: stale-while-revalidate.
  event.respondWith(
    caches.match(req).then((cached) => {
      const network = fetch(req)
        .then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => cached);
      return cached || network;
    }),
  );
});
