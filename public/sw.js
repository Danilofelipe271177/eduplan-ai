// Service Worker do EduPlan AI PWA v1.10.1 (login visível + purga de cache antigo)
const CACHE_NAME = 'docenteia-pwa-a617f4c7fcca';
const BNCC_DATA_CACHE = 'eduplan-bncc-data-v2';

// Assets fundamentais para funcionamento offline do App Shell
const STATIC_ASSETS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./offline.html",
  "./static/app.js",
  "./static/css/design-tokens.css",
  "./static/css/tailwind.css",
  "./static/js/components/AiSettingsModal.js",
  "./static/js/components/BackupModal.js",
  "./static/js/components/DeleteConfirmModal.js",
  "./static/js/components/Dropdown.js",
  "./static/js/components/EditFieldModal.js",
  "./static/js/components/EduPlanLogo.js",
  "./static/js/components/GraphContextMenu.js",
  "./static/js/components/Icon.js",
  "./static/js/components/LoginModal.js",
  "./static/js/components/MobileNav.js",
  "./static/js/components/ModalBase.js",
  "./static/js/components/PageHero.js",
  "./static/js/components/PlanOptionsModal.js",
  "./static/js/components/SharePlanModal.js",
  "./static/js/components/Sidebar.js",
  "./static/js/components/SkillDetailModal.js",
  "./static/js/components/ThemeToggle.js",
  "./static/js/components/Toast.js",
  "./static/js/components/ViewLoader.js",
  "./static/js/components/filters/ActiveFiltersBar.js",
  "./static/js/components/filters/FilterChip.js",
  "./static/js/components/filters/FilterPopover.js",
  "./static/js/components/filters/FilterSection.js",
  "./static/js/components/filters/FilterSidebar.js",
  "./static/js/components/filters/MobileFilterSheet.js",
  "./static/js/components/filters/PresetModal.js",
  "./static/js/components/filters/SavedFilterPresets.js",
  "./static/js/components/filters/UnifiedSearchBar.js",
  "./static/js/components/filters/VirtualizedPlanList.js",
  "./static/js/config/featureFlags.js",
  "./static/js/constants/concepts.js",
  "./static/js/constants/presets.js",
  "./static/js/constants/seed-data.js",
  "./static/js/context/FilterContext.js",
  "./static/js/filters.bundle.js",
  "./static/js/hooks/useFilterPresets.js",
  "./static/js/hooks/useFilters.js",
  "./static/js/hooks/useMediaQuery.js",
  "./static/js/hooks/useRecentSearches.js",
  "./static/js/hooks/useURLSync.js",
  "./static/js/schemas/pedagogical-schemas.js",
  "./static/js/services/ai-bootstrap.js",
  "./static/js/services/ai-factory.js",
  "./static/js/services/ai-provider.js",
  "./static/js/services/api.js",
  "./static/js/services/chrome-ai-provider.js",
  "./static/js/services/chrome-ai.js",
  "./static/js/services/cloud-ai.js",
  "./static/js/services/exports.js",
  "./static/js/services/indexeddb.js",
  "./static/js/services/local-ai.js",
  "./static/js/services/recursos-selector.js",
  "./static/js/utils/app-helpers.js",
  "./static/js/utils/debounce.js",
  "./static/js/utils/deleted-ids.js",
  "./static/js/utils/formatters.js",
  "./static/js/utils/json-parser.js",
  "./static/js/utils/lazy-loader.js",
  "./static/js/utils/plan-date.js",
  "./static/js/utils/plan-normalizer.js",
  "./static/js/utils/semantic-search.js",
  "./static/js/utils/url-validator.js",
  "./static/js/views/EditPlan.js",
  "./static/js/views/Explorer.js",
  "./static/js/views/LessonPlan.js",
  "./static/js/views/NovoPlano.js",
  "./static/js/views/SavedPlans.js",
  "./static/js/views/SecondBrain.js",
  "./static/manifest.json",
  "./static/recursos_catalog.json",
  "./static/styles.css",
  "./static/vendor/react-dom.production.min.js",
  "./static/vendor/react.production.min.js"
];

// CDN resources the app depends on at runtime (versões pinadas = mesmas do SRI no index.html)
const CDN_ASSETS = [
  'https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js'
];

function offlineFallback() {
  return new Response('<!DOCTYPE html><html><head><meta charset="utf-8"><title>Offline</title></head><body style="display:flex;align-items:center;justify-content:center;min-height:100vh;font-family:Open Sans,sans-serif;margin:0;background:#ffffff"><div style="text-align:center;padding:24px"><h1 style="font-size:1.5rem;color:#0f1419">Sem conexão</h1><p style="color:#536471;margin-top:8px">Verifique sua rede e tente novamente.</p><br><button onclick="location.reload()" style="padding:12px 24px;background:#0f766e;color:#fff;border:none;border-radius:8px;cursor:pointer;font-size:1rem">Tentar novamente</button></div></body></html>', {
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
    background: #0f766e;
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

        return cachedResponse || networkFetch || offlineFallback();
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
    url.hostname.includes('unpkg.com') ||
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
        return response || offlineFallback();
      })()
    );
    return;
  }

  // 5. Demais requisições de API dinâmicas: Network First
  event.respondWith(
    fetch(event.request).catch(async () => {
      const cached = await caches.match(event.request);
      if (cached) return cached;
      const offlineCache = await caches.open(CACHE_NAME);
      const offlinePage = await offlineCache.match('/offline.html');
      if (offlinePage) return offlinePage;
      return new Response('Offline', { status: 503, headers: { 'Content-Type': 'text/plain' } });
    })
  );
});
