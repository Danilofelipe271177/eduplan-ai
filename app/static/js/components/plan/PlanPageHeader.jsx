// ============================================================
// PlanPageHeader — cabeçalho único do ciclo de planejamento.
// Script clássico: window.PlanPageHeader = function PlanPageHeader(...) {}
// Todo o visual vem de classes .plan-* em app/static/styles.css.
// ============================================================
window.PlanPageHeader = function PlanPageHeader({
  eyebrow = null,
  title,
  titleId = null,
  subtitle = null,
  icon = null,
  badge = null,
  badgeSealIcon = null,
  badgeClassName = null,
  badgeNode = null,
  actions = null,
  onBack = null,
  variant = 'page',
  children = null,
}) {
  const isModal = variant === 'modal';
  const isEditor = variant === 'editor';
  const TitleTag = isModal ? 'h2' : 'h1';

  return (
    <div
      className={`plan-header${isModal ? ' plan-header--modal' : ''}${isEditor ? ' plan-header--editor' : ''}`}
    >
      <div className="plan-header__inner">
        <div className="plan-header__main">
          {onBack && (
            <button
              type="button"
              className="plan-header__back plan-hit"
              aria-label="Voltar para a lista de planos"
              onClick={onBack}
            >
              <span aria-hidden="true" className="app-icon" data-icon="arrow-left" />
            </button>
          )}
          {icon && (
            <span aria-hidden="true" className="app-icon" data-icon={icon} />
          )}
          <div className="plan-header__text">
            {eyebrow && (
              <p className="plan-header__eyebrow">{String(eyebrow).toUpperCase()}</p>
            )}
            <TitleTag className="plan-header__title" id={titleId || undefined}>{title}</TitleTag>
            {subtitle && <p className="plan-header__sub">{subtitle}</p>}
          </div>
        </div>
        {badgeNode ? badgeNode : badge && (
          // `badgeSealIcon` (não `badgeIcon`): no `PageHero` — que delega
          // para este componente — `badgeIcon` já significa o ícone leading
          // do tile de 36px. Aqui a prop é o selo DENTRO do chip.
          <span className={`plan-pill${badgeClassName ? ` ${badgeClassName}` : ''}`} aria-hidden="true">
            {badgeSealIcon && <span aria-hidden="true" className="app-icon" data-icon={badgeSealIcon} />}
            {badge}
          </span>
        )}
        {actions && <div className="plan-header__actions">{actions}</div>}
      </div>
      {children && (
        <div className="plan-header__meta">{children}</div>
      )}
    </div>
  );
};
