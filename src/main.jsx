// src/main.jsx — Task 10: legacy bridge (Bug 4) + shell Vite de fallback.
//
// O index.html da raiz é o entry do Vite (`npm run dev` / `npm run build`).
// Ele já carrega no <head> React 18 UMD, ReactDOM UMD, @babel/standalone e o
// Tailwind/styles do app legado (mesmos URLs + SRI de public/index.html).
//
// Estratégia do bridge (Bug 4: o texto/babel antigo era injetado SEM Babel
// carregado, então o navegador nunca buscava o script e a página ficava
// presa em "Carregando app legado"):
//   1. garante React/ReactDOM/Babel (já no <head>; injeta como fallback);
//   2. scripts clássicos legados (constants/utils/services) na ordem de
//      public/index.html — inclui plan-date.js;
//   3. /static/js/filters.bundle.js (context + hooks + components/filters e
//      window.NEW_FILTERS_ENABLED — Bugs 2/3/5);
//   4. ai-bootstrap como <script type=module> (o import() dinâmico passava
//      pelo pipeline do Vite e 500ava; capturado/limitado no tempo);
//   5. text/babel (componentes -> views -> app.jsx) transpilados UM A UM com
//      Babel.transform e injetados como <script> clássico, na ordem exata —
//      presets/plugins replicam os defaults do transformScriptTags do
//      babel-standalone ("react","env" + class-properties/object-rest-spread/
//      flow-strip-types). O preset "env" (ES5) converte const/let em var, o
//      que evita colisão léxica global entre app.jsx e SavedPlans.jsx.
//
// O bridge roda por padrão e com ?legacy=1; ?shell=1 mostra o shell Vite puro.
// O app legado assume o #root sozinho (app.jsx faz ReactDOM.createRoot), então
// o bridge NÃO monta React sobre o #root no modo legado.
import React, { Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import SecondBrain from './views/SecondBrain.jsx';
import RubricaView from './components/RubricaView.jsx';

const CDN_SCRIPTS = [
  {
    key: 'react',
    src: 'https://unpkg.com/react@18.3.1/umd/react.production.min.js',
    integrity: 'sha384-DGyLxAyjq0f9SPpVevD6IgztCFlnMF6oW/XQGmfe+IsZ8TqEiDrcHkMLKI6fiB/Z',
    ready: () => typeof window.React !== 'undefined' && !!window.React.createElement,
  },
  {
    key: 'react-dom',
    src: 'https://unpkg.com/react-dom@18.3.1/umd/react-dom.production.min.js',
    integrity: 'sha384-gTGxhz21lVGYNMcdJOyq01Edg0jhn/c22nsx0kyqP0TxaV5WVdsSH1fSDUf5YJj1',
    ready: () => typeof window.ReactDOM !== 'undefined' && typeof window.ReactDOM.createRoot === 'function',
  },
  {
    key: 'babel',
    src: 'https://unpkg.com/@babel/standalone@8.0.5/babel.min.js',
    integrity: 'sha384-+xZDKUO+ePZ8984cfRiafVLpvZhqLQnjHBEHqmbB1SI4wi2dnNt8Ob4aTmsjYr4J',
    ready: () => typeof window.Babel !== 'undefined' && typeof window.Babel.transform === 'function',
  },
];

// Ordem idêntica ao public/index.html (Constants -> Utils -> Services).
const CLASSIC_SCRIPTS = [
  '/static/js/constants/presets.js',
  '/static/js/constants/seed-data.js',
  '/static/js/constants/concepts.js',
  '/static/js/utils/formatters.js',
  '/static/js/utils/semantic-search.js',
  '/static/js/utils/plan-normalizer.js',
  '/static/js/utils/plan-date.js',
  '/static/js/utils/json-parser.js',
  '/static/js/utils/debounce.js',
  '/static/js/utils/url-validator.js',
  '/static/js/services/indexeddb.js',
  '/static/js/services/chrome-ai.js',
  '/static/js/services/api.js',
  '/static/js/services/exports.js',
  '/static/js/services/recursos-selector.js',
];

const FILTERS_BUNDLE = '/static/js/filters.bundle.js';
const AI_BOOTSTRAP = '/static/js/services/ai-bootstrap.js';
const AI_BOOTSTRAP_TIMEOUT_MS = 6000;

// Ordem idêntica ao public/index.html: componentes, depois views, app.jsx por
// último (ele monta #root e renderiza tudo).
const BABEL_FILES = [
  '/static/js/components/Icon.jsx',
  '/static/js/components/ModalBase.jsx',
  '/static/js/components/Dropdown.jsx',
  '/static/js/components/GraphContextMenu.jsx',
  '/static/js/components/PageHero.jsx',
  '/static/js/components/PlanOptionsModal.jsx',
  '/static/js/components/ViewLoader.jsx',
  '/static/js/components/EduPlanLogo.jsx',
  '/static/js/components/ThemeToggle.jsx',
  '/static/js/components/SkillDetailModal.jsx',
  '/static/js/components/BackupModal.jsx',
  '/static/js/components/AiSettingsModal.jsx',
  '/static/js/components/EditFieldModal.jsx',
  '/static/js/components/SharePlanModal.jsx',
  '/static/js/components/DeleteConfirmModal.jsx',
  '/static/js/components/Toast.jsx',
  '/static/js/components/LoginModal.jsx',
  '/static/js/components/Sidebar.jsx',
  '/static/js/components/MobileNav.jsx',
  '/static/js/views/Explorer.jsx',
  '/static/js/views/NovoPlano.jsx',
  '/static/js/views/EditPlan.jsx',
  '/static/js/views/LessonPlan.jsx',
  '/static/js/views/SavedPlans.jsx',
  '/static/js/views/PainelPiloto.jsx',
  '/static/app.jsx',
];

function loadClassicScript(src) {
  return new Promise((resolve, reject) => {
    if (document.querySelector(`script[data-bridge="${src}"]`)) return resolve();
    const s = document.createElement('script');
    s.src = src;
    s.dataset.bridge = src;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error(`Falha ao carregar: ${src}`));
    document.body.appendChild(s);
  });
}

