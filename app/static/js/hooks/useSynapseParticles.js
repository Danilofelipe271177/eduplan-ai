// Hook de partículas de sinapse (feature Second Brain Obsidian).
//
// Este arquivo e carregado como <script> classico (public/index.html e o
// dev bridge CLASSIC_SCRIPTS em src/main.jsx), FORA do pipeline Babel.
// Regra do classic script: nada de `export` (SyntaxError em parse) e nada
// de `const`/`let` no escopo top-level (colide com o escopo léxico global
// compartilhado pelos JSX transpilados — "Identifier 'useState' has already
// been declared", app em branco). Por isso tudo vive numa IIFE e o hook e
// exposto só por window.useSynapseParticles.
(function () {
  var useRef = React.useRef;
  var useEffect = React.useEffect;
  var useState = React.useState;
  var useCallback = React.useCallback;

  function useSynapseParticles(edges, pulseSpeed) {
    if (edges === void 0) edges = [];
    if (pulseSpeed === void 0) pulseSpeed = 1000;
    var timeRef = useRef(performance.now());
    var rafRef = useRef(null);
    var reducedMotionRef = useRef(typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)').matches : false);
    var hiddenRef = useRef(typeof document !== 'undefined' ? document.hidden : false);
    var lastTickRef = useRef(0);
    var tickState = useState(0);
    var setTick = tickState[1];

    // Disable heavy animation in headless test environments to avoid UI freeze
    var isWebDriver = typeof navigator !== 'undefined' && navigator.webdriver;

    var computePositions = useCallback(function () {
      if (!edges || edges.length === 0) return [];

      var now = timeRef.current;
      var useMotion = !reducedMotionRef.current;

      return edges.map(function (edge) {
        var path = edge.path || edge.element;
        if (path && typeof path.getTotalLength === 'function') {
          try {
            var length = path.getTotalLength();
            if (length > 0) {
              var ps = typeof edge.pulseSpeed === 'number' && edge.pulseSpeed > 0 ? edge.pulseSpeed : pulseSpeed;
              var offset = useMotion ? ((now / ps) % length + length) % length : 0;
              var point = path.getPointAtLength(offset);
              if (point && typeof point.x === 'number' && typeof point.y === 'number') {
                return { id: edge.id, x: point.x, y: point.y };
              }
            }
          } catch (_) {
            // fall through to synthetic
          }
        }
        // Synthetic animation fallback without DOM reference
        var idHash = Array.from(String(edge.id || '')).reduce(function (a, c) { return a + c.charCodeAt(0); }, 0);
        var ps2 = typeof edge.pulseSpeed === 'number' && edge.pulseSpeed > 0 ? edge.pulseSpeed : pulseSpeed;
        var t = useMotion ? (now / ps2 + idHash * 0.001) % (Math.PI * 2) : 0;
        var amplitude = 12;
        var x = Math.sin(t + idHash) * amplitude;
        var y = Math.cos(t * 1.3 + idHash) * amplitude;
        return { id: edge.id, x: x, y: y };
      });
    }, [edges, pulseSpeed]);

    useEffect(function () {
      if (typeof window === 'undefined') return;

      var mq = window.matchMedia('(prefers-reduced-motion: reduce)');
      reducedMotionRef.current = !!(mq && mq.matches);

      var updateReducedMotion = function (e) {
        reducedMotionRef.current = !!e.matches;
      };
      if (mq && mq.addEventListener) {
        mq.addEventListener('change', updateReducedMotion);
      }

      var handleVisibility = function () {
        hiddenRef.current = document.hidden;
      };
      handleVisibility();
      document.addEventListener('visibilitychange', handleVisibility);

      var loop = function () {
        timeRef.current = performance.now();
        if (!reducedMotionRef.current && !hiddenRef.current) {
          var now = timeRef.current;
          if (now - lastTickRef.current > 33) {
            lastTickRef.current = now;
            setTick(function (t) { return t + 1; });
          }
        }
        rafRef.current = requestAnimationFrame(loop);
      };

      rafRef.current = requestAnimationFrame(loop);

      return function () {
        if (rafRef.current) cancelAnimationFrame(rafRef.current);
        if (mq && mq.removeEventListener) {
          mq.removeEventListener('change', updateReducedMotion);
        }
        document.removeEventListener('visibilitychange', handleVisibility);
      };
    }, []);

    // Disable heavy animation in headless test environments to avoid UI freeze
    if (isWebDriver) {
      return [];
    }

    // Return computed positions
    return computePositions();
  }

  window.useSynapseParticles = useSynapseParticles;
})();
