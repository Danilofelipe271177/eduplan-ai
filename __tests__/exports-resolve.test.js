// Resolucao componente/serie + auditoria + escape XSS — app/static/js/services/exports.js
const fs = require('fs');
const path = require('path');

const ler = (rel) => fs.readFileSync(path.join(__dirname, '..', rel), 'utf8');
eval(ler('app/static/js/services/exports.js'));

describe('exports.js — resolucao e escape', () => {
  describe('escapeExportHtml (XSS)', () => {
    test('escapa <script> completo', () => {
      const out = window.escapeExportHtml('<script>alert(1)</script>');
      expect(out).not.toContain('<script>');
      expect(out).toContain('&lt;script&gt;');
    });

    test('escapa &, <, >, aspas duplas', () => {
      expect(window.escapeExportHtml('a&b')).toBe('a&amp;b');
      expect(window.escapeExportHtml('a>b<c')).toBe('a&gt;b&lt;c');
      expect(window.escapeExportHtml('diz "oi"')).toBe('diz &quot;oi&quot;');
    });

    test('null/undefined retornam string vazia', () => {
      expect(window.escapeExportHtml(null)).toBe('');
      expect(window.escapeExportHtml(undefined)).toBe('');
    });

    test('coage numero para string', () => {
      expect(window.escapeExportHtml(42)).toBe('42');
    });
  });

  describe('cestaDoPlano', () => {
    test('retorna [] quando plano nao tem habilidades', () => {
      expect(window.cestaDoPlano({})).toEqual([]);
      expect(window.cestaDoPlano({ habilidades: [] })).toEqual([]);
    });

    test('aceita string unica como fonte', () => {
      expect(window.cestaDoPlano({ skill_codes: 'EF01CI01' })).toEqual(['EF01CI01']);
    });

    test('prioriza plano.habilidades', () => {
      const habs = [{ codigo: 'EF01CI01' }];
      expect(window.cestaDoPlano({ habilidades: habs })).toBe(habs);
    });
  });

  describe('resolveComponenteDoPlano', () => {
    test('usa disciplina direta quando presente', () => {
      expect(window.resolveComponenteDoPlano({ disciplina: 'Ciências' }, [])).toBe('Ciências');
    });

    test('usa componente direto quando disciplina ausente', () => {
      expect(window.resolveComponenteDoPlano({ componente: 'Matemática' }, [])).toBe('Matemática');
    });

    test('extrai embutido de serie_componente "Serie: Componente"', () => {
      expect(
        window.resolveComponenteDoPlano({ serie_componente: '7º Ano: Ciências' }, [])
      ).toBe('Ciências');
    });

    test('plano sem nada cai no fallback "Componente Curricular"', () => {
      delete window.deriveComponente;
      expect(window.resolveComponenteDoPlano({}, [])).toBe('Componente Curricular');
    });

    test('usa window.deriveComponente quando disponivel', () => {
      window.deriveComponente = jest.fn(() => 'História');
      expect(
        window.resolveComponenteDoPlano({ habilidades: [{ codigo: 'EF01HI01' }] }, [])
      ).toBe('História');
      expect(window.deriveComponente).toHaveBeenCalled();
      delete window.deriveComponente;
    });
  });

  describe('resolveSerieComponente', () => {
    test('retorna serie_componente quando presente', () => {
      expect(
        window.resolveSerieComponente({ serie_componente: '7º Ano: Ciências' }, [])
      ).toBe('7º Ano: Ciências');
    });

    test('combina serie + componente', () => {
      expect(
        window.resolveSerieComponente({ serie: '7º Ano', disciplina: 'Ciências' }, [])
      ).toBe('7º Ano: Ciências');
    });
  });

  describe('linhaAuditoriaHabilidades', () => {
    test('plano sem habilidades retorna string vazia', () => {
      expect(window.linhaAuditoriaHabilidades({}, [])).toBe('');
      expect(window.linhaAuditoriaHabilidades({ habilidades: [] }, [])).toBe('');
    });

    test('lista codigos + componente', () => {
      const plan = {
        disciplina: 'Ciências',
        habilidades: [
          { codigo: 'EF07CI07', descricao: 'Trocas de calor' },
          { codigo: 'EF07CI08', descricao: 'Máquinas' }
        ]
      };
      const linha = window.linhaAuditoriaHabilidades(plan, []);
      expect(linha).toContain('EF07CI07');
      expect(linha).toContain('EF07CI08');
      expect(linha).toContain('Ciências');
    });

    test('deduplica codigos repetidos e aceita strings', () => {
      const plan = {
        disciplina: 'Arte',
        habilidades: ['EF01AR01', 'EF01AR01', { codigo: 'EF01AR02' }]
      };
      const linha = window.linhaAuditoriaHabilidades(plan, []);
      expect(linha.match(/EF01AR01/g)).toHaveLength(1);
      expect(linha).toContain('EF01AR02');
    });

    test('bloco do aluno/professor vazio sem recursos', () => {
      expect(window.blocoRecursosAlunoHtml({})).toBe('');
      expect(window.blocoRecursosProfessorHtml({})).toBe('');
    });

    test('bloco do aluno escapa titulo/url maliciosos', () => {
      const html = window.blocoRecursosAlunoHtml({
        recursos_digitais: [{ titulo: '<img src=x onerror=1>', url: 'https://ex.com/?a=<b>' }]
      });
      expect(html).not.toContain('<img src=x');
      expect(html).toContain('&lt;img');
    });
  });
});
