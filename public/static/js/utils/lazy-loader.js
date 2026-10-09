// Lazy loading hook for dynamically loading script-based components
// Since this is CDN React (no ES modules), we load scripts dynamically

window.__LOADED_SCRIPTS = window.__LOADED_SCRIPTS || {};
window.__LOADING_SCRIPTS = window.__LOADING_SCRIPTS || {};

// Pre-flight anti-tela-branca (fatal PWA): antes de injetar <script
// type="text/babel">, verifica se o src existe e não é fallback HTML.
// Sem isso, um 404 que retorna index.html (com `import` dentro) faz o Babel
// lançar `Cannot use import statement outside a module` no appendChild.
window.__verifyLazyScript = function (scriptPath) {
  return fetch(scriptPath, { method: 'GET', cache: 'no-cache' }).then((res) => {
    if (!res.ok) throw new Error('HTTP ' + res.status + ' ao buscar ' + scriptPath);
    const ct = (res.headers.get('content-type') || '').toLowerCase();
    if (ct.indexOf('text/html') !== -1) {
      throw new Error('Fallback HTML recebido para ' + scriptPath + ' (arquivo ausente?)');
    }
    return true;
  });
};

window.useLazyScript = function(scriptPath) {
  const [loaded, setLoaded] = React.useState(
    () => !!window.__LOADED_SCRIPTS[scriptPath]
  );
  const [error, setError] = React.useState(null);

  React.useEffect(() => {
    if (window.__LOADED_SCRIPTS[scriptPath]) {
      setLoaded(true);
      return;
    }

    if (window.__LOADING_SCRIPTS[scriptPath]) {
      const checkLoaded = setInterval(() => {
        if (window.__LOADED_SCRIPTS[scriptPath]) {
          setLoaded(true);
          clearInterval(checkLoaded);
        }
      }, 50);
      return () => clearInterval(checkLoaded);
    }

    window.__LOADING_SCRIPTS[scriptPath] = true;

    const isBabel = scriptPath.endsWith('.jsx');
    const inject = () => {
      const script = document.createElement('script');
      script.src = scriptPath;
      script.type = isBabel ? 'text/babel' : 'text/javascript';

      script.onload = () => {
        window.__LOADED_SCRIPTS[scriptPath] = true;
        delete window.__LOADING_SCRIPTS[scriptPath];
        setLoaded(true);
      };

      script.onerror = () => {
        delete window.__LOADING_SCRIPTS[scriptPath];
        setError(`Failed to load: ${scriptPath}`);
      };

      document.head.appendChild(script);
    };

    if (isBabel && typeof window.__verifyLazyScript === 'function') {
      window.__verifyLazyScript(scriptPath).then(inject, (err) => {
        delete window.__LOADING_SCRIPTS[scriptPath];
        setError(err && err.message ? err.message : `Failed to load: ${scriptPath}`);
      });
    } else {
      inject();
    }
  }, [scriptPath]);

  return { loaded, error };
};

// View registry with lazy loading configuration
window.VIEW_SCRIPTS = {
  'landing': null, // Loaded eagerly (hero page)
  'dashboard': null, // Loaded eagerly
  'novo_plano': './static/js/views/NovoPlano.jsx?v=6.1',
  'edit_plan': './static/js/views/EditPlan.jsx?v=5.0',
  'lesson_plan': './static/js/views/LessonPlan.jsx?v=5.0',
  'second_brain': './static/js/views/SecondBrain.jsx?v=7.2',
  'explorer': null, // Loaded eagerly (common view)
  'saved_plans': './static/js/views/SavedPlans.jsx?v=5.0',
  'rubrica': null, // Component is always loaded
  // Removidas (fatal PWA): CreateMaterial/ViewMaterial/HelpCenter não existem
  // mais — registry com 404 fazia o Babel compilar o fallback HTML como
  // text/babel → `Cannot use import statement outside a module` + tela branca.
  'create_material': null, // view removida — era ./static/js/views/CreateMaterial.jsx
  'view_material': null, // view removida — era ./static/js/views/ViewMaterial.jsx
  'help': null, // view removida — era ./static/js/views/HelpCenter.jsx
};

// Check if a view script needs lazy loading
window.needsLazyLoad = function(viewName) {
  return window.VIEW_SCRIPTS[viewName] !== null && 
         !window.__LOADED_SCRIPTS[window.VIEW_SCRIPTS[viewName]];
};

// Get the script path for a view
window.getViewScript = function(viewName) {
  return window.VIEW_SCRIPTS[viewName];
};
