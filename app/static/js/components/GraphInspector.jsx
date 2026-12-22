window.GraphInspector = function GraphInspector({ activeNode, classData, onCreateNote }) {
  const [tab, setTab] = React.useState('bncc');
  const tabRefs = React.useRef({});
  if (!activeNode) {
    return (
      <div className="nb-graph-inspector" role="complementary" aria-label="Inspector do grafo">
        <div className="nb-graph-inspector__empty">
          <span aria-hidden="true" className="app-icon" data-icon="brain" />
          <h3>Explore a rede da turma</h3>
          <p>Selecione um nó no grafo para ver detalhes e conexões.</p>
        </div>
      </div>
    );
  }

  const Tabs = [
    { id: 'bncc', label: 'BNCC' },
    { id: 'dua', label: 'DUA' },
    { id: 'notas', label: 'Notas' },
  ];
  const onTabKeyDown = (e) => {
    const handled = ['ArrowLeft', 'ArrowRight', 'Home', 'End'];
    if (!handled.includes(e.key)) return;
    e.preventDefault();
    const current = Tabs.findIndex((t) => t.id === tab);
    let next = Math.max(0, current);
    if (e.key === 'ArrowRight') next = (current + 1) % Tabs.length;
    else if (e.key === 'ArrowLeft') next = (current - 1 + Tabs.length) % Tabs.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = Tabs.length - 1;
    const target = Tabs[next];
    setTab(target.id);
    const element = tabRefs.current[target.id];
    if (element && typeof element.focus === 'function') element.focus();
  };

  return (
    <div className="nb-graph-inspector" role="complementary" aria-labelledby="inspector-title">
      <div className="p-4">
        <h3 id="inspector-title" className="font-bold text-white mb-2">{activeNode.title || 'Nó'}</h3>
        <p className="text-xs text-slate-300 mb-3">{activeNode.desc || ''}</p>

        <div className="flex gap-1 mb-3" role="tablist" aria-label="Detalhes do nó" onKeyDown={onTabKeyDown}>
          {Tabs.map(t => (
            <button
              key={t.id}
              role="tab"
              id={`inspector-tab-${t.id}`}
              aria-controls={`inspector-panel-${t.id}`}
              aria-selected={tab === t.id}
              tabIndex={tab === t.id ? 0 : -1}
              ref={(el) => { tabRefs.current[t.id] = el; }}
              onClick={() => setTab(t.id)}
              className={`px-3 py-1 text-xs font-bold rounded-full border ${tab === t.id ? 'bg-primary text-primary-foreground border-primary' : 'bg-transparent text-slate-300 border-white/10 hover:bg-white/5'}`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <>{Tabs.map(t => (
          <div
            key={t.id}
            role="tabpanel"
            id={`inspector-panel-${t.id}`}
            aria-labelledby={`inspector-tab-${t.id}`}
            hidden={tab !== t.id}
            tabIndex={tab === t.id ? 0 : -1}
          >
          {tab === 'bncc' && (
            <div className="text-xs text-slate-300 space-y-2">
              <p className="font-semibold text-slate-200">Habilidades BNCC</p>
              <div className="grid gap-1">
                <div className="flex items-center gap-2">
                  <span className="text-slate-400">Código</span>
                  <span className="font-mono text-slate-100">{activeNode.badge || activeNode.code || '—'}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-slate-400">Tipo</span>
                  <span className="capitalize">{activeNode.type || activeNode.subtitle || 'Nó'}</span>
                </div>
              </div>
              {classData?.taught_skills && classData.taught_skills.length > 0 && (
                <div>
                  <p className="font-semibold text-slate-200 mt-2 mb-1">Habilidades trabalhadas</p>
                  <ul className="list-disc pl-4 space-y-0.5">
                    {classData.taught_skills.slice(0,6).map(s => <li key={s} className="font-mono">{s}</li>)}
                  </ul>
                </div>
              )}
            </div>
          )}
          {tab === 'dua' && (
            <div className="text-xs text-slate-300 space-y-2">
              <p className="font-semibold text-slate-200">Acessibilidade DUA</p>
              <p className="text-slate-300">Turma: <span className="text-slate-100">{classData?.name || '—'}</span></p>
              {classData?.pedagogical_style && (
                <p>Estilo pedagógico: <span className="text-slate-100">{classData.pedagogical_style}</span></p>
              )}
              {classData?.aee_notes && (
                <div className="mt-2 p-2 rounded bg-slate-800/60 border border-white/10">
                  <p className="font-semibold text-slate-200 mb-1">Notas AEE</p>
                  <p className="whitespace-pre-wrap">{classData.aee_notes}</p>
                </div>
              )}
              <div className="mt-2">
                <p className="font-semibold text-slate-200 mb-1">Recomendações</p>
                <ul className="list-disc pl-4 space-y-0.5">
                  <li>Representação múltipla para o nó <span className="font-mono">{activeNode.title}</span></li>
                  <li>Engajamento ativo com materiais manipulativos</li>
                  <li>Ação e expressão com adaptações de comunicação</li>
                </ul>
              </div>
            </div>
          )}
          {tab === 'notas' && (
            <div className="text-xs text-slate-300 space-y-2">
              <p className="font-semibold text-slate-200">Notas de Campo</p>
              <p className="text-slate-400">Notas vinculadas ao nó e à turma.</p>
              <button onClick={onCreateNote} className="mt-1 px-2 py-1 text-xs bg-primary text-primary-foreground rounded hover:brightness-110">Nova nota</button>
              <div className="mt-2 text-slate-400 italic">Nenhuma nota vinculada ainda.</div>
            </div>
          )}
          </div>
        ))}</>
      </div>
    </div>
  );
};
