"use strict";

// ============================================================
// GRAFO 3D DO CADERNO — prévia aprovável (2026-12-23).
// WebGL escrito à mão, sem biblioteca: esferas sombreadas no
// fragment shader (luz + especular + halo), ligações curvas,
// sinapses viajando em profundidade e rótulos HTML projetados.
// Mesmos nós/cores/seleção do 2D; busca e filtros continuam
// valendo porque quem filtra é o SecondBrain. Sem WebGL ou em
// aparelho fraco, avisa o pai (onUnsupported) e o 2D assume.
// Matemática pura em utils/graph-3d.js.
// ============================================================
(function () {
  'use strict';

  var POINT_VS = ['attribute vec3 aPos;', 'attribute vec3 aColor;', 'attribute float aSize;', 'attribute float aAlpha;', 'attribute float aMode;', 'varying vec3 vColor;', 'varying float vAlpha;', 'varying float vMode;', 'void main() {', '  vColor = aColor; vAlpha = aAlpha; vMode = aMode;', '  gl_Position = vec4(aPos, 1.0);', '  gl_PointSize = aSize;', '}'].join('\n');
  var POINT_FS = ['precision mediump float;', 'varying vec3 vColor;', 'varying float vAlpha;', 'varying float vMode;', 'void main() {', '  vec2 uv = gl_PointCoord * 2.0 - 1.0;', '  float r2 = dot(uv, uv);', '  if (r2 > 1.0) discard;', '  float r = sqrt(r2);', '  if (vMode > 1.5) {',
  // anel de seleção/hover
  '    float ring = smoothstep(0.72, 0.86, r) * (1.0 - smoothstep(0.94, 1.0, r));', '    gl_FragColor = vec4(vColor, ring * vAlpha);', '    return;', '  }', '  if (vMode > 0.5) {',
  // halo luminoso
  '    float glow = pow(1.0 - r, 2.4);', '    gl_FragColor = vec4(vColor, glow * vAlpha);', '    return;', '  }', '  vec3 n = vec3(uv.x, -uv.y, sqrt(max(0.0, 1.0 - r2)));', '  vec3 lightDir = normalize(vec3(-0.45, 0.65, 0.75));', '  float diffuse = max(dot(n, lightDir), 0.0);', '  vec3 halfDir = normalize(lightDir + vec3(0.0, 0.0, 1.0));', '  float spec = pow(max(dot(n, halfDir), 0.0), 42.0);', '  float rim = pow(1.0 - n.z, 2.6);', '  vec3 col = vColor * (0.34 + 0.78 * diffuse) + spec * 0.55 + vColor * rim * 0.85;', '  float edge = 1.0 - smoothstep(0.92, 1.0, r);', '  gl_FragColor = vec4(col, vAlpha * edge);', '}'].join('\n');
  var LINE_VS = ['attribute vec3 aPos;', 'attribute vec4 aColor;', 'varying vec4 vColor;', 'void main() { vColor = aColor; gl_Position = vec4(aPos, 1.0); }'].join('\n');
  var LINE_FS = ['precision mediump float;', 'varying vec4 vColor;', 'void main() { gl_FragColor = vColor; }'].join('\n');
  var TYPE_COLORS = {
    root: '#1c9cf0',
    bncc: '#1c9cf0',
    dua: '#00b87a',
    methodology: '#f7b928',
    note: '#f59e0b',
    subnote: '#e0245e',
    concept: '#8b5cf6',
    plan: '#8b5cf6',
    cross: '#38bdf8'
  };
  function compile(gl, type, source) {
    var shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return null;
    return shader;
  }
  function program(gl, vs, fs) {
    var v = compile(gl, gl.VERTEX_SHADER, vs);
    var f = compile(gl, gl.FRAGMENT_SHADER, fs);
    if (!v || !f) return null;
    var p = gl.createProgram();
    gl.attachShader(p, v);
    gl.attachShader(p, f);
    gl.linkProgram(p);
    return gl.getProgramParameter(p, gl.LINK_STATUS) ? p : null;
  }
  window.Graph3D = function Graph3D(props) {
    var nodes = props.nodes || [];
    var edges = props.edges || [];
    var wrapRef = React.useRef(null);
    var canvasRef = React.useRef(null);
    var labelRefs = React.useRef({});
    var projectedRef = React.useRef([]);
    var cameraRef = React.useRef({
      yaw: -0.42,
      pitch: 0.34,
      dist: 7.4,
      vYaw: 0,
      vPitch: 0,
      lastTouch: 0
    });
    var dataRef = React.useRef(props);
    dataRef.current = props;
    var unsupportedRef = React.useRef(props.onUnsupported);
    unsupportedRef.current = props.onUnsupported;
    var layout = React.useMemo(function () {
      if (typeof window.nbGraph3dLayout !== 'function') return {};
      return window.nbGraph3dLayout(nodes, props.positions || {}, props.radii || {});
      // positions/radii entram pela assinatura dos nós: a física pausa no 3D,
      // então o arranjo não muda embaixo da câmera.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [nodes.map(function (n) {
      return n.id;
    }).join('|')]);
    var layoutRef = React.useRef(layout);
    layoutRef.current = layout;
    // Enquadra pela extensão real da rede: turma pequena chega perto,
    // rede grande afasta — "Ajustar rede" volta para este enquadramento.
    var fitDistRef = React.useRef(6.4);
    var fittedRef = React.useRef(false);

    // Comandos da commandbar/dock: recentralizar e zoom por botão.
    var seenReset = React.useRef(props.resetNonce || 0);
    React.useEffect(function () {
      if ((props.resetNonce || 0) === seenReset.current) return;
      seenReset.current = props.resetNonce;
      cameraRef.current.yaw = -0.42;
      cameraRef.current.pitch = 0.34;
      cameraRef.current.dist = fitDistRef.current;
      cameraRef.current.vYaw = 0;
      cameraRef.current.vPitch = 0;
    }, [props.resetNonce]);
    var seenZoom = React.useRef(props.zoomNonce || 0);
    React.useEffect(function () {
      if ((props.zoomNonce || 0) === seenZoom.current) return;
      seenZoom.current = props.zoomNonce;
      var dir = props.zoomDirection || 0;
      cameraRef.current.dist = Math.max(4.2, Math.min(11, cameraRef.current.dist * (dir > 0 ? 0.86 : 1.16)));
    }, [props.zoomNonce, props.zoomDirection]);
    React.useEffect(function () {
      var wrap = wrapRef.current;
      var canvas = canvasRef.current;
      if (!wrap || !canvas) return undefined;
      var gl = null;
      try {
        gl = canvas.getContext('webgl', {
          alpha: true,
          antialias: true,
          depth: true
        }) || canvas.getContext('experimental-webgl');
      } catch (_) {
        gl = null;
      }
      if (!gl) {
        if (unsupportedRef.current) unsupportedRef.current('sem-webgl');
        return undefined;
      }
      var pointProg = program(gl, POINT_VS, POINT_FS);
      var lineProg = program(gl, LINE_VS, LINE_FS);
      if (!pointProg || !lineProg) {
        if (unsupportedRef.current) unsupportedRef.current('shader');
        return undefined;
      }
      var pointBuffer = gl.createBuffer();
      var lineBuffer = gl.createBuffer();
      var onContextLost = function (e) {
        e.preventDefault();
        if (unsupportedRef.current) unsupportedRef.current('contexto-perdido');
      };
      canvas.addEventListener('webglcontextlost', onContextLost);
      var width = 300;
      var height = 300;
      var dpr = Math.min(2, window.devicePixelRatio || 1);
      var resize = function () {
        var rect = wrap.getBoundingClientRect();
        width = Math.max(50, rect.width);
        height = Math.max(50, rect.height);
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
        gl.viewport(0, 0, canvas.width, canvas.height);
        // A focal usa a menor dimensão: a mesma distância enquadra
        // desktop e celular sem afastar demais no mobile.
        fitDistRef.current = 6.4;
        if (!fittedRef.current) {
          fittedRef.current = true;
          cameraRef.current.dist = fitDistRef.current;
        }
      };
      resize();
      var observer = null;
      if (typeof ResizeObserver !== 'undefined') {
        observer = new ResizeObserver(resize);
        observer.observe(wrap);
      } else {
        window.addEventListener('resize', resize);
      }

      // Estrelas de fundo determinísticas (profundidade sem custo).
      var stars = [];
      for (var si = 0; si < 240; si += 1) {
        var h1 = window.nbHash01 ? window.nbHash01('star-' + si) : Math.random();
        var h2 = window.nbHash01 ? window.nbHash01('star-y-' + si) : Math.random();
        var h3 = window.nbHash01 ? window.nbHash01('star-z-' + si) : Math.random();
        var theta = h1 * Math.PI * 2;
        var phi = Math.acos(2 * h2 - 1);
        var radius = 9.5 + h3 * 4;
        stars.push({
          x: radius * Math.sin(phi) * Math.cos(theta),
          y: radius * Math.cos(phi) * 0.7,
          z: radius * Math.sin(phi) * Math.sin(theta),
          a: 0.1 + h3 * 0.32,
          s: 1 + h1 * 1.6
        });
      }
      var raf = 0;
      var lastTime = performance.now();
      var draw = function (now) {
        raf = requestAnimationFrame(draw);
        if (document.hidden) {
          lastTime = now;
          return;
        }
        var dt = Math.min(0.05, (now - lastTime) / 1000);
        lastTime = now;
        var data = dataRef.current;
        var lay = layoutRef.current;
        var cam = cameraRef.current;
        var motionOk = data.motionOk !== false;

        // Inércia + giro idle lento (só com movimento permitido e sem toque recente).
        cam.yaw += cam.vYaw * dt;
        cam.pitch += cam.vPitch * dt;
        cam.vYaw *= 0.92;
        cam.vPitch *= 0.92;
        cam.pitch = Math.max(-1.25, Math.min(1.25, cam.pitch));
        if (motionOk && now - cam.lastTouch > 5000 && Math.abs(cam.vYaw) < 0.01) {
          cam.yaw += 0.035 * dt;
        }
        var viewport = {
          width: width,
          height: height,
          centerY: width < 640 ? 0.62 : 0.5
        };
        var project = window.nbGraph3dProject;
        var toClip = function (p) {
          return [p.x / width * 2 - 1, 1 - p.y / height * 2, Math.max(-1, Math.min(1, -p.depth / 8))];
        };
        var nodeById = {};
        (data.nodes || []).forEach(function (n) {
          nodeById[n.id] = n;
        });
        var focalId = data.focalId || null;
        var connected = data.connectedIds || new Set();
        var searched = data.searchedIds || null;
        var isDimmed = function (id) {
          // Busca vence o foco: quem procurou um nó precisa enxergá-lo
          // mesmo com outro nó selecionado.
          if (data.searchActive && searched) return !searched.has(id);
          if (focalId && !connected.has(id)) return true;
          return false;
        };

        // Projeta nós uma vez: desenho, rótulos e picking leem o mesmo mapa.
        var projected = [];
        var projById = {};
        (data.nodes || []).forEach(function (n) {
          var p3 = lay[n.id];
          if (!p3) return;
          var pr = project(p3, cam, viewport);
          var item = {
            id: n.id,
            node: n,
            p3: p3,
            x: pr.x,
            y: pr.y,
            scale: pr.scale,
            depth: pr.depth,
            visible: pr.visible,
            rPx: Math.max(5, p3.r * pr.scale),
            dimmed: isDimmed(n.id)
          };
          projected.push(item);
          projById[n.id] = item;
        });
        projectedRef.current = projected;
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

        // ---- Ligações curvas + sinapses (linhas e pontos aditivos) ----
        var lineVerts = [];
        var synapseVerts = [];
        var edgeList = (data.edges || []).filter(function (e) {
          return lay[e.source] && lay[e.target];
        });
        edgeList.forEach(function (edge, edgeIdx) {
          var a = lay[edge.source];
          var b = lay[edge.target];
          var dim = isDimmed(edge.source) && isDimmed(edge.target);
          var focal = focalId && (edge.source === focalId || edge.target === focalId);
          var rgb = window.nbHexToRgb(edge.color || nodeById[edge.source] && nodeById[edge.source].color || '#38bdf8');
          var baseAlpha = dim ? 0.05 : focal ? 0.9 : 0.48;
          var segments = 22;
          var prev = null;
          for (var s = 0; s <= segments; s += 1) {
            var pt = window.nbGraph3dCurvePoint(a, b, s / segments, 0.3);
            var pr = project(pt, cam, viewport);
            var clip = toClip(pr);
            var fade = 0.55 + 0.45 * Math.max(0, Math.min(1, (pr.depth + 3) / 6));
            var vert = [clip[0], clip[1], clip[2], rgb[0], rgb[1], rgb[2], baseAlpha * fade];
            if (prev) lineVerts.push.apply(lineVerts, prev.concat(vert));
            prev = vert;
          }
          if (motionOk && !dim && edgeIdx < 28) {
            var speed = 0.1 + window.nbHash01(edge.id || String(edgeIdx)) * 0.09;
            var t = (now / 1000 * speed + window.nbHash01('syn-' + (edge.id || edgeIdx))) % 1;
            var sp = window.nbGraph3dCurvePoint(a, b, t, 0.3);
            var spr = project(sp, cam, viewport);
            var sclip = toClip(spr);
            synapseVerts.push(sclip[0], sclip[1], sclip[2] - 0.01, rgb[0] + (1 - rgb[0]) * 0.55, rgb[1] + (1 - rgb[1]) * 0.55, rgb[2] + (1 - rgb[2]) * 0.55, (focal ? 11 : 8) * dpr, focal ? 0.95 : 0.75, 1);
          }
        });
        gl.useProgram(lineProg);
        gl.enable(gl.DEPTH_TEST);
        gl.depthMask(false);
        gl.bindBuffer(gl.ARRAY_BUFFER, lineBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(lineVerts), gl.DYNAMIC_DRAW);
        var lPos = gl.getAttribLocation(lineProg, 'aPos');
        var lColor = gl.getAttribLocation(lineProg, 'aColor');
        gl.enableVertexAttribArray(lPos);
        gl.enableVertexAttribArray(lColor);
        gl.vertexAttribPointer(lPos, 3, gl.FLOAT, false, 28, 0);
        gl.vertexAttribPointer(lColor, 4, gl.FLOAT, false, 28, 12);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
        gl.drawArrays(gl.LINES, 0, lineVerts.length / 7);
        gl.disableVertexAttribArray(lPos);
        gl.disableVertexAttribArray(lColor);

        // ---- Pontos: estrelas, halos, sinapses, esferas, anéis ----
        var pointVerts = [];
        stars.forEach(function (star) {
          var pr = project(star, cam, viewport);
          if (!pr.visible) return;
          var clip = toClip(pr);
          pointVerts.push(clip[0], clip[1], 0.99, 0.62, 0.78, 1, star.s * dpr, star.a, 1);
        });
        var sorted = projected.slice().sort(function (a, b) {
          return a.depth - b.depth;
        });
        sorted.forEach(function (item) {
          if (!item.visible) return;
          var n = item.node;
          var rgb = window.nbHexToRgb(n.color || TYPE_COLORS[n.type] || '#38bdf8');
          var clip = toClip(item);
          var selected = data.selectedId === n.id;
          var hovered = data.hoveredId === n.id;
          var haloSize = item.rPx * (selected || hovered ? 4.4 : 3.1) * dpr;
          pointVerts.push(clip[0], clip[1], clip[2] + 0.02, rgb[0], rgb[1], rgb[2], haloSize, item.dimmed ? 0.05 : selected || hovered ? 0.42 : 0.26, 1);
        });
        pointVerts.push.apply(pointVerts, synapseVerts);
        sorted.forEach(function (item) {
          if (!item.visible) return;
          var n = item.node;
          var rgb = window.nbHexToRgb(n.color || TYPE_COLORS[n.type] || '#38bdf8');
          var clip = toClip(item);
          pointVerts.push(clip[0], clip[1], clip[2], rgb[0], rgb[1], rgb[2], item.rPx * 2 * dpr, item.dimmed ? 0.16 : 1, 0);
          if (data.selectedId === n.id || data.hoveredId === n.id) {
            pointVerts.push(clip[0], clip[1], clip[2] - 0.01, 1, 1, 1, item.rPx * 2.45 * dpr, data.selectedId === n.id ? 0.85 : 0.5, 2);
          }
        });
        gl.useProgram(pointProg);
        gl.bindBuffer(gl.ARRAY_BUFFER, pointBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pointVerts), gl.DYNAMIC_DRAW);
        var attrs = ['aPos', 'aColor', 'aSize', 'aAlpha', 'aMode'];
        var sizes = [3, 3, 1, 1, 1];
        var offsets = [0, 12, 24, 28, 32];
        attrs.forEach(function (name, i) {
          var loc = gl.getAttribLocation(pointProg, name);
          gl.enableVertexAttribArray(loc);
          gl.vertexAttribPointer(loc, sizes[i], gl.FLOAT, false, 36, offsets[i]);
        });
        gl.depthMask(true);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.drawArrays(gl.POINTS, 0, pointVerts.length / 9);
        attrs.forEach(function (name) {
          gl.disableVertexAttribArray(gl.getAttribLocation(pointProg, name));
        });

        // ---- Rótulos HTML acompanhando a projeção ----
        projected.forEach(function (item) {
          var el = labelRefs.current[item.id];
          if (!el) return;
          var n = item.node;
          var priority = n.type === 'root' || data.selectedId === n.id || data.hoveredId === n.id || focalId && connected.has(n.id) || data.searchActive && searched && searched.has(n.id);
          var show = item.visible && !item.dimmed && (priority || item.depth > -1.6);
          el.style.display = show ? 'block' : 'none';
          if (!show) return;
          var depthFade = Math.max(0.35, Math.min(1, (item.depth + 3.2) / 4.6));
          el.style.opacity = String(priority ? 1 : depthFade);
          el.style.zIndex = String(20 + Math.round(item.depth * 4));
          el.style.transform = 'translate(' + item.x.toFixed(1) + 'px,' + item.y.toFixed(1) + 'px) translate(-50%,' + (item.rPx + 7).toFixed(1) + 'px)';
        });
      };
      raf = requestAnimationFrame(draw);
      return function () {
        cancelAnimationFrame(raf);
        canvas.removeEventListener('webglcontextlost', onContextLost);
        if (observer) observer.disconnect();else window.removeEventListener('resize', resize);
        var lose = gl.getExtension && gl.getExtension('WEBGL_lose_context');
        if (lose) lose.loseContext();
      };
    }, []);

    // ---- Interação: girar, zoom (roda/pinça), clique seleciona ----
    var pointersRef = React.useRef(new Map());
    var gestureRef = React.useRef(null);
    var pickAt = function (clientX, clientY) {
      var rect = wrapRef.current.getBoundingClientRect();
      if (typeof window.nbGraph3dPick !== 'function') return null;
      return window.nbGraph3dPick(projectedRef.current, clientX - rect.left, clientY - rect.top, 12);
    };
    var onPointerDown = function (e) {
      e.stopPropagation();
      wrapRef.current.setPointerCapture && wrapRef.current.setPointerCapture(e.pointerId);
      pointersRef.current.set(e.pointerId, {
        x: e.clientX,
        y: e.clientY
      });
      cameraRef.current.lastTouch = performance.now();
      cameraRef.current.vYaw = 0;
      cameraRef.current.vPitch = 0;
      if (pointersRef.current.size === 1) {
        gestureRef.current = {
          x: e.clientX,
          y: e.clientY,
          time: performance.now(),
          moved: 0
        };
      } else if (pointersRef.current.size === 2) {
        var pts = Array.from(pointersRef.current.values());
        gestureRef.current = {
          pinch: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y),
          dist: cameraRef.current.dist,
          moved: 99
        };
      }
    };
    var onPointerMove = function (e) {
      e.stopPropagation();
      var cam = cameraRef.current;
      if (!pointersRef.current.has(e.pointerId)) {
        if (e.pointerType === 'mouse' && props.onHover) {
          var hoverId = pickAt(e.clientX, e.clientY);
          if (hoverId !== props.hoveredId) props.onHover(hoverId);
          wrapRef.current.style.cursor = hoverId ? 'pointer' : 'grab';
        }
        return;
      }
      var prev = pointersRef.current.get(e.pointerId);
      pointersRef.current.set(e.pointerId, {
        x: e.clientX,
        y: e.clientY
      });
      cam.lastTouch = performance.now();
      if (pointersRef.current.size === 2 && gestureRef.current && gestureRef.current.pinch) {
        var pts = Array.from(pointersRef.current.values());
        var pinch = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        if (pinch > 0) {
          cam.dist = Math.max(4.2, Math.min(11, gestureRef.current.dist * (gestureRef.current.pinch / pinch)));
        }
        return;
      }
      var dx = e.clientX - prev.x;
      var dy = e.clientY - prev.y;
      if (gestureRef.current) gestureRef.current.moved += Math.abs(dx) + Math.abs(dy);
      cam.yaw += dx * 0.005;
      cam.pitch = Math.max(-1.25, Math.min(1.25, cam.pitch + dy * 0.005));
      cam.vYaw = dx * 0.005 * 60;
      cam.vPitch = dy * 0.005 * 60;
    };
    var endPointer = function (e) {
      e.stopPropagation();
      var wasSingle = pointersRef.current.size === 1;
      pointersRef.current.delete(e.pointerId);
      cameraRef.current.lastTouch = performance.now();
      var gesture = gestureRef.current;
      if (wasSingle && gesture && gesture.moved < 7 && performance.now() - gesture.time < 500) {
        var id = pickAt(e.clientX, e.clientY);
        var node = (props.nodes || []).find(function (n) {
          return n.id === id;
        }) || (props.nodes || [])[0];
        if (node && props.onSelect) props.onSelect(node);
        cameraRef.current.vYaw = 0;
        cameraRef.current.vPitch = 0;
      }
      if (pointersRef.current.size === 0) gestureRef.current = null;
    };
    React.useEffect(function () {
      var wrap = wrapRef.current;
      if (!wrap) return undefined;
      var onWheel = function (e) {
        e.preventDefault();
        e.stopPropagation();
        cameraRef.current.lastTouch = performance.now();
        cameraRef.current.dist = Math.max(4.2, Math.min(11, cameraRef.current.dist * (e.deltaY > 0 ? 1.09 : 0.92)));
      };
      wrap.addEventListener('wheel', onWheel, {
        passive: false
      });
      return function () {
        wrap.removeEventListener('wheel', onWheel);
      };
    }, []);
    var onKeyDown = function (e) {
      var cam = cameraRef.current;
      var step = 0.16;
      if (e.key === 'ArrowLeft') cam.yaw -= step;else if (e.key === 'ArrowRight') cam.yaw += step;else if (e.key === 'ArrowUp') cam.pitch = Math.min(1.25, cam.pitch + step);else if (e.key === 'ArrowDown') cam.pitch = Math.max(-1.25, cam.pitch - step);else if (e.key === '+' || e.key === '=') cam.dist = Math.max(4.2, cam.dist * 0.88);else if (e.key === '-') cam.dist = Math.min(11, cam.dist * 1.14);else if (e.key === '0') {
        cam.yaw = -0.42;
        cam.pitch = 0.34;
        cam.dist = fitDistRef.current;
      } else return;
      e.preventDefault();
      e.stopPropagation();
      cam.lastTouch = performance.now();
    };
    return /*#__PURE__*/React.createElement("div", {
      ref: wrapRef,
      className: "nb-graph-3d",
      role: "application",
      tabIndex: 0,
      "aria-label": "Grafo 3D da turma. Arraste para girar, use a roda do mouse ou pin\xE7a para zoom, clique num n\xF3 para ver os detalhes. Setas do teclado tamb\xE9m giram.",
      onPointerDown: onPointerDown,
      onPointerMove: onPointerMove,
      onPointerUp: endPointer,
      onPointerCancel: endPointer,
      onPointerLeave: function () {
        if (props.onHover) props.onHover(null);
      },
      onContextMenu: function (e) {
        e.stopPropagation();
      },
      onMouseDown: function (e) {
        e.stopPropagation();
      },
      onKeyDown: onKeyDown
    }, /*#__PURE__*/React.createElement("canvas", {
      ref: canvasRef,
      className: "nb-graph-3d__canvas",
      "aria-hidden": "true"
    }), /*#__PURE__*/React.createElement("div", {
      className: "nb-graph-3d__labels",
      "aria-hidden": "true"
    }, nodes.map(function (n) {
      var raw = n.type === 'root' ? n.title : n.titleLines && n.titleLines[0] || n.title;
      var text = typeof window.nbTruncateLabel === 'function' ? window.nbTruncateLabel(raw, n.type === 'root' ? 26 : 22) : raw;
      return /*#__PURE__*/React.createElement("span", {
        key: n.id,
        ref: function (el) {
          labelRefs.current[n.id] = el;
        },
        className: 'nb-graph-3d__label' + (n.type === 'root' ? ' is-root' : '') + (props.selectedId === n.id ? ' is-selected' : '')
      }, text);
    })));
  };
})();
