import { useVirtualizer } from '@tanstack/react-virtual';
import { useRef, useState, useCallback } from 'react';
// Util compartilhado da página (mesmo formatter seguro de SavedPlans:
// _formatPlanDate). Import com efeito colateral → window.formatPlanDate
// existe mesmo quando o bundle carrega sem plan-date.js clássico.
import '../../utils/plan-date.js';

const formatPlanDate = (plan) =>
  (typeof window !== 'undefined' && typeof window.formatPlanDate === 'function')
    ? window.formatPlanDate(plan)
    : 'Hoje';

const toISODate = (plan) => {
  try {
    const raw = plan?.data ?? plan?.created_at ?? '';
    if (raw instanceof Date && !isNaN(raw)) return raw.toISOString().slice(0, 10);
    if (typeof raw === 'string') {
      const s = raw.trim();
      const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
      if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
    }
    const dt = (typeof window !== 'undefined' && typeof window.parsePlanDate === 'function')
      ? window.parsePlanDate(plan) : null;
    if (dt instanceof Date && !isNaN(dt)) {
      const m = String(dt.getMonth() + 1).padStart(2, '0');
      const d = String(dt.getDate()).padStart(2, '0');
      return `${dt.getFullYear()}-${m}-${d}`;
    }
    return '';
  } catch { return ''; }
};

