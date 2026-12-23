// Service Worker do EduPlan AI PWA v1.12.0
// v1.12.0: icon-bridge corrigido (classe `ph ph-NOME` do Phosphor 2.1.1) e URLs
//           reais das fontes no precache (…/src/regular/Phosphor.woff2).
// v1.11.0: migração Lucide → Phosphor. Precache 2 CSS (regular/fill) + 2 woff2 (Phosphor).
// v1.10.7: precache da UMD Lucide (migração de iconografia Material -> Lucide).
// v1.10.6: o fallback offline NUNCA mais devolve HTML para asset/API. Antes, uma
// requisicao sem rede (ex.: restart do dev server, ou offline em producao com o
// asset fora do precache) recebia `offlineFallback()` — um documento HTML com
// status 200 — e o browser entregava esse HTML ao <script>; o Babel entao
// quebrava com "Unexpected token '<'" e o app inteiro nao subia.
const CACHE_NAME = 'docenteia-pwa-v1.13.0';
const BNCC_DATA_CACHE = 'eduplan-bncc-data-v2';

// Assets fundamentais para funcionamento offline do App Shell
const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/static/styles.css',
  '/static/css/tailwind.css',
  '/static/app.jsx',
  '/static/bncc_all_skills.json',
  '/icon-192-docenteia.png',
  '/icon-512-docenteia.png',
  '/icon-maskable-192-docenteia.png',
  '/icon-maskable-512-docenteia.png',
  '/apple-touch-icon-docenteia.png',
  '/favicon-docenteia.ico',
  '/offline.html'
];

// CDN resources the app depends on at runtime (versões pinadas = mesmas do SRI no index.html)
// 2 CSS do Phosphor + 2 woff2 das fontes Phosphor
const CDN_ASSETS = [
  'https://unpkg.com/react@18.3.1/umd/react.production.min.js',
  'https://unpkg.com/react-dom@18.3.1/umd/react-dom.production.min.js',
  'https://unpkg.com/@babel/standalone@8.0.5/babel.min.js',
  'https://unpkg.com/@phosphor-icons/web@2.1.1/src/regular/style.css',
  'https://unpkg.com/@phosphor-icons/web@2.1.1/src/fill/style.css',
  'https://unpkg.com/@phosphor-icons/web@2.1.1/src/regular/Phosphor.woff2',
  'https://unpkg.com/@phosphor-icons/web@2.1.1/src/fill/Phosphor-Fill.woff2',
  'https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js'
];

// Fallback para requisicoes que NAO sao navegacao (assets, JSON, API).
// Tem de ser um erro de verdade: HTML com 200 em um <script>/fetch de JSON
// faz o consumidor parsear markup como dado e derruba o boot.
function serviceUnavailable() {
  return new Response('', {
    status: 503,
    statusText: 'Service Unavailable',
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' }
  });
}

function offlineFallback() {
  return new Response('<!DOCTYPE html><html><head><meta charset="utf-8"><title>Offline</title></head><body style="display:flex;align-items:center;justify-content:center;min-height:100vh;font-family:Open Sans,sans-serif;margin:0;background:#ffffff"><div style="text-align:center;padding:24px"><h1 style="font-size:1.5rem;color:#0f1419">Sem conexão</h1><p style="color:#536471;margin-top:8px">Verifique sua rede e tente novamente.</p><br><button onclick="location.reload()" style="padding:12px 24px;background:#0866ff;color:#fff;border:none;border-radius:8px;cursor:pointer;font-size:1rem">Tentar novamente</button></div></body></html>', {
    status: 200,
    headers: { 'Content-Type': 'text/html; charset=utf-8' }
  });
}

// Instalação do Service Worker & Pré-cache de recursos vitais
// FIX: Use add() individually so one failing asset doesn't block the rest.
// FIX: Only call skipWaiting() AFTER all assets are successfully cached.
self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      console.debug('[EduPlan PWA v1.5] Pré-armazenando App Shell em cache...');

      // Cache local assets - one by one, skip failures
      for (const asset of STATIC_ASSETS) {
        try {
          await cache.add(asset);
        } catch (err) {
          console.warn('[EduPlan PWA] Falha ao pré-cachear:', asset, err);
        }
      }

      // Cache CDN assets - one by one, skip failures
      for (const url of CDN_ASSETS) {
        try {
          await cache.add(url);
        } catch (err) {
          console.warn('[EduPlan PWA] Falha ao pré-cachear CDN:', url, err);
        }
      }

      // Only activate after we've attempted all caching
      return self.skipWaiting();
    })()
  );
});

