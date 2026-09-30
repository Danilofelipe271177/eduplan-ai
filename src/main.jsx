// src/main.jsx — Entry Vite (Fase 3 prep). NÃO altera o prod atual.
// Prod atual = public/index.html (React 18 UMD + Babel standalone + text/babel).
// Este arquivo é usado SOMENTE por `index.html` raiz via `/src/main.jsx`
// (`npm run dev` / `npm run build`). Ele monta #root e faz lazy-bridge para o
// App legado, permitindo migração incremental sem reescrever o app.
//
// Estratégia do bridge:
// - Por padrão monta um shell Vite mínimo (placeholder) para validar o pipeline.
// - Se `?legacy=1` estiver na URL, injeta os scripts legados (constants/utils/
//   services + text/babel) na ordem de public/index.html e deixa o App global
//   assumir. Isso permite testar Vite + legado lado a lado.
// - Na migração real, cada view vira ESM em src/views/*.jsx e entra via
//   React.lazy() (exemplo comentado para SecondBrain/RubricaView abaixo).
import React, { Suspense, lazy, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';

// Migração real (descomentar conforme cada view virar ESM em src/):
// const SecondBrain = lazy(() => import('./views/SecondBrain.jsx'));
// const RubricaView = lazy(() => import('./components/RubricaView.jsx'));

const LEGACY_SCRIPTS = [
  // Constants
  '/static/js/constants/presets.js',
  '/static/js/constants/seed-data.js',
  '/static/js/constants/concepts.js',
  // Utils
  '/static/js/utils/formatters.js',
  '/static/js/utils/semantic-search.js',
  '/static/js/utils/plan-normalizer.js',
  '/static/js/utils/json-parser.js',
  '/static/js/utils/debounce.js',
  '/static/js/utils/url-validator.js',
  // Services
  '/static/js/services/indexeddb.js',
  '/static/js/services/chrome-ai.js',
  '/static/js/services/api.js',
  '/static/js/services/exports.js',
  '/static/js/services/recursos-selector.js',
];

function loadScript(src, type = 'text/javascript') {
  return new Promise((resolve, reject) => {
    if (document.querySelector(`script[data-legacy="${src}"]`)) return resolve();
    const s = document.createElement('script');
    s.src = src;
    s.type = type;
    s.dataset.legacy = src;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error(`Falha ao carregar legado: ${src}`));
    document.body.appendChild(s);
  });
}

function LegacyBridge() {
  const [status, setStatus] = useState('Carregando app legado…');
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        for (const src of LEGACY_SCRIPTS) {
          // eslint-disable-next-line no-await-in-loop
          await loadScript(src);
        }
        try {
          const aiBootstrapSrc = '/static/js/services/ai-bootstrap.js';
          await import(aiBootstrapSrc);
        } catch (aiBootstrapErr) {
          console.warn('ai-bootstrap indisponível:', aiBootstrapErr);
        }
        // O App legado é text/babel (public/static/app.jsx). Babel standalone
        // não processa lazy-import ESM; por isso o bridge carrega o bundle
        // legado via script tag clássica, na mesma ordem de public/index.html.
        await loadScript('/static/app.jsx', 'text/babel');
        if (!cancelled) setStatus('App legado assumiu o #root.');
      } catch (e) {
        if (!cancelled) setStatus(`Falha no bridge legado: ${e.message}`);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);
  return <p style={{ padding: 24, fontSize: 14 }}>{status}</p>;
}

function ViteShell() {
  const useLegacy = new URLSearchParams(window.location.search).has('legacy');
  if (useLegacy) return <LegacyBridge />;
  return (
    <div style={{ padding: 32, fontFamily: 'Inter, system-ui, sans-serif' }}>
      <h1 style={{ fontSize: 22, fontWeight: 800 }}>EduPlan AI — shell Vite (prep Fase 3)</h1>
      <p style={{ fontSize: 14, opacity: 0.8 }}>
        Prod atual intacto em <code>public/index.html</code>. Este shell valida o pipeline Vite.
        Acrescente <code>?legacy=1</code> na URL para montar o App legado via bridge, ou migre
        cada view para <code>src/views/*.jsx</code> com <code>React.lazy()</code>.
      </p>
      <Suspense fallback={<p>Carregando…</p>}>
        {/* <SecondBrain /> / <RubricaView /> entram aqui após virarem ESM */}
        <p style={{ fontSize: 13 }}>Nenhuma view migrada ainda — placeholder intencional.</p>
      </Suspense>
    </div>
  );
}

// Evita duplo-mount em StrictMode/dev + preserva #root do index.html raiz.
const el = document.getElementById('root');
if (el && !el.dataset.viteMounted) {
  el.dataset.viteMounted = '1';
  createRoot(el).render(<ViteShell />);
}

// Export nomeado para o exemplo de React.lazy na doc (tree-shakable, sem efeito).
export const __VITE_PREP__ = true;
export default ViteShell;
