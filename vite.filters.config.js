// vite.filters.config.js — Task 10 (Bug 5): build do bundle de filtros.
//
// Gera public/static/js/filters.bundle.js (e copia para
// app/static/js/filters.bundle.js) em formato IIFE clássica, para os entries
// text/babel (public/index.html, app/static/index.html) e para o legacy bridge
// (src/main.jsx) carregarem via <script src> comum.
//
// Decisões:
// - `esbuild.jsx: 'transform'` (classic) -> JSX vira React.createElement com o
//   React global (UMD 18.3.1). NÃO usar @vitejs/plugin-react: o babel.config.js
//   da raiz (preset-env com modules:auto) transformaria ESM->CJS e quebraria o
//   rollup, e o runtime automático embutiria react/jsx-runtime (2º React).
// - react/react-dom externos -> globals UMD; react-virtual usa flushSync de
//   react-dom, então precisa do mesmo external.
// - publicDir: false + emptyOutDir: false -> o build NÃO pode apagar o conteúdo
//   de public/ (árvore legada inteira vive lá).
import { defineConfig } from 'vite';
import fs from 'node:fs';
import path from 'node:path';

function copyToAppStatic() {
  return {
    name: 'copy-filters-bundle-to-app-static',
    closeBundle() {
      const src = path.resolve(process.cwd(), 'public/static/js/filters.bundle.js');
      const destDir = path.resolve(process.cwd(), 'app/static/js');
      if (!fs.existsSync(src)) return;
      fs.mkdirSync(destDir, { recursive: true });
      fs.copyFileSync(src, path.join(destDir, 'filters.bundle.js'));
    },
  };
}

export default defineConfig({
  publicDir: false,
  plugins: [copyToAppStatic()],
  // O @tanstack/react-virtual (usado por VirtualizedPlanList) referencia
  // process.env.NODE_ENV. Em lib mode o Vite NÃO faz esse replace e o browser
  // não tem `process` -> ReferenceError: process is not defined (crash no boot).
  define: {
    'process.env.NODE_ENV': JSON.stringify('production'),
  },
  esbuild: {
    jsx: 'transform',
    jsxFactory: 'React.createElement',
    jsxFragment: 'React.Fragment',
  },
  build: {
    outDir: 'public/static/js',
    emptyOutDir: false,
    sourcemap: false,
    lib: {
      entry: path.resolve(process.cwd(), 'src/filters-entry.js'),
      formats: ['iife'],
      name: 'EduPlanFilters',
      fileName: () => 'filters.bundle.js',
    },
    rollupOptions: {
      external: ['react', 'react-dom', 'react-dom/client', 'react/jsx-runtime'],
      output: {
        globals: {
          react: 'React',
          'react-dom': 'ReactDOM',
          'react-dom/client': 'ReactDOM',
          'react/jsx-runtime': 'React',
        },
        // SavedFilterPresets usa React.lazy(() => import('./PresetModal'));
        // IIFE não aceita chunks separados.
        inlineDynamicImports: true,
      },
    },
  },
});
