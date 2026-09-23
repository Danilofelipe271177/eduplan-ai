// ============================================================
// SIDEBAR NAVIGATION — estilo Twitter/X
// Rail sólido, itens compactos, ativo = pill accent + texto primary.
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
  const navItem = (active) =>
    `group flex items-center gap-3 w-full px-3 py-2.5 rounded-full font-bold text-sm transition-colors duration-150 cursor-pointer ${
      active
        ? 'bg-accent text-accent-foreground'
        : 'text-foreground hover:bg-muted'
    }`;

  const navIcon = (active) =>
    `material-symbols-outlined text-[22px] transition-none ${
      active ? 'text-accent-foreground' : 'text-foreground'
    }`;

  return (
    <aside className="fixed left-0 top-0 h-full w-64 hidden md:flex flex-col justify-between px-3 py-4 z-40 bg-sidebar border-r border-sidebar-border select-none">
      <div className="flex flex-col h-full justify-between overflow-y-auto">
        <div className="flex flex-col gap-3">
          {/* Identidade */}
          <div className="px-2 pt-1 pb-2">
            <window.EduPlanLogo
              size="md"
              subtitle="Área do Professor"
              onClick={() => setCurrentView('explorer')}
            />
          </div>

          {/* CTA principal — pill sólido */}
          <button
            onClick={() => setCurrentView('novo_plano')}
            className="w-full px-4 py-2.5 bg-primary hover:brightness-95 active:brightness-90 text-primary-foreground rounded-full font-bold text-sm transition cursor-pointer flex items-center justify-center gap-2"
            aria-label="Criar novo plano de aula"
          >
            <span aria-hidden="true" className="material-symbols-outlined text-[18px]">auto_fix_high</span>
            Criar Plano com IA
          </button>

          {/* Navegação principal */}
          <nav className="flex flex-col gap-1 mt-1" aria-label="Navegação principal">
            <button
              onClick={() => setCurrentView('explorer')}
              aria-current={currentView === 'explorer' ? 'page' : undefined}
              className={navItem(currentView === 'explorer')}
            >
              <span
                className={navIcon(currentView === 'explorer')}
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
              className={navItem(currentView === 'second_brain')}
            >
              <span
                className={navIcon(currentView === 'second_brain')}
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
              className={navItem(currentView === 'saved_plans')}
            >
              <span
                className={navIcon(currentView === 'saved_plans')}
                style={{ fontVariationSettings: currentView === 'saved_plans' ? "'FILL' 1, 'wght' 500" : "'FILL' 0, 'wght' 400" }}
                aria-hidden="true"
              >
                description
              </span>
              <span className="text-left leading-tight flex-1">Meus Planos</span>
              {savedPlans && savedPlans.length > 0 && (
                <span className={`text-xs px-2 py-0.5 rounded-full font-bold ${
                  currentView === 'saved_plans'
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-muted text-muted-foreground'
                }`}>
                  {savedPlans.length}
                </span>
              )}
            </button>

            <button
              onClick={() => setIsAiSettingsModalOpen(true)}
              className={navItem(false)}
            >
              <span aria-hidden="true" className="material-symbols-outlined text-[22px] text-[#00b87a]">check_circle</span>
              <span className="text-left leading-tight">IA Local (Ollama)</span>
            </button>
          </nav>
        </div>

        {/* Rodapé: tema, conta, crédito */}
        <div className="flex flex-col gap-1 border-t border-border pt-2 pb-1">
          <window.ThemeToggle
            isDarkMode={isDarkMode}
            onToggle={() => setIsDarkMode(prev => !prev)}
          />

          {authUser ? (
            <div className="flex items-center gap-2 px-3 py-2 rounded-full bg-accent">
              <span aria-hidden="true" className="material-symbols-outlined text-[20px] text-accent-foreground shrink-0">account_circle</span>
              <span className="flex-1 min-w-0 truncate text-xs font-bold text-foreground">{authUser}</span>
              <button
                onClick={onLogout}
                title="Encerrar sessão"
                className="shrink-0 text-xs font-bold text-accent-foreground hover:brightness-90 cursor-pointer"
              >
                Sair
              </button>
            </div>
          ) : (
            <button
              onClick={onLoginClick}
              className="w-full px-4 py-2.5 bg-primary hover:brightness-95 text-primary-foreground rounded-full font-bold text-sm flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <span aria-hidden="true" className="material-symbols-outlined text-[18px]">login</span>
              <span>Entrar</span>
            </button>
          )}

          <div className="px-3 pt-2 pb-1 text-[11px] text-muted-foreground leading-snug">
            Produzido pelo NATE da 2ª DIREC
          </div>
        </div>
      </div>
    </aside>
  );
};
