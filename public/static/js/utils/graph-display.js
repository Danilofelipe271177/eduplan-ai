/**
 * Tokens de Exibição do Grafo Cognitivo (Estilo Obsidian)
 * Funções puras, sem dependências externas, testáveis em Jest e navegador.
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

  // Raio do nó raiz (Soma Cerebral da Turma) — 18px no estilo Obsidian v2 (Task 4)
  const ROOT_RADIUS = 8.5;

  /**
   * Trunca um rótulo para caber sob o disco sem virar pílula gigante.
   * Texto dentro do limite volta igual; acima disso vira slice + reticência
   * com length === max.
   *
   * @param {string} text Texto original do rótulo
   * @param {number} [max=22] Tamanho máximo (contando a reticência)
   * @returns {string}
   */
  function nbTruncateLabel(text, max = 22) {
    const str = String(text == null ? '' : text);
    return str.length <= max ? str : str.slice(0, max - 1) + '…';
  }

  /**
   * Raio de exibição de um nó satélite por grau de conexão (nº de arestas
   * incidentes): 0→5 … 8+→11.8 (teto). Nós mais conectados, discos maiores;
   * escala menor que a antiga (7–14.2) para o look Obsidian (Task 4).
   *
   * @param {number} degree Grau de conexão do nó
   * @returns {number}
   */
  function nbRadiusByDegree(degree) {
    return 3.2 + Math.min(Math.max(degree, 0), 9) * 0.55;
  }

  // Folga extra de colisão para o rótulo sob o disco (Task 3; consumida pela Task 6)
  const LABEL_COLLISION_PAD = 14;

  /**
   * Raio de colisão EFETIVO de um nó: raio de exibição + folga para o rótulo.
   * A Task 6 consome como nbCollisionRadius(nbRadiusByDegree(degree)).
   *
   * @param {number} radius Raio de exibição do nó
   * @param {number} [pad=LABEL_COLLISION_PAD] Folga adicional do rótulo
   * @returns {number}
   */
  function nbCollisionRadius(radius, pad = LABEL_COLLISION_PAD) {
    return radius + pad;
  }

  // Limiar de zoom para rótulos sem prioridade (Task 4): abaixo disso, só
  // hover/seleção/busca/vizinhança/raiz revelam o rótulo. Exportado para a Task 6.
  const LABEL_ZOOM_MIN = 0.85;

  // Piso de legibilidade do disco no papel (Task 8): com os raios Obsidian da
  // Task 4 (5–11.8), discos < 7px saem ilegíveis no A4 paisagem impresso/exportado.
  const PRINT_MIN_RADIUS = 7;

  /**
   * Eleva o atributo `r` dos discos de nó (circle.graph-node-disk) para o piso
   * legível na impressão/PDF (Task 8). Nós maiores ficam como estão. Aplicado:
   * (a) no DOM vivo pelo handlePrintGraph durante body.graph-printing — use a
   * lista retornada para restaurar; (b) nos clones de _exportGraphSvg/
   * _rasterGraphSvg (exports.js) — a lista é simplesmente descartada.
   *
   * @param {Element|null} rootEl Raiz da busca (SVG vivo ou clone); null/inválido → []
   * @param {number} [minRadius=PRINT_MIN_RADIUS] Piso de raio efetivo
   * @returns {Array<{el: Element, prev: string}>} Alterações feitas (p/ restauração)
   */
  function nbElevateNodeRadii(rootEl, minRadius = PRINT_MIN_RADIUS) {
    const changes = [];
    if (!rootEl || typeof rootEl.querySelectorAll !== 'function') return changes;
    rootEl.querySelectorAll('circle.graph-node-disk').forEach((circle) => {
      const cur = parseFloat(circle.getAttribute('r'));
      if (!isFinite(cur) || cur >= minRadius) return;
      changes.push({ el: circle, prev: circle.getAttribute('r') });
      circle.setAttribute('r', String(minRadius));
    });
    return changes;
  }

  /**
   * Regra híbrida de visibilidade do rótulo (spec, seção 1; Task 4): oculto
   * por padrão; visível quando zoom >= LABEL_ZOOM_MIN (1.25) OU prioridade
   * (hover, seleção, vizinhança focal, busca combinada ou raiz) — NUNCA
   * quando o nó está esmaecido (isDimmed).
   *
   * `zoom` é o ÚLTIMO parâmetro (a Task 6 passa graphZoom); undefined ≡ 1.0,
   * então chamadas antigas (só opts) ficam só-prioridade até a Task 6.
   * Os campos `zoom`/`threshold` de opts legados não são mais lidos.
   *
   * @param {Object} [opts] { isHovered, isSelected, isFocalConnected, isRoot,
   *                          isSearchActive, isSearchMatched, isDimmed }
   * @param {number} [zoom=1] Zoom atual do canvas (regra: Number(zoom ?? 1) >= 1.25)
   * @returns {boolean}
   */
  function nbLabelVisible(opts, zoom) {
    const o = opts || {};
    if (o.isDimmed) return false;
    if (
      o.isHovered ||
      o.isSelected ||
      o.isFocalConnected ||
      o.isRoot ||
      !!(o.isSearchActive && o.isSearchMatched)
    ) {
      return true;
    }
    return Number(zoom ?? 1) >= LABEL_ZOOM_MIN;
  }

  // Opacidade base da aresta em repouso (Task 4 — passe visual Obsidian): era
  // 0.25 no render inline; agora centralizada aqui (0.18, mais discreta).
  const nbBaseEdgeOpacity = 0.32;

  /**
   * Opacidade de stroke de uma aresta (Task 4 — visual Obsidian, valores
   * pinados pela spec): base 0.18, realce (focal/seleção) 0.85, esmaecida 0.10.
   *
   * Precedência: isFocal → 0.85; senão isDimmed → 0.10; senão isHighlighted →
   * 0.85; senão base 0.18 (nbBaseEdgeOpacity). Consumida pelo render das arestas
   * em SecondBrain.jsx com fallback para a cadeia antiga se o script não carregar.
   *
   * @param {Object} [opts] { isFocal, isDimmed, isHighlighted } (flags truthy)
   * @returns {number}
   */
  function nbEdgeOpacity(opts) {
    const o = opts || {};
    if (o.isFocal) return 0.85;
    if (o.isDimmed) return 0.10;
    if (o.isHighlighted) return 0.85;
    return nbBaseEdgeOpacity;
  }

  /**
   * Fade de rótulo por zoom (assinatura Obsidian): zoom out apaga primeiro
   * os nós de menor grau; hover/seleção/raiz mantêm opacidade cheia.
   */
  function nbLabelOpacity(opts, zoom, degree) {
    const o = opts || {};
    if (o.isHovered || o.isSelected || o.isRoot || o.isFocalConnected) return 1;
    const z = Number(zoom ?? 1);
    const start = 0.45 + Math.max(0, 4 - Math.min(degree || 0, 4)) * 0.09;
    return Math.max(0, Math.min(1, (z - start) / 0.45));
  }

  // Medidas do rótulo em unidades do viewBox (fonte 12px/500, textAnchor
  // middle, desenhado a `r + 14` abaixo do centro do nó). Calibrado com o
  // getBBox() medido em 390x844: a caixa alta do glifo (com o contorno de 3)
  // tem ~15 unidades de altura e a largura varia por classe de caractere —
  // maiúscula/dígito ~8.1, minúscula/acentuada ~6.8, espaço 3.4, pontuação 4.2.
  // Uma média única por caractere (6.8) superestimava títulos longos em ~20
  // unidades e escondia rótulos que não se sobrepunham.
  const LABEL_BOX_ASCENT = 13;
  const LABEL_BOX_DESCENT = 4;
  const LABEL_BOX_PAD = 2;
  const LABEL_BOX_OFFSET_Y = 14;
  const LABEL_WIDTH_UPPER = 7.6;
  const LABEL_WIDTH_LOWER = 5.9;
  const LABEL_WIDTH_SPACE = 3.2;
  const LABEL_WIDTH_PUNCT = 4.0;

  /**
   * Largura estimada do texto em unidades do viewBox (ver constantes acima).
   *
   * @param {string} text
   * @returns {number}
   */
  function nbLabelTextWidth(text) {
    let width = 0;
    const str = String(text || '');
    for (let i = 0; i < str.length; i += 1) {
      const ch = str[i];
      if (ch === ' ') width += LABEL_WIDTH_SPACE;
      else if (/[A-Z0-9À-ÖØ-Þ]/.test(ch)) width += LABEL_WIDTH_UPPER;
      else if (/[.,:;!|'’"()\[\]/\-–—]/.test(ch)) width += LABEL_WIDTH_PUNCT;
      else width += LABEL_WIDTH_LOWER;
    }
    return width;
  }

  /**
   * Caixa (AABB) que o rótulo ocupa no espaço do viewBox. O `<text>` não tem
   * `y`: a linha de base fica no ponto de translação (`y + r + 14`), então o
   * glifo sobe ~9 unidades e desce ~3.
   *
   * @param {{x:number,y:number,r:number,text:string}} item
   * @returns {{x1:number,y1:number,x2:number,y2:number}}
   */
  function nbLabelBox(item) {
    const src = item || {};
    const halfW = nbLabelTextWidth(src.text) / 2 + LABEL_BOX_PAD;
    const baseline = Number(src.y || 0) + Number(src.r || 0) + LABEL_BOX_OFFSET_Y;
    return {
      x1: Number(src.x || 0) - halfW,
      x2: Number(src.x || 0) + halfW,
      y1: baseline - LABEL_BOX_ASCENT - LABEL_BOX_PAD,
      y2: baseline + LABEL_BOX_DESCENT + LABEL_BOX_PAD
    };
  }

  /**
   * Resolve sobreposição de rótulos: rótulos visíveis disputam espaço no
   * mesmo espaço do viewBox (o zoom escala texto E posições juntos, então a
   * colisão é invariante ao zoom — só a quantidade de texto exibida resolve).
   * Ordem gulosa por prioridade (raiz > seleção > hover > busca > vizinhança >
   * grau); quem colidir com um rótulo já aceito é OCULTADO.
   *
   * @param {Array<{id:string,x:number,y:number,r:number,text:string,priority?:number,visible?:boolean}>} items
   * @returns {{visible: Set<string>, hidden: Set<string>}}
   */
  function nbPlanLabels(items) {
    const list = (Array.isArray(items) ? items : []).filter(
      (it) => it && it.id != null && it.visible !== false && String(it.text || '').length > 0
    );
    const ordered = [...list].sort((a, b) => {
      const pa = Number(a.priority) || 0;
      const pb = Number(b.priority) || 0;
      if (pb !== pa) return pb - pa;
      return String(a.id).localeCompare(String(b.id));
    });
    const visible = new Set();
    const hidden = new Set();
    const boxes = [];
    ordered.forEach((it) => {
      const box = nbLabelBox(it);
      const collides = boxes.some(
        (b) => box.x1 < b.x2 && b.x1 < box.x2 && box.y1 < b.y2 && b.y1 < box.y2
      );
      if (collides) {
        hidden.add(it.id);
        return;
      }
      boxes.push(box);
      visible.add(it.id);
    });
    return { visible, hidden };
  }

  return {
    nbTruncateLabel,
    nbRadiusByDegree,
    nbLabelVisible,
    nbLabelOpacity,
    nbLabelBox,
    nbPlanLabels,
    nbCollisionRadius,
    nbElevateNodeRadii,
    nbEdgeOpacity,
    nbBaseEdgeOpacity,
    LABEL_COLLISION_PAD,
    LABEL_ZOOM_MIN,
    PRINT_MIN_RADIUS,
    ROOT_RADIUS
  };
});
