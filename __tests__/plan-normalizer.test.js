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
    });

    test('should handle empty plan', () => {
      const result = window.normalizePlanData({}, []);
      expect(result).toBeDefined();
    });

    test('should handle null plan', () => {
      const result = window.normalizePlanData(null, []);
      expect(result).toBeDefined();
    });

    test('should normalize plan with missing fields', () => {
      const plan = {
        title: 'Test Plan',
        serie_componente: '1º ano'
      };
      const result = window.normalizePlanData(plan, []);
      expect(result).toBeDefined();
      expect(typeof result).toBe('object');
    });
  });
});
