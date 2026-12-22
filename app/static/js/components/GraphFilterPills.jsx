// ============================================================
// GRAPH FILTER PILLS — Segmented control para filtros do grafo
// role="tablist" + role="tab" + painel "graph-canvas-panel"
// Script CLÁSSICO (text/babel): expõe window.GraphFilterPills
//
// Contrato ARIA (APG "tabs that filter a list" + WCAG 2.2 AA):
//  - tablist com role="tab" e NAVEGAÇÃO POR SETAS (ArrowLeft/ArrowRight,
//    Home/End) + tabindex "roving" (só a aba ativa é tabindex=0);
//  - o painel controlado é o <div id="graph-canvas-panel" role="tabpanel">
//    dentro de SecondBrain.jsx (o SVG isolado NÃO é um tabpanel);
//  - WCAG 2.5.3 (Label in Name): o nome acessível de cada aba CONTAÉM o
//    rótulo visível ("Métodos" ⊂ "Métodos — filtrar por metodologia"),
//    senão a voz do leitor de tela não bate com o texto na tela;
//  - a contagem de nós fica FORA do nome (aria-describedby), senão o leitor
//    anuncia "BNCC 3" e o nome não bate mais com a busca por voz.
// ============================================================
window.GraphFilterPills = function GraphFilterPills({
  activeFilter,
  onFilterChange,
  counts,
  className = ''
}) {
  // counts = { all: N, bncc: N, dua: N, methodology: N, notes: N }
  // `ariaLabel` é o NOME ACESSÍVEL do botão: sem ele o leitor de tela
  // anunciaria o texto visível "BNCC (3)" — incluindo a contagem — e o
  // contrato mobile (`button[role="tab"][aria-label*="BNCC"]`) não
  // encontraria o filtro.
  const filters = [
    { id: 'all', label: 'Todos', ariaLabel: 'Todos — filtrar por todos os nós', color: null },
    { id: 'bncc', label: 'BNCC', ariaLabel: 'BNCC — filtrar por BNCC', color: '#1c9cf0' },
    { id: 'dua', label: 'DUA', ariaLabel: 'DUA — filtrar por DUA', color: '#00b87a' },
    { id: 'methodology', label: 'Métodos', ariaLabel: 'Métodos — filtrar por metodologia', color: '#f7b928' },
    { id: 'notes', label: 'Notas', ariaLabel: 'Notas — filtrar por notas', color: '#e0245e' }
  ];

  // Prefixo dos ids das abas. O MESMO prefixo monta o id do tabpanel no
  // SecondBrain.jsx (`graph-filter-tab-<id>`), então o `aria-labelledby` do
  // painel aponta sempre para a aba ativa.
  const tabId = (id) => 'graph-filter-tab-' + id;

  const tabRefs = React.useRef({});
  const activeIdx = filters.findIndex((f) => f.id === activeFilter);
  // Se o filtro ativo não existir na lista (estado inválido), a primeira aba
  // continua alcançável pelo teclado — sem isso o tablist inteiro ficaria
  // inalcançável (todos com tabindex="-1").
  const rovingId = activeIdx >= 0 ? filters[activeIdx].id : filters[0].id;

  const onKeyDown = (e) => {
    const handled = ['ArrowLeft', 'ArrowRight', 'Home', 'End'];
    if (handled.indexOf(e.key) === -1) return;
    e.preventDefault();
    const current = activeIdx >= 0 ? activeIdx : 0;
    let next = current;
    if (e.key === 'ArrowRight') next = (current + 1) % filters.length;
    else if (e.key === 'ArrowLeft') next = (current - 1 + filters.length) % filters.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = filters.length - 1;
    const target = filters[next];
    if (!target) return;
    if (onFilterChange) onFilterChange(target.id);
    const el = tabRefs.current[target.id];
    if (el && typeof el.focus === 'function') el.focus();
  };

  return (
    <div
      role="tablist"
      aria-label="Filtrar nós do grafo"
      aria-controls="graph-canvas-panel"
      onKeyDown={onKeyDown}
      className={'nb-graph-filter-pills flex items-center gap-2 flex-wrap ' + className}
    >
      {filters.map((f) => {
        const count = counts && counts[f.id] != null ? counts[f.id] : 0;
        const isActive = activeFilter === f.id;
        const countId = 'graph-filter-count-' + f.id;
        return (
          <button
            key={f.id}
            id={tabId(f.id)}
            type="button"
            role="tab"
            ref={(el) => { tabRefs.current[f.id] = el; }}
            aria-label={f.ariaLabel}
            aria-selected={isActive}
            aria-controls="graph-canvas-panel"
            aria-describedby={countId}
            tabIndex={f.id === rovingId ? 0 : -1}
            onClick={() => onFilterChange && onFilterChange(f.id)}
            className={'nb-graph-filter-pill min-h-[44px] px-4 py-2 rounded-full text-xs font-bold transition flex items-center gap-1.5 cursor-pointer '
              + (isActive
                ? 'is-active bg-primary text-primary-foreground shadow-md'
                : 'bg-transparent text-slate-300 border border-white/15 hover:bg-white/5 hover:text-white')}
          >
            {f.color && (
              <span
                aria-hidden="true"
                className={'w-2 h-2 rounded-full ' + (isActive ? '' : 'opacity-60')}
                style={{ backgroundColor: f.color }}
              />
            )}
            <span>{f.label}</span>
            <span
              aria-hidden="true"
              className={'nb-graph-filter-count ' + (isActive ? 'text-primary-foreground' : 'text-slate-400')}
            >
              ({count})
            </span>
            {/* Contagem announced como DESCRIÇÃO (fora do nome acessível):
                o leitor de tela diz "BNCC — filtrar por BNCC, 12 nós". */}
            <span id={countId} className="nb-visually-hidden">
              {count} nós filtrados
            </span>
          </button>
        );
      })}
    </div>
  );
};

if (typeof window !== 'undefined') {
  window.GraphFilterPills = GraphFilterPills;
}
