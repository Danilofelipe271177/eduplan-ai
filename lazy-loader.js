// Lazy loading hook for dynamically loading script-based components
// Since this is CDN React (no ES modules), we load scripts dynamically

window.__LOADED_SCRIPTS = window.__LOADED_SCRIPTS || {};
window.__LOADING_SCRIPTS = window.__LOADING_SCRIPTS || {};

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

    const script = document.createElement('script');
    script.src = scriptPath;
    script.type = scriptPath.endsWith('.jsx') ? 'text/babel' : 'text/javascript';
    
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
  }, [scriptPath]);

  return { loaded, error };
};

// View registry with lazy loading configuration
window.VIEW_SCRIPTS = {
  'landing': null, // Loaded eagerly (hero page)
  'dashboard': null, // Loaded eagerly
  'novo_plano': './static/js/views/NovoPlano.jsx?v=5.0',
  'edit_plan': './static/js/views/EditPlan.jsx?v=5.0',
  'lesson_plan': './static/js/views/LessonPlan.jsx?v=5.0',
  'second_brain': './static/js/views/SecondBrain.jsx?v=5.0',
  'explorer': null, // Loaded eagerly (common view)
  'saved_plans': './static/js/views/SavedPlans.jsx?v=5.0',
  'rubrica': null, // Component is always loaded
  'create_material': './static/js/views/CreateMaterial.jsx?v=5.0',
  'view_material': './static/js/views/ViewMaterial.jsx?v=5.0',
  'help': './static/js/views/HelpCenter.jsx?v=5.0',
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
