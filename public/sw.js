// Service Worker do EduPlan AI PWA v1.0.0
const CACHE_NAME = 'eduplan-pwa-v1.2.0';
const BNCC_DATA_CACHE = 'eduplan-bncc-data-v1';

// Assets fundamentais para funcionamento offline do App Shell
const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/static/styles.css',
  '/static/app.jsx',
  '/static/bncc_all_skills.json',
  '/icons/icon-192.svg',
  '/icons/icon-512.svg'
];

// Instalação do Service Worker & Pré-cache de recursos vitais
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      console.log('[EduPlan PWA] Pré-armazenando App Shell em cache...');
      try {
        await cache.addAll(STATIC_ASSETS);
      } catch (err) {
        console.warn('[EduPlan PWA] Alguns assets não puderam ser pré-cacheados imediatamente:', err);
      }
    }).then(() => self.skipWaiting())
  );
});

// Ativação e Limpeza de caches obsoletos
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME && key !== BNCC_DATA_CACHE) {
            console.log('[EduPlan PWA] Removendo cache antigo:', key);
            return caches.delete(key);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

// Estratégia Inteligente de Interceptação de Requisições (Fetch)
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // 1. Ignora requisições não-GET e esquemas externos (ex: chrome-extension)
  if (event.request.method !== 'GET' || !url.protocol.startsWith('http')) {
    return;
  }

  // 2. Banco BNCC Local JSON: Cache First com Background Update (Stale-While-Revalidate)
  if (url.pathname.includes('bncc_all_skills.json')) {
    event.respondWith(
      caches.open(BNCC_DATA_CACHE).then(async (cache) => {
        const cachedResponse = await cache.match(event.request);
        const networkFetch = fetch(event.request).then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            cache.put(event.request, networkResponse.clone());
          }
          return networkResponse;
        }).catch(() => null);

        return cachedResponse || networkFetch;
      })
    );
    return;
  }

  // 3. Navegação (HTML da SPA): Network First com Fallback para o Index em Cache
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request).catch(async () => {
        const cache = await caches.open(CACHE_NAME);
        const cachedIndex = await cache.match('/index.html') || await cache.match('/');
        return cachedIndex;
      })
    );
    return;
  }

  // 4. Recursos Estáticos (JS, JSX, CSS, Fontes, Ícones): Stale-While-Revalidate
  if (
    url.pathname.endsWith('.js') ||
    url.pathname.endsWith('.jsx') ||
    url.pathname.endsWith('.css') ||
    url.pathname.endsWith('.svg') ||
    url.pathname.endsWith('.png') ||
    url.pathname.endsWith('.woff2') ||
    url.hostname.includes('fonts.googleapis.com') ||
    url.hostname.includes('fonts.gstatic.com') ||
    url.hostname.includes('unpkg.com')
  ) {
    event.respondWith(
      caches.match(event.request).then((cachedResponse) => {
        const fetchPromise = fetch(event.request).then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const responseClone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(event.request, responseClone);
            });
          }
          return networkResponse;
        }).catch(() => null);

        return cachedResponse || fetchPromise;
      })
    );
    return;
  }

  // 5. Demais requisições de API dinâmicas: Network First
  event.respondWith(
    fetch(event.request).catch(async () => {
      const cached = await caches.match(event.request);
      if (cached) return cached;
      return new Response(JSON.stringify({ error: 'Você está offline.', offline: true }), {
        status: 503,
        headers: { 'Content-Type': 'application/json' }
      });
    })
  );
});
