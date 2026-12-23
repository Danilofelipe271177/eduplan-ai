/**
 * Grafo 3D do Caderno (prévia 2026-12-23): matemática pura,
 * alternador 2D/3D lembrado e fallback sem WebGL/aparelho fraco.
 */
const fs = require('fs');
const path = require('path');
const {
  nbGraphModePreference,
  nbSaveGraphModePreference,
  nbGraph3dSupported,
  nbGraph3dLayout,
  nbGraph3dProject,
  nbGraph3dCurvePoint,
  nbGraph3dPick,
  nbHexToRgb
} = require('../app/static/js/utils/graph-3d.js');

function fakeStorage(initial) {
  const data = Object.assign({}, initial);
  return {
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => { data[k] = String(v); },
    data
  };
}

describe('alternador 2D/3D', () => {
  test('padrão é 2D e a escolha 3D é lembrada', () => {
    const storage = fakeStorage();
    expect(nbGraphModePreference(storage)).toBe('2d');
    nbSaveGraphModePreference('3d', storage);
    expect(nbGraphModePreference(storage)).toBe('3d');
    nbSaveGraphModePreference('2d', storage);
    expect(nbGraphModePreference(storage)).toBe('2d');
  });

  test('valor estranho ou storage quebrado cai para 2D', () => {
    expect(nbGraphModePreference(fakeStorage({ docenteia_grafo_modo: '4d' }))).toBe('2d');
    const broken = { getItem: () => { throw new Error('x'); }, setItem: () => { throw new Error('x'); } };
    expect(nbGraphModePreference(broken)).toBe('2d');
    expect(() => nbSaveGraphModePreference('3d', broken)).not.toThrow();
  });
});

describe('fallback de suporte', () => {
  test('sem WebGL não roda 3D', () => {
    expect(nbGraph3dSupported({ webgl: false, hardwareConcurrency: 8, deviceMemory: 8 })).toBe(false);
  });

  test('aparelho muito fraco fica no 2D', () => {
    expect(nbGraph3dSupported({ webgl: true, hardwareConcurrency: 4, deviceMemory: 1 })).toBe(false);
    expect(nbGraph3dSupported({ webgl: true, hardwareConcurrency: 2, deviceMemory: 2 })).toBe(false);
  });

  test('aparelho comum roda, mesmo sem deviceMemory exposto', () => {
    expect(nbGraph3dSupported({ webgl: true, hardwareConcurrency: 4, deviceMemory: 4 })).toBe(true);
    expect(nbGraph3dSupported({ webgl: true })).toBe(true);
    expect(nbGraph3dSupported({ webgl: true, hardwareConcurrency: 2, deviceMemory: 4 })).toBe(true);
  });
});

describe('layout 3D', () => {
  const nodes = [
    { id: 'root', type: 'root', title: '8º Ano A' },
    { id: 'bncc-EF08GE20', type: 'bncc', title: 'EF08GE20' },
    { id: 'plan-1', type: 'plan', title: 'Energia no Mundo' }
  ];
  const positions = {
    root: { x: 450, y: 280 },
    'bncc-EF08GE20': { x: 605, y: 125 },
    'plan-1': { x: 295, y: 435 }
  };

  test('raiz na origem e maior que os satélites', () => {
    const layout = nbGraph3dLayout(nodes, positions, { 'bncc-EF08GE20': 8, 'plan-1': 8 });
    expect(layout.root).toEqual({ x: 0, y: 0, z: 0, r: 0.14 });
    expect(layout['bncc-EF08GE20'].r).toBeLessThan(layout.root.r);
    expect(layout['plan-1'].r).toBeLessThan(layout.root.r);
  });

  test('x/y preservam o arranjo 2D e z é determinístico por camada', () => {
    const a = nbGraph3dLayout(nodes, positions, {});
    const b = nbGraph3dLayout(nodes, positions, {});
    expect(a).toEqual(b);
    expect(a['bncc-EF08GE20'].x).toBeGreaterThan(0);
    expect(a['bncc-EF08GE20'].y).toBeGreaterThan(0); // acima no 2D = +y no 3D
    expect(a['plan-1'].x).toBeLessThan(0);
    expect(a['plan-1'].y).toBeLessThan(0);
    expect(a['bncc-EF08GE20'].z).not.toBe(a['plan-1'].z);
  });

  test('sem posição assentada usa espiral determinística', () => {
    const layout = nbGraph3dLayout(nodes, {}, {});
    expect(isFinite(layout['bncc-EF08GE20'].x)).toBe(true);
    expect(isFinite(layout['plan-1'].y)).toBe(true);
  });
});