// Ativação e Limpeza de caches obsoletos
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME && key !== BNCC_DATA_CACHE) {
            console.debug('[EduPlan PWA] Removendo cache antigo:', key);
            return caches.delete(key);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

// Atualização do Service Worker: avisa quando uma nova versão está ativa
self.addEventListener('controllerchange', () => {
  const toast = document.createElement('div');
  toast.style.cssText = `
    position: fixed;
    bottom: 24px;
    left: 50%;
    transform: translateX(-50%);
    background: #0866ff;
    color: #fff;
    padding: 12px 24px;
    border-radius: 8px;
    z-index: 9999;
    font-family: Inter, system-ui, sans-serif;
    font-size: 1rem;
    box-shadow: 0 2px 12px rgba(0,0,0,0.15);
  `;
  toast.textContent = 'Nova versão disponível, recarregar';
  document.body.appendChild(toast);
  setTimeout(() => toast.remove(), 5000);
  window.addEventListener('click', () => {
    window.location.reload();
  }, { once: true });
});

// Estratégia Inteligente de Interceptação de Requisições (Fetch)
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // 1. Ignora requisições não-GET e esquemas externos (ex: chrome-extension)
  if (event.request.method !== 'GET' || !url.protocol.startsWith('http')) {
    return;
  }

  // 2. Banco BNCC Local JSON: Stale-While-Revalidate
  if (url.pathname.includes('bncc_all_skills.json')) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(BNCC_DATA_CACHE);
        const cachedResponse = await cache.match(event.request);
        const networkFetch = fetch(event.request).then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            cache.put(event.request, networkResponse.clone());
          }
          return networkResponse;
        }).catch(() => null);

        const networkResponse = await networkFetch;
        return cachedResponse || networkResponse || serviceUnavailable();
      })()
    );
    return;
  }

  // 3. Navegação (HTML da SPA): Network First com Fallback para o Index em Cache
  if (event.request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          const networkResponse = await fetch(event.request);
          return networkResponse;
        } catch {
          const cache = await caches.open(CACHE_NAME);
          const cachedIndex = await cache.match('/index.html') || await cache.match('/');
          return cachedIndex || offlineFallback();
        }
      })()
    );
    return;
  }

  // 4. Recursos Estáticos (JS, JSX, CSS, Fontes, Ícones) + CDN: Stale-While-Revalidate
  if (
    url.pathname.endsWith('.js') ||
    url.pathname.endsWith('.jsx') ||
    url.pathname.endsWith('.css') ||
    url.pathname.endsWith('.svg') ||
    url.pathname.endsWith('.png') ||
    url.pathname.endsWith('.woff2') ||
    url.hostname.includes('fonts.googleapis.com') ||
    url.hostname.includes('fonts.gstatic.com') ||
    url.hostname.includes('unpkg.org') ||
    url.hostname.includes('cdnjs.cloudflare.com')
  ) {
    event.respondWith(
      (async () => {
        const cachedResponse = await caches.match(event.request);
        const fetchPromise = fetch(event.request).then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const responseClone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(event.request, responseClone);
            });
          }
          return networkResponse;
        }).catch(() => null);

        const response = cachedResponse || await fetchPromise;
        return response || serviceUnavailable();
      })()
    );
    return;
  }

  // 5. Demais requisicoes (API dinâmica): Network First. O documento de offline
  // so pode ser servido para navegacao — devolver HTML para uma chamada de API
  // faz o `res.json()` explodir com "Unexpected token '<'".
  event.respondWith(
    fetch(event.request).catch(async () => {
      const cached = await caches.match(event.request);
      if (cached) return cached;
      if (event.request.mode === 'navigate' || event.request.destination === 'document') {
        const offlineCache = await caches.open(CACHE_NAME);
        const offlinePage = await offlineCache.match('/offline.html');
        if (offlinePage) return offlinePage;
      }
      return serviceUnavailable();
    })
  );
});