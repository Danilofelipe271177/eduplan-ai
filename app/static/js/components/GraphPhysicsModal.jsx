// ============================================================
// GRAPH PHYSICS MODAL — Configuração da simulação D3/Verlet
// Usa ModalBase (size="sm"), painel escuro próprio do cockpit.
// Script CLÁSSICO: window.GraphPhysicsModal
//
// Estilo: classes BEM em styles.css (.nb-physics-modal__*). NÃO usar
// utilitários Tailwind aqui — o artefato de produção
// (static/css/tailwind.css) só tem os utilitários que o app usava quando foi
// gerado, então uma classe nova funciona no dev (CDN) e some em prod.
// ============================================================
window.GraphPhysicsModal = function GraphPhysicsModal({
  isOpen,
  onClose,
  physicsConfig,
  onConfigChange,
  onReset,
  isPhysicsActive,
  onTogglePhysics
}) {
  if (!isOpen) return null;

  const charge = physicsConfig?.charge ?? -1400;
  const linkDistance = physicsConfig?.linkDistance ?? 110;
  const centerGravity = physicsConfig?.centerGravity ?? 0.02;

  // Os valores exibidos vêm do PROP (fonte única de verdade). A versão
  // anterior escrevia no DOM imperativamente
  // (`document.getElementById('charge-value').textContent = ...`) dentro do
  // onInput: se o nó não estivesse no documento, era TypeError; e o `onInput` +
  // `onChange` disparavam juntos, duplicando a escrita.
  const handleCharge = (e) => {
    const val = -Number(e.target.value);
    onConfigChange && onConfigChange({ ...physicsConfig, charge: val });
  };
  const handleLink = (e) => {
    const val = Number(e.target.value);
    onConfigChange && onConfigChange({ ...physicsConfig, linkDistance: val });
  };
  const handleGravity = (e) => {
    const val = Number(e.target.value);
    onConfigChange && onConfigChange({ ...physicsConfig, centerGravity: val });
  };

  return (
    <window.ModalBase
      onClose={onClose}
      size="sm"
      labelledBy="physics-modal-title"
      panelClassName="nb-physics-modal-panel"
    >
      <div className="nb-physics-modal">
        <header>
          <div className="nb-physics-modal__heading">
            <span aria-hidden="true" className="app-icon nb-physics-modal__icon" data-icon="settings" />
            <div>
              <h3 id="physics-modal-title" className="nb-physics-modal__title">Configurar Física</h3>
              <p className="nb-physics-modal__subtitle">Ajuste a simulação de forças do grafo</p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Fechar painel de física"
            className="nb-physics-modal__close"
          >
            <span aria-hidden="true" className="app-icon" data-icon="x" />
          </button>
        </header>

        <div className="nb-physics-modal__body">
          {/* Toggle Simulação */}
          <div className="nb-physics-modal__row">
            <div>
              <label htmlFor="physics-toggle" className="nb-physics-modal__label">Simulação de Forças</label>
              <p className="nb-physics-modal__hint">Ativa/desativa o motor D3/Verlet</p>
            </div>
            <button
              id="physics-toggle"
              role="switch"
              aria-checked={isPhysicsActive}
              aria-label={isPhysicsActive ? 'Pausar simulação' : 'Ativar simulação'}
              onClick={() => onTogglePhysics && onTogglePhysics()}
              className={`nb-physics-modal__switch ${isPhysicsActive ? 'is-active' : ''}`}
            >
              {/* Estado VISÍVEL do switch: o knob sozinho não diz se a
                  simulação está rodando (o e2e e a leitura rápida dependem
                  do rótulo "Ativa"/"Pausada" dentro do próprio botão). */}
              <span className="nb-physics-modal__switch-label">{isPhysicsActive ? 'Ativa' : 'Pausada'}</span>
              <span aria-hidden="true" className="nb-physics-modal__knob-track">
                <span className={`nb-physics-modal__knob ${isPhysicsActive ? 'is-active' : ''}`} />
              </span>
            </button>
          </div>

          {/* Slider Repulsão */}
          <div className="nb-physics-modal__group">
            <div className="nb-physics-modal__group-head">
              <label htmlFor="physics-charge" className="nb-physics-modal__label">Repulsão dos Nós</label>
              <span className="nb-physics-modal__value" id="charge-value">{Math.abs(charge)}</span>
            </div>
            <input
              id="physics-charge"
              type="range"
              min="500"
              max="3000"
              step="100"
              value={Math.abs(charge)}
              onChange={handleCharge}
              className="nb-physics-modal__slider"
              aria-label="Repulsão dos nós (500 a 3000)"
            />
            <p className="nb-physics-modal__hint">Maior = nós mais afastados</p>
          </div>

          {/* Slider Distância de Link */}
          <div className="nb-physics-modal__group">
            <div className="nb-physics-modal__group-head">
              <label htmlFor="physics-link" className="nb-physics-modal__label">Distância dos Links</label>
              <span className="nb-physics-modal__value" id="link-value">{linkDistance}px</span>
            </div>
            <input
              id="physics-link"
              type="range"
              min="70"
              max="240"
              step="5"
              value={linkDistance}
              onChange={handleLink}
              className="nb-physics-modal__slider"
              aria-label="Distância dos links (70 a 240px)"
            />
            <p className="nb-physics-modal__hint">Maior = arestas mais longas</p>
          </div>

          {/* Slider Gravidade Central */}
          <div className="nb-physics-modal__group">
            <div className="nb-physics-modal__group-head">
              <label htmlFor="physics-grav" className="nb-physics-modal__label">Gravidade Central</label>
              <span className="nb-physics-modal__value" id="grav-value">{(centerGravity * 100).toFixed(1)}%</span>
            </div>
            <input
              id="physics-grav"
              type="range"
              min="0.01"
              max="0.08"
              step="0.005"
              value={centerGravity}
              onChange={handleGravity}
              className="nb-physics-modal__slider"
              aria-label="Gravidade central (1% a 8%)"
            />
            <p className="nb-physics-modal__hint">Maior = puxa nós para o centro</p>
          </div>

          {/* Botão Restaurar Padrão */}
          <div className="nb-physics-modal__footer">
            <button
              onClick={onReset}
              className="nb-physics-modal__reset"
            >
              Restaurar Padrão
            </button>
            <span className="nb-physics-modal__engine">D3/Verlet Engine</span>
          </div>
        </div>
      </div>
    </window.ModalBase>
  );
};

if (typeof window !== 'undefined') {
  window.GraphPhysicsModal = GraphPhysicsModal;
}
