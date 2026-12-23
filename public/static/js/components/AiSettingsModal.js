"use strict";

// ============================================================
// MODAL: CONFIGURAÇÕES DE IA — Twitter/X
// ============================================================
const VALID_PROVIDER_PREFERENCES = ['auto', 'chrome', 'local', 'cloud'];
const DOWNLOAD_REQUIRED_AVAILABILITY = ['downloadable', 'after-download', 'downloading', 'download'];
function normalizeProvider(value) {
  const raw = (value === null || value === undefined ? '' : String(value)).trim().toLowerCase();
  return VALID_PROVIDER_PREFERENCES.indexOf(raw) !== -1 ? raw : 'auto';
}
window.AiSettingsModal = function AiSettingsModal({
  isAiSettingsModalOpen,
  setIsAiSettingsModalOpen,
  aiSettings,
  setAiSettings,
  showNotification,
  authUser,
  loginRequired,
  onLoginClick,
  onLogout,
  onTestChromeAI,
  chromeAiStatus,
  isTestingAi,
  aiTestResult,
  onRefreshChromeAi
}) {
  const [authStatus, setAuthStatus] = React.useState(null);
  const [capabilities, setCapabilities] = React.useState(null);
  const [factoryStatus, setFactoryStatus] = React.useState(null);
  const [isCheckingCaps, setIsCheckingCaps] = React.useState(true);
  const [localTestResult, setLocalTestResult] = React.useState(null);
  const [isLocalTesting, setIsLocalTesting] = React.useState(false);
  const [downloadPercent, setDownloadPercent] = React.useState(null);
  const [telemetry, setTelemetry] = React.useState(null);
  const downloadPercentRef = React.useRef(0);
  const downloadDoneRef = React.useRef(false);
  const refreshStateRef = React.useRef(null);
  React.useEffect(() => {
    let cancelled = false;
    if (window.EduAuth) {
      window.EduAuth.config().then(cfg => {
        if (!cancelled) setAuthStatus(cfg);
      });
    }
    return () => {
      cancelled = true;
    };
  }, [isAiSettingsModalOpen]);
  React.useEffect(() => {
    let cancelled = false;
    if (!isAiSettingsModalOpen) return undefined;
    setIsCheckingCaps(true);
    setLocalTestResult(null);
    setDownloadPercent(null);
    downloadPercentRef.current = 0;
    downloadDoneRef.current = false;
    let attachedFactory = null;
    let previousCb = null;
    let unsubscribeBus = null;
    let removeBusListener = null;
    const handleProgress = (progress, fromBus) => {
      if (!fromBus && previousCb) {
        try {
          previousCb(progress);
        } catch (err) {}
      }
      if (cancelled || !progress || progress.type !== 'download') return;
      if (typeof progress.percent !== 'number') return;
      const next = Math.max(0, Math.min(100, Math.round(progress.percent)));
      const value = Math.max(downloadPercentRef.current, next);
      downloadPercentRef.current = value;
      setDownloadPercent(value);
      if (value >= 100 && !downloadDoneRef.current) {
        downloadDoneRef.current = true;
        if (typeof refreshStateRef.current === 'function') refreshStateRef.current();
        if (typeof onRefreshChromeAi === 'function') onRefreshChromeAi();
      }
    };
    const resolveFactory = async () => {
      const bridge = window.__EduPlanAI__;
      if (bridge && bridge.factory) return bridge.factory;
      const pending = window.__EduPlanAI_READY__;
      if (pending && typeof pending.then === 'function') {
        try {
          await pending;
        } catch (err) {}
      }
      const ready = window.__EduPlanAI__;
      return ready && ready.factory ? ready.factory : null;
    };
    const refreshTelemetry = () => {
      try {
        const bridge = window.__EduPlanAI__;
        let tel = null;
        if (bridge && typeof bridge.getTelemetry === 'function') {
          tel = bridge.getTelemetry();
        } else if (bridge && bridge.factory && typeof bridge.factory.getTelemetry === 'function') {
          tel = bridge.factory.getTelemetry();
        }
        if (!cancelled) setTelemetry(tel || null);
      } catch (err) {}
    };
    const refreshCapabilities = async () => {
      let availability = null;
      try {
        const chrome = window.ChromeAI;
        if (chrome && typeof chrome.detectCapabilities === 'function') {
          const detected = await chrome.detectCapabilities();
          availability = detected && detected.prompt ? detected.prompt.availability : null;
          if (!cancelled) setCapabilities(detected || null);
        } else if (typeof window.checkChromeAICapabilities === 'function') {
          const legacy = await window.checkChromeAICapabilities();
          availability = legacy && legacy.available || null;
          if (!cancelled) setCapabilities({
            supported: !!(legacy && legacy.supported),
            message: legacy && legacy.message || '',
            prompt: {
              availability: legacy && legacy.available || 'unavailable'
            },
            summarizer: null,
            writer: null,
            hardware: null
          });
        }
      } catch (err) {}
      if (!cancelled && availability && DOWNLOAD_REQUIRED_AVAILABILITY.indexOf(availability) === -1) {
        downloadPercentRef.current = 0;
        setDownloadPercent(null);
      }
      const factory = await resolveFactory();
      refreshTelemetry();
      if (cancelled || !factory || typeof factory.checkAvailability !== 'function') return;
      try {
        const avail = await factory.checkAvailability();
        if (!cancelled) setFactoryStatus(avail || null);
      } catch (err) {}
    };
    refreshStateRef.current = refreshCapabilities;
    const chromeGlobal = window.ChromeAI;
    if (chromeGlobal && typeof chromeGlobal.onProgress === 'function') {
      unsubscribeBus = chromeGlobal.onProgress(progress => handleProgress(progress, true));
    } else if (typeof window.addEventListener === 'function') {
      const onBusEvent = event => handleProgress(event && event.detail, true);
      removeBusListener = () => window.removeEventListener('chromeai:progress', onBusEvent);
      window.addEventListener('chromeai:progress', onBusEvent);
    }
    (async () => {
      try {
        const chrome = window.ChromeAI;
        if (chrome && typeof chrome.detectCapabilities === 'function') {
          const detected = await chrome.detectCapabilities();
          if (!cancelled) setCapabilities(detected || null);
        } else if (typeof window.checkChromeAICapabilities === 'function') {
          const legacy = await window.checkChromeAICapabilities();
          if (!cancelled) setCapabilities({
            supported: !!(legacy && legacy.supported),
            message: legacy && legacy.message || '',
            prompt: {
              availability: legacy && legacy.available || 'unavailable'
            },
            summarizer: null,
            writer: null,
            hardware: null
          });
        } else if (!cancelled) {
          setCapabilities({
            supported: false,
            message: 'Gemini Nano indisponível: módulo ChromeAI não carregado.',
            prompt: {
              availability: 'unavailable'
            },
            summarizer: null,
            writer: null,
            hardware: null
          });
        }
      } catch (err) {
        if (!cancelled) setCapabilities({
          supported: false,
          message: err && err.message || 'Falha ao detectar Gemini Nano.',
          prompt: {
            availability: 'unavailable'
          },
          summarizer: null,
          writer: null,
          hardware: null
        });
      }
      if (!cancelled) setIsCheckingCaps(false);
      refreshTelemetry();
      const factory = await resolveFactory();
      if (cancelled || !factory) return;
      if (typeof factory.onProgress === 'function') {
        previousCb = typeof factory._progressCb === 'function' ? factory._progressCb : null;
        attachedFactory = factory;
        factory.onProgress(handleProgress);
      }
      if (typeof factory.checkAvailability === 'function') {
        try {
          const avail = await factory.checkAvailability();
          if (!cancelled) setFactoryStatus(avail || null);
        } catch (err) {
          if (!cancelled) setFactoryStatus({
            supported: false,
            available: 'no',
            message: err && err.message || 'Motor DocenteIA indisponível.'
          });
        }
      }
    })();
    return () => {
      cancelled = true;
      refreshStateRef.current = null;
      if (typeof unsubscribeBus === 'function') {
        try {
          unsubscribeBus();
        } catch (err) {}
      }
      if (typeof removeBusListener === 'function') {
        try {
          removeBusListener();
        } catch (err) {}
      }
      if (attachedFactory && typeof attachedFactory.onProgress === 'function') {
        try {
          attachedFactory.onProgress(previousCb);
        } catch (err) {}
      }
    };
  }, [isAiSettingsModalOpen]);
  const availabilityLabel = value => {
    const map = {
      readily: 'Pronto',
      yes: 'Disponível',
      available: 'Disponível',
      downloadable: 'Baixável',
      downloading: 'Baixando...',
      'after-download': 'Após download',
      download: 'Após download',
      unavailable: 'Indisponível',
      no: 'Não',
      error: 'Erro'
    };
    if (!value) return 'Desconhecido';
    return map[value] || value;
  };
  const selectedProvider = normalizeProvider(aiSettings && aiSettings.provider);
  const promptAvailability = capabilities && capabilities.prompt ? capabilities.prompt.availability : null;
  const needsDownload = DOWNLOAD_REQUIRED_AVAILABILITY.indexOf(promptAvailability) !== -1;
  const isOnline = !isCheckingCaps && !!(capabilities && capabilities.supported || factoryStatus && factoryStatus.supported && factoryStatus.available !== 'no');
  const statusMessage = capabilities && capabilities.message || factoryStatus && factoryStatus.message || chromeAiStatus && chromeAiStatus.message || 'Sem informação da IA nativa do Chrome. Requer Google Chrome 148+ em desktop (status do modelo em chrome://on-device-internals).';
  const testing = !!isTestingAi || !!isLocalTesting;
  const testResult = localTestResult || aiTestResult || null;
  const handleTestGemini = async () => {
    setIsLocalTesting(true);
    try {
      if (typeof onTestChromeAI === 'function') {
        const result = await onTestChromeAI();
        if (result) setLocalTestResult(result);
        if (result && result.success && typeof onRefreshChromeAi === 'function') onRefreshChromeAi();
        return;
      }
      const chrome = window.ChromeAI;
      const connector = chrome && typeof chrome.testChromeAIConnection === 'function' ? chrome.testChromeAIConnection : typeof window.testChromeAIConnection === 'function' ? window.testChromeAIConnection : null;
      if (!connector) {
        const fail = {
          success: false,
          message: 'Gemini Nano indisponível: módulo ChromeAI não carregado.',
          latency_ms: 0
        };
        setLocalTestResult(fail);
        if (showNotification) showNotification(fail.message);
        return;
      }
      const result = await connector.call(chrome || window);
      setLocalTestResult(result);
      if (showNotification) showNotification(result.success ? `${result.message} (${result.latency_ms}ms)` : result.message);
      if (result.success && typeof onRefreshChromeAi === 'function') onRefreshChromeAi();
    } catch (err) {
      const fail = {
        success: false,
        message: `Erro ao testar Gemini Nano: ${err && err.message ? err.message : err}`,
        latency_ms: 0
      };
      setLocalTestResult(fail);
      if (showNotification) showNotification('Erro ao testar Gemini Nano.');
    } finally {
      setIsLocalTesting(false);
      const refresh = refreshStateRef.current;
      if (typeof refresh === 'function') {
        try {
          await refresh();
        } catch (err) {}
      }
    }
  };
  const handleSaveSettings = () => {
    const normalized = Object.assign({}, aiSettings, {
      provider: normalizeProvider(aiSettings && aiSettings.provider)
    });
    try {
      const bridge = window.__EduPlanAI__;
      const factory = bridge && bridge.factory ? bridge.factory : null;
      if (factory && typeof factory.setProviderPreference === 'function') {
        const applied = factory.setProviderPreference(normalized.provider);
        if (applied) normalized.provider = applied;
      }
    } catch (e) {}
    let existing = {};
    try {
      existing = JSON.parse(localStorage.getItem('eduplan_ai_settings') || '{}') || {};
    } catch (e) {
      existing = {};
    }
    try {
      localStorage.setItem('eduplan_ai_settings', JSON.stringify(Object.assign({}, existing, normalized)));
    } catch (e) {}
    if (setAiSettings) setAiSettings(normalized);
    if (typeof onRefreshChromeAi === 'function') onRefreshChromeAi();
    setIsAiSettingsModalOpen(false);
    if (showNotification) showNotification('Configurações de IA salvas com sucesso!');
  };
  if (!isAiSettingsModalOpen) return null;
  const inputClass = 'w-full bg-input border border-border rounded-xl px-4 py-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring font-mono';
  const statusBadgeClass = isCheckingCaps ? 'bg-amber-50 dark:bg-amber-950/60 border-amber-300 dark:border-amber-800' : isOnline ? 'bg-[#00b87a]/10 border-[#00b87a]/30' : 'bg-muted border-border';
  const statusDotClass = isCheckingCaps ? 'bg-amber-500 animate-pulse' : isOnline ? 'bg-[#00b87a]' : 'bg-muted-foreground/50';
  const statusTitle = isCheckingCaps ? 'Verificando Gemini Nano...' : isOnline ? 'Motor de IA Pronto para Geração' : 'Gemini Nano indisponível no navegador';
  const statusTag = isCheckingCaps ? '...' : isOnline ? 'ONLINE' : 'OFFLINE';
  const capabilityRow = (label, cap) => /*#__PURE__*/React.createElement("div", {
    className: "flex items-center justify-between gap-3"
  }, /*#__PURE__*/React.createElement("span", {
    className: "text-muted-foreground"
  }, label), /*#__PURE__*/React.createElement("span", {
    className: "flex items-center gap-2 min-w-0"
  }, /*#__PURE__*/React.createElement("span", {
    className: `text-[10px] font-bold uppercase tracking-wide ${cap && cap.supported ? 'text-[#00b87a]' : 'text-muted-foreground/70'}`
  }, cap ? cap.supported ? 'suportado' : 'não suportado' : '—'), /*#__PURE__*/React.createElement("span", {
    className: "font-mono font-bold text-foreground"
  }, availabilityLabel(cap ? cap.availability : null))));
  const fmtMs = value => typeof value === 'number' && value > 0 ? `${Math.round(value)} ms` : '—';
  const lastOperation = telemetry && telemetry.lastOperation ? telemetry.lastOperation : null;
  const lastGenerationLabel = lastOperation && lastOperation.ms > 0 ? `${fmtMs(lastOperation.ms)} • ${lastOperation.provider || '—'}` : '—';
  const p50 = telemetry && typeof telemetry.p50 === 'number' ? telemetry.p50 : 0;
  const p95 = telemetry && typeof telemetry.p95 === 'number' ? telemetry.p95 : 0;
  const latencyLabel = p50 > 0 || p95 > 0 ? `${fmtMs(p50)} / ${fmtMs(p95)}` : '—';
  const chromeSessions = telemetry && telemetry.chromeSessions ? telemetry.chromeSessions : 0;
  const cloudSessions = telemetry && telemetry.cloudSessions ? telemetry.cloudSessions : 0;
  const localSessions = telemetry && telemetry.localSessions ? telemetry.localSessions : 0;
  const sessionsLabel = chromeSessions + cloudSessions + localSessions > 0 ? `Chrome ${chromeSessions} • Nuvem ${cloudSessions} • Local ${localSessions}` : '—';
  const totalOperations = telemetry && telemetry.totalOperations ? telemetry.totalOperations : 0;
  const operationsLabel = totalOperations > 0 ? String(totalOperations) : '—';
  const performanceRow = (label, value) => /*#__PURE__*/React.createElement("div", {
    className: "flex items-center justify-between gap-3"
  }, /*#__PURE__*/React.createElement("span", {
    className: "text-muted-foreground"
  }, label), /*#__PURE__*/React.createElement("span", {
    className: "font-mono font-bold text-foreground text-right min-w-0 truncate",
    title: String(value)
  }, value));
  return /*#__PURE__*/React.createElement(window.ModalBase, {
    onClose: () => setIsAiSettingsModalOpen(false),
    size: "xl",
    labelledBy: "ai-settings-title",
    panelClassName: "flex flex-col"
  }, /*#__PURE__*/React.createElement("div", {
    className: "px-6 py-4 border-b border-border flex justify-between items-center"
  }, /*#__PURE__*/React.createElement("div", {
    className: "flex items-center gap-3"
  }, /*#__PURE__*/React.createElement("div", {
    className: "w-10 h-10 rounded-full bg-accent text-primary flex items-center justify-center"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "app-icon text-[20px]",
    "data-icon": "brain"
  })), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("h2", {
    id: "ai-settings-title",
    className: "font-extrabold text-lg text-foreground leading-tight"
  }, "Configura\xE7\xF5es do Motor de IA"), /*#__PURE__*/React.createElement("p", {
    className: "text-xs text-muted-foreground"
  }, "Gemini Nano (Chrome) \u2022 Google Gemini \u2022 Groq Cloud"))), /*#__PURE__*/React.createElement("button", {
    onClick: () => setIsAiSettingsModalOpen(false),
    className: "text-muted-foreground hover:text-foreground p-2 rounded-full hover:bg-muted transition cursor-pointer"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "app-icon",
    "data-icon": "x"
  }))), /*#__PURE__*/React.createElement("div", {
    className: "p-6 space-y-4 overflow-y-auto flex-1 text-xs"
  }, /*#__PURE__*/React.createElement("div", {
    className: "p-3.5 bg-accent/60 border border-border rounded-2xl flex items-center justify-between gap-3"
  }, /*#__PURE__*/React.createElement("div", {
    className: "flex items-center gap-2.5 min-w-0"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "app-icon text-primary text-[20px]",
    "data-icon": "user-circle"
  }), /*#__PURE__*/React.createElement("div", {
    className: "min-w-0"
  }, /*#__PURE__*/React.createElement("p", {
    className: "text-xs font-bold text-foreground"
  }, authUser ? 'Conectado como ' + authUser : 'Sessão de IA'), /*#__PURE__*/React.createElement("p", {
    className: "text-xs text-muted-foreground"
  }, authStatus && authStatus.login_required || loginRequired ? 'Login exigido para gerar com IA.' : 'Export de documentos liberado. A IA do servidor exige login configurado pelo administrador.'))), authUser ? /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: onLogout,
    className: "shrink-0 px-4 py-1.5 rounded-full border border-border text-foreground text-xs font-bold hover:bg-muted transition cursor-pointer"
  }, "Sair") : /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: onLoginClick,
    className: "shrink-0 px-4 py-1.5 rounded-full bg-primary hover:brightness-95 text-primary-foreground text-xs font-bold transition cursor-pointer"
  }, "Entrar")), /*#__PURE__*/React.createElement("div", {
    className: `p-3.5 border rounded-2xl flex items-center justify-between gap-3 ${statusBadgeClass}`
  }, /*#__PURE__*/React.createElement("div", {
    className: "flex items-center gap-2.5 min-w-0"
  }, /*#__PURE__*/React.createElement("span", {
    className: `inline-flex h-2.5 w-2.5 rounded-full shrink-0 ${statusDotClass}`
  }), /*#__PURE__*/React.createElement("div", {
    className: "min-w-0"
  }, /*#__PURE__*/React.createElement("p", {
    className: "text-xs font-bold text-foreground"
  }, statusTitle), /*#__PURE__*/React.createElement("p", {
    className: "text-xs text-muted-foreground truncate",
    title: statusMessage
  }, statusMessage))), /*#__PURE__*/React.createElement("span", {
    className: `text-xs font-mono font-bold px-2 py-0.5 rounded-full shrink-0 ${isCheckingCaps ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400' : isOnline ? 'bg-[#00b87a]/15 text-[#00b87a]' : 'bg-muted text-muted-foreground'}`
  }, statusTag)), /*#__PURE__*/React.createElement("div", {
    className: "bg-accent/50 border border-border rounded-2xl p-3.5 space-y-1.5"
  }, capabilityRow('Prompt API (Gemini Nano)', capabilities ? capabilities.prompt : null), capabilityRow('Summarizer', capabilities ? capabilities.summarizer : null), capabilityRow('Writer', capabilities ? capabilities.writer : null), capabilities && capabilities.hardware && capabilities.hardware.message && /*#__PURE__*/React.createElement("p", {
    className: "text-xs text-muted-foreground pt-1 border-t border-border"
  }, capabilities.hardware.message), factoryStatus && /*#__PURE__*/React.createElement("div", {
    className: "flex items-start justify-between gap-3 pt-1 border-t border-border"
  }, /*#__PURE__*/React.createElement("span", {
    className: "text-muted-foreground"
  }, "Motor DocenteIA"), /*#__PURE__*/React.createElement("span", {
    className: "font-mono font-bold text-foreground text-right"
  }, factoryStatus.provider ? `${factoryStatus.provider} — ` : '', availabilityLabel(factoryStatus.available)))), /*#__PURE__*/React.createElement("div", {
    className: "bg-accent/50 border border-border rounded-2xl p-3.5 space-y-1.5"
  }, /*#__PURE__*/React.createElement("div", {
    className: "flex items-center gap-2 pb-1.5 mb-0.5 border-b border-border"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "app-icon text-primary text-[16px]",
    "data-icon": "gauge"
  }), /*#__PURE__*/React.createElement("span", {
    className: "text-xs font-bold text-foreground"
  }, "Desempenho")), performanceRow('Última geração', lastGenerationLabel), performanceRow('Latência p50 / p95', latencyLabel), performanceRow('Sessões', sessionsLabel), performanceRow('Operações', operationsLabel)), (needsDownload || downloadPercent !== null) && /*#__PURE__*/React.createElement("div", {
    className: "p-3.5 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 rounded-2xl"
  }, /*#__PURE__*/React.createElement("div", {
    className: "flex items-start gap-2.5"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "app-icon text-amber-600 dark:text-amber-400 text-[18px] mt-0.5",
    "data-icon": "download"
  }), /*#__PURE__*/React.createElement("div", {
    className: "flex-1 min-w-0"
  }, /*#__PURE__*/React.createElement("p", {
    className: "text-xs font-bold text-foreground"
  }, downloadPercent !== null && downloadPercent >= 100 ? 'Download do modelo (~4 GB) concluído — Gemini Nano pronto para uso.' : 'Download inicial do modelo (~4 GB) será iniciado no primeiro uso — o Chrome exige ~22 GB de disco livres'), downloadPercent !== null && /*#__PURE__*/React.createElement("div", {
    className: "mt-2"
  }, /*#__PURE__*/React.createElement("div", {
    className: "flex items-center justify-between text-[11px] text-muted-foreground mb-1"
  }, /*#__PURE__*/React.createElement("span", null, "Baixando modelo do Gemini Nano"), /*#__PURE__*/React.createElement("span", {
    className: "font-mono font-bold"
  }, downloadPercent, "%")), downloadPercent < 100 && /*#__PURE__*/React.createElement("div", {
    className: "h-1.5 w-full rounded-full bg-muted overflow-hidden"
  }, /*#__PURE__*/React.createElement("div", {
    className: "h-full rounded-full bg-primary transition-all duration-300",
    style: {
      width: `${downloadPercent}%`
    }
  })))))), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("label", {
    className: "block font-bold text-muted-foreground mb-1.5"
  }, "Conex\xE3o de Intelig\xEAncia Artificial:"), /*#__PURE__*/React.createElement("div", {
    className: "p-3.5 rounded-xl border border-primary/40 bg-accent/40 flex items-start gap-3"
  }, /*#__PURE__*/React.createElement("div", {
    className: "w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center shrink-0 mt-0.5"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "app-icon text-[18px]",
    "data-icon": "sparkle"
  })), /*#__PURE__*/React.createElement("div", {
    className: "flex-1 min-w-0"
  }, /*#__PURE__*/React.createElement("div", {
    className: "flex items-center gap-2 mb-1 flex-wrap"
  }, /*#__PURE__*/React.createElement("span", {
    className: "text-xs font-bold text-foreground"
  }, "Modo Inteligente Autom\xE1tico (Gemini Nano)"), /*#__PURE__*/React.createElement("span", {
    className: "inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
  }, "Padr\xE3o Ativo")), /*#__PURE__*/React.createElement("p", {
    className: "text-[11px] text-muted-foreground leading-relaxed"
  }, "Execu\xE7\xE3o local no navegador Google Chrome com Gemini Nano (100% privado, offline e sem custos). Resili\xEAncia autom\xE1tica com regras pedag\xF3gicas da BNCC integrada caso o dispositivo ainda n\xE3o tenha os pesos baixados.")))), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: handleTestGemini,
    disabled: testing,
    className: "w-full px-4 py-2.5 rounded-full bg-primary hover:brightness-95 text-primary-foreground font-bold text-sm transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-wait"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "app-icon text-[18px]",
    "data-icon": "lightning"
  }), testing ? 'Testando Gemini Nano...' : 'Testar Gemini Nano'), testResult && /*#__PURE__*/React.createElement("div", {
    className: `mt-2 p-2.5 rounded-xl border text-xs flex items-start gap-2 ${testResult.success ? 'bg-[#00b87a]/10 border-[#00b87a]/30 text-foreground' : 'bg-muted border-border text-muted-foreground'}`
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: `app-icon text-[16px] mt-0.5 ${testResult.success ? 'text-[#00b87a]' : 'text-muted-foreground'}`,
    "data-icon": testResult.success ? 'check_circle' : 'cancel'
  }), /*#__PURE__*/React.createElement("span", {
    className: "flex-1 min-w-0 break-words"
  }, testResult.message), typeof testResult.latency_ms === 'number' && testResult.latency_ms > 0 && /*#__PURE__*/React.createElement("span", {
    className: "font-mono font-bold shrink-0"
  }, testResult.latency_ms, "ms")))), /*#__PURE__*/React.createElement("div", {
    className: "px-6 py-4 border-t border-border flex items-center justify-end gap-3"
  }, /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: () => setIsAiSettingsModalOpen(false),
    className: "px-5 py-2.5 rounded-full border border-border text-foreground font-bold text-sm hover:bg-muted transition cursor-pointer"
  }, "Fechar"), /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: handleSaveSettings,
    className: "px-5 py-2.5 rounded-full bg-primary hover:brightness-95 text-primary-foreground font-bold text-sm transition flex items-center gap-1.5 cursor-pointer"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "app-icon text-[16px]",
    "data-icon": "floppy-disk"
  }), "Salvar Configura\xE7\xF5es")));
};
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    normalizeProvider,
    AiSettingsModal: window.AiSettingsModal
  };
}
