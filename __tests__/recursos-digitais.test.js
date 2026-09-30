// Integração "Recursos Digitais": normalizePlanData preserva o campo e os
// helpers de plan-normalizer.js / exports.js coexistem sem clobbering.
const fs = require('fs');
const path = require('path');

const ler = (rel) => fs.readFileSync(path.join(__dirname, '..', rel), 'utf8');

eval(ler('app/static/js/utils/plan-normalizer.js'));
eval(ler('app/static/js/services/recursos-selector.js'));

const CATALOGO = JSON.parse(ler('app/static/recursos_catalog.json'));
const ITENS = Array.isArray(CATALOGO) ? CATALOGO : CATALOGO.recursos;
const CACHE = ITENS.slice(0, 3);

const carregarExports = () => {
  if (typeof window.exportPlanToDocx !== 'function') {
    eval(ler('app/static/js/services/exports.js'));
  }
};

beforeEach(() => {
  window.__RECURSOS_CATALOG = CACHE.slice();
});

describe('recursos digitais no cliente', () => {
  describe('normalizePlanData', () => {
    test('preserva objeto já resolvido', () => {
      const plan = { title: 'Aula', recursos_digitais: [CACHE[0]] };
      const norm = window.normalizePlanData(plan, []);

      expect(Array.isArray(norm.recursos_digitais)).toBe(true);
      expect(norm.recursos_digitais).toHaveLength(1);
      const item = norm.recursos_digitais[0];
      expect(item.id).toBe(CACHE[0].id);
      expect(item.titulo).toBeTruthy();
      expect(item.tipo).toBeTruthy();
      expect(item.url === '' || item.url.startsWith('https://')).toBe(true);
    });

    test('resolve apenas recursos_digitais_ids com catálogo em cache', () => {
      const plan = {
        title: 'Aula',
        recursos_digitais_ids: [CACHE[1].id, 'id-que-nao-existe'],
      };
      const norm = window.normalizePlanData(plan, []);

      expect(Array.isArray(norm.recursos_digitais)).toBe(true);
      expect(norm.recursos_digitais.map((r) => r.id)).toEqual([CACHE[1].id]);
    });

    test('plano antigo sem o campo vira [] e não undefined', () => {
      const norm = window.normalizePlanData({ title: 'Plano legado' }, []);

      expect(norm.recursos_digitais).toBeDefined();
      expect(Array.isArray(norm.recursos_digitais)).toBe(true);
      expect(norm.recursos_digitais).toEqual([]);
    });
  });

  describe('coexistência plan-normalizer.js x exports.js', () => {
    test('exports.js usa o helper do normalizer sem sobrescrevê-lo', () => {
      const helperDoNormalizer = window.recursosDigitaisDoPlano;
      expect(typeof helperDoNormalizer).toBe('function');

      eval(ler('app/static/js/services/exports.js'));

      expect(window.recursosDigitaisDoPlano).toBe(helperDoNormalizer);
      expect(typeof window.recursosDigitaisDoExport).toBe('function');

      const exportado = window.recursosDigitaisDoExport({
        recursos_digitais_ids: [CACHE[2].id],
      });
      expect(exportado.map((r) => r.id)).toEqual([CACHE[2].id]);

      const semRecursos = window.recursosDigitaisDoExport({ title: 'legado' });
      expect(semRecursos).toEqual([]);
    });

    test('ordem invertida dos scripts também funciona', () => {
      eval(ler('app/static/js/services/exports.js'));
      eval(ler('app/static/js/utils/plan-normalizer.js'));

      expect(typeof window.recursosDigitaisDoPlano).toBe('function');
      expect(typeof window.recursosDigitaisDoExport).toBe('function');

      const norm = window.normalizePlanData({ title: 'Aula' }, []);
      expect(norm.recursos_digitais).toEqual([]);
    });
  });

  describe('numeração das seções no export Word (.doc fallback)', () => {
    const numerosDasSecoes = (html) => {
      const numeros = [];
      const re = /<h2>(\d+)\./g;
      let trecho = re.exec(html);
      while (trecho) {
        numeros.push(parseInt(trecho[1], 10));
        trecho = re.exec(html);
      }
      return numeros;
    };

    async function gerarDoc(plano) {
      carregarExports();
      let htmlCapturado = '';
      const BlobOriginal = global.Blob;
      global.Blob = class BlobFake {
        constructor(parts) { this.parts = parts; }
      };
      window.URL.createObjectURL = (blob) => {
        htmlCapturado = (blob && blob.parts ? blob.parts : []).join('');
        return 'blob:fake';
      };
      window.URL.revokeObjectURL = () => {};
      global.fetch = jest.fn().mockRejectedValue(new Error('backend offline'));
      try {
        await window.exportPlanToDocx(plano);
      } finally {
        global.Blob = BlobOriginal;
      }
      return htmlCapturado;
    }

    test('com recursos: 4 = Recursos Digitais e 5 = Preparação Prévia', async () => {
      const html = await gerarDoc({ title: 'Aula', tema: 'Frações', recursos_digitais: [CACHE[0]] });

      expect(html).toContain('4. Recursos Digitais');
      expect(numerosDasSecoes(html)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    });

    test('sem recursos: numeração contínua (sem salto do 3 para o 5)', async () => {
      const html = await gerarDoc({ title: 'Plano legado', tema: 'Frações' });

      expect(html).not.toContain('4. Recursos Digitais');
      expect(numerosDasSecoes(html)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    });
  });
});
