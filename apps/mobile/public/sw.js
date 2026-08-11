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
const CACHE = 'namulada-shell-v2';

// Base path do deploy (GitHub Pages sob subcaminho do repositório).
// O SW é servido em `${BASE_PATH}/sw.js` e controla apenas `${BASE_PATH}/`.
// Precisa casar com `expo.experiments.baseUrl` (app.json) e com o base path
// usado em +html.tsx / manifest.json.
const BASE_PATH = '/namulada_receitas';

const SHELL_ROOT = BASE_PATH + '/';
const SHELL_INDEX = BASE_PATH + '/index.html';
const APP_SHELL = [SHELL_ROOT, SHELL_INDEX, BASE_PATH + '/manifest.json'];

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
          caches.open(CACHE).then((c) => c.put(SHELL_INDEX, copy));
          return res;
        })
        .catch(() => caches.match(SHELL_INDEX).then((r) => r || caches.match(SHELL_ROOT))),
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
