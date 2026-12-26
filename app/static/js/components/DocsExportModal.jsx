// ═══════════════════════════════════════════════════════════════════════
// DOCS EXPORT MODAL — janela de instruções para levar plano/material ao
// Google Docs sem OAuth: o conteúdo é copiado (HTML + texto) e o
// professor cola num documento em branco (docs.new) da conta dele.
// Nenhum documento é criado automaticamente pela DocenteIA.
//
// Aberto pelo evento 'eduplan:docs-export' (EduDocs.abrir) com o
// resultado real: copiado ou não, aba aberta ou bloqueada. "Copiar de
// novo" copia em formato rico, aguarda o resultado e só fecha com
// sucesso; falha fica na janela, explicada.
//
// Script clássico (text/babel): depende de window.ModalBase e EduDocs.
// ═══════════════════════════════════════════════════════════════════════
window.DocsExportModal = function DocsExportModal({
  aberto,
  html,
  texto,
  titulo,
  copiado,
  abaAberta,
  formato,
  motivo,
  onClose,
  onDownloadDocx,
}) {
  const [copiaOk, setCopiaOk] = React.useState(!!copiado);
  const [copiando, setCopiando] = React.useState(false);
  const [erroCopia, setErroCopia] = React.useState(motivo === 'copia');

  React.useEffect(() => {
    setCopiaOk(!!copiado);
    setErroCopia(motivo === 'copia');
  }, [aberto, copiado, motivo]);

  if (!aberto) return null;

  const bloqueado = motivo === 'popup' || !abaAberta;
  const previa = (texto || '').slice(0, 500);

  const copiarDeNovo = async () => {
    if (copiando) return;
    setCopiando(true);
    try {
      const resultado = window.EduDocs && typeof window.EduDocs.copiar === 'function'
        ? await window.EduDocs.copiar({ html, texto })
        : { ok: false };
      if (resultado && resultado.ok) {
        setCopiaOk(true);
        setErroCopia(false);
        if (window.showNotification) {
          window.showNotification(resultado.formato === 'rico'
            ? 'Conteúdo copiado com formatação. Cole no documento do Google Docs.'
            : 'Conteúdo copiado como texto. Cole no documento do Google Docs.');
        }
        if (onClose) onClose();
      } else {
        setCopiaOk(false);
        setErroCopia(true);
      }
    } catch (e) {
      setCopiaOk(false);
      setErroCopia(true);
    } finally {
      setCopiando(false);
    }
  };

  const abrirDocs = () => {
    const aba = window.open('https://docs.new', '_blank', 'noopener');
    if (aba && onClose) onClose();
  };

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
            <p className="sup-modal-eyebrow">Levar para o Google Docs</p>
            <h3 id="docs-export-title" className="sup-modal-title">Copie e cole no Docs</h3>
            {titulo ? <p className="sup-modal-sub">{titulo}</p> : null}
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
            <section className="sup-modal-block">
              <h4 className="sup-modal-label">Passo 1 de 3 — Conteúdo copiado</h4>
              <p className="sup-modal-text" role="status" aria-live="polite">
                {copiaOk
                  ? (formato === 'texto'
                    ? 'O conteúdo está na área de transferência como texto (sem formatação neste navegador).'
                    : 'O conteúdo está na área de transferência, com formatação.')
                  : 'A cópia não foi concluída — o navegador negou o acesso à área de transferência. Toque em “Copiar de novo” ou baixe o DOCX.'}
              </p>
              {erroCopia && !copiaOk ? (
                <p className="sup-modal-text" role="alert">
                  Nada foi copiado ainda. Não cole no documento antes de a cópia dar certo.
                </p>
              ) : null}
              {previa ? (
                <div
                  className="sup-modal-preview"
                  style={{ whiteSpace: 'pre-wrap', fontSize: '11px', color: '#555', border: '1px solid #ddd', padding: '8px', marginTop: '8px' }}
                >
                  {previa}
                </div>
              ) : null}
            </section>

            <section className="sup-modal-block">
              <h4 className="sup-modal-label">Passo 2 de 3 — Abra um documento em branco</h4>
              <p className="sup-modal-text">
                {bloqueado
                  ? 'A aba nova foi bloqueada pelo navegador. Toque no botão abaixo para abrir o docs.new em outra aba.'
                  : 'Uma aba com o docs.new foi aberta. Se não apareceu, toque no botão abaixo.'}
                {' '}O documento nasce em branco e sem título: o título vai no começo do conteúdo colado.
              </p>
            </section>

            <section className="sup-modal-block">
              <h4 className="sup-modal-label">Passo 3 de 3 — Cole no documento</h4>
              <p className="sup-modal-text">
                Entre na sua conta do Google (se ainda não estiver) e cole o conteúdo no documento
                aberto: Ctrl+V no computador (Cmd+V no Mac) ou toque longo → Colar no celular.
              </p>
            </section>
          </div>

          <div className="sup-modal-actions">
            <button
              type="button"
              onClick={abrirDocs}
              className="sup-modal-btn sup-modal-btn--primaria min-h-[44px]"
              aria-label="Abrir Google Docs em nova aba"
            >
              <span aria-hidden="true" className="app-icon" data-icon="file-text" />
              Abrir Google Docs
            </button>
            <button
              type="button"
              onClick={copiarDeNovo}
              disabled={copiando}
              aria-busy={copiando ? 'true' : undefined}
              className="sup-modal-btn sup-modal-btn--ghost min-h-[44px]"
              aria-label="Copiar de novo"
            >
              <span aria-hidden="true" className="app-icon" data-icon="copy" />
              {copiando ? 'Copiando…' : 'Copiar de novo'}
            </button>
            {onDownloadDocx ? (
              <button
                type="button"
                onClick={() => { onDownloadDocx(); if (onClose) onClose(); }}
                className="sup-modal-btn sup-modal-btn--ghost min-h-[44px]"
                aria-label="Baixar .DOCX"
              >
                <span aria-hidden="true" className="app-icon" data-icon="download" />
                Baixar .DOCX
              </button>
            ) : null}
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