function loadModuleScript(src, timeoutMs) {
  return new Promise((resolve) => {
    const s = document.createElement('script');
    s.type = 'module';
    s.src = src;
    let done = false;
    const finish = (ok, err) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      resolve({ ok, err });
    };
    const timer = setTimeout(() => finish(false, new Error(`timeout: ${src}`)), timeoutMs);
    s.onload = () => finish(true);
    s.onerror = () => finish(false, new Error(`Falha ao carregar: ${src}`));
    document.body.appendChild(s);
  });
}

async function ensureCdnScript(spec) {
  if (spec.ready()) return;
  await new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = spec.src;
    s.integrity = spec.integrity;
    s.crossOrigin = 'anonymous';
    s.onload = () => resolve();
    s.onerror = () => reject(new Error(`Falha ao carregar CDN: ${spec.src}`));
    document.head.appendChild(s);
  });
}

// Replica as opções do transformScriptTags do @babel/standalone para scripts
// type=text/babel sem data-presets/data-plugins (ver babel.min.js), com duas
// correções explícitas para o standalone 8.x:
// - runtime:'classic': o preset-react default do Babel 8 é 'automatic' e emitiria
//   `import ... from "react/jsx-runtime"` — sintaxe ilegal em <script> clássico;
// - modules:false + sourceType:'script': nenhum arquivo legado tem import/export,
//   e manter modules:false preserva a conversão const->var do preset-env (evita
//   colisão léxica global entre app.jsx e SavedPlans.jsx).
function transformBabel(code, filename) {
  const base = {
    filename,
    sourceMaps: false,
    sourceType: 'script',
    presets: [['react', { runtime: 'classic' }], ['env', { modules: false }]],
  };
  const plugins = [
    'transform-class-properties',
    'transform-object-rest-spread',
    'transform-flow-strip-types',
  ];
  try {
    return window.Babel.transform(code, { ...base, plugins }).code;
  } catch (e) {
    // Algumas builds do standalone não registram os plugins clássicos.
    return window.Babel.transform(code, base).code;
  }
}

