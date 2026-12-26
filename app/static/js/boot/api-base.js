// GitHub Pages serve só o frontend: /api vai para o backend (Vercel por enquanto; Fly suspenso).
if (location.hostname.endsWith('.github.io')) {
  var __apiBase = 'https://bncc-computacao-mu.vercel.app';
  var __fetch = window.fetch.bind(window);
  window.fetch = function (input, init) {
    if (typeof input === 'string' && input.startsWith('/api/')) {
      input = __apiBase + input;
    }
    return __fetch(input, init);
  };
}
