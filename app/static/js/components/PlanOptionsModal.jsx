// ============================================================
// PlanOptionsModal — modal "Mais opções" dos cards de plano.
// Abre via window.PlanOptionsModal com { plan, onClose, onViewDetail,
// onEdit, onExportPDF, onShare, onDelete }. Usa ModalBase (Esc,
// overlay, scroll-lock, foco).
// ============================================================
function PlanOptionsModal({
  plan,
  onClose,
  onViewDetail,
  onEdit,
  onExportPDF,
  onShare,
  onDelete,
  onCompartilharProfessores,
  refreshPlans,
}) {
  if (!plan) return null;

  const makeHandler = (fn) => (event) => {
    event.stopPropagation();
    if (typeof fn === 'function') fn(plan);
    onClose();
  };

  // Nível de acesso (compartilhamento): sem metadado = dono.
  // Visualizar/comentar não edita nem exclui; só o dono gerencia
  // acesso e exclui. A ponte valida de novo no servidor.
  const nivel = (plan._compartilhamento && plan._compartilhamento.nivel) || 'dono';
  const ehDono = nivel === 'dono';
  const podeEditar = ehDono || nivel === 'editar';

  const options = [
    { label: 'Visualizar Plano', icon: 'visibility', action: onViewDetail },
    ...(podeEditar ? [{ label: 'Editar Plano', icon: 'edit', action: onEdit }] : []),
    { label: 'Imprimir (prévia A4)', icon: 'printer', action: (plano) => window.DocenteImpressao && window.DocenteImpressao.abrirPrevia(plano) },
    { label: 'Baixar PDF', icon: 'picture_as_pdf', action: onExportPDF },
    ...(ehDono && onCompartilharProfessores
      ? [{ label: 'Compartilhar com professores', icon: 'users', action: onCompartilharProfessores }]
      : []),
    { label: 'Compartilhar', icon: 'share', action: onShare },
  ];

  return (
    <window.ModalBase onClose={onClose} size="sm" labelledBy="plan-options-title">
      <div className="p-4">
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-surface-container-high text-primary flex items-center justify-center shrink-0">
              <span aria-hidden="true" className="app-icon text-[20px]" data-icon="dots-three" />
            </div>
            <div className="min-w-0">
              <h3 id="plan-options-title" className="font-bold text-sm text-foreground">Opções do plano</h3>
              <p className="text-xs text-muted-foreground truncate">{plan.tema}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Fechar"
            className="min-w-[44px] min-h-[44px] -m-1.5 rounded-full flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition cursor-pointer shrink-0"
          >
            <span aria-hidden="true" className="app-icon text-[20px]" data-icon="x" />
          </button>
        </div>

        <div className="flex flex-col gap-1">
          {options.map((opt) => (
            <button
              key={opt.label}
              onClick={makeHandler(opt.action)}
              className="w-full flex items-center gap-3 px-3 py-3 rounded-xl text-sm font-semibold text-foreground hover:bg-muted transition cursor-pointer text-left min-h-[48px]"
            >
              <span aria-hidden="true" className="app-icon text-[20px] text-primary" data-icon={opt.icon} />
              <span>{opt.label}</span>
            </button>
          ))}

          {ehDono && <div className="h-px bg-border my-1" />}

          {ehDono && (
          <button
            onClick={makeHandler(onDelete)}
            className="w-full flex items-center gap-3 px-3 py-3 rounded-xl text-sm font-semibold text-destructive hover:bg-destructive/10 transition cursor-pointer text-left min-h-[48px]"
          >
            <span aria-hidden="true" className="app-icon text-[20px]" data-icon="trash" />
            <span>Deletar Plano</span>
          </button>
          )}
        </div>
      </div>
    </window.ModalBase>
  );
}

if (typeof window !== 'undefined') {
  window.PlanOptionsModal = PlanOptionsModal;
}
