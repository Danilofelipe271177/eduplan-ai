(function () {
const { useState, useEffect, useMemo, useCallback, useRef } = React;

// Task 10 — resolução de componentes da pilha moderna.
// Os componentes chegam via filters.bundle.js (window.*) ANTES desta view.
// Sem React.lazy()/import(): este arquivo é carregado como text/babel nos
// entries estáticos, onde import() viraria require() e quebraria o script.
// Fallbacks inline mantêm a view renderizável em SSR/jest e em entries sem
// bundle (Bug 5 — public/ sem context/hooks).
const W = typeof window !== 'undefined' ? window : {};

// Ordenação dos planos — fonte única para o menu do header e os chips do sidebar.
// `label` é o texto completo (header); `chipLabel` é a forma curta (sidebar).
const SORT_OPTIONS = [
  { key: 'recentes', label: 'Mais recentes', chipLabel: 'Recentes', icon: 'arrow_downward' },
  { key: 'antigos', label: 'Mais antigos', chipLabel: 'Antigos', icon: 'arrow_upward' },
  { key: 'az', label: 'A-Z', chipLabel: 'A-Z', icon: 'sort_by_alpha' },
  { key: 'za', label: 'Z-A', chipLabel: 'Z-A', icon: 'sort_by_alpha' },
  { key: 'disciplina', label: 'Por disciplina', chipLabel: 'Por disciplina', icon: 'menu_book' },
  { key: 'serie', label: 'Por série', chipLabel: 'Por série', icon: 'grade' },
];
const sortOptionOf = (key) => SORT_OPTIONS.find((opt) => opt.key === key) || SORT_OPTIONS[0];

const UnifiedSearchBar = W.UnifiedSearchBar || function UnifiedSearchBarFallback(props) {
  return React.createElement('div', { className: 'relative w-full min-w-0' },
    React.createElement('span', { className: 'app-icon absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-[18px] pointer-events-none', 'aria-hidden': 'true', 'data-icon': 'search' }),
    React.createElement('input', {
      type: 'text',
      value: props.value,
      onChange: (e) => props.onChange(e.target.value),
      onKeyDown: (e) => e.key === 'Enter' && props.onSubmit(e.target.value),
      placeholder: 'Buscar por tema, disciplina, série ou habilidade...',
      disabled: props.disabled,
      className: 'w-full pl-10 pr-10 h-12 rounded-xl bg-[var(--surface-container-low,#EBF6F4)] border border-border text-sm text-foreground placeholder:text-muted-foreground focus:ring-2 focus:ring-ring outline-none transition-all',
    }),
    props.value && React.createElement('button', {
      onClick: () => { props.onChange(''); props.onSubmit(''); },
      className: 'absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground p-0.5 rounded-md hover:bg-muted transition cursor-pointer',
      title: 'Limpar busca',
      'aria-label': 'Limpar busca',
    }, React.createElement('span', { className: 'app-icon text-[16px]', 'aria-hidden': 'true', 'data-icon': 'x' }))
  );
};

const ActiveFiltersBar = W.ActiveFiltersBar || function ActiveFiltersBarFallback() {
  return null;
};

const MobileFilterSheet = W.MobileFilterSheet || null;
const FilterPopover = W.FilterPopover || null;
const SavedFilterPresets = W.SavedFilterPresets || null;
const VirtualizedPlanList = W.VirtualizedPlanList || null;

const useMediaQuery = (typeof W.useMediaQuery === 'function')
  ? W.useMediaQuery
  : function useMediaQueryFallback() {
      return false;
    };

// Hooks da context capturados no eval (estáveis → ordem de hooks nunca muda).
// Só são chamados quando NEW_FILTERS_ENABLED=true (aí o FilterProvider existe).
const useFiltersHook = typeof W.useFilters === 'function' ? W.useFilters : null;

// H1 — fallback do hero: se o entry não carregou PageHero.jsx (bundle sem o
// componente, ordem de <script> trocada), renderiza hero mínimo em vez de
// throw "Element type is invalid" (tela branca em saved_plans).
const PageHero = W.PageHero || function PageHeroFallback(props) {
  const p = props || {};
  return React.createElement('div', { className: 'w-full min-w-0 pb-4 mb-5 border-b border-border' },
    p.badge && React.createElement('div', { className: 'inline-flex items-center gap-1.5 px-2.5 py-0.5 bg-accent text-accent-foreground rounded-full text-xs font-semibold' },
      React.createElement('span', null, p.badge)),
    React.createElement('h2', { id: p.titleId || 'saved-plans-title', className: 'font-extrabold text-xl sm:text-2xl md:text-3xl tracking-tight text-foreground leading-tight' }, p.title || 'Meus Planos de Aula'),
    p.subtitle && React.createElement('p', { className: 'text-muted-foreground text-xs sm:text-sm leading-relaxed' }, p.subtitle),
    p.actions && React.createElement('div', { className: 'flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0 w-full sm:w-auto' }, p.actions)
  );
};

const FALLBACK_STATE = {
  search: '',
  disciplines: [],
  classes: [],
  sort: 'recentes',
  period: 'todos',
  customPeriod: null,
  sidebarCollapsed: false,
  collapsedSections: new Set(),
  recentSearches: [],
  presets: [],
};

// Janela anti-reabertura: fechar o painel devolve o foco ao campo de busca
// (cleanup do FilterPopover/FocusTrap) e esse refoco programático borbulha
// no onFocus do wrapper da busca. Sem a supressão, o painel reabria na
// mesma hora e o X parecia não funcionar.
const FILTER_REOPEN_SUPPRESS_MS = 500;

const NOOP_ACTIONS = {
  setSearch: () => {},
  toggleDiscipline: () => {},
  toggleClass: () => {},
  setSort: () => {},
  setPeriod: () => {},
  setCustomPeriod: () => {},
  clearAll: () => {},
  toggleSidebar: () => {},
  toggleSection: () => {},
  addRecentSearch: () => {},
  clearRecentSearches: () => {},
  savePreset: () => {},
  loadPreset: () => {},
  deletePreset: () => {},
  renamePreset: () => {},
};

// Helpers de data/ordenação no escopo do módulo: usados por
// PlainPlanListFallback (fora de SavedPlansInner) e pelo caminho legado.
const _parsePlanDate = (typeof window !== 'undefined' && typeof window.parsePlanDate === 'function')
  ? window.parsePlanDate
  : function (plan) {
      try {
        if (!plan || typeof plan !== 'object') return null;
        const raw = (plan.data !== undefined && plan.data !== null && plan.data !== '')
          ? plan.data : plan.created_at;
        if (raw === undefined || raw === null) return null;
        if (typeof raw !== 'string') return null;
        const s = raw.trim();
        if (!s) return null;
        if (s.toLowerCase() === 'hoje') return new Date();
        const br = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
        if (br) return new Date(parseInt(br[3], 10), parseInt(br[2], 10) - 1, parseInt(br[1], 10));
        const d = new Date(s);
        return isNaN(d.getTime()) ? null : d;
      } catch (e) { return null; }
    };

const _matchDatePreset = (typeof window !== 'undefined' && typeof window.matchDatePreset === 'function')
  ? window.matchDatePreset
  : function (plan, preset, customRange) {
      if (preset === 'todos' || preset === undefined || preset === null) return true;
      if (preset === 'custom') {
        // Task 2: range em strings 'YYYY-MM-DD' (input type=date); sem data
        // parseável o plano fica visível (diferente dos presets absolutos).
        const dayOf = (raw) => {
          if (typeof raw !== 'string') return null;
          const s = raw.trim();
          if (!s) return null;
          if (s.toLowerCase() === 'hoje') return new Date();
          const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
          if (iso) return new Date(parseInt(iso[1], 10), parseInt(iso[2], 10) - 1, parseInt(iso[3], 10));
          const br = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
          if (br) return new Date(parseInt(br[3], 10), parseInt(br[2], 10) - 1, parseInt(br[1], 10));
          return null;
        };
        const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
        const rawPlan = plan && (plan.data !== undefined && plan.data !== null && plan.data !== '' ? plan.data : plan.created_at);
        const planDay = dayOf(rawPlan);
        if (!planDay) return true;
        if (!customRange || !customRange.start || !customRange.end) return true;
        const bound = (v) => {
          if (v instanceof Date) return isNaN(v.getTime()) ? null : startOfDay(v);
          const d = dayOf(v);
          return d ? startOfDay(d) : null;
        };
        const rangeStart = bound(customRange.start);
        const rangeEnd = bound(customRange.end);
        if (!rangeStart || !rangeEnd) return true;
        const day = startOfDay(planDay);
        return day.getTime() >= rangeStart.getTime() && day.getTime() <= rangeEnd.getTime();
      }
      const dt = _parsePlanDate(plan);
      if (!dt) return false;
      const now = new Date();
      const day = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate());
      const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      if (preset === 'hoje') return day.getTime() === today.getTime();
      if (preset === '7d' || preset === '30d') {
        const n = preset === '7d' ? 7 : 30;
        const start = new Date(today.getTime());
        start.setDate(start.getDate() - (n - 1));
        return day.getTime() >= start.getTime() && day.getTime() <= today.getTime();
      }
      if (preset === 'mes') return dt.getFullYear() === now.getFullYear() && dt.getMonth() === now.getMonth();
      return true;
    };

const _sortPlans = (typeof window !== 'undefined' && typeof window.sortPlans === 'function')
  ? window.sortPlans
  : function (plans, sortKey) {
      const copy = Array.isArray(plans) ? plans.slice() : [];
      const tema = (p) => (p && (p.tema || p.title)) || '';
      const cmp = (a, b) => String(a).localeCompare(String(b), 'pt-BR');
      copy.sort((a, b) => {
        if (sortKey === 'az') return cmp(tema(a), tema(b));
        if (sortKey === 'za') return cmp(tema(b), tema(a));
        if (sortKey === 'disciplina') return cmp(a.disciplina || '', b.disciplina || '') || cmp(tema(a), tema(b));
        if (sortKey === 'serie') return cmp(a.serie || '', b.serie || '') || cmp(tema(a), tema(b));
        const da = _parsePlanDate(a);
        const db = _parsePlanDate(b);
        if (!da && !db) return cmp(tema(a), tema(b));
        if (!da) return 1;
        if (!db) return -1;
        const diff = da.getTime() - db.getTime();
        return sortKey === 'antigos' ? diff : -diff;
      });
      return copy;
    };

const _formatPlanDate = (typeof window !== 'undefined' && typeof window.formatPlanDate === 'function')
  ? window.formatPlanDate
  : function (plan) {
      try {
        var dt = _parsePlanDate(plan);
        if (!dt || !(dt instanceof Date) || isNaN(dt.getTime())) return 'Hoje';
        var dd = String(dt.getDate()).padStart(2, '0');
        var mm = String(dt.getMonth() + 1).padStart(2, '0');
        return dd + '/' + mm + '/' + dt.getFullYear();
      } catch (e) { return 'Hoje'; }
    };

// Lista sem virtualização (flag OFF e fallback quando o bundle não carregou).
// role/aria-label iguais aos do VirtualizedPlanList para os locators E2E.
function PlainPlanListFallback({
  plans,
  onViewDetail,
  onExportPDF,
  getSubjectColors,
  onOpenOptions,
}) {
  // Task 3 — expansão do resumo é local por card (Set de ids): o <p> troca
  // line-clamp-3 por max-h + overflow-y-auto internos e o article mantém
  // h-[248px], sem reflow da página. Troca instantânea de classes (sem
  // transição) → sem conflito com prefers-reduced-motion.
  const [expandedIds, setExpandedIds] = useState(() => new Set());
  const toggleResumo = (id) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };
  return (
    <div
      className="grid grid-cols-1 sm:grid-cols-2 gap-4 w-full min-w-0 max-w-full"
      role="list"
      aria-label="Lista de planos de aula"
    >
      {plans.map((plan) => {
        const colors = getSubjectColors(plan.disciplina);
        const matchedClassName = plan.class_name || (plan.turmaDescricao && plan.turmaDescricao.startsWith('Turma: ') ? plan.turmaDescricao.split(' (')[0].replace('Turma: ', '') : null);
        const bnccCode = plan.habilidades && plan.habilidades[0] && (plan.habilidades[0].codigo || plan.habilidades[0]);
        const isExpanded = expandedIds.has(plan.id);
        const resumoId = `plan-resumo-${plan.id}`;

        return (
          <div key={plan.id} role="listitem" className="min-w-0">
            <article
                aria-labelledby={`plan-title-${plan.id}`}
                onClick={(e) => { if (!e.target.closest('button, a')) onViewDetail(plan); }}
                className="group plan-card-fixed relative flex flex-col cursor-pointer h-[248px] rounded-2xl border border-border bg-card shadow-xs hover:shadow-lg hover:-translate-y-0.5 transition-all duration-200 w-full min-w-0 overflow-hidden"
              >
                {/* Faixa em gradiente da disciplina: acento de cor sem borda lateral grossa */}
                <span aria-hidden="true" className={`absolute left-0 right-0 top-0 h-1 bg-gradient-to-r ${colors.gradient || 'from-primary to-primary'}`} />

                <div className="flex items-start gap-3 px-5 pt-3">
                  <div aria-hidden="true" className={`w-10 h-10 rounded-xl flex-shrink-0 flex items-center justify-center text-white shadow-sm bg-gradient-to-br ${colors.gradient || 'from-primary to-primary'}`}>
                    <span aria-hidden="true" className="app-icon text-[22px]" data-icon={colors.icon || 'school'} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className={`block text-[11px] font-extrabold uppercase tracking-[0.14em] ${colors.text} truncate`}>
                      {plan.disciplina || 'Geral'}
                    </span>
                    <span className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground min-w-0">
                      {matchedClassName && (
                        <>
                          <span aria-hidden="true" className="app-icon text-[15px] shrink-0" data-icon={'groups'} />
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
                      <time  className="font-medium shrink-0">
                        {_formatPlanDate(plan)}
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
                      <span aria-hidden="true" className="app-icon text-[13px]" data-icon="users" />
                      {{ visualizar: 'Pode visualizar', comentar: 'Pode comentar', editar: 'Pode editar' }[plan._compartilhamento.nivel] || plan._compartilhamento.nivel}
                    </span>
                  )}
                  {plan._compartilhamento && plan._compartilhamento.nivel === 'dono' && plan._compartilhamento.compartilhadoCom > 0 && (
                    <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-[11px] font-bold shrink-0 bg-muted text-muted-foreground" title="Você compartilhou este plano">
                      <span aria-hidden="true" className="app-icon text-[13px]" data-icon="users" />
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
                    <span aria-hidden="true" className="app-icon text-[15px] shrink-0" data-icon={'school'} />
                    <span className="truncate min-w-0">{plan.serie}</span>
                  </span>
                  <span aria-hidden="true" className="text-muted-foreground">•</span>
                  <span className="flex items-center gap-1 text-xs font-semibold text-foreground shrink-0">
                    <span aria-hidden="true" className="app-icon text-[15px]" data-icon={'schedule'} />
                    {plan.duracao}
                  </span>
                  {plan.habilidades?.length > 0 && (
                    <>
                      <span aria-hidden="true" className="text-muted-foreground">•</span>
                      <span className="flex items-center gap-1 text-xs font-semibold text-foreground shrink-0">
                        <span aria-hidden="true" className="app-icon text-[15px]" data-icon={'target'} />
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
                      <span aria-hidden="true" className="app-icon text-[16px]" data-icon={'picture_as_pdf'} />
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
                      <span aria-hidden="true" className="app-icon text-[18px]" data-icon={'more_vert'} />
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


// ── Lista moderna de planos (prévia aprovada 2026-12-25) ─────────────────
// Linhas compactas de ~72px agrupadas por data na ordenação por data;
// cards atuais seguem como opção na alternância Lista/Cards.
const _planGroupLabel = (plan) => {
  const dt = _parsePlanDate(plan);
  if (!dt) return 'Anteriores';
  const now = new Date();
  const day = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate());
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diff = Math.round((today.getTime() - day.getTime()) / 86400000);
  if (diff <= 0) return 'Hoje';
  if (diff === 1) return 'Ontem';
  if (diff <= 7) return 'Últimos 7 dias';
  return 'Anteriores';
};

function ModernPlanList({ plans, sort, onViewDetail, onExportPDF, getSubjectColors, onOpenOptions }) {
  const [expandedIds, setExpandedIds] = useState(() => new Set());
  const toggleResumo = (id) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };
  const agrupar = sort === 'recentes' || sort === 'antigos';
  const ordemGrupos = sort === 'antigos'
    ? ['Anteriores', 'Últimos 7 dias', 'Ontem', 'Hoje']
    : ['Hoje', 'Ontem', 'Últimos 7 dias', 'Anteriores'];
  const grupos = agrupar
    ? ordemGrupos
        .map((rotulo) => ({ rotulo, itens: plans.filter((plan) => _planGroupLabel(plan) === rotulo) }))
        .filter((g) => g.itens.length > 0)
    : [{ rotulo: null, itens: plans }];

  const renderRow = (plan) => {
    const colors = getSubjectColors(plan.disciplina);
    const matchedClassName = plan.class_name || (plan.turmaDescricao && plan.turmaDescricao.startsWith('Turma: ') ? plan.turmaDescricao.split(' (')[0].replace('Turma: ', '') : null);
    const bnccCode = plan.habilidades && plan.habilidades[0] && (plan.habilidades[0].codigo || plan.habilidades[0]);
    const codigo = bnccCode ? (typeof bnccCode === 'object' ? bnccCode.codigo : bnccCode) : null;
    const isExpanded = expandedIds.has(plan.id);
    const resumoId = `plan-resumo-lista-${plan.id}`;
    const compartilhadoComigo = plan._compartilhamento && plan._compartilhamento.nivel !== 'dono';
    const compartilhadoPorMim = plan._compartilhamento && plan._compartilhamento.nivel === 'dono' && plan._compartilhamento.compartilhadoCom > 0;
    return (
      <div key={plan.id} role="listitem" className={`mp-plan${isExpanded ? ' mp-plan--open' : ''}`}>
        <article aria-labelledby={`plan-title-lista-${plan.id}`} className="mp-row">
          <span aria-hidden="true" className={`mp-accent ${colors.dot || 'bg-primary'}`} />
          <span aria-hidden="true" className={`mp-icon text-white bg-gradient-to-br ${colors.gradient || 'from-primary to-primary'}`}>
            <span aria-hidden="true" className="app-icon text-[22px]" data-icon={colors.icon || 'school'} />
          </span>
          <span className="mp-main">
            <span className="mp-title-line">
              <button
                type="button"
                id={`plan-title-lista-${plan.id}`}
                title={plan.tema}
                aria-expanded={isExpanded}
                aria-controls={resumoId}
                aria-label={`${isExpanded ? 'Recolher' : 'Expandir'} resumo do plano ${plan.tema}`}
                onClick={() => toggleResumo(plan.id)}
                className="mp-title focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {plan.tema}
              </button>
              {(compartilhadoComigo || compartilhadoPorMim) && (
                <span
                  className="mp-shared"
                  title={compartilhadoComigo
                    ? 'Compartilhado por ' + (plan._compartilhamento.donoNome || plan._compartilhamento.donoEmail || 'outro professor') + ' · ' + ({ visualizar: 'Pode visualizar', comentar: 'Pode comentar', editar: 'Pode editar' }[plan._compartilhamento.nivel] || plan._compartilhamento.nivel)
                    : 'Você compartilhou este plano'}
                >
                  Compartilhado{compartilhadoPorMim ? ` (${plan._compartilhamento.compartilhadoCom})` : ''}
                </span>
              )}
              <span aria-hidden="true" className="app-icon mp-chev text-[18px]" data-icon="caret-down" />
            </span>
            <span className="mp-meta">
              <span className={`mp-disc ${colors.text}`}>{plan.disciplina || 'Geral'}</span>
              {plan.serie && <span> · {plan.serie}</span>}
              {compartilhadoComigo && <span> · De {plan._compartilhamento.donoNome || plan._compartilhamento.donoEmail || 'outro professor'}</span>}
            </span>
            <span className="mp-meta-mobile">
              {[matchedClassName, _formatPlanDate(plan), plan.duracao, plan.habilidades?.length ? `${plan.habilidades.length} hab.` : null, codigo].filter(Boolean).join(' · ')}
            </span>
          </span>
          <span className="mp-cell mp-cell--turma" title={matchedClassName || undefined}>
            {matchedClassName
              ? <><span aria-hidden="true" className="app-icon text-[15px]" data-icon="groups" /><span className="mp-truncate">{matchedClassName}</span></>
              : <span aria-hidden="true">—</span>}
          </span>
          <span className="mp-cell mp-cell--data"><time>{_formatPlanDate(plan)}</time></span>
          <span className="mp-cell mp-cell--dur">
            <span aria-hidden="true" className="app-icon text-[15px]" data-icon="schedule" />
            <strong>{plan.duracao || '—'}</strong>
          </span>
          <span className="mp-cell mp-cell--hab">
            {plan.habilidades?.length > 0
              ? <><span aria-hidden="true" className="app-icon text-[15px]" data-icon="target" /><strong>{plan.habilidades.length} hab.</strong></>
              : <span aria-hidden="true">—</span>}
          </span>
          <span className="mp-cell mp-cell--code">
            {codigo && <span className={`mp-code ${colors.bg} ${colors.text}`}>{codigo}</span>}
          </span>
          <span className="mp-actions">
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); onExportPDF(plan); }}
              className="mp-pdf focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              title="Baixar PDF (.pdf)"
              aria-label={`Baixar PDF do plano ${plan.tema}`}
            >
              <span aria-hidden="true" className="app-icon text-[16px]" data-icon="picture_as_pdf" />
              PDF
            </button>
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); onOpenOptions(plan); }}
              className="mp-menu-btn focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              title="Mais opções"
              aria-label={`Mais opções para ${plan.tema}`}
              aria-haspopup="dialog"
            >
              <span aria-hidden="true" className="app-icon text-[18px]" data-icon="more_vert" />
            </button>
          </span>
        </article>
        {isExpanded && (
          <div id={resumoId} className="mp-detail">
            {plan.visao_geral
              ? <p className="mp-resumo">{plan.visao_geral}</p>
              : (plan.habilidades || []).length > 0 && (
                <p className="mp-resumo">
                  {(plan.habilidades || []).slice(0, 3).map((h) => (typeof h === 'object' ? h.codigo : h)).filter(Boolean).join(' · ')}
                  {(() => { const h0 = (plan.habilidades || []).find((h) => h && typeof h === 'object' && h.descricao); return h0 ? ` — ${h0.descricao}` : ''; })()}
                </p>
              )}
            <div className="mp-detail-actions">
              <button
                type="button"
                onClick={() => onViewDetail(plan)}
                className="mp-open focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                aria-label={`Ver detalhes do plano ${plan.tema}`}
              >
                Abrir plano
              </button>
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="mp-list-wrap">
      {grupos.map((grupo) => (
        <section key={grupo.rotulo || 'todos'}>
          {grupo.rotulo && (
            <h3 className="mp-group-label">
              {grupo.rotulo}
              <span className="mp-group-count">{grupo.itens.length} plano{grupo.itens.length > 1 ? 's' : ''}</span>
            </h3>
          )}
          <div className="mp-list" role="list" aria-label={grupo.rotulo ? `Lista de planos de aula — ${grupo.rotulo}` : 'Lista de planos de aula'}>{grupo.itens.map(renderRow)}</div>
        </section>
      ))}
    </div>
  );
}

function SavedPlansInner(props) {
  const {
    currentView, setCurrentView,
    savedPlans, setSavedPlans,
    classesList,
    viewPlanDetail,
    setActivePlanView,
    handleOpenEditPlan,
    setSharePlanModal,
    onCompartilharProfessores,
    authUsuario,
    setDeleteConfirmPlan,
    setIsBackupModalOpen,
    exportPlanToA4PDF,
    getSubjectColors,
    NEW_FILTERS_ENABLED = true,
    savedPlansSearch: legacySearch,
    setSavedPlansSearch: legacySetSearch,
    savedPlansFilterDisc: legacyDisc,
    setSavedPlansFilterDisc: legacySetDisc,
    savedPlansFilterClass: legacyClass,
    setSavedPlansFilterClass: legacySetClass,
    savedPlansSort = 'recentes',
    setSavedPlansSort = () => {},
    savedPlansDateFilter = 'todos',
    setSavedPlansDateFilter = () => {},
  } = props;

  // Task 10 — flag OFF = zero dependência do context (Bug 5): os hooks só
  // rodam com a flag ligada; sem eles, estado/ações caem em fallbacks locais.
  const filterCtx = (NEW_FILTERS_ENABLED && useFiltersHook) ? useFiltersHook() : null;
  const state = filterCtx ? filterCtx.state : FALLBACK_STATE;
  const actions = filterCtx ? filterCtx.actions : NOOP_ACTIONS;
  // Task 2: o histórico vem do FilterContext (que persiste em
  // localStorage['eduplan:recent-searches']), não de um hook local.
  const recentSearches = state.recentSearches || [];

  const search = NEW_FILTERS_ENABLED ? state.search : legacySearch;
  const disciplines = NEW_FILTERS_ENABLED ? state.disciplines : (legacyDisc === 'todas' || legacyDisc === undefined ? [] : [legacyDisc]);
  const classes = NEW_FILTERS_ENABLED ? state.classes : (legacyClass === 'todas' || legacyClass === undefined ? [] : [legacyClass]);
  const sort = NEW_FILTERS_ENABLED ? state.sort : savedPlansSort;
  const period = NEW_FILTERS_ENABLED ? state.period : savedPlansDateFilter;
  const customPeriod = NEW_FILTERS_ENABLED ? state.customPeriod : null;
  const sidebarCollapsed = NEW_FILTERS_ENABLED ? state.sidebarCollapsed : false;
  const collapsedSections = NEW_FILTERS_ENABLED ? state.collapsedSections : new Set();

  const setSearch = useCallback((v) => {
    if (NEW_FILTERS_ENABLED) actions.setSearch(v);
    else legacySetSearch(v);
  }, [NEW_FILTERS_ENABLED, actions, legacySetSearch]);

  const toggleDiscipline = useCallback((d) => {
    if (NEW_FILTERS_ENABLED) actions.toggleDiscipline(d);
    else legacySetDisc(legacyDisc === d ? 'todas' : d);
  }, [NEW_FILTERS_ENABLED, actions, legacyDisc, legacySetDisc]);

  const toggleClass = useCallback((c) => {
    if (NEW_FILTERS_ENABLED) actions.toggleClass(c);
    else legacySetClass(legacyClass === c ? 'todas' : c);
  }, [NEW_FILTERS_ENABLED, actions, legacyClass, legacySetClass]);

  const setSort = useCallback((s) => {
    if (NEW_FILTERS_ENABLED) actions.setSort(s);
    else setSavedPlansSort(s);
  }, [NEW_FILTERS_ENABLED, actions, setSavedPlansSort]);

  const setPeriod = useCallback((p) => {
    if (NEW_FILTERS_ENABLED) actions.setPeriod(p);
    else setSavedPlansDateFilter(p);
  }, [NEW_FILTERS_ENABLED, actions, setSavedPlansDateFilter]);

  const clearAll = useCallback(() => {
    if (NEW_FILTERS_ENABLED) {
      actions.clearAll();
    } else {
      legacySetSearch('');
      legacySetDisc('todas');
      legacySetClass('todas');
      setSavedPlansSort('recentes');
      setSavedPlansDateFilter('todos');
    }
  }, [NEW_FILTERS_ENABLED, actions, legacySetSearch, legacySetDisc, legacySetClass, setSavedPlansSort, setSavedPlansDateFilter]);

  // Task 2: debounce morto removido — setSearch propaga síncrono para o
  // context (o filtro é barato e a busca já é controlada por `search`).
  const uniqueDisciplinas = useMemo(
    () => [...new Set(savedPlans.map(p => p.disciplina).filter(Boolean))],
    [savedPlans]
  );

  const uniqueSkills = useMemo(
    () => [...new Set(savedPlans.flatMap(p => (p.habilidades || []).map(h => typeof h === 'string' ? h : h.codigo).filter(Boolean)))],
    [savedPlans]
  );

  // ── Stats bento (mock "Meus Planos"): dados reais do acervo ──
  const stats = useMemo(() => {
    const totalMinutes = savedPlans.reduce((sum, plan) => {
      const raw = String(plan.duracao || '');
      // Aceita "100 minutos" (legado) e "100 min" (formato gravado por
      // app.jsx ao criar plano) — sem isso, o bento mostrava 0 Horas/Aula
      // para planos criados hoje.
      const minMatch = raw.match(/(\d+)\s*min(utos?)?\b/i);
      if (minMatch) return sum + parseInt(minMatch[1], 10);
      const aulasMatch = raw.match(/(\d+)\s*aulas?/i);
      if (aulasMatch) return sum + parseInt(aulasMatch[1], 10) * 50;
      return sum;
    }, 0);
    const turmas = new Set(
      savedPlans
        .map(p => p.class_name || p.turmaDescricao)
        .filter(Boolean)
    ).size;
    return {
      skills: uniqueSkills.length,
      hours: Math.round(totalMinutes / 60),
      disciplines: uniqueDisciplinas.length,
      turmas,
      total: savedPlans.length,
    };
  }, [savedPlans, uniqueSkills, uniqueDisciplinas]);

  // ── Paginação client-side (9 por página, como o mock) ──
  const PLANS_PER_PAGE = 9;
  const [page, setPage] = useState(1);
  useEffect(() => { setPage(1); }, [search, disciplines, classes, sort, period, customPeriod]);

  // Modal "Mais opções" dos cards (plan aberto ou null fechado)
  const [optionsPlan, setOptionsPlan] = useState(null);

  // Alternância Lista/Cards: lista é o padrão; preferência lembrada no
  // aparelho (só o modo de exibição, nenhum dado pessoal novo).
  const [viewMode, setViewModeState] = useState(() => {
    try {
      return window.localStorage.getItem('eduplan:meus-planos-view') === 'cards' ? 'cards' : 'lista';
    } catch (e) { return 'lista'; }
  });
  const setViewMode = useCallback((modo) => {
    setViewModeState(modo);
    try { window.localStorage.setItem('eduplan:meus-planos-view', modo); } catch (e) { /* sem persistência */ }
  }, []);

  // Compartilhamento: escopo da lista (todos / meus / compartilhados
  // comigo). Só aparece logado ou quando há plano compartilhado.
  const [escopoPlanos, setEscopoPlanos] = useState('todos');
  const totalCompartilhadosComigo = savedPlans.filter(
    (p) => p._compartilhamento && p._compartilhamento.nivel !== 'dono').length;
  const mostrarEscopo = !!authUsuario || totalCompartilhadosComigo > 0;

  const filteredSavedPlans = useMemo(() => {
    const base = savedPlans.filter(plan => {
      const compartilhadoComigo = !!(plan._compartilhamento &&
        plan._compartilhamento.nivel !== 'dono');
      if (escopoPlanos === 'compartilhados' && !compartilhadoComigo) return false;
      if (escopoPlanos === 'meus' && compartilhadoComigo) return false;
      const q = search.toLowerCase().trim();
      const matchesSearch = !q ||
        (plan.tema || '').toLowerCase().includes(q) ||
        (plan.disciplina || '').toLowerCase().includes(q) ||
        (plan.serie || '').toLowerCase().includes(q) ||
        (plan.class_name || '').toLowerCase().includes(q) ||
        (plan.turmaDescricao || '').toLowerCase().includes(q) ||
        (plan.habilidades || []).some(h => (typeof h === 'string' ? h : h.codigo || h.descricao || '').toLowerCase().includes(q));

      const matchesDisc = disciplines.length === 0 ||
        disciplines.some(d => (plan.disciplina || '').toLowerCase() === d.toLowerCase());

      const matchesClass = classes.length === 0 ||
        classes.some(cls => {
          const matchedClass = classesList.find(c => c.id === cls);
          return plan.class_id === cls ||
            plan.class_name === (matchedClass ? matchedClass.name : cls) ||
            (matchedClass && (plan.turmaDescricao || '').includes(matchedClass.name));
        });

      return matchesSearch && matchesDisc && matchesClass;
    });

    const byDate = base.filter(plan => _matchDatePreset(plan, period, customPeriod));
    return _sortPlans(byDate, sort);
  }, [savedPlans, search, disciplines, classes, period, sort, classesList, customPeriod, escopoPlanos]);

  const totalPages = Math.max(1, Math.ceil(filteredSavedPlans.length / PLANS_PER_PAGE));
  const pageSafe = Math.min(page, totalPages);
  const pagedPlans = filteredSavedPlans.slice(
    (pageSafe - 1) * PLANS_PER_PAGE,
    pageSafe * PLANS_PER_PAGE
  );

  const isFiltering = search.trim() !== '' || disciplines.length > 0 || classes.length > 0 || sort !== 'recentes' || period !== 'todos';

  // Contagem real de pills (espelha ActiveFiltersBar). Sem limite, sem "9+".
  const activeFilterCount =
    disciplines.length +
    classes.length +
    (search.trim() ? 1 : 0) +
    (sort !== 'recentes' ? 1 : 0) +
    (period !== 'todos' ? 1 : 0);

  const isMobile = useMediaQuery('(max-width: 767px)');
  const isTablet = useMediaQuery('(min-width: 768px) and (max-width: 1023px)');
  const isDesktop = useMediaQuery('(min-width: 1024px)');
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const [isPopoverOpen, setIsPopoverOpen] = useState(false);
  const [isSortMenuOpen, setIsSortMenuOpen] = useState(false);
  // Timestamp do último fechamento explícito (X / Escape / clique fora).
  const suppressReopenRef = useRef(0);
  const [isBundleLoaded, setIsBundleLoaded] = useState(() => typeof window !== 'undefined' && (typeof window.FilterPopover === 'function' || typeof window.FilterSidebar === 'function'));
  useEffect(() => {
    if (isBundleLoaded) return;
    const check = () => {
      if (typeof window !== 'undefined' && (typeof window.FilterPopover === 'function' || typeof window.FilterSidebar === 'function')) {
        setIsBundleLoaded(true);
      }
    };
    check();
    const id = setInterval(check, 100);
    return () => clearInterval(id);
  }, [isBundleLoaded]);
  useEffect(() => {
    // Sem fechar a sheet ao cruzar para desktop, ela ficaria montada
    // (lg:hidden) com document.body.style.overflow = 'hidden' e a página
    // pararia de rolar. Popover só vive no desktop: fecha ao sair dele.
    if (isDesktop) setIsSheetOpen(false);
    else setIsPopoverOpen(false);
  }, [isDesktop]);

  const filterSidebarProps = useMemo(() => ({
    disciplines: uniqueDisciplinas,
    classes: classesList,
    activeFilters: { search, disciplines, classes, sort, period, periodStart: customPeriod?.start, periodEnd: customPeriod?.end },
    activeFilterCount,
    onFilterChange: (filters) => {
      // Período custom: os dois limites viajam JUNTOS (Aplicar) em strings
      // 'YYYY-MM-DD' (input type=date). Aplica em uma única chamada.
      const hasStart = typeof filters.periodStart === 'string' && filters.periodStart !== '';
      const hasEnd = typeof filters.periodEnd === 'string' && filters.periodEnd !== '';
      if (hasStart && hasEnd) {
        actions.setCustomPeriod({ start: filters.periodStart, end: filters.periodEnd });
      }
      Object.entries(filters).forEach(([key, value]) => {
        switch (key) {
          case 'search': setSearch(value); break;
          case 'disciplines': {
            const target = value.map(d => String(d).toLowerCase());
            const current = disciplines.map(d => String(d).toLowerCase());
            disciplines
              .filter(d => !target.includes(String(d).toLowerCase()))
              .forEach(d => toggleDiscipline(d));
            value
              .filter(d => !current.includes(String(d).toLowerCase()))
              .forEach(d => toggleDiscipline(d));
            break;
          }
          case 'classes': {
            const target = value.map(c => String(c).toLowerCase());
            const current = classes.map(c => String(c).toLowerCase());
            classes
              .filter(c => !target.includes(String(c).toLowerCase()))
              .forEach(c => toggleClass(c));
            value
              .filter(c => !current.includes(String(c).toLowerCase()))
              .forEach(c => toggleClass(c));
            break;
          }
          case 'sort': setSort(value); break;
          case 'period': setPeriod(value); break;
          case 'periodStart':
          case 'periodEnd':
            // já aplicados atomicamente acima (ou descartados: chip de preset
            // manda periodStart/periodEnd undefined e não pode tocar no range)
            break;
        }
      });
    },
    collapsedSections,
    onToggleSection: actions.toggleSection,
    getSubjectColors,
    savedPlans,
    classesList,
    isFiltering,
    onClearAll: clearAll,
  }), [uniqueDisciplinas, classesList, search, disciplines, classes, sort, period, customPeriod, collapsedSections, actions, getSubjectColors, savedPlans, isFiltering, activeFilterCount, clearAll, setSearch, toggleDiscipline, toggleClass, setSort, setPeriod]);

  // Task 10 — Bug 3: <SavedFilterPresets> nunca era montado (E2E 3/5 pedem o
  // botão "Salvar filtros atuais como predefinição"). Montado em desktop,
  // drawer tablet e sheet mobile — nunca dois ao mesmo tempo (viewports
  // mutuamente exclusivos), então não há #preset-name duplicado.
  const getNextShortcut = useCallback(() => {
    for (let i = 1; i <= 9; i++) {
      if (!state.presets.some(p => p.shortcut === i)) return i;
    }
    return null;
  }, [state.presets]);

  const presetNode = (NEW_FILTERS_ENABLED && SavedFilterPresets) ? (
    <SavedFilterPresets
      presets={state.presets}
      currentFilters={{ search, disciplines, classes, sort, period, customPeriod }}
      onSavePreset={actions.savePreset}
      onRenamePreset={actions.renamePreset}
      onLoadPreset={actions.loadPreset}
      onDeletePreset={actions.deletePreset}
      getNextShortcut={getNextShortcut}
    />
  ) : null;

  const handleCloseFilters = useCallback(() => {
    suppressReopenRef.current = Date.now();
    setIsSheetOpen(false);
    setIsPopoverOpen(false);
  }, []);

  // Sem botão de filtros: o foco/clique na busca abre o painel —
  // popover ancorado no desktop, bottom sheet no mobile/tablet.
  // No caminho moderno o dropdown de sugestões é desligado (só filtros);
  // o legado mantém as sugestões e os chips como antes.
  // Mobile/tablet: foco (ou clique) na busca abre a bottom sheet — continua
  // como estava. Desktop: NÃO abre sozinho. O painel in-flow abria por cima
  // do grid de cards quando o professor só queria digitar um termo; lá o
  // gatilho é explícito (botão "Filtros" ou os atalhos de seção).
  const handleSearchFocus = useCallback((e) => {
    if (!NEW_FILTERS_ENABLED) return;
    // Só o foco NO INPUT abre a sheet: o onFocus do container também recebe
    // o foco do botão "Limpar busca", e abrir a sheet nesse clique
    // interceptava o mouseup — o botão nunca limpava no mobile.
    if (e && e.target && e.target.tagName !== 'INPUT') return;
    // Ignora o refoco programático que o fechamento provoca (devolução de
    // foco do popover/sheet). Foco real do usuário após a janela reabre.
    if (Date.now() - suppressReopenRef.current < FILTER_REOPEN_SUPPRESS_MS) return;
    if (isDesktop) return;
    setIsSheetOpen(true);
  }, [NEW_FILTERS_ENABLED, isDesktop]);

  // Gatilho explícito do painel in-flow no desktop (botão "Filtros").
  const handleToggleFilters = useCallback(() => {
    setIsPopoverOpen((open) => !open);
  }, []);

  // Linha de atalhos deep-link REMOVIDA (spec filtros compactos §5.1):
  // o gatilho único do painel é o botão "Filtros" ao lado da busca.

  const activeFiltersBar = isFiltering ? (
    <ActiveFiltersBar
      filters={{
        search,
        disciplines,
        classes,
        sort,
        period,
      }}
      onRemoveFilter={(key, value) => {
        if (key === 'search') {
          setSearch('');
        } else if (key === 'disciplines') {
          toggleDiscipline(value);
        } else if (key === 'classes') {
          toggleClass(value);
        } else if (key === 'sort') {
          setSort('recentes');
        } else if (key === 'period') {
          setPeriod('todos');
        }
      }}
      onClearAll={clearAll}
      totalResults={filteredSavedPlans.length}
      totalPlans={savedPlans.length}
      variant={isDesktop ? 'compact' : 'default'}
    />
  ) : null;


  // Ordenação integrada à barra de ferramentas (filtros modernos): um único
  // controle, mesma altura/raio da busca e do botão Filtros. No legado o
  // menu continua no cabeçalho da grade (renderListContent).
  const sortMenu = (typeof window !== 'undefined' && window.Dropdown) ? (
    <div className="flex items-center shrink-0">
      <label htmlFor="sort-select" className="sr-only">Ordenado por</label>
      <window.Dropdown
        open={isSortMenuOpen}
        onToggle={() => setIsSortMenuOpen(!isSortMenuOpen)}
        onClose={() => setIsSortMenuOpen(false)}
        menuLabel="Ordenar planos"
        menuClassName="absolute z-50 right-0 top-full mt-2 w-52 bg-popover border border-border rounded-2xl shadow-xl overflow-hidden p-1.5"
        renderTrigger={({ ref: triggerRef, expanded, toggle }) => (
          <button
            ref={triggerRef}
            type="button"
            id="sort-select"
            aria-haspopup="listbox"
            aria-expanded={expanded}
            aria-label="Ordenar planos"
            onClick={toggle}
            className={`inline-flex items-center gap-2 h-12 px-3.5 rounded-xl border text-[13px] font-bold transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
              expanded
                ? 'bg-primary/10 border-primary/40 text-blue-700 ring-2 ring-ring'
                : 'bg-card border-border text-foreground hover:border-primary/40 hover:bg-primary/5'
            }`}
          >
            <span aria-hidden="true" className="app-icon text-[16px] text-blue-700" data-icon={sortOptionOf(sort).icon} />
            <span className="hidden xl:inline font-medium text-muted-foreground">Ordenado por</span>
            <span className="whitespace-nowrap">{sortOptionOf(sort).label}</span>
            <span aria-hidden="true" className={`app-icon text-[18px] text-muted-foreground transition-transform duration-200 ${expanded ? 'rotate-180' : ''}`} data-icon="caret-down" />
          </button>
        )}
      >
        {SORT_OPTIONS.map((opt) => {
          const isSelected = sort === opt.key;
          return (
            <button
              key={opt.key}
              type="button"
              role="option"
              aria-selected={isSelected}
              onClick={() => { setSort(opt.key); setIsSortMenuOpen(false); }}
              className={`w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-left text-[13px] transition-colors cursor-pointer ${
                isSelected ? 'bg-primary/10 text-blue-700 font-bold' : 'text-foreground hover:bg-muted'
              }`}
            >
              <span aria-hidden="true" className="w-5 shrink-0 flex items-center">
                {isSelected && <span className="app-icon text-[18px]" data-icon="check" />}
              </span>
              <span>{opt.label}</span>
            </button>
          );
        })}
      </window.Dropdown>
    </div>
  ) : null;

  const viewToggle = (
    <div className="mp-view-toggle" role="group" aria-label="Modo de exibição dos planos">
      <button
        type="button"
        aria-pressed={viewMode === 'lista'}
        onClick={() => setViewMode('lista')}
        className={`mp-view-btn focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring${viewMode === 'lista' ? ' mp-view-btn--ativo' : ''}`}
      >
        <span aria-hidden="true" className="app-icon text-[16px]" data-icon="list" />
        Lista
      </button>
      <button
        type="button"
        aria-pressed={viewMode === 'cards'}
        onClick={() => setViewMode('cards')}
        className={`mp-view-btn focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring${viewMode === 'cards' ? ' mp-view-btn--ativo' : ''}`}
      >
        <span aria-hidden="true" className="app-icon text-[16px]" data-icon="squares-four" />
        Cards
      </button>
    </div>
  );

  const searchBar = (
    <div className="relative" onFocus={NEW_FILTERS_ENABLED ? handleSearchFocus : undefined}>
      <div className="flex flex-wrap items-stretch gap-2">
        <div className="flex-1 min-w-[240px]">
          <UnifiedSearchBar
            value={search}
            onChange={setSearch}
            onSubmit={setSearch}
            suggestions={NEW_FILTERS_ENABLED
              ? { disciplines: [], classes: [], skills: [] }
              : {
                disciplines: uniqueDisciplinas,
                classes: classesList,
                skills: uniqueSkills,
              }}
            recentSearches={NEW_FILTERS_ENABLED ? [] : recentSearches}
            onRemoveRecentSearch={() => actions.clearRecentSearches()}
            onDisciplineSelect={(disc) => { actions.addRecentSearch(disc); toggleDiscipline(disc); }}
            onClassSelect={(classId) => { const cls = classesList.find(c => c.id === classId); if (cls) { actions.addRecentSearch(cls.name); toggleClass(classId); } }}
            onSkillSelect={(skill) => actions.addRecentSearch(skill)}
          />
        </div>
        {NEW_FILTERS_ENABLED && sortMenu}
        {/* Gatilho explicito do painel in-flow (desktop). NO mobile/tablet o
            painel e a bottom sheet, aberta no foco da busca. Atributos de
            a11y CONTRATADOS (savedplans-searchonly.test.js / E2E): nao mudar
            nem o data-filter-trigger nem o aria-label. */}
        {NEW_FILTERS_ENABLED && (
          <button
            id="saved-plans-filter-trigger"
            type="button"
            data-filter-trigger=""
            aria-expanded={isDesktop ? isPopoverOpen : isSheetOpen}
            aria-controls={isDesktop ? 'saved-plans-filter-popover' : 'saved-plans-filter-sheet'}
            aria-label={isFiltering ? `Filtros, ${activeFilterCount} ativos` : 'Filtros'}
            onClick={isDesktop ? handleToggleFilters : () => setIsSheetOpen(true)}
            className={`inline-flex items-center gap-2 h-12 px-4 rounded-xl text-[13px] font-bold transition-all duration-200 cursor-pointer min-w-[44px] border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
              (isDesktop && isPopoverOpen)
                ? 'bg-primary text-primary-foreground border-primary shadow-sm'
                : 'bg-card text-foreground border-border hover:border-primary/40 hover:bg-primary/5'
            }`}
          >
            <span aria-hidden="true" className="app-icon text-[16px]" data-icon="funnel-simple" />
            <span className="hidden sm:inline">Filtros</span>
            {isFiltering && (
              <span className={`inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full text-xs font-bold ${(isDesktop && isPopoverOpen) ? 'bg-primary-foreground/20 text-primary-foreground' : 'bg-primary text-primary-foreground'}`}>
                {activeFilterCount}
              </span>
            )}
            <span aria-hidden="true" className="app-icon text-[14px]" data-icon={(isDesktop && isPopoverOpen) ? 'expand_less' : 'expand_more'} />
          </button>
        )}
      </div>
      {NEW_FILTERS_ENABLED && (
        <div className="mt-3 pt-3 border-t border-border/70 flex flex-wrap items-center gap-x-4 gap-y-2">
          {uniqueDisciplinas.length > 0 && (
            <div className="inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-full border border-border/70 bg-muted/60 p-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="group" aria-label="Filtrar por disciplina">
              <button
                type="button"
                aria-pressed={disciplines.length === 0}
                onClick={() => disciplines.slice().forEach(d => toggleDiscipline(d))}
                className={`shrink-0 inline-flex items-center h-8 px-3.5 rounded-full text-[13px] font-semibold transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${disciplines.length === 0 ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground hover:bg-card'}`}
              >
                Todas
              </button>
              {uniqueDisciplinas.map(disc => {
                const ativa = disciplines.some(d => d.toLowerCase() === disc.toLowerCase());
                const cores = getSubjectColors(disc);
                return (
                  <button
                    key={disc}
                    type="button"
                    aria-pressed={ativa}
                    aria-label={`Disciplina ${disc}`}
                    onClick={() => toggleDiscipline(disc)}
                    className={`shrink-0 inline-flex items-center gap-1.5 h-8 px-3.5 rounded-full text-[13px] font-semibold transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${ativa ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground hover:bg-card'}`}
                  >
                    <span aria-hidden="true" className={`w-1.5 h-1.5 rounded-full shrink-0 ${ativa ? 'bg-primary-foreground/80' : (cores.dot || 'bg-primary')}`} />
                    {disc}
                  </button>
                );
              })}
            </div>
          )}
          <span className="ml-auto flex items-center gap-3">
            {viewToggle}
          </span>
          <p className="text-xs text-muted-foreground whitespace-nowrap" aria-live="polite" aria-atomic="true">
            <span className="font-semibold text-foreground">Planos Encontrados</span>{' '}
            <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-primary/10 text-blue-700 text-[11px] font-bold align-middle">{filteredSavedPlans.length}</span>
            {filteredSavedPlans.length !== savedPlans.length && (
              <span> de {savedPlans.length}</span>
            )}
          </p>
        </div>
      )}
      {NEW_FILTERS_ENABLED && FilterPopover && isDesktop && (
        <FilterPopover
          id="saved-plans-filter-popover"
          isOpen={isPopoverOpen}
          onClose={handleCloseFilters}
          activeFilterCount={activeFilterCount}
          inFlow
          {...filterSidebarProps}
        >
          {/* Resumo dos filtros ativos DENTRO do popover (desktop): o drawer
              e in-flow e nao fecha ao aplicar, entao o resumo fica visivel.
              No tablet/mobile a sheet e modal e fecha — la a barra continua
              fora do painel (contrato E2E filters.spec.ts:247-264). */}
          {activeFiltersBar}
          {presetNode}
        </FilterPopover>
      )}
    </div>
  );

  const cardsRenderer = NEW_FILTERS_ENABLED
    ? (VirtualizedPlanList
        ? <VirtualizedPlanList
            plans={pagedPlans}
            onViewDetail={viewPlanDetail}
            onExportPDF={exportPlanToA4PDF}
            getSubjectColors={getSubjectColors}
            onOpenOptions={setOptionsPlan}
          />
        : <PlainPlanListFallback
            plans={pagedPlans}
            onViewDetail={viewPlanDetail}
            onExportPDF={exportPlanToA4PDF}
            getSubjectColors={getSubjectColors}
            onOpenOptions={setOptionsPlan}
          />)
    : <PlainPlanListFallback
        plans={pagedPlans}
        onViewDetail={viewPlanDetail}
        onExportPDF={exportPlanToA4PDF}
        getSubjectColors={getSubjectColors}
        onOpenOptions={setOptionsPlan}
      />;

  const listRenderer = viewMode === 'lista'
    ? <ModernPlanList
        plans={pagedPlans}
        sort={sort}
        onViewDetail={viewPlanDetail}
        onExportPDF={exportPlanToA4PDF}
        getSubjectColors={getSubjectColors}
        onOpenOptions={setOptionsPlan}
      />
    : cardsRenderer;

// Render condicional extraído para evitar ternário aninhado no JSX
  const renderListContent = () => {
    if (savedPlans.length === 0) {
      return (
        <div className="flex flex-col items-center justify-center py-20 px-4 text-center w-full min-w-0">
          <div className="w-20 h-20 rounded-2xl bg-primary/10 flex items-center justify-center mb-4 shadow-xs">
            <span aria-hidden="true" className="app-icon text-[36px] text-primary" data-icon="file-text" />
          </div>
          <div role="status" aria-live="polite">
          <h3 className="font-bold text-lg text-foreground mb-1">Nenhum plano ainda</h3>
          <p className="text-muted-foreground text-xs max-w-xs mb-6">Crie seu primeiro plano com a IA pedagógica integrada à BNCC.</p>
          <button
            onClick={() => setCurrentView('novo_plano')}
            className="rounded-full bg-primary text-primary-foreground font-bold text-xs px-5 py-2.5 transition hover:brightness-95 flex items-center gap-1.5 cursor-pointer active:scale-95 mx-auto min-h-[48px]"
          >
            <span aria-hidden="true" className="app-icon text-[16px]" data-icon="magic-wand" />
            <span>Criar Primeiro Plano</span>
          </button>
          </div>
        </div>
      );
    }
    if (filteredSavedPlans.length === 0) {
      return (
        <div className="bg-card rounded-xl border border-border p-8 text-center shadow-xs w-full min-w-0 space-y-3">
          <span aria-hidden="true" className="app-icon text-[32px] text-muted-foreground" data-icon="magnifying-glass" />
          <h3 className="font-bold text-sm text-foreground">Nenhum plano encontrado</h3>
          <p className="text-muted-foreground text-xs">Ajuste os filtros ou o termo de busca.</p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-2">
            <button
              onClick={clearAll}
              className="inline-flex items-center gap-1 px-4 py-2 rounded-full bg-primary text-primary-foreground text-xs font-bold transition hover:brightness-95 cursor-pointer min-h-[48px]"
            >
              <span aria-hidden="true" className="app-icon text-[14px]" data-icon="arrows-counter-clockwise" />
              <span>Restaurar todos</span>
            </button>
            <button
              onClick={() => setCurrentView('novo_plano')}
              className="inline-flex items-center gap-1 px-4 py-2 rounded-full border border-border text-foreground text-xs font-bold transition hover:bg-muted cursor-pointer min-h-[48px]"
            >
              <span aria-hidden="true" className="app-icon text-[14px]" data-icon="plus" />
              <span>Criar novo plano</span>
            </button>
          </div>
        </div>
      );
    }
    return (
      <div className="w-full min-w-0 space-y-4">
          {/* Grid header legado: no moderno, contagem e ordenação vivem na barra */}
          {!NEW_FILTERS_ENABLED && (
          <div className="flex flex-wrap items-center justify-between gap-3 w-full min-w-0" aria-live="polite" aria-atomic="true">
            <h2 className="font-bold text-base sm:text-lg text-foreground">
              Planos Encontrados
              <span className="ml-2 text-xs font-semibold text-muted-foreground">
                {filteredSavedPlans.length}
              </span>
            </h2>
            <div className="flex items-center gap-2 flex-wrap">
              {viewToggle}
              {sortMenu}
            </div>
          </div>

          )}

          {listRenderer}

          {/* ── Pagination footer (mock) ── */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-border">
            <span role="status" aria-live="polite" aria-atomic="true" className="text-xs text-muted-foreground">
              Mostrando <strong className="text-foreground">{(pageSafe - 1) * PLANS_PER_PAGE + 1}</strong> a{' '}
              <strong className="text-foreground">
                {Math.min(pageSafe * PLANS_PER_PAGE, filteredSavedPlans.length)}
              </strong>{' '}
              de <strong className="text-foreground">{filteredSavedPlans.length}</strong> plano
              {filteredSavedPlans.length > 1 ? 's' : ''}
            </span>
            {totalPages > 1 && (
              <nav aria-label="Paginação de planos" className="flex items-center gap-1">
                <button
                  onClick={() => setPage(Math.max(1, pageSafe - 1))}
                  disabled={pageSafe <= 1}
                  aria-label="Página anterior"
                  className="w-11 h-11 rounded-lg border border-border flex items-center justify-center text-muted-foreground hover:bg-muted transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span aria-hidden="true" className="app-icon text-[18px]" data-icon="caret-left" />
                </button>
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((n) => (
                  <button
                    key={n}
                    onClick={() => setPage(n)}
                    aria-label={`Página ${n}`}
                    aria-current={n === pageSafe ? 'page' : undefined}
                    className={`w-11 h-11 rounded-lg text-xs font-bold flex items-center justify-center transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                      n === pageSafe
                        ? 'bg-primary text-primary-foreground'
                        : 'text-foreground hover:bg-muted'
                    }`}
                  >
                    {n}
                  </button>
                ))}
                <button
                  onClick={() => setPage(Math.min(totalPages, pageSafe + 1))}
                  disabled={pageSafe >= totalPages}
                  aria-label="Próxima página"
                  className="w-11 h-11 rounded-lg border border-border flex items-center justify-center text-foreground hover:bg-muted transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span aria-hidden="true" className="app-icon text-[18px]" data-icon="caret-right" />
                </button>
              </nav>
            )}
          </div>
        </div>
  );
};

const listContent = renderListContent();

  return (
    <div key="saved-plans-view" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 md:py-8 w-full min-w-0 max-w-full overflow-x-hidden space-y-5 pb-12">

      {/* ── MODAL "MAIS OPÇÕES" (primeiro filho: não ganha margin do space-y) ── */}
      {optionsPlan && window.PlanOptionsModal && (
        <window.PlanOptionsModal
          plan={optionsPlan}
          onClose={() => setOptionsPlan(null)}
          onViewDetail={viewPlanDetail}
          onEdit={handleOpenEditPlan}
          onExportPDF={exportPlanToA4PDF}
          onShare={setSharePlanModal}
          onCompartilharProfessores={authUsuario ? onCompartilharProfessores : undefined}
          onDelete={setDeleteConfirmPlan}
        />
      )}

      {/* ── MOBILE BOTTOM SHEET (flag ON) ── */}
      {NEW_FILTERS_ENABLED && MobileFilterSheet && (
        <MobileFilterSheet
          id="saved-plans-filter-sheet"
          isOpen={isSheetOpen}
          onClose={handleCloseFilters}
          activeFilterCount={activeFilterCount}
          {...filterSidebarProps}
        >
          {presetNode}
        </MobileFilterSheet>
      )}

      {/* ── HEADER RESPONSIVO ── */}
      <div className="w-full min-w-0">
        <PageHero
          badgeIcon="collections_bookmark"
          badge="Acervo Pessoal"
          title="Meus Planos de Aula"
          titleId="saved-plans-title"
          breadcrumb={[
            { label: 'EduPlan BNCC' },
            { label: 'Planos de Aula', current: true },
            { label: disciplines[0] || 'Acervo Pessoal', accent: true },
          ]}
          subtitle={savedPlans.length === 0 ? 'Nenhum plano criado ainda' : `${savedPlans.length} plano${savedPlans.length > 1 ? 's' : ''} catalogado${savedPlans.length > 1 ? 's' : ''}`}
          actions={<>
            <button
              onClick={() => setIsBackupModalOpen(true)}
              className="rounded-full border border-border bg-background text-foreground font-bold text-xs sm:text-sm px-3.5 py-2 transition hover:bg-muted flex items-center justify-center gap-2 cursor-pointer shadow-xs active:scale-95 min-h-[48px] min-w-[48px]"
              title="Exportar ou Importar Backup de Planos (.json)"
              aria-label="Backup e Restaurar"
            >
              <span aria-hidden="true" className="app-icon text-[16px]" data-icon="table" />
              <span className="hidden sm:inline">Backup & Restaurar</span>
            </button>
            <button
              onClick={() => setCurrentView('novo_plano')}
              aria-label="Criar Novo Plano"
              className="rounded-full bg-primary text-primary-foreground font-bold text-xs sm:text-sm px-4 py-2 transition hover:brightness-95 flex items-center justify-center gap-1.5 active:scale-95 cursor-pointer min-h-[48px]"
            >
              <span aria-hidden="true" className="app-icon text-[16px] text-primary-foreground" data-icon="plus" />
              <span className="hidden sm:inline">Criar Novo Plano</span>
            </button>
          </>}
        />
      </div>

      {/* ── STATS INLINE (F1: compactar bento em 1 linha com role=status) ── */}
      {savedPlans.length > 0 && (
        <div
          role="status"
          aria-atomic="true"
          aria-live="polite"
          className="flex flex-wrap items-center gap-3 text-sm font-semibold text-muted-foreground"
        >
          <span className="flex items-center gap-1.5">
            <span aria-hidden="true" className="app-icon text-[16px] text-primary" data-icon="list-checks" />
            <span>Habilidades: <span className="text-foreground font-bold">{stats.skills}</span></span>
          </span>
          <span aria-hidden="true" className="text-muted-foreground">•</span>
          <span className="flex items-center gap-1.5">
            <span aria-hidden="true" className="app-icon text-[16px] text-primary" data-icon="clock" />
            <span>Carga: <span className="text-foreground font-bold">{stats.hours}h</span></span>
          </span>
          <span aria-hidden="true" className="text-muted-foreground">•</span>
          <span className="flex items-center gap-1.5">
            <span aria-hidden="true" className="app-icon text-[16px] text-primary" data-icon="book-open" />
            <span>Disciplinas: <span className="text-foreground font-bold">{stats.disciplines}</span></span>
          </span>
          <span aria-hidden="true" className="text-muted-foreground">•</span>
          <span className="flex items-center gap-1.5">
            <span aria-hidden="true" className="app-icon text-[16px] text-primary" data-icon="file-text" />
            <span>Planos: <span className="text-foreground font-bold">{stats.total}</span></span>
          </span>
        </div>
      )}

      {/* ── ESCOPO: todos / meus / compartilhados comigo ── */}
      {mostrarEscopo && savedPlans.length > 0 && (
        <div role="group" aria-label="Escopo dos planos" className="inline-flex flex-wrap items-center gap-1 rounded-full border border-border bg-card p-1">
          {[
            { valor: 'todos', rotulo: 'Todos' },
            { valor: 'meus', rotulo: 'Meus planos' },
            { valor: 'compartilhados', rotulo: 'Compartilhados comigo' + (totalCompartilhadosComigo ? ' (' + totalCompartilhadosComigo + ')' : '') }
          ].map((opcao) => (
            <button
              key={opcao.valor}
              type="button"
              aria-pressed={escopoPlanos === opcao.valor}
              onClick={() => setEscopoPlanos(opcao.valor)}
              className={`min-h-[44px] px-4 rounded-full text-[13px] font-bold transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${escopoPlanos === opcao.valor ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground hover:bg-muted'}`}
            >
              {opcao.rotulo}
            </button>
          ))}
        </div>
      )}

      {NEW_FILTERS_ENABLED ? (
        /* ── PILHA MODERNA (flag ON) ── */
        <div className="w-full min-w-0">

          {/* ── MAIN CONTENT ── */}
          <main className="w-full min-w-0 flex-1 lg:min-w-0 space-y-4">
            {/* Mobile/Tablet: busca + pills (filtros na sheet) */}
            {(isMobile || isTablet) && savedPlans.length > 0 && (
              <div className="bg-card rounded-2xl border border-border p-3 sm:p-4 shadow-sm w-full min-w-0 lg:hidden">
                {searchBar}
                {activeFiltersBar}
              </div>
            )}

            {/* Desktop/SSR: busca + chips de disciplina; Turmas/Período no popover */}
            {!isMobile && !isTablet && savedPlans.length > 0 && (
              <div className="bg-card rounded-2xl border border-border p-3 sm:p-4 shadow-sm w-full min-w-0">
                {searchBar}
              </div>
            )}

            {listContent}
          </main>
        </div>
      ) : (
        /* ── DOM LEGADO (flag OFF — bloco existente pré-modernização) ── */
        <>
          {savedPlans.length > 0 && (
            <div className="bg-card rounded-xl border border-border p-4 sm:p-6 shadow-xs space-y-4 w-full min-w-0">

              {/* Header dos Filtros */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span aria-hidden="true" className="app-icon text-[18px] text-primary" data-icon="funnel-simple" />
                  <span className="font-label-md text-label-md text-foreground font-semibold">Filtros</span>
                  {isFiltering && (
                    <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-primary text-primary-foreground text-xs font-bold">
                      {activeFilterCount}
                    </span>
                  )}
                </div>
                {isFiltering && (
                  <button
                    onClick={clearAll}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold text-destructive bg-destructive/10 border border-destructive/20 hover:bg-destructive/15 transition-colors cursor-pointer"
                  >
                    <span aria-hidden="true" className="app-icon text-[14px]" data-icon="funnel-x" />
                    <span>Limpar Filtros</span>
                  </button>
                )}
              </div>

              {/* Barra de Pesquisa Unificada */}
              {searchBar}

              {/* Filtros Ativos — Barra de Pills Removíveis */}
              {activeFiltersBar}

              {/* Filtro por Disciplina — Grid Responsivo de Chips Coloridos */}
              <div className="space-y-2 w-full min-w-0">
                <div className="flex items-center gap-1.5">
                  <span aria-hidden="true" className="app-icon text-[14px] text-muted-foreground" data-icon="book-open" />
                  <span className="font-label-sm text-label-sm text-muted-foreground uppercase tracking-wider">
                    Disciplina
                  </span>
                  <span className="text-xs font-medium text-muted-foreground">
                    ({uniqueDisciplinas.length})
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5 w-full">
                  <button
                    aria-pressed={disciplines.length === 0}
                    onClick={() => legacySetDisc('todas')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs sm:text-xs font-semibold transition-all duration-200 border cursor-pointer ${
                      disciplines.length === 0
                        ? 'bg-primary text-primary-foreground border-primary shadow-xs'
                        : 'bg-transparent text-foreground border border-border hover:bg-muted'
                    }`}
                  >
                    <span aria-hidden="true" className="app-icon text-[14px]" data-icon="squares-four" />
                    <span>Todas</span>
                    <span className={`inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full text-xs font-bold ${
                      disciplines.length === 0
                        ? 'bg-primary-foreground/20 text-primary-foreground'
                        : 'bg-muted text-muted-foreground'
                    }`}>
                      {savedPlans.length}
                    </span>
                  </button>

                  {uniqueDisciplinas.map(disc => {
                    const count = savedPlans.filter(p => p.disciplina === disc).length;
                    const colors = getSubjectColors(disc);
                    const isSelected = disciplines.some(d => d.toLowerCase() === disc.toLowerCase());

                    return (
                      <button
                        key={disc}
                        aria-pressed={isSelected}
                        onClick={() => toggleDiscipline(disc)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs sm:text-xs font-semibold transition-all duration-200 border cursor-pointer ${
                          isSelected
                            ? 'bg-primary text-primary-foreground border-primary shadow-xs'
                            : `${colors.bg} ${colors.text} border-border hover:shadow-sm hover:scale-[1.02]`
                        }`}
                      >
                        <span aria-hidden="true" className={`app-icon text-[14px] ${isSelected ? 'text-primary-foreground' : ''}`} data-icon={colors.icon || 'school'} />
                        <span>{disc}</span>
                        <span className={`inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full text-xs font-bold ${
                          isSelected
                            ? 'bg-primary-foreground/20 text-primary-foreground'
                            : 'bg-background/70 text-muted-foreground'
                        }`}>
                          {count}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Filtro por Turma — Chips com Ícone de Turma */}
              {classesList.length > 0 && (
                <div className="space-y-2 w-full min-w-0 pt-3 border-t border-border">
                  <div className="flex items-center gap-1.5">
                    <span aria-hidden="true" className="app-icon text-[14px] text-primary" data-icon="users" />
                    <span className="font-label-sm text-label-sm text-muted-foreground uppercase tracking-wider">
                      Turma
                    </span>
                    <span className="text-xs font-medium text-muted-foreground">
                      ({classesList.length})
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5 w-full">
                    <button
                      aria-pressed={classes.length === 0}
                      onClick={() => legacySetClass('todas')}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs sm:text-xs font-semibold transition-all duration-200 border cursor-pointer ${
                        classes.length === 0
                          ? 'bg-primary text-primary-foreground border-primary shadow-xs'
                          : 'bg-transparent text-foreground border border-border hover:bg-muted'
                      }`}
                    >
                      <span aria-hidden="true" className="app-icon text-[14px]" data-icon="graduation-cap" />
                      <span>Todas</span>
                    </button>

                    {classesList.map(cls => {
                      const isSelected = classes.some(c => c === cls.id || c === cls.name);
                      const plansInClass = savedPlans.filter(p => p.class_id === cls.id || p.class_name === cls.name).length;
                      const shiftIcon = cls.shift === 'Matutino' ? 'wb_sunny' : cls.shift === 'Vespertino' ? 'wb_twilight' : cls.shift === 'Integral' ? 'schedule' : 'groups';

                      return (
                        <button
                          key={cls.id}
                          aria-pressed={isSelected}
                          onClick={() => toggleClass(cls.id)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs sm:text-xs font-semibold transition-all duration-200 border cursor-pointer ${
                            isSelected
                              ? 'bg-primary text-primary-foreground border-primary shadow-xs'
                              : 'bg-transparent text-foreground border border-border hover:bg-muted'
                          }`}
                        >
                          <span aria-hidden="true" className={`app-icon text-[14px] ${isSelected ? 'text-primary-foreground' : 'text-muted-foreground'}`} data-icon={shiftIcon} />
                          <span>{cls.name}</span>
                          {cls.students_count && (
                            <span className={`inline-flex items-center gap-0.5 text-xs font-medium ${
                              isSelected ? 'text-primary-foreground' : 'text-muted-foreground'
                            }`}>
                              <span aria-hidden="true" className="app-icon text-xs" data-icon="user" />
                              {cls.students_count}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Ordenar — Chips de Ordenação */}
              <div className="space-y-2 w-full min-w-0 pt-3 border-t border-border">
                <div className="flex items-center gap-1.5">
                  <span aria-hidden="true" className="app-icon text-[14px] text-muted-foreground" data-icon="sort-descending" />
                  <span className="font-label-sm text-label-sm text-muted-foreground uppercase tracking-wider">
                    Ordenar
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5 w-full">
                  {SORT_OPTIONS.map(opt => {
                    const isSelected = sort === opt.key;
                    return (
                      <button
                        key={opt.key}
                        aria-pressed={isSelected}
                        onClick={() => setSort(opt.key)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs sm:text-xs font-semibold transition-all duration-200 border cursor-pointer ${
                          isSelected
                            ? 'bg-primary text-primary-foreground border-primary shadow-xs'
                            : 'bg-transparent text-foreground border border-border hover:bg-muted'
                        }`}
                      >
                        <span aria-hidden="true" className={`app-icon text-[14px] ${isSelected ? 'text-primary-foreground' : 'text-muted-foreground'}`} data-icon={opt.icon} />
                        <span>{opt.chipLabel}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Período — Chips de Filtro por Data */}
              <div className="space-y-2 w-full min-w-0 pt-3 border-t border-border">
                <div className="flex items-center gap-1.5">
                  <span aria-hidden="true" className="app-icon text-[14px] text-muted-foreground" data-icon="calendar" />
                  <span className="font-label-sm text-label-sm text-muted-foreground uppercase tracking-wider">
                    Período
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5 w-full">
                  {[
                    { key: 'todos', label: 'Todos', icon: 'apps' },
                    { key: 'hoje', label: 'Hoje', icon: 'today' },
                    { key: '7d', label: 'Últimos 7 dias', icon: 'date_range' },
                    { key: '30d', label: 'Últimos 30 dias', icon: 'date_range' },
                    { key: 'mes', label: 'Este mês', icon: 'calendar_month' },
                  ].map(opt => {
                    const isSelected = period === opt.key;
                    return (
                      <button
                        key={opt.key}
                        aria-pressed={isSelected}
                        onClick={() => setPeriod(opt.key)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs sm:text-xs font-semibold transition-all duration-200 border cursor-pointer ${
                          isSelected
                            ? 'bg-primary text-primary-foreground border-primary shadow-xs'
                            : 'bg-transparent text-foreground border border-border hover:bg-muted'
                        }`}
                      >
                        <span aria-hidden="true" className={`app-icon text-[14px] ${isSelected ? 'text-primary-foreground' : 'text-muted-foreground'}`} data-icon={opt.icon} />
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Feedback de Resultados */}
              {isFiltering && (
                <div className="flex items-center justify-between pt-2 border-t border-border" role="status" aria-live="polite" aria-atomic="true">
                  <span className="font-body-sm text-body-sm text-muted-foreground">
                    Exibindo <strong className="text-foreground">{filteredSavedPlans.length}</strong> de <strong className="text-foreground">{savedPlans.length}</strong> plano{savedPlans.length > 1 ? 's' : ''}
                  </span>
                </div>
              )}
            </div>
          )}

          {listContent}
        </>
      )}

    </div>
  );
}

window.SavedPlans = function SavedPlans(props) {
  const flagOn = typeof window !== 'undefined' && window.NEW_FILTERS_ENABLED === true;

  // Função para recarregar planos da API (após exclusão, etc.)
  const refreshPlans = async () => {
    try {
      const response = await fetch("/api/plans", {
        credentials: "include",
      });
      if (!response.ok) throw new Error("Erro ao carregar planos");
      const data = await response.json();
      if (typeof setSavedPlans === "function") {
        setSavedPlans(data.plans || []);
      }
    } catch (error) {
      showNotification(error.message || "Erro ao recarregar planos", { status: "error" });
    }
  };

  // Flag OFF (ou bundle sem FilterProvider — Bug 5) renderiza o caminho
  // legado com props antigas: nenhuma dependência do context.
  if (!flagOn || typeof window.FilterProvider !== 'function') {
    return <SavedPlansInner {...props} NEW_FILTERS_ENABLED={false} refreshPlans={refreshPlans} />;
  }

  return (
    <window.FilterProvider
      initialState={{
        search: props.savedPlansSearch || '',
        disciplines: props.savedPlansFilterDisc && props.savedPlansFilterDisc !== 'todas' ? [props.savedPlansFilterDisc] : [],
        classes: props.savedPlansFilterClass && props.savedPlansFilterClass !== 'todas' ? [props.savedPlansFilterClass] : [],
        sort: props.savedPlansSort || 'recentes',
        period: props.savedPlansDateFilter || 'todos',
      }}
      classesList={props.classesList || []}
    >
      <SavedPlansInner {...props} NEW_FILTERS_ENABLED={true} refreshPlans={refreshPlans} />
    </window.FilterProvider>
  );
};
})();
