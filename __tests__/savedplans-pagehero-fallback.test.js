/**
 * Task 1 (H1) — PageHero fallback: SavedPlans renderiza sem tela branca
 * mesmo quando `window.PageHero` está ausente (bundle sem PageHero.jsx,
 * ordem de <script> trocada, etc.).
 *
 * Técnica: render real via ReactDOMServer.renderToString, mesmo setup de
 * __tests__/savedplans-filters.test.js (plan-date.js via fs+eval + require
 * do SavedPlans.jsx raiz). `window.PageHero` é deletado ANTES do require
 * para simular o entry sem o componente.
 */
const fs = require('fs');
const path = require('path');

const React = require('react');
const ReactDOMServer = require('react-dom/server');

// ---- 1. plan-date.js via fs+eval (pattern de plan-date.test.js) ----
const planDateSrc = fs.readFileSync(
  path.join(__dirname, '../app/static/js/utils/plan-date.js'),
  'utf8'
);
eval(planDateSrc);

// ---- 2. simular entry SEM PageHero (H1) ----
delete window.PageHero;
delete window.FilterProvider;
window.NEW_FILTERS_ENABLED = false;
global.React = React;

// ---- 3. SavedPlans.jsx (canônico: app/static/js/views/) ----
require('../app/static/js/views/SavedPlans.jsx');

const noop = () => {};

function baseProps(overrides) {
  return Object.assign(
    {
      currentView: 'saved_plans',
      setCurrentView: noop,
      savedPlans: [],
      setSavedPlans: noop,
      savedPlansSearch: '',
      setSavedPlansSearch: noop,
      savedPlansFilterDisc: 'todas',
      setSavedPlansFilterDisc: noop,
      savedPlansFilterClass: 'todas',
      setSavedPlansFilterClass: noop,
      savedPlansSort: 'recentes',
      setSavedPlansSort: noop,
      savedPlansDateFilter: 'todos',
      setSavedPlansDateFilter: noop,
      classesList: [],
      activeDropdownPlanId: null,
      setActiveDropdownPlanId: noop,
      viewPlanDetail: noop,
      setActivePlanView: noop,
      handleOpenEditPlan: noop,
      setSharePlanModal: noop,
      setDeleteConfirmPlan: noop,
      setIsBackupModalOpen: noop,
      exportPlanToA4PDF: noop,
      getSubjectColors: () => ({ border: '', bg: '', text: '', icon: 'school' }),
      NEW_FILTERS_ENABLED: false,
    },
    overrides
  );
}

function renderHtml(overrides) {
  delete window.PageHero;
  const el = React.createElement(window.SavedPlans, baseProps(overrides));
  return ReactDOMServer.renderToString(el);
}

describe('SavedPlans — PageHero fallback (H1, sem tela branca)', () => {
  test('setup: window.PageHero ausente neste entry', () => {
    expect(window.PageHero).toBeUndefined();
    expect(typeof window.SavedPlans).toBe('function');
  });

  test('sem window.PageHero, renderiza "Meus Planos de Aula" sem throw', () => {
    let html = null;
    expect(() => {
      html = renderHtml({ savedPlans: [] });
    }).not.toThrow();
    expect(html).toMatch(/Meus Planos de Aula/i);
  });

  test('fallback expõe titleId congelado saved-plans-title', () => {
    const html = renderHtml({ savedPlans: [] });
    expect(html).toContain('saved-plans-title');
  });
});
