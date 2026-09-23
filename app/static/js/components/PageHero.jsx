// ============================================================
// PAGE HERO — cabeçalho de seção estilo Twitter/X
// Superfície plana, sem gradiente; borda inferior sutil.
// ============================================================
window.PageHero = function PageHero({
  badgeIcon,
  badge,
  title,
  titleId,
  subtitle,
  actions,
  extra
}) {
  return (
    <div className="w-full min-w-0 pb-4 mb-5 border-b border-border">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 sm:gap-4">
        <div className="max-w-2xl space-y-2 min-w-0">
          {badge && (
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 bg-accent text-accent-foreground rounded-full text-xs font-semibold">
              {badgeIcon && (
                <span aria-hidden="true" className="material-symbols-outlined text-[14px]">{badgeIcon}</span>
              )}
              <span>{badge}</span>
            </div>
          )}
          <h2 id={titleId} className="font-extrabold text-xl sm:text-2xl md:text-3xl tracking-tight text-foreground leading-tight">
            {title}
          </h2>
          {subtitle && (
            <p className="text-muted-foreground text-xs sm:text-sm leading-relaxed">{subtitle}</p>
          )}
        </div>
        {actions && (
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0 w-full sm:w-auto">
            {actions}
          </div>
        )}
      </div>
      {extra && (
        <div className="mt-4 sm:mt-5">
          {extra}
        </div>
      )}
    </div>
  );
};
