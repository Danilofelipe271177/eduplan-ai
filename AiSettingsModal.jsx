// ============================================================
// MODAL: CONFIGURAÇÕES DE IA — Twitter/X
// ============================================================
window.AiSettingsModal = function AiSettingsModal({
  isAiSettingsModalOpen,
  setIsAiSettingsModalOpen,
  aiSettings,
  setAiSettings,
  showNotification,
  authUser,
  loginRequired,
  onLoginClick,
  onLogout
}) {
  if (!isAiSettingsModalOpen) return null;

  const [authStatus, setAuthStatus] = React.useState(null);
  React.useEffect(() => {
    let cancelled = false;
    if (window.EduAuth) {
      window.EduAuth.config().then((cfg) => { if (!cancelled) setAuthStatus(cfg); });
    }
    return () => { cancelled = true; };
  }, [isAiSettingsModalOpen]);

  const inputClass =
    'w-full bg-input border border-border rounded-xl px-4 py-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring font-mono';

  return (
    <window.ModalBase onClose={() => setIsAiSettingsModalOpen(false)} size="xl" labelledBy="ai-settings-title" panelClassName="flex flex-col">
        <div className="px-6 py-4 border-b border-border flex justify-between items-center">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-accent text-primary flex items-center justify-center">
              <span aria-hidden="true" className="material-symbols-outlined text-[20px]">psychology</span>
            </div>
            <div>
              <h2 id="ai-settings-title" className="font-extrabold text-lg text-foreground leading-tight">
                Configurações do Motor de IA
              </h2>
              <p className="text-xs text-muted-foreground">Google Gemini • Groq Cloud • Ollama Local</p>
            </div>
          </div>
          <button
            onClick={() => setIsAiSettingsModalOpen(false)}
            className="text-muted-foreground hover:text-foreground p-2 rounded-full hover:bg-muted transition cursor-pointer"
          >
            <span aria-hidden="true" className="material-symbols-outlined">close</span>
          </button>
        </div>

        <div className="p-6 space-y-4 overflow-y-auto flex-1 text-xs">
          <div className="p-3.5 bg-accent/60 border border-border rounded-2xl flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span aria-hidden="true" className="material-symbols-outlined text-primary text-[20px]">account_circle</span>
              <div className="min-w-0">
                <p className="text-xs font-bold text-foreground">
                  {authUser ? ('Conectado como ' + authUser) : 'Sessão de IA'}
                </p>
                <p className="text-xs text-muted-foreground">
                  {(authStatus && authStatus.login_required) || loginRequired
                    ? 'Login exigido para gerar com IA.'
                    : 'Login não exigido neste servidor.'}
                </p>
              </div>
            </div>
            {authUser ? (
              <button
                type="button"
                onClick={onLogout}
                className="shrink-0 px-4 py-1.5 rounded-full border border-border text-foreground text-xs font-bold hover:bg-muted transition cursor-pointer"
              >
                Sair
              </button>
            ) : (
              <button
                type="button"
                onClick={onLoginClick}
                className="shrink-0 px-4 py-1.5 rounded-full bg-primary hover:brightness-95 text-primary-foreground text-xs font-bold transition cursor-pointer"
              >
                Entrar
              </button>
            )}
          </div>

          <div className="p-3.5 bg-[#00b87a]/10 border border-[#00b87a]/30 rounded-2xl flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-2.5 w-2.5 rounded-full bg-[#00b87a]"></span>
              <div>
                <p className="text-xs font-bold text-foreground">Motor de IA Pronto para Geração</p>
                <p className="text-xs text-muted-foreground">Ollama local primeiro; Gemini/Groq via servidor quando configurados</p>
              </div>
            </div>
            <span className="text-xs font-mono font-bold px-2 py-0.5 rounded-full bg-[#00b87a]/15 text-[#00b87a]">
              ONLINE
            </span>
          </div>

          <div>
            <label className="block font-bold text-muted-foreground mb-1.5">
              Provedor de Inteligência Artificial:
            </label>
            <div className="w-full bg-muted border border-border rounded-xl px-4 py-2.5 text-sm text-foreground font-semibold flex items-center gap-2">
              <span aria-hidden="true" className="material-symbols-outlined text-[18px] text-[#00b87a]">check_circle</span>
              Ollama Local (Único provedor ativo)
            </div>
            <p className="text-xs text-muted-foreground mt-1.5">
              Provedores cloud (Gemini, Groq) via chaves do servidor — nunca digitadas aqui.
            </p>
          </div>

          <div>
            <label className="block font-bold text-muted-foreground mb-1">
              URL do Servidor Ollama:
            </label>
            <input
              type="url"
              inputMode="url"
              maxLength={2083}
              pattern="https?://.+"
              value={aiSettings.ollamaUrl || 'http://localhost:11434'}
              onChange={(e) => setAiSettings({ ...aiSettings, ollamaUrl: e.target.value })}
              placeholder="http://localhost:11434 ou https://abc.trycloudflare.com"
              className={inputClass}
            />
            <p className="text-xs text-muted-foreground mt-1.5">
              Local: http://localhost:11434 | Remoto: URL do Cloudflare Tunnel.
              Em produção vale a URL do servidor (OLLAMA_URL); a do navegador é ignorada.
            </p>
          </div>

          <div className="bg-accent/50 border border-border rounded-2xl p-4">
            <div className="flex items-start gap-3">
              <span aria-hidden="true" className="material-symbols-outlined text-primary text-[20px] mt-0.5">tunnel</span>
              <div className="flex-1">
                <h4 className="font-bold text-primary text-sm mb-2">
                  Acesso Remoto via Cloudflare Tunnel
                </h4>
                <ol className="text-xs text-muted-foreground space-y-1.5 list-decimal list-inside leading-relaxed">
                  <li>Execute o Ollama: <code className="bg-muted px-1.5 py-0.5 rounded text-xs font-mono">ollama serve</code></li>
                  <li>Execute o tunnel: <code className="bg-muted px-1.5 py-0.5 rounded text-xs font-mono">cloudflared tunnel --url http://localhost:11434</code></li>
                  <li>Copie a URL HTTPS gerada (ex: <code className="bg-muted px-1.5 py-0.5 rounded text-xs font-mono">https://abc-xyz.trycloudflare.com</code>)</li>
                  <li>Cole no campo "URL do Servidor Ollama" acima</li>
                </ol>
                <p className="text-xs text-muted-foreground mt-2 italic">
                  Nota: A URL muda a cada reinício do tunnel. Máquina deve estar ligada.
                </p>
              </div>
            </div>
          </div>

          <div>
            <label className="block font-bold text-muted-foreground mb-1">
              Modelo:
            </label>
            <input
              type="text"
              value={aiSettings.ollamaModel || 'gemma3:4b'}
              onChange={(e) => setAiSettings({ ...aiSettings, ollamaModel: e.target.value })}
              placeholder="gemma3:4b"
              className={inputClass}
            />
          </div>

          <div>
            <button
              type="button"
              onClick={async () => {
                try {
                  const headers = window.EduAuth ? window.EduAuth.headers() : {};
                  const resp = await fetch('/api/ai/ollama-diagnostic', { headers });
                  const data = await resp.json();
                  if (data.overall === 'healthy') {
                    showNotification('Ollama conectado e funcionando! Modelo: ' + data.model);
                  } else if (data.overall === 'degraded') {
                    showNotification('Ollama parcialmente conectado. Verifique o modelo.');
                  } else {
                    showNotification('Ollama desconectado. Verifique se está rodando.');
                  }
                } catch (e) {
                  showNotification('Erro ao testar conexão com Ollama.');
                }
              }}
              className="w-full px-4 py-2.5 rounded-full bg-[#00b87a] hover:brightness-95 text-white font-bold text-sm transition flex items-center justify-center gap-2 cursor-pointer"
            >
              <span aria-hidden="true" className="material-symbols-outlined text-[18px]">wifi_find</span>
              Testar Conexão Ollama
            </button>
          </div>
        </div>

        <div className="px-6 py-4 border-t border-border flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={() => setIsAiSettingsModalOpen(false)}
            className="px-5 py-2.5 rounded-full border border-border text-foreground font-bold text-sm hover:bg-muted transition cursor-pointer"
          >
            Fechar
          </button>
          <button
            type="button"
            onClick={() => {
              localStorage.setItem('eduplan_ai_settings', JSON.stringify(aiSettings));
              setIsAiSettingsModalOpen(false);
              showNotification('Configurações de IA salvas com sucesso!');
            }}
            className="px-5 py-2.5 rounded-full bg-primary hover:brightness-95 text-primary-foreground font-bold text-sm transition flex items-center gap-1.5 cursor-pointer"
          >
            <span aria-hidden="true" className="material-symbols-outlined text-[16px]">save</span>
            Salvar Configurações
          </button>
        </div>
    </window.ModalBase>
  );
};
