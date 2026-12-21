/**
 * Trava de wiring SavedPlans <-> app.jsx <-> plan-date.js (Agente A).
 * Só fs+string, sem eval de JSX.
 */
const fs = require('fs');
const path = require('path');

const ler = (rel) => fs.readFileSync(path.join(__dirname, '..', rel), 'utf8');

describe('savedplans wiring — app.jsx <-> SavedPlans <-> plan-date.js', () => {
  test('app/static/app.jsx contém savedPlansSort e savedPlansDateFilter (useState + props no <window.SavedPlans>)', () => {
    const src = ler('app/static/app.jsx');
    // useState
    expect(src).toContain('[savedPlansSort, setSavedPlansSort]');
    expect(src).toContain('[savedPlansDateFilter, setSavedPlansDateFilter]');
    expect(src).toContain("useState('recentes')");
    expect(src).toContain("useState('todos')");
    // props no <window.SavedPlans>
    const i = src.indexOf('<window.SavedPlans');
    expect(i).toBeGreaterThan(-1);
    const bloco = src.slice(i, i + 2000);
    expect(bloco).toContain('savedPlansSort={savedPlansSort}');
    expect(bloco).toContain('setSavedPlansSort={setSavedPlansSort}');
    expect(bloco).toContain('savedPlansDateFilter={savedPlansDateFilter}');
    expect(bloco).toContain('setSavedPlansDateFilter={setSavedPlansDateFilter}');
  });

  test('public/static/app.js (compilado) contém savedPlansSort e savedPlansDateFilter (useState + props no <window.SavedPlans>)', () => {
    const src = ler('public/static/app.js');
    expect(src).toContain('[savedPlansSort, setSavedPlansSort]');
    expect(src).toContain('[savedPlansDateFilter, setSavedPlansDateFilter]');
    expect(src).toContain("useState('recentes')");
    expect(src).toContain("useState('todos')");
    const i = src.indexOf('window.SavedPlans');
    expect(i).toBeGreaterThan(-1);
    const bloco = src.slice(i, i + 2000);
    expect(bloco).toContain('savedPlansSort: savedPlansSort');
    expect(bloco).toContain('setSavedPlansSort: setSavedPlansSort');
    expect(bloco).toContain('savedPlansDateFilter: savedPlansDateFilter');
    expect(bloco).toContain('setSavedPlansDateFilter: setSavedPlansDateFilter');
  });

  test('public/ SavedPlans.js é o compilado da fonte (sem JSX)', () => {
    const b = ler('public/static/js/views/SavedPlans.js');
    expect(b).toContain('React.createElement');
    expect(b).not.toContain('<window.SavedPlans');
  });

  test('2x plan-date.js idênticos', () => {
    const a = ler('app/static/js/utils/plan-date.js');
    const b = ler('public/static/js/utils/plan-date.js');
    expect(b).toBe(a);
  });

  test('app/static/index.html carrega plan-date.js ANTES de SavedPlans.jsx', () => {
    const html = ler('app/static/index.html');
    const iPlan = html.indexOf('plan-date.js');
    const iSaved = html.indexOf('SavedPlans.jsx');
    expect(iPlan).toBeGreaterThan(-1);
    expect(iSaved).toBeGreaterThan(-1);
    expect(iPlan).toBeLessThan(iSaved);
  });

  test('bridge (src/main.jsx) carrega plan-date.js ANTES de SavedPlans.jsx', () => {
    // public/index.html built não tem mais scripts inline: quem orquestra a
    // ordem é o bridge do bundle Vite (CLASSIC_SCRIPTS -> BABEL_FILES).
    const src = ler('src/main.jsx');
    const iClassic = src.indexOf('const CLASSIC_SCRIPTS');
    const iPlan = src.indexOf('/static/js/utils/plan-date.js');
    const iBabel = src.indexOf('const BABEL_FILES');
    const iSaved = src.indexOf('/static/js/views/SavedPlans.jsx');
    expect(iPlan).toBeGreaterThan(iClassic);
    expect(iPlan).toBeLessThan(iBabel);
    expect(iSaved).toBeGreaterThan(iBabel);
  });
});
