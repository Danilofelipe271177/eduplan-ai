/**
 * Grafo 3D do Caderno (prévia 2026-12-23) — matemática pura, sem
 * dependências: layout determinístico a partir das posições 2D já
 * assentadas pela física, projeção perspectiva, curvas das ligações,
 * picking e regras de suporte/preferência. O desenho WebGL vive em
 * components/Graph3D.jsx; aqui só funções testáveis em Jest.
 */

(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    const exports = factory();
    Object.assign(root, exports);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const GRAPH_MODE_KEY = 'docenteia_grafo_modo';

  /** Preferência 2D/3D lembrada no navegador; padrão 2D (o aprovado). */
  function nbGraphModePreference(storage) {
    try {
      const store = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
      if (!store) return '2d';
      return store.getItem(GRAPH_MODE_KEY) === '3d' ? '3d' : '2d';
    } catch (_) {
      return '2d';
    }
  }

  function nbSaveGraphModePreference(mode, storage) {
    try {
      const store = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
      if (store) store.setItem(GRAPH_MODE_KEY, mode === '3d' ? '3d' : '2d');
    } catch (_) { /* preferência é conforto, nunca bloqueia o grafo */ }
  }

  /**
   * O aparelho aguenta o 3D? Sem WebGL não há o que discutir; aparelho
   * muito fraco (pouca memória, ou poucos núcleos + pouca memória) fica
   * no 2D, que já é leve. `env` é injetável para teste:
   * { webgl: bool, hardwareConcurrency, deviceMemory }.
   */
  function nbGraph3dSupported(env) {
    const e = env || {};
    if (!e.webgl) return false;
    const memory = Number(e.deviceMemory);
    const cores = Number(e.hardwareConcurrency);
    if (isFinite(memory) && memory > 0 && memory <= 1) return false;
    if (isFinite(cores) && cores > 0 && cores <= 2 &&
        isFinite(memory) && memory > 0 && memory <= 2) return false;
    return true;
  }

  /** Sonda real do navegador (cria e descarta um contexto mínimo). */
  function nbProbeGraph3d() {
    let webgl = false;
    try {
      const canvas = document.createElement('canvas');
      const gl = canvas.getContext('webgl', { failIfMajorPerformanceCaveat: true }) ||
        canvas.getContext('experimental-webgl');
      webgl = !!gl;
      if (gl) {
        const lose = gl.getExtension && gl.getExtension('WEBGL_lose_context');
        if (lose) lose.loseContext();
      }
    } catch (_) { webgl = false; }
    const nav = typeof navigator !== 'undefined' ? navigator : {};
    return nbGraph3dSupported({
      webgl,
      hardwareConcurrency: nav.hardwareConcurrency,
      deviceMemory: nav.deviceMemory
    });
  }

  /** Hash estável de string → [0,1). Determinístico: mesmo nó, mesmo z. */
  function nbHash01(text) {
    const str = String(text == null ? '' : text);
    let h = 2166136261;
    for (let i = 0; i < str.length; i += 1) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return ((h >>> 0) % 10000) / 10000;
  }

  // Camada de profundidade por tipo: BNCC na frente, planos atrás —
  // a leitura "turma no centro, currículo ao redor" ganha volume.
  const TYPE_LAYER = {
    root: 0,
    bncc: 0.35,
    dua: -0.3,
    methodology: 0.55,
    note: 0.1,
    subnote: -0.15,
    concept: 0.25,
    plan: -0.55,
    cross: 0
  };

  /**
   * Layout 3D a partir das posições 2D (viewBox 900x560): x/y preservam
   * o arranjo que o professor já conhece; z é determinístico por id +
   * camada do tipo. Raiz na origem, maior que os satélites.
   *
   * @param {Array} nodes nós renderizados (raiz inclusa)
   * @param {Object} positions mapa id -> {x,y} no viewBox
   * @param {Object} [radii] mapa id -> raio 2D de exibição
   * @returns {Object} mapa id -> {x,y,z,r}
   */
  function nbGraph3dLayout(nodes, positions, radii) {
    const layout = {};
    const list = Array.isArray(nodes) ? nodes : [];
    const pos = positions || {};
    const rad = radii || {};
    list.forEach((n, i) => {
      if (!n || n.id == null) return;
      if (n.type === 'root' || n.id === 'root') {
        layout[n.id] = { x: 0, y: 0, z: 0, r: 0.14 };
        return;
      }
      const p = pos[n.id];
      let x;
      let y;
      if (p && isFinite(p.x) && isFinite(p.y)) {
        x = (p.x - 450) / 102;
        y = (-(p.y - 280) / 102) * 0.72;
      } else {
        // Sem posição assentada: espiral determinística pelo índice.
        const angle = i * 2.399963;
        const ring = 1.7 + Math.sqrt(i) * 0.8;
        x = Math.cos(angle) * ring;
        y = Math.sin(angle) * ring * 0.72;
      }
      const layer = TYPE_LAYER[n.type] != null ? TYPE_LAYER[n.type] : 0;
      const z = layer + (nbHash01(n.id) - 0.5) * 1.5;
      const r2d = Number(rad[n.id]);
      const r = isFinite(r2d) && r2d > 0
        ? Math.max(0.05, Math.min(0.09, r2d / 95))
        : 0.065;
      layout[n.id] = { x, y, z, r };
    });
    // Normaliza a extensão: a física 2D mantém a rede perto da raiz e o
    // enquadramento 2D compensa com zoom; no 3D a rede ocupa o palco.
    let extent = 0;
    Object.keys(layout).forEach((id) => {
      if (id === 'root') return;
      extent = Math.max(extent, Math.hypot(layout[id].x, layout[id].y));
    });
    if (extent > 0) {
      const factor = Math.max(0.6, Math.min(2.4, 1.9 / extent));
      Object.keys(layout).forEach((id) => {
        layout[id].x *= factor;
        layout[id].y *= factor;
      });
    }
    return layout;
  }

  /**
   * Projeta um ponto 3D: rotação yaw (vertical) + pitch (horizontal),
   * câmera a `dist` da origem olhando para ela, perspectiva simples.
   * Retorna coordenadas de tela (px), escala (px por unidade 3D na
   * profundidade do ponto) e profundidade (maior = mais perto).
   */
  function nbGraph3dProject(point, camera, viewport) {
    const cam = camera || {};
    const yaw = Number(cam.yaw) || 0;
    const pitch = Number(cam.pitch) || 0;
    const dist = Math.max(2.5, Number(cam.dist) || 7.2);
    const w = Math.max(1, Number(viewport && viewport.width) || 1);
    const h = Math.max(1, Number(viewport && viewport.height) || 1);
    const cy = Math.cos(yaw);
    const sy = Math.sin(yaw);
    const cp = Math.cos(pitch);
    const sp = Math.sin(pitch);
    // yaw em torno de Y, depois pitch em torno de X
    const x1 = point.x * cy + point.z * sy;
    const z1 = -point.x * sy + point.z * cy;
    const y2 = point.y * cp - z1 * sp;
    const z2 = point.y * sp + z1 * cp;
    const depth = dist - z2;
    const focal = Math.min(w, h) * 1.35;
    const scale = focal / Math.max(0.6, depth);
    return {
      x: w / 2 + x1 * scale,
      y: h * (viewport && viewport.centerY ? viewport.centerY : 0.5) - y2 * scale,
      scale,
      depth: z2,
      visible: depth > 0.6
    };
  }

  /**
   * Ponto da ligação curva (Bézier quadrática): o controle sai do meio
   * do segmento afastando-se da origem — as ligações "abraçam" a esfera
   * da turma em vez de cortá-la, como no 2D curvado.
   */
  function nbGraph3dCurvePoint(a, b, t, bend) {
    const tt = Math.max(0, Math.min(1, Number(t) || 0));
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2;
    const mz = (a.z + b.z) / 2;
    const len = Math.sqrt(mx * mx + my * my + mz * mz) || 1;
    const amount = (bend == null ? 0.32 : Number(bend)) *
      Math.sqrt((b.x - a.x) ** 2 + (b.y - a.y) ** 2 + (b.z - a.z) ** 2);
    const cx = mx + (mx / len) * amount;
    const cy = my + (my / len) * amount;
    const cz = mz + (mz / len) * amount;
    const u = 1 - tt;
    return {
      x: u * u * a.x + 2 * u * tt * cx + tt * tt * b.x,
      y: u * u * a.y + 2 * u * tt * cy + tt * tt * b.y,
      z: u * u * a.z + 2 * u * tt * cz + tt * tt * b.z
    };
  }

  /**
   * Picking: entre os nós projetados sob o cursor (raio de tela + folga
   * de toque), vence o mais próximo do cursor; empate, o da frente.
   * `projected`: [{id, x, y, rPx, depth}].
   */
  function nbGraph3dPick(projected, px, py, pad) {
    const list = Array.isArray(projected) ? projected : [];
    const extra = pad == null ? 10 : Number(pad);
    let best = null;
    list.forEach((p) => {
      if (!p || !isFinite(p.x) || !isFinite(p.y)) return;
      const d = Math.hypot(p.x - px, p.y - py);
      if (d > (p.rPx || 10) + extra) return;
      if (!best || d < best.d - 4 || (Math.abs(d - best.d) <= 4 && (p.depth || 0) > (best.p.depth || 0))) {
        best = { p, d };
      }
    });
    return best ? best.p.id : null;
  }

  /** '#rrggbb' → [r,g,b] em 0..1; inválido cai no azul BNCC. */
  function nbHexToRgb(hex) {
    const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || '').trim());
    if (!m) return [0.11, 0.61, 0.94];
    const v = parseInt(m[1], 16);
    return [((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255];
  }

  return {
    GRAPH_MODE_KEY,
    nbGraphModePreference,
    nbSaveGraphModePreference,
    nbGraph3dSupported,
    nbProbeGraph3d,
    nbHash01,
    nbGraph3dLayout,
    nbGraph3dProject,
    nbGraph3dCurvePoint,
    nbGraph3dPick,
    nbHexToRgb
  };
});
