// ═══════════════════════════════════════════════════════════════════════
// DOCS EXPORT MODAL — janela de 3 passos para levar o material ao Google Docs.
//
// Aberto quando o professor clica em "Abrir no Docs" (card ou modal de
// material de apoio). Nao exige OAuth: copia o HTML/texto para a area de
// transferencia e abre docs.new na conta Google do proprio usuario.
//
// Script CLASSICO (text/babel): depende de window.ModalBase.
// ═══════════════════════════════════════════════════════════════════════
window.DocsExportModal = function DocsExportModal({
  aberto,
  html,
  texto,
  onClose,
  onDownloadDocx,
  motivo,
}) {
  if (!aberto) return null;

  const bloqueado = motivo === 'popup';

  return (
    <window.ModalBase
      onClose={onClose}
      size="material"
      labelledBy="docs-export-title"
      panelClassName="sup-modal-panel"
    >
      <div className="sup-modal" style={{ '--sup-accent': '#1a73e8', '--sup-soft': '#e8f0fe', '--sup-line': '#dadce0' }}>
        <header className="sup-modal-head">
          <div className="sup-modal-head-main">
            <p className="sup-modal-eyebrow">Enviar material para o Google Docs</p>
            <h3 id="docs-export-title" className="sup-modal-title">Copie e cole no Docs</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar modal"
            className="sup-modal-close min-h-[44px] min-w-[44px]"
          >
            <span aria-hidden="true" className="app-icon" data-icon="x" />
          </button>
        </header>

        <div className="sup-modal-main">
          <div className="sup-modal-body">
            {/* Passo 1: abrir a aba */}
            <section className="sup-modal-block">
              <h4 className="sup-modal-label">Passo 1 de 3 — Abra o Google Docs</h4>
              <p className="sup-modal-text">
                {bloqueado
                  ? 'A aba nova foi bloqueada pelo navegador. Clique no botao abaixo para abrir o docs.new em outra aba.'
                  : 'Uma aba com o docs.new foi aberta. Se nao apareceu, clique no botao abaixo.'}
              </p>
            </section>

            {/* Passo 2: copiar o conteúdo */}
            <section className="sup-modal-block">
              <h4 className="sup-modal-label">Passo 2 de 3 — Conteudo copiado</h4>
              <p className="sup-modal-text">
                O conteudo do material esta na area de transferencia. Cole no documento com Ctrl+V (Cmd+V no Mac).
              </p>
              <div className="sup-modal-preview" style={{ whiteSpace: 'pre-wrap', fontSize: '11px', color: '#555', border: '1px solid #ddd', padding: '8px', marginTop: '8px' }}>
                {(texto || html || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').slice(0, 500)}
              </div>
            </section>

            {/* Passo 3: instrucao final */}
            <section className="sup-modal-block">
              <h4 className="sup-modal-label">Passo 3 de 3 — Cole no documento</h4>
              <p className="sup-modal-text">
                Entre na sua conta do Google (se ainda nao estiver) e cole o conteudo no documento aberto.
              </p>
            </section>
          </div>

          <div className="sup-modal-actions">
            <button
              type="button"
              onClick={() => { window.open('https://docs.new', '_blank'); if (onClose) onClose(); }}
              className="sup-modal-btn sup-modal-btn--primaria min-h-[44px]"
              aria-label="Abrir Google Docs"
            >
              <span aria-hidden="true" className="app-icon" data-icon="file-text" />
              Abrir Google Docs
            </button>
            <button
              type="button"
              onClick={() => {
                try { navigator.clipboard.writeText(texto || ''); } catch (e) {}
                if (onClose) onClose();
              }}
              className="sup-modal-btn sup-modal-btn--ghost min-h-[44px]"
              aria-label="Copiar de novo"
            >
              <span aria-hidden="true" className="app-icon" data-icon="copy" />
              Copiar de novo
            </button>
            <button
              type="button"
              onClick={() => { if (onDownloadDocx) onDownloadDocx(); if (onClose) onClose(); }}
              className="sup-modal-btn sup-modal-btn--ghost min-h-[44px]"
              aria-label="Baixar .DOCX"
            >
              <span aria-hidden="true" className="app-icon" data-icon="download" />
              Baixar .DOCX
            </button>
            <button
              type="button"
              onClick={onClose}
              className="sup-modal-btn sup-modal-btn--ghost min-h-[44px]"
              aria-label="Fechar"
            >
              <span aria-hidden="true" className="app-icon" data-icon="x" />
              Fechar
            </button>
          </div>
        </div>
      </div>
    </window.ModalBase>
  );
};
