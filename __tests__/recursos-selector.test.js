// Seleção de recursos digitais: limite padrão, mix garantido, determinismo do
// desempate estável e faixa da série. Roda contra o catálogo real (exceto a
// faixa, que usa catálogo sintético mínimo, pois faixaDaSerie é interno).
const fs = require('fs');
const path = require('path');

const ler = (rel) => fs.readFileSync(path.join(__dirname, '..', rel), 'utf8');

eval(ler('app/static/js/services/recursos-selector.js'));

const CATALOGO = JSON.parse(ler('app/static/recursos_catalog.json'));
const ITENS = Array.isArray(CATALOGO) ? CATALOGO : CATALOGO.recursos;

const norm = (valor) => {
  if (valor === null || valor === undefined) return '';
  return String(valor)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[ºª°]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
};

const GRUPOS_MIX = [['video'], ['app', 'ferramenta'], ['dica']];
const PLANO = { disciplina: 'Matemática', serie: '5º ano', tema: 'Frações' };
const seletor = () => window.RecursosSelector;

const tiposDe = (itens) => itens.map((item) => norm(item.tipo));

const temCandidatoPositivo = (plano, grupo) => ITENS.some(
  (item) => grupo.indexOf(norm(item.tipo)) !== -1
    && norm(item.disciplina) === norm(plano.disciplina)
);

beforeEach(() => {
  window.__RECURSOS_CATALOG = ITENS.slice();
});

describe('recursos-selector (seleção, mix e faixa)', () => {
  describe('selectRecursos com o catálogo real', () => {
    test('sem limite explícito devolve até 8 itens e nunca repete id', () => {
      const res = seletor().selectRecursos(PLANO);
      const ids = res.map((item) => item.id);

      expect(res.length).toBeGreaterThan(0);
      expect(res.length).toBeLessThanOrEqual(8);
      expect(new Set(ids).size).toBe(ids.length);
    });

    test('com limite 3 devolve 3 itens e nunca repete id', () => {
      const res = seletor().selectRecursos(PLANO, 3);
      const ids = res.map((item) => item.id);

      expect(res).toHaveLength(3);
      expect(new Set(ids).size).toBe(ids.length);
    });

    [3, 5, 8].forEach((limite) => {
      test(`com limite ${limite} mantém o mix: video, app/ferramenta e dica`, () => {
        const res = seletor().selectRecursos(PLANO, limite);
        expect(res).toHaveLength(limite);
        const tipos = tiposDe(res);

        GRUPOS_MIX.forEach((grupo) => {
          expect(temCandidatoPositivo(PLANO, grupo)).toBe(true);
          expect(tipos.some((tipo) => grupo.indexOf(tipo) !== -1)).toBe(true);
        });
      });
    });

    const outroPlano = { disciplina: 'Geografia', serie: '3º ano', tema: 'Clima e tempo' };
    [3, 5, 8].forEach((limite) => {
      test(`plano de Geografia com limite ${limite} também mantém o mix completo`, () => {
        const res = seletor().selectRecursos(outroPlano, limite);
        expect(res).toHaveLength(limite);
        const tipos = tiposDe(res);

        GRUPOS_MIX.forEach((grupo) => {
          expect(temCandidatoPositivo(outroPlano, grupo)).toBe(true);
          expect(tipos.some((tipo) => grupo.indexOf(tipo) !== -1)).toBe(true);
        });
      });
    });

    [
      ['sem limite explícito', null],
      ['limite 3', 3],
      ['limite 5', 5],
      ['limite 8', 8],
    ].forEach(([rotulo, limite]) => {
      test(`com ${rotulo}: duas chamadas idênticas devolvem os mesmos ids na mesma ordem`, () => {
        const chamar = () => (limite === null
          ? seletor().selectRecursos(PLANO)
          : seletor().selectRecursos(PLANO, limite));
        const primeira = chamar().map((item) => item.id);
        const segunda = chamar().map((item) => item.id);

        expect(primeira.length).toBeGreaterThan(0);
        expect(segunda).toEqual(primeira);
      });
    });
  });

  describe('faixa da série (observada pela ordenação)', () => {
    const FAIXAS = ['educacao_infantil', 'anos_iniciais', 'anos_finais', 'ensino_medio'];
    const SINTETICO = FAIXAS.map((faixa, indice) => ({
      id: `faixa-${faixa}`,
      tipo: 'video',
      titulo: `Item ${faixa}`,
      url: 'https://example.com/recurso',
      disciplina: '',
      serie_faixa: [faixa],
      habilidades: [],
      tags: [],
      descricao: '',
      ordem: indice,
    }));

    // Itens idênticos exceto pela faixa: só o mapeamento da série decide a ordem.
    const faixaDePrimeiro = (serie) => {
      window.__RECURSOS_CATALOG = SINTETICO.slice();
      const res = seletor().selectRecursos({ serie }, 1);
      return res.length > 0 ? res[0].serie_faixa[0] : null;
    };

    test("'Educação Infantil' e 'infantil' apontam para educacao_infantil", () => {
      expect(faixaDePrimeiro('Educação Infantil')).toBe('educacao_infantil');
      expect(faixaDePrimeiro('infantil')).toBe('educacao_infantil');
    });

    test("'1º ano' aponta para anos_iniciais", () => {
      expect(faixaDePrimeiro('1º ano')).toBe('anos_iniciais');
    });

    test("'7º' aponta para anos_finais", () => {
      expect(faixaDePrimeiro('7º')).toBe('anos_finais');
    });

    test("'Ensino Médio' aponta para ensino_medio", () => {
      expect(faixaDePrimeiro('Ensino Médio')).toBe('ensino_medio');
    });
  });

  describe('coerência do catálogo real', () => {
    test('existem itens de cada tipo: video, app, ferramenta e dica', () => {
      const tipos = tiposDe(ITENS);

      ['video', 'app', 'ferramenta', 'dica'].forEach((tipo) => {
        expect(tipos.filter((t) => t === tipo).length).toBeGreaterThan(0);
      });
    });
  });
});
