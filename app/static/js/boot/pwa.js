if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js')
      .then((reg) => {
        console.log('[DocenteIA PWA] Service Worker registrado com sucesso:', reg.scope);
        // EDU-14: avisa quando uma versao nova esta pronta.
        reg.addEventListener('updatefound', () => {
          const worker = reg.installing;
          if (!worker) return;
          worker.addEventListener('statechange', () => {
            if (worker.state === 'installed' && navigator.serviceWorker.controller) {
              const bar = document.createElement('div');
              bar.setAttribute('role', 'status');
              bar.style.cssText = 'position:fixed;left:16px;right:16px;bottom:16px;z-index:9999;background:#0866ff;color:#fff;padding:12px 16px;border-radius:12px;display:flex;gap:12px;align-items:center;justify-content:space-between;font-family:inherit';
              bar.innerHTML = '<span>Nova versao disponivel.</span>';
              const btn = document.createElement('button');
              btn.textContent = 'Atualizar';
              btn.style.cssText = 'background:#fff;color:#0866ff;border:0;border-radius:8px;padding:6px 14px;font-weight:700;cursor:pointer';
              btn.onclick = () => window.location.reload();
              bar.appendChild(btn);
              document.body.appendChild(bar);
            }
          });
        });
      })
      .catch((err) => {
        console.warn('[DocenteIA PWA] Falha ao registrar Service Worker:', err);
      });
  });
}

// Interceptação global do prompt nativo de instalação PWA
window.deferredPWAInstallPrompt = null;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  window.deferredPWAInstallPrompt = e;
  window.dispatchEvent(new Event('pwa-installable'));
  console.log('[DocenteIA PWA] Aplicativo pronto para instalação!');
});

window.addEventListener('appinstalled', () => {
  window.deferredPWAInstallPrompt = null;
  console.log('[DocenteIA PWA] Aplicativo instalado com sucesso!');
});