function createStatusEl() {
  const el = document.createElement('div');
  el.id = 'legacy-bridge-status';
  el.setAttribute('role', 'status');
  el.style.cssText = 'padding:24px;font:14px/1.5 system-ui,sans-serif;color:#475569;';
  el.textContent = 'Carregando app legado…';
  document.body.appendChild(el);
  return el;
}

async function bootLegacyApp(onStatus) {
  for (const spec of CDN_SCRIPTS) {
    onStatus(`Carregando ${spec.key}…`);
    // eslint-disable-next-line no-await-in-loop
    await ensureCdnScript(spec);
  }

  for (const src of CLASSIC_SCRIPTS) {
    onStatus(`Carregando ${src.replace('/static/js/', '')}…`);
    // eslint-disable-next-line no-await-in-loop
    await loadClassicScript(src);
  }

  onStatus('Carregando filtros modernos…');
  await loadClassicScript(FILTERS_BUNDLE);

  // Não bloqueia o boot: o app funciona sem o provider de IA (recursos de IA
  // ficam degradados) — o módulo faz chamadas assíncronas internas.
  const ai = await loadModuleScript(AI_BOOTSTRAP, AI_BOOTSTRAP_TIMEOUT_MS);
  if (!ai.ok) console.warn('[bridge] ai-bootstrap indisponível:', ai.err);

  onStatus('Compilando scripts legados…');
  // Fetch em paralelo, execução sequencial: ordem determinística (app.jsx
  // precisa ser o último) e só 1 transform por vez.
  const sources = await Promise.all(
    BABEL_FILES.map(async (src) => {
      const res = await fetch(src, { cache: 'no-cache' });
      if (!res.ok) throw new Error(`HTTP ${res.status} ao buscar ${src}`);
      return { src, code: await res.text() };
    })
  );
  for (const { src, code } of sources) {
    onStatus(`Compilando ${src.split('/').pop()}…`);
    const compiled = transformBabel(code, src);
    const s = document.createElement('script');
    s.textContent = compiled;
    document.body.appendChild(s);
  }
}

// ViteShell — apenas para ?shell=1.
function ViteShell() {
  return (
    <div style={{ padding: 32, fontFamily: 'Inter, system-ui, sans-serif' }}>
      <h1 style={{ fontSize: 22, fontWeight: 800 }}>EduPlan AI — shell Vite (prep Fase 3)</h1>
      <p style={{ fontSize: 14, opacity: 0.8 }}>
        Prod atual intacto em <code>public/index.html</code>. Por padrão a raiz já monta o App
        legado via bridge; <code>?shell=1</code> mostra este shell.
      </p>
      <Suspense fallback={<p>Carregando…</p>}>
        <p style={{ fontSize: 13 }}>Nenhuma view migrada ainda — placeholder intencional.</p>
      </Suspense>
    </div>
  );
}

const SecondBrainLazy = React.lazy(() => import('./views/SecondBrain.jsx'));
const RubricaViewLazy = React.lazy(() => import('./components/RubricaView.jsx'));

const lazyViews = {
  second_brain: () => <SecondBrainLazy fallback={<window.ViewLoader label="Carregando…" />} />,
  rubrica: () => <RubricaViewLazy fallback={<window.ViewLoader label="Carregando…" />} />,
};

const params = new URLSearchParams(window.location.search);
const shellMode = params.has('shell');

if (shellMode) {
  const el = document.getElementById('root');
  if (el && !el.dataset.viteMounted) {
    el.dataset.viteMounted = '1';
    createRoot(el).render(<ViteShell />);
  }
} else if (!document.documentElement.dataset.legacyBridgeBooted) {
  // Modo legado (padrão e ?legacy=1): o bridge só orquestra carregamento —
  // quem monta o #root é o app.jsx legado (ReactDOM.createRoot).
  document.documentElement.dataset.legacyBridgeBooted = '1';
  const statusEl = createStatusEl();
  bootLegacyApp((msg) => {
    statusEl.textContent = msg;
  })
    .then(() => {
      statusEl.remove();
    })
    .catch((err) => {
      console.error('[bridge] falha no boot legado:', err);
      statusEl.textContent = `Falha no bridge legado: ${err.message}`;
      statusEl.style.color = '#b91c1c';
    });
}

export const __VITE_PREP__ = true;
export default ViteShell;
