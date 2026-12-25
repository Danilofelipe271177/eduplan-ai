/**
 * Meus Planos em lista moderna com alternância Lista/Cards (2026-12-25).
 * Prévia aprovada por Danilo: lista como padrão, linhas ~72px agrupadas
 * por data, cards atuais preservados como opção, nenhuma função removida.
 */
const fs = require('fs');
const path = require('path');

const ler = (rel) => fs.readFileSync(path.join(__dirname, '..', rel), 'utf8');

describe('Meus Planos — lista moderna + alternância Lista/Cards', () => {
  const src = () => ler('app/static/js/views/SavedPlans.jsx');
  const css = () => ler('app/static/styles.css');

  test('lista é o padrão e a preferência é lembrada sem dado pessoal', () => {
    const s = src();
    expect(s).toContain("eduplan:meus-planos-view");
    expect(s).toContain("=== 'cards' ? 'cards' : 'lista'");
    expect(s).toContain('Modo de exibição dos planos');
    expect(s).toContain("setViewMode('lista')");
    expect(s).toContain("setViewMode('cards')");
  });

  test('agrupamento por data na ordenação por data', () => {
    const s = src();
    expect(s).toContain("'Hoje'");
    expect(s).toContain("'Ontem'");
    expect(s).toContain("'Últimos 7 dias'");
    expect(s).toContain("'Anteriores'");
    expect(s).toContain("sort === 'recentes' || sort === 'antigos'");
  });

  test('linha mantém PDF, menu completo, selo Compartilhado e expansão', () => {
    const s = src();
    expect(s).toContain('mp-row');
    expect(s).toContain('Compartilhado');
    expect(s).toContain('aria-expanded={isExpanded}');
    expect(s).toContain('Abrir plano');
    // cards atuais preservados como opção
    expect(s).toContain('cardsRenderer');
    expect(s).toContain('PlainPlanListFallback');
  });

  test('CSS: linha de 72px e celular sem colunas extras', () => {
    const c = css();
    expect(c).toContain('.mp-row{');
    expect(c).toContain('min-height:72px');
    expect(c).toContain('.mp-meta-mobile');
    expect(c).toContain('prefers-reduced-motion');
  });
});