function VirtualizedPlanList({
  plans,
  onViewDetail,
  onExportPDF,
  getSubjectColors,
  onOpenOptions,
}) {
  const parentRef = useRef(null);

  // Task 3 — expansão do resumo é local por card (Set de ids): o <p> troca
  // line-clamp-3 por max-h + overflow-y-auto internos e o article mantém
  // h-[312px], sem reflow da página. Troca instantânea de classes (sem
  // transição) → sem conflito com prefers-reduced-motion.
  const [expandedIds, setExpandedIds] = useState(() => new Set());
  const toggleResumo = useCallback((id) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);

  const virtualizer = useVirtualizer({
    count: plans.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 324,
    overscan: 5,
  });

  const handleExportPDF = useCallback((plan, e) => {
    e.stopPropagation();
    onExportPDF(plan);
  }, [onExportPDF]);

  const virtualItems = virtualizer.getVirtualItems();

  if (plans.length === 0) {
    return null;
  }

  return (
    <div
      ref={parentRef}
      className="w-full min-w-0 max-w-full overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-3"
      style={{ height: '640px' }}
      role="list"
      aria-label="Lista de planos de aula"
    >
      {virtualItems.map((virtualRow) => {
        const plan = plans[virtualRow.index];
        const colors = getSubjectColors(plan.disciplina);
        const matchedClassName = plan.class_name || (plan.turmaDescricao && plan.turmaDescricao.startsWith('Turma: ') ? plan.turmaDescricao.split(' (')[0].replace('Turma: ', '') : null);
        const bnccCode = plan.habilidades && plan.habilidades[0] && (plan.habilidades[0].codigo || plan.habilidades[0]);
        const isExpanded = expandedIds.has(plan.id);
        const resumoId = `plan-resumo-${plan.id}`;

        return (
          <div
            key={plan.id}
            role="listitem"
            className="min-w-0"
          >
              <article
                aria-labelledby={`plan-title-${plan.id}`}
                className={`group plan-card-fixed flex flex-col h-[312px] rounded-xl border border-border border-l-[5px] ${colors.border} bg-card shadow-xs hover:shadow-md transition-shadow w-full min-w-0 overflow-hidden`}
              >
                <div className="flex items-center gap-2.5 px-4 pt-3">
                  <div aria-hidden="true" className={`w-10 h-10 rounded-xl flex-shrink-0 flex items-center justify-center ${colors.bg} ${colors.text}`}>
                    <span className="material-symbols-outlined text-[20px]">{colors.icon || 'school'}</span>
                  </div>
                  <div className="min-w-0 flex-1 flex items-center gap-1.5 flex-wrap">
                    {bnccCode && (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-primary/10 text-blue-700 text-[11px] font-bold uppercase tracking-wider shrink-0">
                        {typeof bnccCode === 'object' ? bnccCode.codigo : bnccCode}
                      </span>
                    )}
                    <span className={`text-xs font-bold uppercase tracking-wider ${colors.text} truncate`}>
                      {plan.disciplina || 'Geral'}
                    </span>
                  </div>
                </div>

                <div className="px-4 pt-1.5 flex items-center gap-1.5 flex-wrap">
                  {matchedClassName && (
                    <span className="inline-flex items-center px-1.5 rounded-full bg-surface-container text-foreground font-bold text-xs border border-border shrink-0">
                      {matchedClassName}
                    </span>
                  )}
                  <span aria-hidden="true" className="text-muted-foreground">•</span>
                  <time dateTime={toISODate(plan)} className="text-xs text-muted-foreground font-medium shrink-0">
                    {formatPlanDate(plan)}
                  </time>
                </div>

                <h3 className="px-4 mt-1 min-w-0">
                  <button
                    type="button"
                    id={`plan-title-${plan.id}`}
                    aria-label={`Ver detalhes do plano ${plan.tema}`}
                    onClick={() => onViewDetail(plan)}
                    className="block w-full text-left font-bold text-sm text-foreground group-hover:text-primary transition-colors cursor-pointer line-clamp-2 break-words min-h-[48px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background rounded"
                  >
                    {plan.tema}
                  </button>
                </h3>

                {plan.visao_geral ? (
                  <>
                    <p
                      id={resumoId}
                      className={isExpanded
                        ? 'block px-4 text-xs text-muted-foreground leading-[22px] min-h-[66px] max-h-[66px] break-words overflow-y-auto mt-0.5'
                        : 'block px-4 text-xs text-muted-foreground line-clamp-3 leading-[22px] min-h-[66px] break-words overflow-hidden mt-0.5'}
                    >
                      {plan.visao_geral}
                    </p>
                    <button
                      type="button"
                      aria-expanded={isExpanded}
                      aria-controls={resumoId}
                      onClick={() => toggleResumo(plan.id)}
                      className="mx-4 self-start text-primary text-xs font-semibold min-h-[44px] px-1 rounded cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                    >
                      {isExpanded ? 'ver menos' : 'ver mais'}
                    </button>
                  </>
                ) : (
                  <p aria-hidden="true" className="block px-4 text-xs text-muted-foreground line-clamp-3 leading-[22px] min-h-[66px] break-words overflow-hidden mt-0.5" />
                )}

                <div className="px-4 flex items-center gap-2 mt-1 text-xs text-muted-foreground min-w-0">
                  <span className="truncate">{plan.serie}</span>
                  <span aria-hidden="true" className="text-muted-foreground">•</span>
                  <span className="shrink-0">{plan.duracao}</span>
                  {plan.habilidades?.length > 0 && (
                    <>
                      <span aria-hidden="true" className="text-muted-foreground">•</span>
                      <span className="shrink-0">{plan.habilidades.length} hab.</span>
                    </>
                  )}
                </div>

                <div className="px-3 pb-2 pt-1 mt-auto flex items-center justify-end gap-1">
                  <button
                    type="button"
                    onClick={(e) => handleExportPDF(plan, e)}
                    className="min-h-[44px] min-w-[44px] p-2 rounded-full text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition cursor-pointer flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    title="Baixar PDF (.pdf)"
                    aria-label={`Baixar PDF do plano ${plan.tema}`}
                  >
                    <span aria-hidden="true" className="material-symbols-outlined text-[18px]">picture_as_pdf</span>
                  </button>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenOptions(plan);
                    }}
                    className="min-h-[44px] min-w-[44px] p-2 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted transition cursor-pointer flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    title="Mais opções"
                    aria-label={`Mais opções para ${plan.tema}`}
                    aria-haspopup="dialog"
                  >
                    <span aria-hidden="true" className="material-symbols-outlined text-[18px]">more_vert</span>
                  </button>
                </div>
              </article>
          </div>
        );
      })}
    </div>
  );
}

if (typeof window !== 'undefined') {
  window.VirtualizedPlanList = VirtualizedPlanList;
}

export default VirtualizedPlanList;