describe('projeção e curva', () => {
  const viewport = { width: 900, height: 560 };

  test('origem projeta no centro e ponto à frente é maior', () => {
    const cam = { yaw: 0, pitch: 0, dist: 7.4 };
    const center = nbGraph3dProject({ x: 0, y: 0, z: 0 }, cam, viewport);
    expect(center.x).toBeCloseTo(450);
    expect(center.y).toBeCloseTo(280);
    const front = nbGraph3dProject({ x: 1, y: 0, z: 2 }, cam, viewport);
    const back = nbGraph3dProject({ x: 1, y: 0, z: -2 }, cam, viewport);
    expect(front.scale).toBeGreaterThan(back.scale);
    expect(front.depth).toBeGreaterThan(back.depth);
  });

  test('girar a câmera move a projeção', () => {
    const point = { x: 2, y: 0, z: 0 };
    const a = nbGraph3dProject(point, { yaw: 0, pitch: 0.3, dist: 7.4 }, viewport);
    const b = nbGraph3dProject(point, { yaw: 1.2, pitch: 0.3, dist: 7.4 }, viewport);
    expect(Math.abs(a.x - b.x)).toBeGreaterThan(40);
  });

  test('curva passa pelos extremos e abraça para fora da origem', () => {
    const a = { x: 0, y: 0, z: 0 };
    const b = { x: 2, y: 1, z: 0 };
    expect(nbGraph3dCurvePoint(a, b, 0)).toEqual(a);
    const end = nbGraph3dCurvePoint(a, b, 1);
    expect(end.x).toBeCloseTo(2);
    expect(end.y).toBeCloseTo(1);
    const mid = nbGraph3dCurvePoint(a, b, 0.5);
    const straight = { x: 1, y: 0.5, z: 0 };
    expect(Math.hypot(mid.x, mid.y)).toBeGreaterThan(Math.hypot(straight.x, straight.y));
  });
});

describe('picking e cor', () => {
  test('vence o nó mais próximo do cursor, com folga de toque', () => {
    const projected = [
      { id: 'a', x: 100, y: 100, rPx: 12, depth: 0 },
      { id: 'b', x: 130, y: 100, rPx: 12, depth: 2 }
    ];
    expect(nbGraph3dPick(projected, 104, 100)).toBe('a');
    expect(nbGraph3dPick(projected, 126, 100)).toBe('b');
    expect(nbGraph3dPick(projected, 300, 300)).toBeNull();
  });

  test('hex válido e fallback azul', () => {
    expect(nbHexToRgb('#1c9cf0')[2]).toBeCloseTo(240 / 255);
    expect(nbHexToRgb('lixo')).toEqual([0.11, 0.61, 0.94]);
  });
});

describe('integração no SecondBrain', () => {
  const source = fs.readFileSync(
    path.join(__dirname, '..', 'app', 'static', 'js', 'views', 'SecondBrain.jsx'), 'utf8');
  const index = fs.readFileSync(
    path.join(__dirname, '..', 'app', 'static', 'index.html'), 'utf8');

  test('alternador 2D/3D com aria-pressed e fallback com aviso', () => {
    expect(source).toContain('nb-graph-mode-toggle');
    expect(source).toContain("switchGraphMode('3d')");
    expect(source).toContain('nbProbeGraph3d');
    expect(source).toContain('Mantivemos a visão 2D');
    expect(source).toContain('onUnsupported={handleGraph3dUnsupported}');
  });

  test('scripts do 3D registrados antes do SecondBrain', () => {
    expect(index.indexOf('graph-3d.js')).toBeGreaterThan(-1);
    expect(index.indexOf('Graph3D.jsx')).toBeGreaterThan(-1);
    expect(index.indexOf('Graph3D.jsx')).toBeLessThan(index.indexOf('SecondBrain.jsx'));
  });
});
