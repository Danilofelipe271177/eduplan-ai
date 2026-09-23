// ============================================================
// COMPONENTE: Logo Brand Oficial EduPlan AI — estilo Twitter/X
// ============================================================
window.EduPlanLogo = function EduPlanLogo({
  size = 'md',           // 'sm' | 'md' | 'lg'
  variant = 'full',      // 'full' | 'icon-only' | 'compact'
  subtitle = null,       // Subtítulo opcional (ex: "Área do Professor")
  onClick = null,        // Ação de clique / navegação
  className = ''
}) {
  const sizeConfig = {
    sm: {
      box: 'w-8 h-8 rounded-lg',
      mainIcon: 'text-[17px]',
      title: 'text-base',
      badge: 'text-[10px] px-1 py-0.5',
      gap: 'gap-2'
    },
    md: {
      box: 'w-10 h-10 rounded-xl',
      mainIcon: 'text-[22px]',
      title: 'text-xl',
      badge: 'text-xs px-1.5 py-0.5',
      gap: 'gap-2.5'
    },
    lg: {
      box: 'w-12 h-12 rounded-2xl',
      mainIcon: 'text-[26px]',
      title: 'text-2xl',
      badge: 'text-sm px-2 py-0.5',
      gap: 'gap-3'
    }
  };

  const cfg = sizeConfig[size] || sizeConfig.md;

  return (
    <div
      onClick={onClick}
      className={`inline-flex items-center ${cfg.gap} select-none group ${onClick ? 'cursor-pointer' : ''} ${className}`}
    >
      <div className="relative flex-shrink-0">
        <img
          src="/icons/icon-192.png"
          alt="EduPlan AI"
          className={`${cfg.box} object-cover rounded-xl transition-transform duration-150 group-hover:scale-105`}
        />
      </div>

      {variant !== 'icon-only' && (
        <div className="flex flex-col leading-none">
          <div className="flex items-center gap-1.5">
            <span className={`${cfg.title} font-extrabold tracking-tight text-foreground transition-colors group-hover:text-primary`}>
              EduPlan
            </span>
            <span className={`font-bold ${cfg.badge} bg-primary text-primary-foreground rounded-md uppercase tracking-wider`}>
              AI
            </span>
          </div>

          {subtitle && (
            <span className="text-xs font-medium text-muted-foreground mt-1">
              {subtitle}
            </span>
          )}
        </div>
      )}
    </div>
  );
};
