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
  // h-[248px], sem reflow da página. Troca instantânea de classes (sem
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
    estimateSize: () => 264,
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
      className="w-full min-w-0 max-w-full overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-4 p-0.5"
      // alignContent 'start': sem isso, com poucas linhas a grade estica as
      // linhas até preencher os 640px (linhas de 310px p/ card de 248px) e o
      // vão vertical vira ~78px contra 16px entre colunas. maxHeight (não
      // height): com poucos planos a lista encolhe até o conteúdo.
      style={{ maxHeight: '640px', alignContent: 'start' }}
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
                onClick={(e) => { if (!e.target.closest('button, a')) onViewDetail(plan); }}
                className="group plan-card-fixed relative flex flex-col cursor-pointer h-[248px] rounded-2xl border border-border bg-card shadow-xs hover:shadow-lg hover:-translate-y-0.5 transition-all duration-200 w-full min-w-0 overflow-hidden"
              >
                {/* Faixa em gradiente da disciplina: acento de cor sem borda lateral grossa */}
                <span aria-hidden="true" className={`absolute left-0 right-0 top-0 h-1 bg-gradient-to-r ${colors.gradient || 'from-primary to-primary'}`} />

                <div className="flex items-start gap-3 px-5 pt-3">
                  <div aria-hidden="true" className={`w-10 h-10 rounded-xl flex-shrink-0 flex items-center justify-center text-white shadow-sm bg-gradient-to-br ${colors.gradient || 'from-primary to-primary'}`}>
                    <span aria-hidden="true" className="material-symbols-outlined text-[22px]">{colors.icon || 'school'}</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className={`block text-[11px] font-extrabold uppercase tracking-[0.14em] ${colors.text} truncate`}>
                      {plan.disciplina || 'Geral'}
                    </span>
                    <span className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground min-w-0">
                      {matchedClassName && (
                        <>
                          <span aria-hidden="true" className="material-symbols-outlined text-[15px] shrink-0">groups</span>
                          <span className="font-semibold text-foreground truncate min-w-0">{matchedClassName}</span>
                          <span aria-hidden="true" className="text-muted-foreground">•</span>
                        </>
                      )}
                      {plan._compartilhamento && plan._compartilhamento.nivel !== 'dono' && (
                        <>
                          <span className="font-semibold text-foreground truncate min-w-0">
                            {'De ' + (plan._compartilhamento.donoNome || plan._compartilhamento.donoEmail || 'outro professor')}
                          </span>
                          <span aria-hidden="true" className="text-muted-foreground">•</span>
                        </>
                      )}
                      <time dateTime={toISODate(plan)} className="font-medium shrink-0">
                        {formatPlanDate(plan)}
                      </time>
                    </span>
                  </div>
                  {bnccCode && (
                    <span className={`inline-flex items-center px-2 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider shrink-0 ${colors.bg} ${colors.text}`}>
                      {typeof bnccCode === 'object' ? bnccCode.codigo : bnccCode}
                    </span>
                  )}
                  {plan._compartilhamento && plan._compartilhamento.nivel !== 'dono' && (
                    <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-[11px] font-bold shrink-0 bg-primary/10 text-blue-700" title={'Compartilhado por ' + (plan._compartilhamento.donoNome || plan._compartilhamento.donoEmail || 'outro professor')}>
                      <span aria-hidden="true" className="material-symbols-outlined text-[13px]">group</span>
                      {{ visualizar: 'Pode visualizar', comentar: 'Pode comentar', editar: 'Pode editar' }[plan._compartilhamento.nivel] || plan._compartilhamento.nivel}
                    </span>
                  )}
                  {plan._compartilhamento && plan._compartilhamento.nivel === 'dono' && plan._compartilhamento.compartilhadoCom > 0 && (
                    <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-[11px] font-bold shrink-0 bg-muted text-muted-foreground" title="Você compartilhou este plano">
                      <span aria-hidden="true" className="material-symbols-outlined text-[13px]">group</span>
                      {plan._compartilhamento.compartilhadoCom}
                    </span>
                  )}
                </div>

                <h3 className="px-5 mt-1 min-w-0">
                  <button
                    type="button"
                    id={`plan-title-${plan.id}`}
                    aria-label={`Ver detalhes do plano ${plan.tema}`}
                    onClick={() => onViewDetail(plan)}
                    className="w-full text-left font-bold text-[15px] leading-[22px] text-foreground cursor-pointer line-clamp-2 break-words min-h-[48px] rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                  >
                    {plan.tema}
                  </button>
                </h3>

                {plan.visao_geral ? (
                  <>
                    <p
                      id={resumoId}
                      className={isExpanded
                        ? 'block px-5 mt-0.5 text-[13px] text-muted-foreground leading-5 min-h-[40px] max-h-[52px] break-words overflow-y-auto'
                        : 'px-5 mt-0.5 text-[13px] text-muted-foreground line-clamp-2 leading-5 min-h-[40px] break-words overflow-hidden'}
                    >
                      {plan.visao_geral}
                    </p>
                    <button
                      type="button"
                      aria-expanded={isExpanded}
                      aria-controls={resumoId}
                      onClick={() => toggleResumo(plan.id)}
                      className={`relative z-10 mx-5 self-start text-xs font-bold min-h-[44px] px-0 rounded cursor-pointer hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${colors.text}`}
                    >
                      {isExpanded ? 'ver menos' : 'ver mais'}
                    </button>
                  </>
                ) : (
                  <>
                    <div className="px-5 mt-0.5 min-h-[84px]">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {(plan.habilidades || []).slice(0, 3).map((h, i) => (
                          <span key={i} className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold ${colors.bg} ${colors.text}`}>
                            {typeof h === 'object' ? h.codigo : h}
                          </span>
                        ))}
                      </div>
                      {(() => { const h0 = (plan.habilidades || []).find((h) => h && typeof h === 'object' && h.descricao); return h0 ? (
                        <p className="mt-2 text-xs text-muted-foreground leading-5 line-clamp-2 break-words">{h0.descricao}</p>
                      ) : null; })()}
                    </div>
                  </>
                )}

                <div className="mt-auto border-t border-border/70 px-5 py-1 flex items-center gap-3 min-w-0">
                  <span className="flex items-center gap-1.5 text-xs text-muted-foreground min-w-0">
                    <span aria-hidden="true" className="material-symbols-outlined text-[15px] shrink-0">school</span>
                    <span className="truncate min-w-0">{plan.serie}</span>
                  </span>
                  <span aria-hidden="true" className="text-muted-foreground">•</span>
                  <span className="flex items-center gap-1 text-xs font-semibold text-foreground shrink-0">
                    <span aria-hidden="true" className="material-symbols-outlined text-[15px]">schedule</span>
                    {plan.duracao}
                  </span>
                  {plan.habilidades?.length > 0 && (
                    <>
                      <span aria-hidden="true" className="text-muted-foreground">•</span>
                      <span className="flex items-center gap-1 text-xs font-semibold text-foreground shrink-0">
                        <span aria-hidden="true" className="material-symbols-outlined text-[15px]">target</span>
                        {plan.habilidades.length} hab.
                      </span>
                    </>
                  )}
                  <span className="ml-auto flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); onExportPDF(plan); }}
                      className="relative z-10 inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-full border border-border text-xs font-bold text-muted-foreground hover:text-destructive hover:border-destructive/40 hover:bg-destructive/10 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      title="Baixar PDF (.pdf)"
                      aria-label={`Baixar PDF do plano ${plan.tema}`}
                    >
                      <span aria-hidden="true" className="material-symbols-outlined text-[16px]">picture_as_pdf</span>
                      PDF
                    </button>
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); onOpenOptions(plan); }}
                      className="relative z-10 min-h-[44px] min-w-[44px] p-2 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted transition cursor-pointer flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      title="Mais opções"
                      aria-label={`Mais opções para ${plan.tema}`}
                      aria-haspopup="dialog"
                    >
                      <span aria-hidden="true" className="material-symbols-outlined text-[18px]">more_vert</span>
                    </button>
                  </span>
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