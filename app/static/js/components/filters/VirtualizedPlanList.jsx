import { useVirtualizer } from '@tanstack/react-virtual';
import { useRef, useCallback } from 'react';

function VirtualizedPlanList({
  plans,
  onViewDetail,
  onEdit,
  onExportPDF,
  onShare,
  onDelete,
  getSubjectColors,
  activeDropdownId,
  setActiveDropdownId,
}) {
  const parentRef = useRef(null);

  const virtualizer = useVirtualizer({
    count: plans.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 150,
    overscan: 5,
  });

  const handleDropdownToggle = useCallback((planId) => {
    setActiveDropdownId(activeDropdownId === planId ? null : planId);
  }, [activeDropdownId, setActiveDropdownId]);

  const handleViewDetail = useCallback((plan, e) => {
    e.stopPropagation();
    onViewDetail(plan);
  }, [onViewDetail]);

  const handleExportPDF = useCallback((plan, e) => {
    e.stopPropagation();
    onExportPDF(plan);
  }, [onExportPDF]);

  const handleEdit = useCallback((plan, e) => {
    e.stopPropagation();
    onEdit(plan);
  }, [onEdit]);

  const handleShare = useCallback((plan, e) => {
    e.stopPropagation();
    onShare(plan);
    setActiveDropdownId(null);
  }, [onShare, setActiveDropdownId]);

  const handleDelete = useCallback((plan, e) => {
    e.stopPropagation();
    onDelete(plan);
    setActiveDropdownId(null);
  }, [onDelete, setActiveDropdownId]);

  const virtualItems = virtualizer.getVirtualItems();

  if (plans.length === 0) {
    return null;
  }

  return (
    <div
      ref={parentRef}
      className={`w-full min-w-0 max-w-full ${activeDropdownId ? 'overflow-visible' : 'overflow-hidden'}`}
      style={{ height: 'auto', minHeight: '400px' }}
      role="list"
      aria-label="Lista de planos de aula"
    >
      <div
        style={{
          height: virtualizer.getTotalSize(),
          width: '100%',
          position: 'relative',
        }}
      >
        {virtualItems.map((virtualRow) => {
          const plan = plans[virtualRow.index];
          const colors = getSubjectColors(plan.disciplina);
          const matchedClassName = plan.class_name || (plan.turmaDescricao && plan.turmaDescricao.startsWith('Turma: ') ? plan.turmaDescricao.split(' (')[0].replace('Turma: ', '') : null);
          const isActiveDropdown = activeDropdownId === plan.id;
          const bnccCode = plan.habilidades && plan.habilidades[0] && (plan.habilidades[0].codigo || plan.habilidades[0]);

          return (
            <div
              key={plan.id}
              onClick={() => onViewDetail(plan)}
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                width: '100%',
                height: virtualRow.size,
                transform: `translateY(${virtualRow.start}px)`,
              }}
              className={`box-border px-1 pt-1 pb-2 w-full min-w-0 max-w-full ${isActiveDropdown ? 'z-40 overflow-visible' : 'z-10 overflow-hidden'}`}
              role="listitem"
            >
              <div className={`group flex h-full items-center justify-between gap-3 rounded-xl border border-border border-l-[5px] ${colors.border} bg-card px-4 py-3 shadow-xs hover:shadow-md transition-all cursor-pointer w-full min-w-0`}>
                <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0 flex-1 overflow-hidden">
                  <div className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex-shrink-0 flex items-center justify-center ${colors.bg} ${colors.text} transition-transform group-hover:scale-105`}>
                    <span aria-hidden="true" className="material-symbols-outlined text-[18px] sm:text-[20px]">{colors.icon || 'school'}</span>
                  </div>

                  <div className="min-w-0 flex-1 overflow-hidden">
                    <div className="flex items-center gap-1.5 mb-0.5 flex-wrap min-w-0">
                      {bnccCode && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-primary/10 text-primary text-[11px] font-bold uppercase tracking-wider shrink-0">
                          {typeof bnccCode === 'object' ? bnccCode.codigo : bnccCode}
                        </span>
                      )}
                      <span className={`text-xs sm:text-xs font-bold uppercase tracking-wider ${colors.text} truncate`}>
                        {plan.disciplina || 'Geral'}
                      </span>

                      {matchedClassName && (
                        <>
                          <span className="text-border">•</span>
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded-full bg-surface-container text-foreground font-bold text-xs border border-border shrink-0">
                            <span>{matchedClassName}</span>
                          </span>
                        </>
                      )}

                      <span className="text-border">•</span>
                      <span className="text-xs text-muted-foreground font-medium shrink-0">
                        {plan.data || plan.created_at ? new Date(plan.data || plan.created_at).toLocaleDateString('pt-BR') : 'Hoje'}
                      </span>
                    </div>

                    <h3 className="font-bold text-xs sm:text-sm text-foreground group-hover:text-primary transition-colors truncate max-w-full">
                      {plan.tema}
                    </h3>

                    {plan.visao_geral && (
                      <p className="hidden sm:block text-xs text-muted-foreground line-clamp-1 mt-0.5">
                        {plan.visao_geral}
                      </p>
                    )}

                    <div className="flex items-center gap-2 mt-0.5 text-xs sm:text-xs text-muted-foreground min-w-0 truncate">
                      <span>{plan.serie}</span>
                      <span className="text-border">•</span>
                      <span>{plan.duracao}</span>
                      {plan.habilidades?.length > 0 && (
                        <>
                          <span className="text-border">•</span>
                          <span>{plan.habilidades.length} hab.</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  onClick={(e) => handleExportPDF(plan, e)}
                  className="p-1.5 sm:p-2 rounded-full text-muted-foreground hover:text-destructive hover:bg-[#f4245e]/10 transition cursor-pointer min-h-[48px] min-w-[48px] flex items-center justify-center"
                  title="Baixar PDF (.pdf)"
                  aria-label={`Baixar PDF do plano ${plan.tema}`}
                >
                  <span aria-hidden="true" className="material-symbols-outlined text-[16px]">picture_as_pdf</span>
                </button>

                <div className="relative">
                  <button
                    onClick={(e) => handleDropdownToggle(plan.id)}
                    className={`p-1.5 sm:p-2 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted transition cursor-pointer flex items-center justify-center min-h-[48px] min-w-[48px] ${isActiveDropdown ? 'bg-muted text-primary' : ''}`}
                    title="Mais opções"
                    aria-label={`Mais opções para ${plan.tema}`}
                    aria-expanded={isActiveDropdown}
                    aria-haspopup="menu"
                  >
                    <span aria-hidden="true" className="material-symbols-outlined text-[16px]">more_vert</span>
                  </button>

                  {isActiveDropdown && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="absolute right-0 top-full mt-1 w-48 bg-card border border-border rounded-xl shadow-lg py-1 z-50 animate-slide-up"
                      role="menu"
                    >
                      <button
                        onClick={(e) => handleViewDetail(plan, e)}
                        className="w-full px-3.5 py-2 text-left text-xs font-semibold text-foreground hover:bg-muted hover:text-primary flex items-center gap-2 transition cursor-pointer min-h-[48px]"
                        role="menuitem"
                      >
                        <span aria-hidden="true" className="material-symbols-outlined text-[16px] text-primary">visibility</span>
                        <span>Visualizar Plano</span>
                      </button>

                      <button
                        onClick={(e) => handleEdit(plan, e)}
                        className="w-full px-3.5 py-2 text-left text-xs font-semibold text-foreground hover:bg-muted hover:text-primary flex items-center gap-2 transition cursor-pointer min-h-[48px]"
                        role="menuitem"
                      >
                        <span aria-hidden="true" className="material-symbols-outlined text-[16px] text-primary">edit</span>
                        <span>Editar Plano</span>
                      </button>

                      <button
                        onClick={(e) => handleShare(plan, e)}
                        className="w-full px-4 py-2.5 text-left text-xs font-semibold text-foreground hover:bg-muted hover:text-primary flex items-center gap-2.5 transition cursor-pointer min-h-[48px]"
                        role="menuitem"
                      >
                        <span aria-hidden="true" className="material-symbols-outlined text-[16px] text-primary">share</span>
                        <span>Compartilhar</span>
                      </button>

                      <div className="h-px bg-border my-1"></div>

                      <button
                        onClick={(e) => handleDelete(plan, e)}
                        className="w-full px-4 py-2.5 text-left text-xs font-semibold text-destructive hover:bg-[#f4245e]/10 flex items-center gap-2.5 transition cursor-pointer min-h-[48px]"
                        role="menuitem"
                      >
                        <span aria-hidden="true" className="material-symbols-outlined text-[16px] text-destructive">delete</span>
                        <span>Deletar Plano</span>
                      </button>
                    </div>
                  )}
                </div>

                <span aria-hidden="true" className="material-symbols-outlined text-border group-hover:text-primary group-hover:translate-x-1 transition-all text-[20px] ml-1">
                  chevron_right
                </span>
              </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

if (typeof window !== 'undefined') {
  window.VirtualizedPlanList = VirtualizedPlanList;
}

export default VirtualizedPlanList;