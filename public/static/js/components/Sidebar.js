"use strict";

// ============================================================
// SIDEBAR NAVIGATION — design moderno premium
// Gradient CTA · left accent bar animada · seções MENU/STATUS
// Dot pulsante com fases · badge modernizado · logo zone elevada
// ============================================================

// Indicador de sincronização da conta (Fase 2). Vive junto da
// identidade do professor — rodapé da sidebar no desktop e linha
// discreta na topbar mobile — nunca flutuando sobre o conteúdo.
// Visitante (fase 'visitante' ou sem estado) não vê nada.
window.SyncStatusIndicator = function SyncStatusIndicator({
  syncEstado,
  onRetry,
  variant
}) {
  const fase = syncEstado && syncEstado.fase;
  const rotulos = {
    carregando: 'Carregando seus dados…',
    salvando: 'Sincronizando com sua conta…',
    pendente: 'Salvo neste aparelho…',
    offline: 'Sem conexão — salvo neste aparelho',
    salvo: 'Salvo na sua conta',
    erro: 'Não foi possível sincronizar'
  };
  if (!fase || !rotulos[fase]) return null;
  const dotEstado = fase === 'erro' || fase === 'offline' ? 'is-erro' : fase === 'salvo' ? 'is-salvo' : 'is-ativo';
  return /*#__PURE__*/React.createElement("div", {
    role: "status",
    "aria-live": "polite",
    "data-sync-fase": fase,
    className: `sync-status sync-status--${variant === 'mobile' ? 'mobile' : 'sidebar'}${fase === 'erro' ? ' is-erro' : ''}`
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: `sync-status__dot ${dotEstado}`
  }), /*#__PURE__*/React.createElement("span", {
    className: "sync-status__texto"
  }, rotulos[fase]), fase === 'erro' && /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: onRetry,
    className: "sync-status__retry"
  }, "Tentar de novo"));
};
window.Sidebar = function Sidebar({
  currentView,
  setCurrentView,
  savedPlans,
  setIsAiSettingsModalOpen,
  authUser,
  authPapel,
  onLoginClick,
  onLogout,
  onProfileClick,
  syncEstado,
  onSyncRetry,
  chromeAiStatus,
  aiProvider,
  aiEnginePhase
}) {
  const [detectedStatus, setDetectedStatus] = React.useState(null);
  const normalizeProvider = value => {
    const raw = (value || '').toString().trim().toLowerCase();
    if (['auto', 'chrome', 'local', 'cloud'].indexOf(raw) !== -1) return raw;
    if (raw === 'ollama') return 'local';
    return 'auto';
  };
  const readStoredProvider = () => {
    try {
      const bridge = window.__EduPlanAI__;
      const factory = bridge && bridge.factory ? bridge.factory : null;
      if (factory && typeof factory.getProviderPreference === 'function') {
        const pref = factory.getProviderPreference();
        if (pref) return normalizeProvider(pref);
      }
    } catch (e) {}
    try {
      const stored = JSON.parse(localStorage.getItem('eduplan_ai_settings') || '{}');
      if (stored && stored.provider) return normalizeProvider(stored.provider);
    } catch (e) {}
    return null;
  };
  const derivePhase = status => {
    if (!status) return 'checking';
    const available = status.available !== undefined && status.available !== null ? status.available : status.status;
    if (available === 'checking' || status.status === 'checking' || available === undefined) return 'checking';
    if (available === 'downloading') return 'checking';
    const readyValues = ['readily', 'after-download', 'downloadable', 'yes', 'available', 'ready'];
    if (status.supported === true || readyValues.indexOf(available) !== -1) return 'ready';
    return 'unavailable';
  };
  React.useEffect(() => {
    if (chromeAiStatus) return undefined;
    let cancelled = false;
    (async () => {
      try {
        const chrome = window.ChromeAI;
        if (chrome && typeof chrome.detectCapabilities === 'function') {
          const detected = await chrome.detectCapabilities();
          if (!cancelled && detected) {
            setDetectedStatus({
              available: detected.prompt && detected.prompt.availability || (detected.supported ? 'readily' : 'no'),
              supported: !!detected.supported,
              message: detected.message || ''
            });
          }
        } else if (typeof window.checkChromeAICapabilities === 'function') {
          const legacy = await window.checkChromeAICapabilities();
          if (!cancelled && legacy) setDetectedStatus(legacy);
        }
      } catch (e) {}
    })();
    return () => {
      cancelled = true;
    };
  }, [chromeAiStatus]);
  const provider = normalizeProvider(aiProvider || readStoredProvider() || 'auto');
  const status = chromeAiStatus || detectedStatus;
  const chromePhase = derivePhase(status);
  const hasFactory = !!(window.__EduPlanAI__ && window.__EduPlanAI__.factory);
  const phase = (() => {
    if (aiEnginePhase) return aiEnginePhase;
    if (chromePhase === 'checking') return 'checking';
    if (provider === 'chrome') return chromePhase;
    return chromePhase === 'ready' || hasFactory ? 'ready' : 'unavailable';
  })();
  const engineLabel = (() => {
    if (provider === 'chrome') return 'Gemini Nano (Chrome)';
    if (provider === 'local') return 'Ollama Local';
    if (provider === 'cloud') return 'Motor Cloud';
    return 'Motor IA Automático';
  })();
  const phaseMeta = phase === 'ready' ? {
    dotClass: 'bg-[#00b87a]',
    dotPulse: true,
    text: `${engineLabel} pronto`,
    subText: 'Pronto para uso imediato'
  } : phase === 'checking' ? {
    dotClass: 'bg-amber-500',
    dotPulse: true,
    text: 'Verificando motor IA...',
    subText: 'Aguarde um momento'
  } : {
    dotClass: 'bg-muted-foreground/50',
    dotPulse: false,
    text: 'IA indisponível',
    subText: 'Verifique as configurações'
  };
  const statusTitle = status && status.message ? status.message : phaseMeta.text;
  const shortSubText = (() => {
    const message = (status && status.message ? status.message : '').trim();
    if (!message) return phaseMeta.subText;
    return message.length > 60 ? `${message.slice(0, 59)}…` : message;
  })();
  const navItemClass = active => `sidebar-nav-item${active ? ' active' : ''}`;
  return /*#__PURE__*/React.createElement("aside", {
    className: "sidebar-app fixed left-0 top-0 h-full w-64 hidden md:flex flex-col justify-between px-3 py-4 z-40 bg-sidebar border-r border-sidebar-border select-none"
  }, /*#__PURE__*/React.createElement("div", {
    className: "flex flex-col h-full justify-between overflow-y-auto"
  }, /*#__PURE__*/React.createElement("div", {
    className: "flex flex-col gap-3"
  }, /*#__PURE__*/React.createElement("div", {
    className: "sidebar-logo-zone flex justify-center"
  }, /*#__PURE__*/React.createElement(window.EduPlanLogo, {
    size: "md",
    variant: "full",
    subtitle: "\xC1rea do Professor",
    onClick: () => setCurrentView('explorer')
  })), /*#__PURE__*/React.createElement("button", {
    onClick: () => setCurrentView('novo_plano'),
    className: "sidebar-cta-btn w-full px-4 py-3 text-white rounded-xl font-bold text-sm cursor-pointer flex items-center justify-center gap-2",
    "aria-label": "Criar novo plano de aula"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "app-icon text-[18px]",
    "data-icon": "magic-wand"
  }), "Criar Plano com IA"), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("p", {
    className: "sidebar-section-label"
  }, "Menu"), /*#__PURE__*/React.createElement("nav", {
    className: "flex flex-col gap-0.5",
    "aria-label": "Navega\xE7\xE3o principal"
  }, /*#__PURE__*/React.createElement("button", {
    onClick: () => setCurrentView('explorer'),
    "aria-current": currentView === 'explorer' ? 'page' : undefined,
    className: navItemClass(currentView === 'explorer')
  }, /*#__PURE__*/React.createElement("span", {
    className: "app-icon text-[20px] shrink-0 transition-none",
    style: {
      fontVariationSettings: currentView === 'explorer' ? "'FILL' 1, 'wght' 500" : "'FILL' 0, 'wght' 400"
    },
    "aria-hidden": "true",
    "data-icon": "globe"
  }), /*#__PURE__*/React.createElement("span", {
    className: "text-left leading-tight"
  }, "Explorador Curricular")), /*#__PURE__*/React.createElement("button", {
    onClick: () => setCurrentView('temas_atualidades'),
    "aria-current": currentView === 'temas_atualidades' ? 'page' : undefined,
    className: navItemClass(currentView === 'temas_atualidades')
  }, /*#__PURE__*/React.createElement("span", {
    className: "app-icon text-[20px] shrink-0 transition-none",
    style: {
      fontVariationSettings: currentView === 'temas_atualidades' ? "'FILL' 1, 'wght' 500" : "'FILL' 0, 'wght' 400"
    },
    "aria-hidden": "true",
    "data-icon": "newspaper"
  }), /*#__PURE__*/React.createElement("span", {
    className: "text-left leading-tight"
  }, "Temas de atualidades")), /*#__PURE__*/React.createElement("button", {
    onClick: () => setCurrentView('second_brain'),
    "aria-current": currentView === 'second_brain' ? 'page' : undefined,
    className: navItemClass(currentView === 'second_brain')
  }, /*#__PURE__*/React.createElement("span", {
    className: "app-icon text-[20px] shrink-0 transition-none",
    style: {
      fontVariationSettings: currentView === 'second_brain' ? "'FILL' 1, 'wght' 500" : "'FILL' 0, 'wght' 400"
    },
    "aria-hidden": "true",
    "data-icon": "head-circuit"
  }), /*#__PURE__*/React.createElement("span", {
    className: "text-left leading-tight"
  }, "Caderno Pedag\xF3gico")), /*#__PURE__*/React.createElement("button", {
    onClick: () => setCurrentView('saved_plans'),
    "aria-current": currentView === 'saved_plans' ? 'page' : undefined,
    className: navItemClass(currentView === 'saved_plans')
  }, /*#__PURE__*/React.createElement("span", {
    className: "app-icon text-[20px] shrink-0 transition-none",
    style: {
      fontVariationSettings: currentView === 'saved_plans' ? "'FILL' 1, 'wght' 500" : "'FILL' 0, 'wght' 400"
    },
    "aria-hidden": "true",
    "data-icon": "file-text"
  }), /*#__PURE__*/React.createElement("span", {
    className: "text-left leading-tight flex-1"
  }, "Meus Planos"), savedPlans && savedPlans.length > 0 && /*#__PURE__*/React.createElement("span", {
    className: `sidebar-badge ${currentView === 'saved_plans' ? 'active' : 'inactive'}`
  }, savedPlans.length)))), String(authPapel || '').toLowerCase() === 'administrador' && /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("p", {
    className: "sidebar-section-label"
  }, "Administra\xE7\xE3o"), /*#__PURE__*/React.createElement("nav", {
    className: "flex flex-col gap-0.5",
    "aria-label": "Administra\xE7\xE3o"
  }, /*#__PURE__*/React.createElement("button", {
    onClick: () => setCurrentView('painel_piloto'),
    "aria-current": currentView === 'painel_piloto' ? 'page' : undefined,
    className: navItemClass(currentView === 'painel_piloto')
  }, /*#__PURE__*/React.createElement("span", {
    className: "app-icon text-[20px] shrink-0 transition-none",
    style: {
      fontVariationSettings: currentView === 'painel_piloto' ? "'FILL' 1, 'wght' 500" : "'FILL' 0, 'wght' 400"
    },
    "aria-hidden": "true",
    "data-icon": "chart-bar"
  }), /*#__PURE__*/React.createElement("span", {
    className: "text-left leading-tight flex-1"
  }, "Painel do piloto"), /*#__PURE__*/React.createElement("span", {
    className: `sidebar-badge ${currentView === 'painel_piloto' ? 'active' : 'inactive'}`
  }, "BI")))), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("p", {
    className: "sidebar-section-label"
  }, "Status"), /*#__PURE__*/React.createElement("button", {
    onClick: () => setIsAiSettingsModalOpen(true),
    className: "sidebar-nav-item w-full",
    title: `${engineLabel} — ${statusTitle}`,
    "aria-label": `Configurações de IA: ${phaseMeta.text}`
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: `status-dot-pulse ${phaseMeta.dotClass}${!phaseMeta.dotPulse ? ' [animation-play-state:paused]' : ''}`,
    style: !phaseMeta.dotPulse ? {
      animation: 'none',
      opacity: 0.5
    } : {}
  }), /*#__PURE__*/React.createElement("div", {
    className: "flex flex-col items-start min-w-0"
  }, /*#__PURE__*/React.createElement("span", {
    className: "text-sm font-semibold leading-tight truncate w-full"
  }, engineLabel), /*#__PURE__*/React.createElement("span", {
    className: "text-[11px] text-muted-foreground leading-tight mt-0.5 truncate w-full"
  }, shortSubText))))), /*#__PURE__*/React.createElement("div", {
    className: "flex flex-col gap-1 border-t border-border pt-2 pb-1"
  }, authUser ? /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    className: "sidebar-user-row"
  }, /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: onProfileClick,
    title: "Ver meu perfil",
    "aria-label": 'Ver perfil de ' + authUser,
    className: "flex items-center gap-2.5 flex-1 min-w-0 text-left cursor-pointer rounded-lg focus:outline-none focus:ring-2 focus:ring-ring"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "app-icon text-[22px] text-muted-foreground shrink-0",
    "data-icon": "user-circle"
  }), /*#__PURE__*/React.createElement("span", {
    className: "flex-1 min-w-0 truncate text-sm font-semibold text-foreground"
  }, authUser)), /*#__PURE__*/React.createElement("button", {
    onClick: onLogout,
    title: "Encerrar sess\xE3o",
    className: "shrink-0 text-xs font-bold text-primary hover:opacity-75 cursor-pointer transition-opacity"
  }, "Sair")), /*#__PURE__*/React.createElement(window.SyncStatusIndicator, {
    syncEstado: syncEstado,
    onRetry: onSyncRetry,
    variant: "sidebar"
  })) : /*#__PURE__*/React.createElement("button", {
    onClick: onLoginClick,
    className: "sidebar-cta-btn w-full px-4 py-2.5 text-white rounded-xl font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "app-icon text-[18px]",
    "data-icon": "sign-in"
  }), /*#__PURE__*/React.createElement("span", null, "Entrar")), /*#__PURE__*/React.createElement("div", {
    className: "px-3 pt-2 pb-1 text-[11px] text-muted-foreground leading-snug"
  }, "Produzido pelo NATE da 2\xAA DIREC"))));
};
