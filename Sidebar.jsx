// ============================================================
// SIDEBAR NAVIGATION — design moderno premium
// Gradient CTA · left accent bar animada · seções MENU/STATUS
// Dot pulsante · badge modernizado · logo zone elevada
// ============================================================
window.Sidebar = function Sidebar({
  currentView,
  setCurrentView,
  savedPlans,
  isDarkMode,
  setIsDarkMode,
  setIsAiSettingsModalOpen,
  authUser,
  onLoginClick,
  onLogout
}) {
  const navItemClass = (active) =>
    `sidebar-nav-item${active ? ' active' : ''}`;

  const navIconClass = (active) =>
    `material-symbols-outlined text-[20px] shrink-0 transition-none`;

  return (
    <aside className="fixed left-0 top-0 h-full w-64 hidden md:flex flex-col justify-between px-3 py-4 z-40 bg-sidebar border-r border-sidebar-border select-none">
      <div className="flex flex-col h-full justify-between overflow-y-auto">
        <div className="flex flex-col gap-3">

          {/* Identidade — logo zone elevada */}
          <div className="sidebar-logo-zone flex justify-center">
            <window.EduPlanLogo
              size="md"
              variant="icon-only"
              subtitle="Área do Professor"
              onClick={() => setCurrentView('explorer')}
            />
          </div>

          {/* CTA principal — gradient com sombra e lift */}
          <button
            onClick={() => setCurrentView('novo_plano')}
            className="sidebar-cta-btn w-full px-4 py-3 text-white rounded-xl font-bold text-sm cursor-pointer flex items-center justify-center gap-2"
            aria-label="Criar novo plano de aula"
          >
            <span aria-hidden="true" className="material-symbols-outlined text-[18px]">auto_fix_high</span>
            Criar Plano com IA
          </button>

          {/* SEÇÃO: Navegação principal */}
          <div>
            <p className="sidebar-section-label">Menu</p>
            <nav className="flex flex-col gap-0.5" aria-label="Navegação principal">

              <button
                onClick={() => setCurrentView('explorer')}
                aria-current={currentView === 'explorer' ? 'page' : undefined}
                className={navItemClass(currentView === 'explorer')}
              >
                <span
                  className={navIconClass(currentView === 'explorer')}
                  style={{ fontVariationSettings: currentView === 'explorer' ? "'FILL' 1, 'wght' 500" : "'FILL' 0, 'wght' 400" }}
                  aria-hidden="true"
                >
                  travel_explore
                </span>
                <span className="text-left leading-tight">Explorador Curricular</span>
              </button>

              <button
                onClick={() => setCurrentView('second_brain')}
                aria-current={currentView === 'second_brain' ? 'page' : undefined}
                className={navItemClass(currentView === 'second_brain')}
              >
                <span
                  className={navIconClass(currentView === 'second_brain')}
                  style={{ fontVariationSettings: currentView === 'second_brain' ? "'FILL' 1, 'wght' 500" : "'FILL' 0, 'wght' 400" }}
                  aria-hidden="true"
                >
                  psychology_alt
                </span>
                <span className="text-left leading-tight">Caderno Pedagógico</span>
              </button>

              <button
                onClick={() => setCurrentView('saved_plans')}
                aria-current={currentView === 'saved_plans' ? 'page' : undefined}
                className={navItemClass(currentView === 'saved_plans')}
              >
                <span
                  className={navIconClass(currentView === 'saved_plans')}
                  style={{ fontVariationSettings: currentView === 'saved_plans' ? "'FILL' 1, 'wght' 500" : "'FILL' 0, 'wght' 400" }}
                  aria-hidden="true"
                >
                  description
                </span>
                <span className="text-left leading-tight flex-1">Meus Planos</span>
                {savedPlans && savedPlans.length > 0 && (
                  <span className={`sidebar-badge ${currentView === 'saved_plans' ? 'active' : 'inactive'}`}>
                    {savedPlans.length}
                  </span>
                )}
              </button>

            </nav>
          </div>

          {/* SEÇÃO: Status da IA */}
          <div>
            <p className="sidebar-section-label">Status</p>
            <button
              onClick={() => setIsAiSettingsModalOpen(true)}
              className="sidebar-nav-item w-full"
              aria-label="Configurações de IA local"
            >
              <span className="status-dot-pulse" aria-hidden="true"></span>
              <div className="flex flex-col items-start min-w-0">
                <span className="text-sm font-semibold leading-tight truncate w-full">Gemini Nano (Chrome)</span>
                <span className="text-[11px] text-muted-foreground leading-tight mt-0.5">Pronto para uso imediato</span>
              </div>
            </button>
          </div>

        </div>

        {/* Rodapé: tema, conta, crédito */}
        <div className="flex flex-col gap-1 border-t border-border pt-2 pb-1">
          <window.ThemeToggle
            isDarkMode={isDarkMode}
            onToggle={() => setIsDarkMode(prev => !prev)}
          />

          {authUser ? (
            <div className="sidebar-user-row">
              <span aria-hidden="true" className="material-symbols-outlined text-[22px] text-muted-foreground shrink-0">account_circle</span>
              <span className="flex-1 min-w-0 truncate text-sm font-semibold text-foreground">{authUser}</span>
              <button
                onClick={onLogout}
                title="Encerrar sessão"
                className="shrink-0 text-xs font-bold text-primary hover:opacity-75 cursor-pointer transition-opacity"
              >
                Sair
              </button>
            </div>
          ) : (
            <button
              onClick={onLoginClick}
              className="sidebar-cta-btn w-full px-4 py-2.5 text-white rounded-xl font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              <span aria-hidden="true" className="material-symbols-outlined text-[18px]">login</span>
              <span>Entrar</span>
            </button>
          )}

          <div className="px-3 pt-2 pb-1 text-[11px] text-muted-foreground leading-snug opacity-60">
            Produzido pelo NATE da 2ª DIREC
          </div>
        </div>
      </div>
    </aside>
  );
};
