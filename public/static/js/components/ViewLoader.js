"use strict";

// Loading spinner component for lazy-loaded views
window.ViewLoader = function ViewLoader({
  viewName
}) {
  return /*#__PURE__*/React.createElement("div", {
    className: "flex items-center justify-center min-h-[60vh]",
    role: "status",
    "aria-live": "polite",
    "aria-busy": "true"
  }, /*#__PURE__*/React.createElement("div", {
    className: "text-center"
  }, /*#__PURE__*/React.createElement("div", {
    "aria-hidden": "true",
    className: "inline-block animate-spin rounded-full h-12 w-12 border-4 border-primary border-t-transparent mb-4"
  }), /*#__PURE__*/React.createElement("p", {
    className: "text-muted-foreground text-sm"
  }, "Carregando ", viewName, "...")));
};

// Skeleton cards para carregamento de listas (FASE 4 — reduz CLS e melhora percepção)
window.SkeletonCard = function SkeletonCard({
  lines = 3
}) {
  return /*#__PURE__*/React.createElement("div", {
    "aria-hidden": "true",
    className: "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-5 w-full min-w-0"
  }, [0, 1, 2, 3, 4, 5].slice(0, lines).map(i => /*#__PURE__*/React.createElement("div", {
    key: i,
    className: "skeleton bg-card border border-border rounded-2xl p-5 space-y-3"
  }, /*#__PURE__*/React.createElement("div", {
    className: "h-3 w-24 rounded bg-muted"
  }), /*#__PURE__*/React.createElement("div", {
    className: "h-4 w-full rounded bg-muted"
  }), /*#__PURE__*/React.createElement("div", {
    className: "h-4 w-3/4 rounded bg-muted"
  }), /*#__PURE__*/React.createElement("div", {
    className: "h-8 w-full rounded-xl bg-muted/60"
  }))));
};

// Error boundary for failed lazy loads
window.LazyErrorFallback = function LazyErrorFallback({
  viewName,
  error,
  onRetry
}) {
  return /*#__PURE__*/React.createElement("div", {
    className: "flex items-center justify-center min-h-[60vh]"
  }, /*#__PURE__*/React.createElement("div", {
    className: "text-center max-w-md"
  }, /*#__PURE__*/React.createElement("div", {
    className: "inline-flex items-center justify-center w-16 h-16 rounded-full bg-destructive/10 mb-4"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "app-icon text-destructive text-2xl",
    "data-icon": "warning-circle"
  })), /*#__PURE__*/React.createElement("h3", {
    className: "text-lg font-semibold text-foreground mb-2"
  }, "Erro ao carregar ", viewName), /*#__PURE__*/React.createElement("p", {
    className: "text-muted-foreground text-sm mb-4"
  }, error || 'Não foi possível carregar este componente.'), /*#__PURE__*/React.createElement("button", {
    onClick: onRetry,
    className: "px-5 py-2.5 bg-primary text-primary-foreground rounded-full font-bold text-sm hover:brightness-95 transition disabled:opacity-55 disabled:cursor-not-allowed"
  }, "Tentar novamente")));
};

// Hook to lazy load a view component
window.useLazyView = function (viewName) {
  const [state, setState] = React.useState({
    loaded: false,
    loading: false,
    error: null
  });
  const scriptPath = window.getViewScript(viewName);
  React.useEffect(() => {
    if (!scriptPath) {
      setState({
        loaded: true,
        loading: false,
        error: null
      });
      return;
    }
    if (window.__LOADED_SCRIPTS[scriptPath]) {
      setState({
        loaded: true,
        loading: false,
        error: null
      });
      return;
    }
    setState(prev => ({
      ...prev,
      loading: true
    }));
    const inject = () => {
      const script = document.createElement('script');
      script.src = scriptPath;
      script.type = 'text/babel';
      script.onload = () => {
        window.__LOADED_SCRIPTS[scriptPath] = true;
        setState({
          loaded: true,
          loading: false,
          error: null
        });
      };
      script.onerror = () => {
        setState({
          loaded: false,
          loading: false,
          error: `Falha ao carregar ${viewName}`
        });
      };
      document.head.appendChild(script);
    };

    // Pre-flight anti-tela-branca: nunca injeta text/babel sem verificar que
    // o src existe e não é fallback HTML (ver __verifyLazyScript).
    if (typeof window.__verifyLazyScript === 'function') {
      window.__verifyLazyScript(scriptPath).then(inject, err => {
        setState({
          loaded: false,
          loading: false,
          error: err && err.message || `Falha ao carregar ${viewName}`
        });
      });
    } else {
      inject();
    }
  }, [viewName, scriptPath]);
  const retry = React.useCallback(() => {
    if (scriptPath) {
      delete window.__LOADED_SCRIPTS[scriptPath];
      setState({
        loaded: false,
        loading: false,
        error: null
      });
      // Trigger re-effect
      window.dispatchEvent(new CustomEvent('retry-lazy-load', {
        detail: {
          viewName
        }
      }));
    }
  }, [viewName, scriptPath]);
  return {
    ...state,
    retry
  };
};
