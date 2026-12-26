(function () {
  function carregarVLibras() {
    if (window.__docenteiaVLibras) return;
    window.__docenteiaVLibras = true;
    var s = document.createElement('script');
    s.src = 'https://vlibras.gov.br/app/vlibras-plugin.js';
    s.async = true;
    s.onload = function () {
      try {
        if (window.VLibras && window.VLibras.Widget) {
          new window.VLibras.Widget({ rootPath: 'https://vlibras.gov.br/app', position: 'R' });
        }
      } catch (e) { /* VLibras fora do ar não derruba o app */ }
    };
    document.body.appendChild(s);
  }
  if (document.readyState === 'complete') {
    if (window.requestIdleCallback) requestIdleCallback(carregarVLibras, { timeout: 4000 });
    else setTimeout(carregarVLibras, 1500);
  } else {
    window.addEventListener('load', function () {
      if (window.requestIdleCallback) requestIdleCallback(carregarVLibras, { timeout: 4000 });
      else setTimeout(carregarVLibras, 1500);
    });
  }
})();
