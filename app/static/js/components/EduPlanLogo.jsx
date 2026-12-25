// ============================================================
// COMPONENTE: Logomarca e ícone oficiais DocenteIA (arquivos fornecidos)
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
      box: 'h-8 w-auto',
      mainIcon: 'text-[17px]',
      title: 'text-base',
      badge: 'text-[10px] px-1 py-0.5',
      gap: 'gap-2'
    },
    md: {
      box: 'h-[50px] w-auto',
      mainIcon: 'text-[22px]',
      title: 'text-xl',
      badge: 'text-xs px-1.5 py-0.5',
      gap: 'gap-2.5'
    },
    lg: {
      box: 'h-12 w-auto',
      mainIcon: 'text-[26px]',
      title: 'text-2xl',
      badge: 'text-sm px-2 py-0.5',
      gap: 'gap-3'
    }
  };

  const cfg = sizeConfig[size] || sizeConfig.md;

  // Logomarca oficial completa (arquivo fornecido, sem redesenho): fundo
  // branco próprio em placa arredondada, largura abaixo dos 277px nativos.
  if (variant === 'full') {
    return (
      <div
        onClick={onClick}
        className={`inline-flex flex-col items-center select-none group ${onClick ? 'cursor-pointer' : ''} ${className}`}
      >
        <img
          src="logomarca-docenteia.png?v=3"
          alt="DocenteIA — Inovação na sala de aula com o protagonismo docente"
          width="208"
          height="71"
          className="logomarca-oficial transition-transform duration-150 group-hover:scale-[1.02]"
        />
        {subtitle && (
          <span className="text-xs font-medium text-muted-foreground mt-1">{subtitle}</span>
        )}
      </div>
    );
  }

  return (
    <div
      onClick={onClick}
      className={`inline-flex items-center ${cfg.gap} select-none group ${onClick ? 'cursor-pointer' : ''} ${className}`}
    >
      <div className="relative flex-shrink-0">
        <img
          src="icone-ia-256.png?v=3"
          alt="DocenteIA"
          className={`${cfg.box} object-contain transition-transform duration-150 group-hover:scale-105`}
        />
      </div>
      {subtitle && (
        <span className="text-xs font-medium text-muted-foreground">{subtitle}</span>
      )}
    </div>
  );
};
