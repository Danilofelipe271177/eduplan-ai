/**
 * Impressão paginada do plano (app/static/js/services/impressao-paginada.js).
 *
 * Documento A4 montado dos dados do plano para o Paged.js: cabeçalho
 * institucional com turma/professor, selo de origem só pela tag do
 * catálogo (código fora do catálogo não finge oficialidade), escape
 * de HTML e folha @page com página X de Y. As exportações atuais
 * (PDF do servidor, DOCX, Google Docs) não são tocadas.
 */
global.window = global;
require('../app/static/js/utils/skill-origin.js');
require('../app/static/js/services/exports.js');
require('../app/static/js/services/impressao-paginada.js');

const pool = [
  { codigo: 'EF04CI04', tag: 'BNCC' },
  { codigo: 'EF06CO05', tag: 'BNCC Computação' },
  { codigo: 'EF08GE21RN', tag: 'RN Ensino Fundamental' },
];

const plano = {
  tema: 'Cadeias alimentares <script>alert(1)</script>',
  serie: '4º ano',
  disciplina: 'Ciências',
  duracao: '2 aulas (100 min)',
  metodologia: 'Investigação',
  class_name: '4º ano B',
  visao_geral: 'Observar relações de alimentação.\n\nRegistrar evidências.',
  habilidades: [
    { codigo: 'EF04CI04', descricao: 'Analisar cadeias alimentares.' },
    { codigo: 'EF06CO05', descricao: 'Pensamento computacional.' },
    { codigo: 'EF08GE21RN', descricao: 'Habilidade própria do RN.' },
    { codigo: 'EF01AR04', descricao: 'Código sintético removido na limpeza.' },
  ],
  materiais_necessarios: ['Cartões de seres vivos'],
  preparacao_necessaria: ['Separar os cartões'],
  equivocos_comuns: [{ equivoco: 'Planta não é ser vivo', estrategias: 'Observar germinação' }],
  atividades: [{ tempo: '20 min', titulo: 'Abertura', descricao: 'Pergunta inicial.' }],
  avaliacao: { tarefa: 'Desenhar uma cadeia.', resposta_exemplar: 'Produtor, consumidor, decompositor.' },
};

describe('impressão paginada (Paged.js)', () => {
  test('selo de origem vem da tag do catálogo, sem inferir pelo código', () => {
    const api = window.DocenteImpressao;
    expect(api.seloOrigem({ codigo: 'EF04CI04' }, pool).rotulo).toBe('BNCC');
    expect(api.seloOrigem({ codigo: 'EF06CO05' }, pool).rotulo).toBe('BNCC Computação');
    expect(api.seloOrigem({ codigo: 'EF08GE21RN' }, pool).rotulo).toBe('Diretrizes do RN');
    // Sintético removido / fora do catálogo: honesto, não "BNCC".
    expect(api.seloOrigem({ codigo: 'EF01AR04' }, pool).rotulo).toBe('Origem não confirmada');
    expect(api.seloOrigem({ codigo: 'EF04CI04' }, []).rotulo).toBe('Origem não confirmada');
  });

  test('documento traz marca, turma, professor, seções e assinaturas', () => {
    const html = window.DocenteImpressao.htmlDoPlano(plano, { professor: 'Maria Silva', pool });
    expect(html).toContain('DocenteIA');
    expect(html).toContain('4º ano B');
    expect(html).toContain('Maria Silva');
    expect(html).toContain('1. Visão Geral da Aula');
    expect(html).toContain('Sequência Didática (Atividades)');
    expect(html).toContain('Assinatura do(a) Professor(a)');
    expect(html).toContain('selo-bncc');
    expect(html).toContain('selo-rn');
    expect(html).toContain('Origem não confirmada');
  });

  test('conteúdo do plano é escapado (sem HTML injetado)', () => {
    const html = window.DocenteImpressao.htmlDoPlano(plano, { pool });
    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).toContain('&lt;script&gt;');
  });

  test('seções vazias não deixam buraco na numeração', () => {
    const html = window.DocenteImpressao.htmlDoPlano(
      { tema: 'Só visão', visao_geral: 'Texto.', atividades: [{ titulo: 'A', descricao: 'B' }] },
      { pool }
    );
    expect(html).toContain('1. Visão Geral da Aula');
    expect(html).toContain('2. Sequência Didática (Atividades)');
    expect(html).not.toContain('Materiais Necessários');
  });

  test('folha paginada é A4 com cabeçalho, rodapé e página X de Y', () => {
    const css = window.DocenteImpressao.cssPaginado();
    expect(css).toContain('@page');
    expect(css).toContain('size: A4 portrait');
    expect(css).toContain('counter(page)');
    expect(css).toContain('counter(pages)');
    expect(css).toContain('@top-left');
    expect(css).toContain('@bottom-right');
    expect(css).toContain('break-inside: avoid');
    // Escopo: nada de seletor global vazando para o app.
    expect(css).not.toMatch(/(^|\n)\s*(body|h1|h2|p|table)\s*\{/);
  });

  test('bundle vendorizado expõe Previewer e não entra no carregamento inicial', () => {
    const fs = require('fs');
    const path = require('path');
    const bundle = fs.readFileSync(
      path.join(__dirname, '../app/static/js/vendor/paged.min.js'), 'utf8');
    expect(bundle).toContain('Paged.js v0.5.0');
    expect(bundle).toContain('MIT');
    const index = fs.readFileSync(
      path.join(__dirname, '../app/static/index.html'), 'utf8');
    expect(index).not.toContain('vendor/paged.min.js');
    expect(index).toContain('impressao-paginada.js');
  });
});
