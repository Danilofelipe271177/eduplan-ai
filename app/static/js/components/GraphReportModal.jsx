// ============================================================
// GRAPH REPORT MODAL — Geração de relatório A4 do grafo
// Usa ModalBase (size="md"), painel escuro próprio do cockpit.
// Script CLÁSSICO: window.GraphReportModal
//
// Estilo: classes BEM em styles.css (.nb-report-modal__*). NÃO usar
// utilitários Tailwind aqui — o artefato de produção
// (static/css/tailwind.css) só tem os utilitários que o app usava quando foi
// gerado, então uma classe nova funciona no dev (CDN) e some em prod.
// ============================================================
window.GraphReportModal = function GraphReportModal({
  isOpen,
  onClose,
  cls,
  graphProfile,
  onProfileChange,
  filteredNodes,
  filteredEdges,
  classNotes,
  taughtSkills,
  graphFilterType,
  graphZoom,
  graphPanOffset,
  graphNodePositions,
  nodes,
  onGenerateReport
}) {
  if (!isOpen) return null;

  const FILTER_LABELS = { all: 'Todos', bncc: 'BNCC', dua: 'DUA/Inclusão', methodology: 'Metodologias', notes: 'Notas e Insights' };

  return (
    <window.ModalBase
      onClose={onClose}
      size="md"
      labelledBy="report-modal-title"
      panelClassName="nb-report-modal-panel"
    >
      <div className="nb-report-modal">
        <header>
          <div className="nb-report-modal__heading">
            <span aria-hidden="true" className="app-icon nb-report-modal__icon" data-icon="file-text" />
            <div>
              <h3 id="report-modal-title" className="nb-report-modal__title">Gerar Relatório A4</h3>
              <p className="nb-report-modal__subtitle">Cabeçalho institucional + grafo + legendas + notas</p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Fechar"
            className="nb-report-modal__close"
          >
            <span aria-hidden="true" className="app-icon" data-icon="x" />
          </button>
        </header>

        <div className="nb-report-modal__body">
          {/* Escola/Instituição */}
          <div className="nb-report-modal__field">
            <label htmlFor="report-school">Escola / Instituição</label>
            <input
              id="report-school"
              type="text"
              value={graphProfile?.school || ''}
              onChange={(e) => onProfileChange && onProfileChange({ school: e.target.value })}
              placeholder="Ex: E. M. Paulo Freire"
            />
          </div>

          {/* Professor(a) */}
          <div className="nb-report-modal__field">
            <label htmlFor="report-teacher">Professor(a)</label>
            <input
              id="report-teacher"
              type="text"
              value={graphProfile?.teacher || ''}
              onChange={(e) => onProfileChange && onProfileChange({ teacher: e.target.value })}
              placeholder="Ex: Maria Silva"
            />
          </div>

          {/* Preview do que vai no relatório */}
          <div className="nb-report-modal__preview">
            <p><strong>Filtro atual:</strong> {FILTER_LABELS[graphFilterType] || 'Todos'} ({filteredNodes?.length || 0} nós)</p>
            <p><strong>Tipos:</strong> BNCC: {filteredNodes?.filter(n => n.type === 'bncc').length || 0} · DUA: {filteredNodes?.filter(n => n.type === 'dua').length || 0} · Métodos: {filteredNodes?.filter(n => n.type === 'methodology').length || 0} · Notas: {filteredNodes?.filter(n => n.type === 'note' || n.type === 'subnote' || n.type === 'concept').length || 0}</p>
            <p><strong>Turma:</strong> {cls?.name || '—'} · {cls?.subject || '—'} · {cls?.grade || '—'} · {cls?.students_count || 25} alunos</p>
            <p><strong>Habilidades BNCC:</strong> {taughtSkills?.join(', ') || '—'}</p>
            <p><strong>Zoom/Posição:</strong> {((graphZoom || 1) * 100).toFixed(0)}% · Pan: {Math.round(graphPanOffset?.x || 0)}, {Math.round(graphPanOffset?.y || 0)}</p>
          </div>

          {/* Botão Gerar */}
          <button
            onClick={onGenerateReport}
            disabled={!cls}
            className="nb-report-modal__generate"
          >
            <span aria-hidden="true" className="app-icon" data-icon="download" />
            <span>Gerar Relatório A4 (PDF)</span>
          </button>
        </div>
      </div>
    </window.ModalBase>
  );
};

if (typeof window !== 'undefined') {
  window.GraphReportModal = GraphReportModal;
}
