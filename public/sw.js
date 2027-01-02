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
const CACHE_NAME = 'docenteia-pwa-lgpd20270102';
const BNCC_DATA_CACHE = 'eduplan-bncc-data-v3';

// Assets fundamentais para funcionamento offline do App Shell
const STATIC_ASSETS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./offline.html",
  "./static/app.js",
  "./static/atualidades/boletim-2026-12-30.json",
  "./static/atualidades/boletim-2026-12-31.json",
  "./static/atualidades/boletim-2027-01-01.json",
  "./static/atualidades/boletim-2027-01-02.json",
  "./static/atualidades/indice.json",
  "./static/css/design-tokens.css",
  "./static/css/pdf-design.css",
  "./static/css/tailwind.css",
  "./static/grafo-derivado.json",
  "./static/js/boot/api-base.js",
  "./static/js/boot/pwa.js",
  "./static/js/boot/vlibras.js",
  "./static/js/components/AiSettingsModal.js",
  "./static/js/components/BackupModal.js",
  "./static/js/components/CentralNotificacoes.js",
  "./static/js/components/CompartilharPlanoModal.js",
  "./static/js/components/ComputacaoConnectorModal.js",
  "./static/js/components/DeleteConfirmModal.js",
  "./static/js/components/DocsExportModal.js",
  "./static/js/components/Dropdown.js",
  "./static/js/components/EditFieldModal.js",
  "./static/js/components/EduPlanLogo.js",
  "./static/js/components/Graph3D.js",
  "./static/js/components/GraphContextMenu.js",
  "./static/js/components/GraphFilterPills.js",
  "./static/js/components/GraphInspector.js",
  "./static/js/components/GraphPhysicsModal.js",
  "./static/js/components/GraphReportModal.js",
  "./static/js/components/Icon.js",
  "./static/js/components/LoginModal.js",
  "./static/js/components/ManualModal.js",
  "./static/js/components/MobileNav.js",
  "./static/js/components/ModalBase.js",
  "./static/js/components/ModalPlanejarAula.js",
  "./static/js/components/PageHero.js",
  "./static/js/components/PerfilModal.js",
  "./static/js/components/PlanOptionsModal.js",
  "./static/js/components/PrivacidadeModal.js",
  "./static/js/components/SharePlanModal.js",
  "./static/js/components/Sidebar.js",
  "./static/js/components/SkillCatalogModal.js",
  "./static/js/components/SkillDetailModal.js",
  "./static/js/components/SupportMaterialModal.js",
  "./static/js/components/ThemeToggle.js",
  "./static/js/components/Toast.js",
  "./static/js/components/ViewLoader.js",
  "./static/js/components/WelcomeScreen.js",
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
  "./static/js/components/plan/PlanActions.js",
  "./static/js/components/plan/PlanCard.js",
  "./static/js/components/plan/PlanField.js",
  "./static/js/components/plan/PlanPageHeader.js",
  "./static/js/components/plan/PlanState.js",
  "./static/js/config/featureFlags.js",
  "./static/js/constants/concepts.js",
  "./static/js/constants/presets.js",
  "./static/js/constants/seed-data.js",
  "./static/js/constants/support-categories.js",
  "./static/js/context/FilterContext.js",
  "./static/js/filters.bundle.js",
  "./static/js/hooks/useFilterPresets.js",
  "./static/js/hooks/useFilters.js",
  "./static/js/hooks/useMediaQuery.js",
  "./static/js/hooks/useRecentSearches.js",
  "./static/js/hooks/useSynapseParticles.js",
  "./static/js/hooks/useURLSync.js",
  "./static/js/schemas/pedagogical-schemas.js",
  "./static/js/services/ai-bootstrap.js",
  "./static/js/services/ai-factory.js",
  "./static/js/services/ai-provider.js",
  "./static/js/services/api.js",
  "./static/js/services/armazenamento.js",
  "./static/js/services/banco.js",
  "./static/js/services/chrome-ai-provider.js",
  "./static/js/services/chrome-ai.js",
  "./static/js/services/cloud-ai.js",
  "./static/js/services/conta.js",
  "./static/js/services/exports.js",
  "./static/js/services/google-docs.js",
  "./static/js/services/impressao-paginada.js",
  "./static/js/services/indexeddb.js",
  "./static/js/services/local-ai.js",
  "./static/js/services/recursos-selector.js",
  "./static/js/services/upload-api.js",
  "./static/js/utils/app-helpers.js",
  "./static/js/utils/central-notificacoes.js",
  "./static/js/utils/coverage.js",
  "./static/js/utils/debounce.js",
  "./static/js/utils/deleted-ids.js",
  "./static/js/utils/eixo-theme.js",
  "./static/js/utils/exportar-dados.js",
  "./static/js/utils/formatters.js",
  "./static/js/utils/grafo-derivado.js",
  "./static/js/utils/graph-3d.js",
  "./static/js/utils/graph-display.js",
  "./static/js/utils/graph-physics.js",
  "./static/js/utils/icon-bridge.js",
  "./static/js/utils/icon-name-map.js",
  "./static/js/utils/json-parser.js",
  "./static/js/utils/lazy-loader.js",
  "./static/js/utils/matriz-edm.js",
  "./static/js/utils/orama-search.js",
  "./static/js/utils/plan-date.js",
  "./static/js/utils/plan-normalizer.js",
  "./static/js/utils/semantic-search.js",
  "./static/js/utils/skill-origin.js",
  "./static/js/utils/suggestSkills.js",
  "./static/js/utils/temas-atualidades.js",
  "./static/js/utils/url-validator.js",
  "./static/js/vendor/dexie.min.js",
  "./static/js/vendor/orama.bundle.js",
  "./static/js/vendor/paged.min.js",
  "./static/js/views/EditPlan.js",
  "./static/js/views/Explorer.js",
  "./static/js/views/LessonPlan.js",
  "./static/js/views/NovoPlano.js",
  "./static/js/views/PainelPiloto.js",
  "./static/js/views/SavedPlans.js",
  "./static/js/views/SecondBrain.js",
  "./static/js/views/TemasAtualidades.js",
  "./static/manifest.json",
  "./static/recursos_catalog.json",
  "./static/recursos_link_status.json",
  "./static/styles.css",
  "./static/vendor/react-dom.production.min.js",
  "./static/vendor/react.production.min.js"
];

// CDN resources the app depends on at runtime (versões pinadas = mesmas do SRI no index.html)
// 2 CSS do Phosphor + 2 woff2 das fontes Phosphor
const CDN_ASSETS = [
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