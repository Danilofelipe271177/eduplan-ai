/**
 * Motor de Física e Interatividade do Grafo Cognitivo (Estilo Obsidian)
 * Funções matemáticas puras, sem dependências externas, testáveis em Jest e navegador.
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

  const DEFAULT_CONFIG = {
    charge: -1400,         // Força de repulsão entre nós (Coulomb)
    linkDistance: 110,     // Distância ideal de repouso das conexões (molas)
    linkStrength: 0.08,    // Constante elástica da mola
    centerGravity: 0.02,   // Atração em direção ao centro do canvas
    friction: 0.82,        // Amortecimento de velocidade por frame
    minDistance: 30,       // Distância mínima para evitar singularidade de divisão por zero
    center: { x: 450, y: 280 },
    bounds: { minX: 95, maxX: 805, minY: 50, maxY: 470 }
  };

  const COLLISION_PADDING = 20; // Folga extra entre raios ao resolver colisões
  const FALLBACK_RADIUS = 8;    // Raio padrão para nós sem entrada no mapa de raios

  /**
   * Inicializa o estado da simulação (posições e velocidades) para os nós do grafo.
   * Nós sem coordenada própria caem no centro configurado; velocidades começam em zero.
   *
   * @param {Array} nodes Lista de nós
   * @param {Array} edges Lista de arestas (assinatura reservada para layouts futuros)
   * @param {Object} customConfig Configurações parciais de física
   * @returns {{ positions: Object, velocities: Object }}
   */
  function nbInitSimulation(nodes, edges, customConfig) {
    const cfg = Object.assign({}, DEFAULT_CONFIG, customConfig || {});
    const positions = {};
    const velocities = {};
    (nodes || []).forEach((n) => {
      const baseX = Number.isFinite(n.x) ? n.x : cfg.center.x;
      const baseY = Number.isFinite(n.y) ? n.y : cfg.center.y;
      const clamped = clampPos(baseX, baseY, cfg.bounds);
      positions[n.id] = { x: clamped.x, y: clamped.y };
      velocities[n.id] = { vx: 0, vy: 0 };
    });
    return { positions, velocities };
  }

  /**
   * Clampa uma posição (x, y) aos limites do canvas.
   */
  function clampPos(x, y, bounds) {
    const b = bounds || DEFAULT_CONFIG.bounds;
    return {
      x: Math.min(b.maxX, Math.max(b.minX, x)),
      y: Math.min(b.maxY, Math.max(b.minY, y))
    };
  }

  /**
   * Executa um passo da simulação de forças (Force-Directed Graph).
   *
   * @param {Array} nodes Lista de nós visíveis
   * @param {Array} edges Lista de arestas visíveis
   * @param {Object} positions Mapa { [nodeId]: { x, y } }
   * @param {Object} velocities Mapa { [nodeId]: { vx, vy } }
   * @param {Object} customConfig Configurações parciais de física
   * @param {string|null} pinnedNodeId ID do nó sob arrasto manual (ignora forças sobre ele)
   * @param {Object} [radii] Mapa opcional { [nodeId]: raio de exibição }; quando não vazio,
   *                         resolve colisões raio-a-raio após a integração (energia inalterada)
   * @returns {{ positions: Object, velocities: Object, totalEnergy: number }}
   */
  function nbStepSimulation(nodes, edges, positions, velocities, customConfig, pinnedNodeId, alphaParam, radii) {
    const cfg = Object.assign({}, DEFAULT_CONFIG, customConfig || {});
    const alpha = typeof alphaParam === 'number' ? alphaParam : 1.0;
    const nodeCount = (nodes || []).length;
    if (nodeCount === 0 || alpha <= 0.005) {
      return { positions: positions || {}, velocities: velocities || {}, totalEnergy: 0 };
    }

    const nextPos = {};
    const nextVel = {};
    const forces = {};

    // Inicializa forças e posições base
    for (let i = 0; i < nodeCount; i++) {
      const n = nodes[i];
      const curPos = (positions && positions[n.id]) || { x: n.x || cfg.center.x, y: n.y || cfg.center.y };
      const curVel = (velocities && velocities[n.id]) || { vx: 0, vy: 0 };
      nextPos[n.id] = { x: curPos.x, y: curPos.y };
      nextVel[n.id] = { vx: curVel.vx, vy: curVel.vy };
      forces[n.id] = { fx: 0, fy: 0 };
    }

    // 1. FORÇA DE REPULSÃO (Coulomb / N-corpos)
    for (let i = 0; i < nodeCount; i++) {
      const idA = nodes[i].id;
      const posA = nextPos[idA];

      for (let j = i + 1; j < nodeCount; j++) {
        const idB = nodes[j].id;
        const posB = nextPos[idB];

        let dx = posB.x - posA.x;
        let dy = posB.y - posA.y;
        let dist = Math.hypot(dx, dy);

        if (dist < 0.001) {
          // Pequena perturbação angular determinística (ângulo áureo por índice) — nunca Math.random
          const angle = i * 2.39996;
          dx = Math.cos(angle);
          dy = Math.sin(angle);
          dist = Math.hypot(dx, dy) || 1;
        }

        const effectiveDist = Math.max(dist, cfg.minDistance);
        // Força repulsiva: F = -charge / (d^2) * alpha
        const force = (-cfg.charge / (effectiveDist * effectiveDist)) * alpha;
        const fx = (dx / dist) * force;
        const fy = (dy / dist) * force;

        forces[idA].fx -= fx;
        forces[idA].fy -= fy;
        forces[idB].fx += fx;
        forces[idB].fy += fy;
      }
    }

    // 2. FORÇA DAS MOLAS NAS ARESTAS (Hooke)
    const edgeCount = (edges || []).length;
    for (let i = 0; i < edgeCount; i++) {
      const e = edges[i];
      const sId = e.source;
      const tId = e.target;
      if (!nextPos[sId] || !nextPos[tId]) continue;

      const pS = nextPos[sId];
      const pT = nextPos[tId];

      const dx = pT.x - pS.x;
      const dy = pT.y - pS.y;
      const dist = Math.hypot(dx, dy) || 0.001;

      // Diferença em relação ao comprimento de repouso da mola * alpha
      const delta = dist - cfg.linkDistance;
      const springF = delta * cfg.linkStrength * alpha;
      const fx = (dx / dist) * springF;
      const fy = (dy / dist) * springF;

      forces[sId].fx += fx;
      forces[sId].fy += fy;
      forces[tId].fx -= fx;
      forces[tId].fy -= fy;
    }

    // 3. GRAVIDADE CENTRAL & INTEGRAÇÃO DE VELOCIDADE
    let totalEnergy = 0;

    for (let i = 0; i < nodeCount; i++) {
      const id = nodes[i].id;
      if (id === pinnedNodeId) {
        // Nó arrastado manualmente não é movido pela física
        nextVel[id] = { vx: 0, vy: 0 };
        continue;
      }

      // Gravidade para o baricentro * alpha
      const toCenterX = cfg.center.x - nextPos[id].x;
      const toCenterY = cfg.center.y - nextPos[id].y;
      forces[id].fx += toCenterX * cfg.centerGravity * alpha;
      forces[id].fy += toCenterY * cfg.centerGravity * alpha;

      // Integração: v = (v + F) * atrito
      let vx = (nextVel[id].vx + forces[id].fx) * cfg.friction;
      let vy = (nextVel[id].vy + forces[id].fy) * cfg.friction;

      // Limite máximo de velocidade (evita instabilidade numérica)
      const speed = Math.hypot(vx, vy);
      const MAX_SPEED = 24;
      if (speed > MAX_SPEED) {
        vx = (vx / speed) * MAX_SPEED;
        vy = (vy / speed) * MAX_SPEED;
      }

      nextVel[id] = { vx, vy };
      const clamped = clampPos(nextPos[id].x + vx, nextPos[id].y + vy, cfg.bounds);
      nextPos[id] = clamped;

      totalEnergy += Math.abs(vx) + Math.abs(vy);
    }

    // 4. COLISÃO RAIO-A-RAIO (pós-integração, apenas quando raios foram fornecidos)
    let finalPositions = nextPos;
    if (radii && typeof radii === 'object' && Object.keys(radii).length > 0) {
      finalPositions = nbResolveCollisions(nodes, nextPos, radii, customConfig, pinnedNodeId);
    }

    return {
      positions: finalPositions,
      velocities: nextVel,
      totalEnergy
    };
  }

  /**
   * Retorna o raio de colisão de um nó, com fallback para nós ausentes no mapa.
   */
  function collisionRadiusFor(radii, id) {
    const r = radii ? radii[id] : undefined;
    return (typeof r === 'number' && Number.isFinite(r) && r >= 0) ? r : FALLBACK_RADIUS;
  }

  /**
   * Resolve colisões raio-a-raio entre nós (estilo Obsidian). Função pura: não muta
   * a entrada e retorna um NOVO mapa de posições clampado em cfg.bounds.
   *
   * Para cada par i<j com distância menor que rA + rB + COLLISION_PADDING, empurra
   * ambos ao longo do eixo, cada um metade do overlap. Se um nó está em
   * pinnedNodeId, ele não se move e o outro recebe a correção integral.
   * Sobreposição total (dist < 0.001) usa jitter determinístico por índice
   * (ângulo áureo i * 2.39996) — nunca Math.random.
   *
   * @param {Array} nodes Lista de nós visíveis
   * @param {Object} positions Mapa { [nodeId]: { x, y } }
   * @param {Object} radii Mapa { [nodeId]: raio de exibição } (fallback 8 quando ausente)
   * @param {Object} customConfig Configurações parciais de física (fornece bounds)
   * @param {string|null} pinnedNodeId ID do nó fixado (sob arrasto manual)
   * @returns {Object} NOVO mapa { [nodeId]: { x, y } }
   */
  function nbResolveCollisions(nodes, positions, radii, customConfig, pinnedNodeId) {
    const cfg = Object.assign({}, DEFAULT_CONFIG, customConfig || {});
    const nodeList = nodes || [];
    const nextPos = {};

    // Copia as posições de entrada (não muta a entrada; retorna novo mapa)
    nodeList.forEach((n) => {
      const p = (positions && positions[n.id]) || { x: n.x || cfg.center.x, y: n.y || cfg.center.y };
      nextPos[n.id] = { x: p.x, y: p.y };
    });

    // radii ausente/inválido: retorna posições inalteradas
    if (!radii || typeof radii !== 'object') {
      return nextPos;
    }

    for (let i = 0; i < nodeList.length; i++) {
      const idA = nodeList[i].id;
      const rA = collisionRadiusFor(radii, idA);

      for (let j = i + 1; j < nodeList.length; j++) {
        const idB = nodeList[j].id;
        const rB = collisionRadiusFor(radii, idB);
        const posA = nextPos[idA];
        const posB = nextPos[idB];

        const dx = posB.x - posA.x;
        const dy = posB.y - posA.y;
        const dist = Math.hypot(dx, dy);
        const minDist = rA + rB + COLLISION_PADDING;
        if (dist >= minDist) continue;

        let ux;
        let uy;
        if (dist < 0.001) {
          // Jitter determinístico (ângulo áureo por índice) — nunca Math.random
          const angle = i * 2.39996;
          ux = Math.cos(angle);
          uy = Math.sin(angle);
        } else {
          ux = dx / dist;
          uy = dy / dist;
        }

        const push = (minDist - dist) / 2;
        const aPinned = idA === pinnedNodeId;
        const bPinned = idB === pinnedNodeId;

        if (aPinned && bPinned) {
          continue; // Ambos fixados: nada a fazer
        }

        if (aPinned || bPinned) {
          // Nó fixado não se move; o outro recebe a correção integral
          const target = aPinned ? posB : posA;
          const sign = aPinned ? 1 : -1;
          target.x += sign * ux * minDist;
          target.y += sign * uy * minDist;
        } else {
          posA.x -= ux * push;
          posA.y -= uy * push;
          posB.x += ux * push;
          posB.y += uy * push;
        }
      }
    }

    // Clampa o resultado nos limites do canvas (nó fixado permanece onde está)
    for (let i = 0; i < nodeList.length; i++) {
      const id = nodeList[i].id;
      if (id === pinnedNodeId) continue;
      nextPos[id] = clampPos(nextPos[id].x, nextPos[id].y, cfg.bounds);
    }

    return nextPos;
  }

  /**
   * Espalhamento inicial determinístico em espiral áurea de Vogel (Task 3).
   * Nós novos nunca nascem empilhados no centro: o i-ésimo id (ordem do array)
   * recebe a posição i da espiral — raio r = 0.42 * min(boundsW, boundsH) *
   * sqrt((i + 0.5) / n) e ângulo áureo i * 2.39996 (mesmo padrão determinístico
   * do jitter de nbResolveCollisions). Posição clampada em cfg.bounds com inset
   * de 20px. Função pura: sem Math.random, sem efeitos colaterais.
   *
   * @param {Array<string>} ids IDs dos nós, na ordem do array
   * @param {Object} [cfg] Configuração de física (usa center e bounds; default DEFAULT_CONFIG)
   * @returns {Object} Mapa { [id]: { x, y } }
   */
  function nbSpreadPositions(ids, cfg) {
    const config = Object.assign({}, DEFAULT_CONFIG, cfg || {});
    const list = ids || [];
    const n = list.length;
    const b = config.bounds || DEFAULT_CONFIG.bounds;
    const inset = 20;
    const minX = b.minX + inset;
    const maxX = b.maxX - inset;
    const minY = b.minY + inset;
    const maxY = b.maxY - inset;
    const boundsW = b.maxX - b.minX;
    const boundsH = b.maxY - b.minY;
    const goldenAngle = 2.39996; // ângulo áureo (rad), determinístico

    const positions = {};
    for (let i = 0; i < n; i++) {
      const r = 0.42 * Math.min(boundsW, boundsH) * Math.sqrt((i + 0.5) / n);
      const angle = i * goldenAngle;
      const x = Math.min(maxX, Math.max(minX, config.center.x + r * Math.cos(angle)));
      const y = Math.min(maxY, Math.max(minY, config.center.y + r * Math.sin(angle)));
      positions[list[i]] = { x, y };
    }
    return positions;
  }

  /**
   * Valida uma posição salva: objeto com x e y ambos finite. Rejeita NaN,
   * undefined, null e strings numéricas (Number.isFinite não coerciona).
   * Função pura: não muta a entrada.
   *
   * @param {*} pos Posição salva candidata
   * @returns {boolean} true sse pos é um objeto com x e y finite
   */
  function nbValidSavedPosition(pos) {
    return !!pos && typeof pos === 'object'
      && Number.isFinite(pos.x)
      && Number.isFinite(pos.y);
  }

  /**
   * Semente em espiral áurea de Vogel para os nós SEM posição salva válida
   * (base da correção do band formula: nós nunca nascem empilhados em
   * coordenadas idênticas). Ids com posição salva finite ficam de fora da
   * semente; os demais recebem a espiral de nbSpreadPositions na ordem do
   * array `nodes` — mesma entrada → mesma saída (sem Math.random). Função
   * pura: não muta `nodes` nem `savedPositions`.
   *
   * @param {Array} nodes Lista de nós (cada um com .id)
   * @param {Object} [savedPositions] Mapa { [id]: { x, y } } de posições salvas
   * @returns {Object} Mapa { [id]: { x, y } } apenas para ids sem salvo válido
   */
  function nbSeedUnsavedPositions(nodes, savedPositions) {
    const saved = savedPositions || {};
    const unsavedIds = [];
    (nodes || []).forEach((n) => {
      const id = n ? n.id : undefined;
      if (id === undefined || id === null) return;
      if (!nbValidSavedPosition(saved[id])) unsavedIds.push(id);
    });
    if (unsavedIds.length === 0) return {};
    return nbSpreadPositions(unsavedIds);
  }

  /**
   * Decide o reaquecimento da simulação comparando os CONJUNTOS de ids antes
   * e depois de uma mudança de dados (ordem irrelevante): reheat=true sse
   * nextIds contém algum id novo em relação a prevIds — ids removidos apenas
   * não reaquecem. Puro (não muta as entradas); quando reheat é false o alpha
   * permanece 1 (simulação segue o resfriamento normal).
   *
   * @param {Array<string>} prevIds IDs visíveis antes
   * @param {Array<string>} nextIds IDs visíveis depois
   * @param {number} [reheatAlpha=0.5] Alpha de reaquecimento quando há id novo
   * @returns {{ reheat: boolean, alpha: number }}
   */
  function nbShouldReheat(prevIds, nextIds, reheatAlpha = 0.5) {
    const prev = new Set(prevIds || []);
    const next = new Set(nextIds || []);
    let reheat = false;
    for (const id of next) {
      if (!prev.has(id)) {
        reheat = true;
        break;
      }
    }
    return { reheat, alpha: reheat ? reheatAlpha : 1 };
  }

  /**
   * Retorna o conjunto de IDs de nós conectados diretamente a um nó (1º grau / vizinhança).
   * Inclui o próprio nó na lista.
   *
   * @param {string} nodeId ID do nó focado
   * @param {Array} edges Lista de arestas visíveis
   * @returns {Set<string>}
   */
  function nbGetConnectedNodeIds(nodeId, edges) {
    const connected = new Set();
    if (!nodeId) return connected;
    connected.add(nodeId);

    (edges || []).forEach(e => {
      if (e.source === nodeId) {
        connected.add(e.target);
      } else if (e.target === nodeId) {
        connected.add(e.source);
      }
    });

    return connected;
  }

  /**
   * Filtra nós por termo de busca em tempo real.
   * Procura em título, linhas de título, código BNCC, subtítulo e descrição.
   *
   * @param {Array} nodes Lista de nós
   * @param {string} query Texto pesquisado
   * @returns {Set<string>} Conjunto de IDs dos nós correspondentes
   */
  function nbFilterNodesBySearch(nodes, query) {
    const matched = new Set();
    const q = (query || '').trim().toLowerCase();
    if (!q) {
      // Se não há busca, todos combinam
      (nodes || []).forEach(n => matched.add(n.id));
      return matched;
    }

    (nodes || []).forEach(n => {
      const matchTitle = (n.title || '').toLowerCase().includes(q);
      const matchCode = (n.code || '').toLowerCase().includes(q);
      const matchSub = (n.subtitle || '').toLowerCase().includes(q);
      const matchDesc = (n.desc || '').toLowerCase().includes(q);
      const matchLines = (n.titleLines || []).some(l => (l || '').toLowerCase().includes(q));

      if (matchTitle || matchCode || matchSub || matchDesc || matchLines) {
        matched.add(n.id);
      }
    });

    return matched;
  }

  return {
    DEFAULT_CONFIG,
    nbInitSimulation,
    nbStepSimulation,
    nbGetConnectedNodeIds,
    nbFilterNodesBySearch,
    nbResolveCollisions,
    nbSpreadPositions,
    nbSeedUnsavedPositions,
    nbValidSavedPosition,
    nbShouldReheat,
    COLLISION_PADDING
  };
});
