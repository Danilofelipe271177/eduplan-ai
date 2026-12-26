// Verificação de links no cliente: três estados, exclusão e substituição.
const fs = require('fs');
const path = require('path');

const ler = (rel) => fs.readFileSync(path.join(__dirname, '..', rel), 'utf8');
eval(ler('app/static/js/services/recursos-selector.js'));

const recurso = (id, extra = {}) => ({
  id, tipo: 'video', titulo: `Recurso ${id}`, url: `https://example.org/${id}`,
  fonte: 'Fonte', disciplina: 'Geografia', serie_faixa: ['anos_finais'],
  habilidades: ['EF07GE01'], tags: ['mapas'], ...extra
});

beforeEach(() => {
  window.__RECURSOS_CATALOG = [
    recurso('ok-1'), recurso('morto-1'), recurso('vivo-1'), recurso('novo-1'),
    recurso('dica-1', { tipo: 'dica', url: '' })
  ];
  window.__RECURSOS_LINK_STATUS = {
    'ok-1': { status: 'ok', verificado_em: '2026-12-26', ultima_tentativa: '2026-12-26' },
    'morto-1': { status: 'quebrado', ultima_tentativa: '2026-12-26' },
    'vivo-1': { status: 'inconclusivo', ultima_tentativa: '2026-12-26' }
  };
});

describe('status do link (cliente)', () => {
  test('três estados sem data inventada', () => {
    const sel = window.RecursosSelector;
    const porId = Object.fromEntries(window.__RECURSOS_CATALOG.map((r) => [r.id, r]));
    expect(sel.statusLinkInfo(porId['ok-1'])).toEqual(
      { texto: '✓ link conferido em 26/12/2026', tom: 'verde', substituido: false });
    expect(sel.statusLinkInfo(porId['novo-1']).texto).toBe('link ainda não conferido');
    expect(sel.statusLinkInfo(porId['vivo-1']).texto).toBe('link ainda não conferido');
    expect(sel.statusLinkInfo(porId['dica-1'])).toBeNull();
  });

  test('quebrado fora da seleção, inconclusivo fica', () => {
    const ids = window.RecursosSelector.selectRecursos(
      { disciplina: 'Geografia', serie: '7º ano', tema: 'mapas' }, 10).map((r) => r.id);
    expect(ids).not.toContain('morto-1');
    expect(ids).toContain('vivo-1');
  });

  test('plano salvo substitui quebrado por equivalente com aviso', () => {
    const resolvidos = window.RecursosSelector.resolveRecursosIds(['morto-1']);
    expect(resolvidos).toHaveLength(1);
    expect(resolvidos[0].id).not.toBe('morto-1');
    expect(resolvidos[0].link_substitui_id).toBe('morto-1');
    const info = window.RecursosSelector.statusLinkInfo(resolvidos[0]);
    expect(info.texto).toBe('link substituído em 26/12/2026');
    expect(info.tom).toBe('ambar');
  });
});
