// Tests for utils/plan-normalizer.js
const fs = require('fs');
const path = require('path');

// Load the source file
const sourceCode = fs.readFileSync(
  path.join(__dirname, '../app/static/js/utils/plan-normalizer.js'),
  'utf8'
);

// Execute the source to define window globals
eval(sourceCode);

const POOL_CIENCIAS = [
  { codigo: 'EF07CI07', componente: 'Ciências', habilidade: 'Caracterizar os principais ecossistemas brasileiros.' },
  { codigo: 'EF07CI08', componente: 'Ciências', habilidade: 'Relacionar mudanças ambientais e impactos.' }
];

describe('plan-normalizer.js', () => {
  describe('normalizePlanData', () => {
    test('should normalize a complete plan', () => {
      const plan = {
        serie_componente: '6º ano: Matemática',
        title: 'Álgebra Básica',
        habilidades_bncc_selecionadas: ['EF06MA15'],
        estagio_1_resultados_desejados: {
          competencias_gerais_bncc: ['CG1'],
          habilidades_bncc: ['EF06MA15: Resolver problemas'],
          objetivos_aprendizagem: ['Compreender variáveis'],
          questoes_essenciais: ['O que são variáveis?']
        },
        estagio_2_evidencias: {
          criterios_sucesso: ['Resolve equações'],
          rubrica_analitica: {
            dimensoes: []
          },
          instrumento_avaliativo: {
            tipo: 'Prova',
            tarefa: 'Resolver 10 equações',
            resposta_exemplar: 'Gabarito completo'
          }
        },
        estagio_3_plano_aprendizagem: {
          visao_geral: 'Aula sobre álgebra',
          materiais_necessarios: ['Lousa', 'Caderno'],
          preparacao_necessaria: ['Preparar exercícios'],
          equivocos_comuns: [],
          atividades: []
        }
      };

      const skillsPool = [
        { codigo: 'EF06MA15', habilidade: 'Resolver problemas com equações' }
      ];

      const result = window.normalizePlanData(plan, skillsPool);
      expect(result).toBeDefined();
      expect(typeof result).toBe('object');
      expect(result.serie_componente).toBe('6º ano: Matemática');
      expect(result.disciplina).toBe('Matemática');
    });

    test('should handle empty plan', () => {
      const result = window.normalizePlanData({}, []);
      expect(result).toBeDefined();
      expect(result.disciplina).toBe('Componente Curricular');
      expect(result.habilidades).toEqual([]);
    });

    test('should handle null plan', () => {
      const result = window.normalizePlanData(null, []);
      expect(result).toBeDefined();
      expect(result.habilidades).toEqual([]);
    });

    test('should normalize plan with missing fields', () => {
      const plan = {
        title: 'Test Plan',
        serie_componente: '1º ano'
      };
      const result = window.normalizePlanData(plan, []);
      expect(result).toBeDefined();
      expect(typeof result).toBe('object');
      expect(result.serie_componente).toBe('1º ano');
      expect(result.disciplina).not.toBe('1º ano');
    });

    test('deriva a disciplina da 1ª habilidade da cesta (Ciências)', () => {
      const result = window.normalizePlanData(
        { tema: 'Ecossistemas Brasileiros', skill_codes: [{ codigo: 'EF07CI07', componente: 'Ciências' }] },
        POOL_CIENCIAS
      );
      expect(result.disciplina).toBe('Ciências');
      expect(result.serie_componente).toContain('Ciências');
    });

    test('deriva a disciplina a partir do código da cesta consultado no pool', () => {
      const result = window.normalizePlanData({ habilidades: ['EF07CI07'] }, POOL_CIENCIAS);
      expect(result.disciplina).toBe('Ciências');
      expect(result.serie_componente).toContain('Ciências');
      expect(result.habilidades[0].codigo).toBe('EF07CI07');
    });

    test('mantém o que veio do backend no serie_componente (Ciências da Natureza)', () => {
      const result = window.normalizePlanData(
        { serie_componente: '7º Ano: Ciências da Natureza', disciplina: 'História', skill_codes: ['EF07CI07'] },
        POOL_CIENCIAS
      );
      expect(result.serie_componente).toBe('7º Ano: Ciências da Natureza');
      expect(result.disciplina).toBe('Ciências da Natureza');
    });

    test('plano nulo com pool de Ciências não injeta habilidade fantasma nem texto de História', () => {
      const result = window.normalizePlanData(null, POOL_CIENCIAS);
      const json = JSON.stringify(result);
      expect(result.disciplina).toBe('Ciências');
      expect(result.serie_componente).toContain('Ciências');
      expect(result.habilidades).toEqual([]);
      expect(json).not.toContain('EF09HI01');
      expect(json).not.toContain('República');
      expect(json).not.toContain('coronelismo');
      expect(json).not.toContain('Proclamação');
    });

    test('habilidades vazias permanecem vazias', () => {
      const result = window.normalizePlanData({ habilidades: [], skill_codes: [], disciplina: 'Matemática' }, POOL_CIENCIAS);
      expect(result.habilidades).toEqual([]);
      expect(result.disciplina).toBe('Matemática');
    });

    test('divergência entre cesta e disciplina: a skill/backend manda', () => {
      const result = window.normalizePlanData({ disciplina: 'História', skill_codes: ['EF07CI07'] }, POOL_CIENCIAS);
      expect(result.disciplina).toBe('Ciências');
      expect(result.serie_componente).toContain('Ciências');
    });

    test('override manual explícito (disciplinaTouched) é preservado', () => {
      const result = window.normalizePlanData(
        { disciplina: 'História', disciplinaTouched: true, skill_codes: ['EF07CI07'] },
        POOL_CIENCIAS
      );
      expect(result.disciplina).toBe('História');
      expect(result.serie_componente).toContain('História');
    });

    test('nenhum fallback fixo de História em qualquer cenário', () => {
      const cenarios = [
        window.normalizePlanData({}, POOL_CIENCIAS),
        window.normalizePlanData({ tema: 'X' }, POOL_CIENCIAS),
        window.normalizePlanData({ skill_codes: ['EF07CI07'] }, POOL_CIENCIAS),
        window.normalizePlanData(null, POOL_CIENCIAS)
      ];
      cenarios.forEach(resultado => {
        const json = JSON.stringify(resultado);
        expect(json).not.toContain('História');
        expect(json).not.toContain('EF09HI01');
      });
    });
  });

  describe('plano salvo citando código sintético excluído (2026-12-23)', () => {
    test('não quebra: código fica, descrição cai no fallback genérico', () => {
      const result = window.normalizePlanData(
        { tema: 'Arte', habilidades: ['EF01AR04', 'EF07CI07'] },
        POOL_CIENCIAS
      );
      expect(result.habilidades).toHaveLength(2);
      expect(result.habilidades[0].codigo).toBe('EF01AR04');
      expect(result.habilidades[0].descricao).toContain('EF01AR04');
      expect(result.habilidades[1].descricao).toContain('ecossistemas');
    });
  });

  describe('deriveComponente', () => {
    test('está exposto em window e deriva da 1ª habilidade encontrada', () => {
      expect(typeof window.deriveComponente).toBe('function');
      expect(window.deriveComponente(['EF07CI07'], POOL_CIENCIAS)).toBe('Ciências');
      expect(window.deriveComponente([{ codigo: 'EF07CI07', componente: 'Ciências' }], [])).toBe('Ciências');
      expect(window.deriveComponente([], POOL_CIENCIAS)).toBe('');
      expect(window.deriveComponente(['CODIGO_INEXISTENTE'], POOL_CIENCIAS)).toBe('');
      expect(window.deriveComponente(null, null)).toBe('');
    });
  });
});
