// ============================================================
// PlanCard — card de seção/zona do ciclo de planejamento.
// Script clássico: window.PlanCard = function PlanCard(...) {}
// Todo o visual vem de classes .plan-* em app/static/styles.css.
// ============================================================
window.PlanCard = function PlanCard({
  title,
  icon = null,
  description = null,
  actions = null,
  accent = null,
  tone = 'default',
  children = null,
}) {
  const isPrint = tone === 'print';

  // Trio por categoria: hex | {accent,soft,line} | null
  // Derivação por correspondência exata de hex (§2.10 — conjunto fechado).
  const TRIO_POR_CATEGORIA = {
    '#2563eb': { soft: '#eff6ff', line: '#bfdbfe' },
    '#0f766e': { soft: '#ccfbf1', line: '#99f6e4' },
    '#0e7490': { soft: '#ecfeff', line: '#a5f3fc' },
    '#b45309': { soft: '#fffbeb', line: '#fcd34d' },
    '#7e22ce': { soft: '#faf5ff', line: '#e9d5ff' },
  };

  let planAccent = 'var(--primary)';
  let planSoft = 'var(--accent)';
  let planLine = 'var(--border)';

  if (accent !== null) {
    if (typeof accent === 'object' && accent !== null) {
      planAccent = accent.accent ?? planAccent;
      planSoft = accent.soft ?? planSoft;
      planLine = accent.line ?? planLine;
    } else {
      planAccent = accent;
      const derivado = TRIO_POR_CATEGORIA[accent];
      if (derivado) {
        planSoft = derivado.soft;
        planLine = derivado.line;
      } else {
        planSoft = 'var(--accent)';
        planLine = 'var(--border)';
      }
    }
  }

  const style = {
    '--plan-accent': planAccent,
    '--plan-soft': planSoft,
    '--plan-line': planLine,
  };

  return (
    <div
      className={`plan-card${isPrint ? ' plan-card--print' : ''}`}
      style={style}
    >
      <div className="plan-card__head">
        {icon && (
          <div className="plan-card__tile">
            <span className="app-icon" data-icon={icon} />
          </div>
        )}
        <div className="plan-card__text">
          <h3 className="plan-card__title">{title}</h3>
          {description && <p className="plan-card__desc">{description}</p>}
        </div>
        {actions && <div className="plan-card__actions">{actions}</div>}
      </div>
      {children}
    </div>
  );
};
