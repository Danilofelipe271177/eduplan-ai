// ============================================================
// PAGE HERO — cabeçalho de seção estilo Twitter/X
// Superfície plana, sem gradiente. A linha divisória é a do
// PlanPageHeader interno (.plan-header border-bottom) — o wrapper
// não repete a borda, senão aparecem duas linhas (2026-12-30).
// ============================================================
window.PageHero = function PageHero({
  badgeIcon,
  badge,
  badgeNode,
  title,
  titleId,
  subtitle,
  actions,
  extra,
  breadcrumb
}) {
  return (
    <div className="w-full min-w-0 pb-4 mb-5">
      {breadcrumb && breadcrumb.length > 0 && (
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs text-outline mb-2">
          {breadcrumb.map((crumb, idx) => (
            <span key={`${crumb.label}-${idx}`} className="flex items-center gap-2 min-w-0">
              {idx > 0 && (
                <span aria-hidden="true" className="app-icon text-[14px]" data-icon="caret-right" />
              )}
              {crumb.current ? (
                <span className="text-foreground font-semibold truncate">{crumb.label}</span>
              ) : crumb.accent ? (
                <span className="text-primary font-medium truncate">{crumb.label}</span>
              ) : crumb.href ? (
                <a href={crumb.href} className="hover:text-primary transition-colors truncate">{crumb.label}</a>
              ) : (
                <span className="truncate">{crumb.label}</span>
              )}
            </span>
          ))}
        </nav>
      )}
      <window.PlanPageHeader
        icon={badgeIcon}
        badge={badge}
        badgeNode={badgeNode}
        title={title}
        titleId={titleId}
        subtitle={subtitle}
        actions={actions}
      />
      {extra && (
        <div className="mt-4 sm:mt-5">
          {extra}
        </div>
      )}
    </div>
  );
};
