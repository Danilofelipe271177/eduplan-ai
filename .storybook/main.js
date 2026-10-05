import fs from 'node:fs';

// Lê o bloco <script id="tailwind-config"> do index.html raiz (fonte única
// do config do Tailwind Play CDN usado pelo app) e o expõe como módulo virtual
// — evita manter uma cópia do config apenas para o Storybook.
const TAILWIND_CONFIG_RE = /<script id="tailwind-config">([\s\S]*?)<\/script>/;

function tailwindBrowserConfigPlugin() {
  const virtualId = 'virtual:tailwind-browser-config';
  const resolvedId = '\0' + virtualId;
  return {
    name: 'storybook-tailwind-browser-config',
    resolveId(id) {
      if (id === virtualId) return resolvedId;
      return null;
    },
    load(id) {
      if (id !== resolvedId) return null;
      const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
      const match = html.match(TAILWIND_CONFIG_RE);
      const config = match ? match[1].trim() : '';
      // O CDN é carregado por preview-head.html (classic script no <head>,
      // executa antes dos modules defer do preview). Guarda se o CDN falhar.
      return `if (typeof tailwind !== 'undefined') {\n${config}\n}`;
    },
  };
}

/** @type {import('@storybook/react-vite').StorybookConfig} */
const config = {
  // Stories vivem junto dos componentes (padrão existente:
  // app/static/js/components/filters/UnifiedSearchBar.stories.jsx).
  stories: ['../app/static/js/**/*.stories.@(js|jsx)'],
  addons: [],
  // Docs autogenerados via tags: ['autodocs'] no meta de cada story.
  docs: { autodocs: 'tag' },
  framework: {
    name: '@storybook/react-vite',
    options: {},
  },
  async viteFinal(viteConfig) {
    // O root vite.config.js define publicDir: 'public' (10,5 MB do app
    // legado) — não deve ser copiado para storybook-static/.
    viteConfig.publicDir = false;
    viteConfig.plugins = [...(viteConfig.plugins || []), tailwindBrowserConfigPlugin()];
    return viteConfig;
  },
};

export default config;
