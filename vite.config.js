// vite.config.js — Fase 3 prep (NÃO quebra prod atual).
// Prod atual continua servindo `public/index.html` via vercel.json (@vercel/static).
// Este config é apenas para `npm run dev` / `npm run build` locais e migração futura.
// Uso: npx vite / npx vite build (após `npm install` — devDeps declaradas, não instaladas aqui).
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // `index.html` da raiz é o entry do Vite. `public/` continua sendo o publicDir padrão.
  publicDir: 'public',
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    sourcemap: false,
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        // Code-split inicial: só vendor. Chunks por view (SecondBrain ~141KB,
        // RubricaView ~53KB) entram na migração real via React.lazy() — ver
        // docs/FRONTEND_MIGRATION.md. Não referenciar src/views aqui ainda
        // (arquivos ainda não migrados; referência quebraria o build).
        manualChunks: {
          vendor: ['react', 'react-dom'],
        },
      },
    },
  },
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      // API Python local (uvicorn api/index.py) — ajuste conforme backend dev.
      '/api': 'http://localhost:8000',
    },
  },
});
