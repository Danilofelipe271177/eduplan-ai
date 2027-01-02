// Temas de atualidades — página aprovada na prévia (Danilo,
// 2027-01-02). Lê os boletins versionados via
// window.TemasAtualidades; professor só vê boletim aprovado
// (revisão prévia). "Usar no plano de aula" entrega tema +
// habilidade ligada para o App, que põe na cesta existente e
// leva o contexto (com fonte citada) ao gerador — sem chamada
// extra de IA e sem tocar na quota.
window.TemasAtualidadesView = function TemasAtualidadesView({
  basket,
  onUsarNoPlano,
}) {
  const api = window.TemasAtualidades;
  const [boletins, setBoletins] = React.useState(null);
  const [busca, setBusca] = React.useState('');
  const [componente, setComponente] = React.useState('todos');
  const [ano, setAno] = React.useState('todos');
  const [boletimData, setBoletimData] = React.useState('todos');

  React.useEffect(() => {
    let vivo = true;
    if (!api) { setBoletins([]); return undefined; }
    api.carregar().then((lista) => { if (vivo) setBoletins(lista || []); });
    return () => { vivo = false; };
  }, []);

  const opcoes = React.useMemo(
    () => (api && boletins ? api.opcoesFiltro(boletins)
      : { componentes: [], anos: [], boletins: [] }),
    [boletins]
  );
  const itens = React.useMemo(
    () => (api && boletins
      ? api.filtrarTemas(boletins, { busca, componente, ano, boletim: boletimData })
      : []),
    [boletins, busca, componente, ano, boletimData]
  );
  const cesta = new Set(basket || []);

  return (
    <div className="temas-view max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-5 md:py-6 w-full">
      <window.PageHero
        badgeIcon="newspaper"
        badge="Atualidades"
        title="Temas de atualidades"
        titleId="temas-atualidades-title"
        subtitle="Temas recentes de fontes oficiais, ligados a uma habilidade do catálogo. Só boletins aprovados na revisão aparecem aqui."
      />

      <div className="temas-toolbar">
      <div className="temas-filtros" role="search">
        <div className="temas-campo temas-campo--busca">
          <label htmlFor="temas-busca">Buscar tema</label>
          <input
            id="temas-busca"
            type="search"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Ex.: clima, ONU, inflação, EF09HI15"
          />
        </div>
        <div className="temas-campo">
          <label htmlFor="temas-componente">Componente</label>
          <select id="temas-componente" value={componente}
            onChange={(e) => setComponente(e.target.value)}>
            <option value="todos">Todos</option>
            {opcoes.componentes.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
        <div className="temas-campo">
          <label htmlFor="temas-ano">Ano</label>
          <select id="temas-ano" value={ano}
            onChange={(e) => setAno(e.target.value)}>
            <option value="todos">Todos</option>
            {opcoes.anos.map((a) => (
              <option key={a} value={String(a)}>{a}º ano</option>
            ))}
          </select>
        </div>
        <div className="temas-campo temas-campo--boletim">
          <label htmlFor="temas-boletim">Boletim</label>
          <select id="temas-boletim" value={boletimData}
            onChange={(e) => setBoletimData(e.target.value)}>
            <option value="todos">Todos</option>
            {opcoes.boletins.map((d) => (
              <option key={d} value={d}>
                {api ? api.formatarData(d) : d}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="temas-toolbar-rodape">
        <p className="temas-contagem" aria-live="polite">
          {boletins === null
            ? 'Carregando boletins aprovados…'
            : itens.length === 1
              ? '1 tema de boletim aprovado'
              : `${itens.length} temas de boletim aprovado`}
        </p>
        {(busca || componente !== 'todos' || ano !== 'todos'
          || boletimData !== 'todos') && (
          <button
            type="button"
            className="temas-limpar"
            onClick={() => {
              setBusca(''); setComponente('todos');
              setAno('todos'); setBoletimData('todos');
            }}
          >
            Limpar filtros
          </button>
        )}
      </div>
      </div>

      {boletins !== null && itens.length === 0 && (
        <div className="temas-vazio">
          <p><strong>Nenhum tema aprovado para esses filtros.</strong></p>
          <p>
            Boletins aguardando revisão não aparecem para o professor.
            Limpe a busca ou escolha outro componente, ano ou boletim.
          </p>
        </div>
      )}

      <div className="temas-grid">
        {itens.map(({ boletim, tema }) => {
          const lig = tema.ligacao_curricular || {};
          const fonte = tema.fonte || {};
          const vencido = api ? api.expirado(boletim) : false;
          const sensivel = tema.sensibilidade === 'revisao-obrigatoria';
          const naCesta = (lig.habilidades || []).every((c) => cesta.has(c));
          return (
            <article key={tema.id} className="temas-card">
              <div className="temas-card-topo">
                <span className="temas-chip">
                  {lig.componente}
                  {(lig.anos || []).length > 0
                    ? ` · ${lig.anos.map((a) => `${a}º ano`).join(', ')}` : ''}
                </span>
                <span className={`temas-status${vencido ? ' is-expirado' : ''}`}>
                  <span aria-hidden="true" className="temas-status-dot" />
                  {api ? api.statusRotulo(boletim.status) : boletim.status}
                  {' · '}
                  {vencido
                    ? `expirado em ${api.formatarData(boletim.expira_em)}`
                    : `válido até ${api.formatarData(boletim.expira_em)}`}
                </span>
              </div>

              <h3 className="temas-titulo">{tema.titulo}</h3>
              <p className="temas-resumo">{tema.resumo}</p>

              {sensivel && (
                <p className="temas-selo-sensivel">
                  <span aria-hidden="true" className="app-icon" data-icon="warning" />
                  Tema sensível — revisão obrigatória antes de usar em sala.
                </p>
              )}

              <p className="temas-fonte">
                Fonte:{' '}
                <a href={fonte.url} target="_blank" rel="noopener noreferrer">
                  {fonte.nome}
                </a>
                {fonte.publicado_em
                  ? ` · publicado em ${api.formatarData(fonte.publicado_em)}` : ''}
                {` · boletim de ${api.formatarData(boletim.data)}`}
              </p>

              <div className="temas-ligacao">
                <p className="temas-ligacao-rotulo">Habilidade ligada</p>
                <p className="temas-ligacao-codigos">
                  {(lig.habilidades || []).map((codigo) => (
                    <span
                      key={codigo}
                      className={`temas-codigo${cesta.has(codigo) ? ' is-na-cesta' : ''}`}
                    >
                      {codigo}{cesta.has(codigo) ? ' · na cesta' : ''}
                    </span>
                  ))}
                </p>
                <p className="temas-justificativa">{lig.justificativa}</p>
              </div>

              <button
                type="button"
                className={`temas-usar${naCesta && !vencido ? ' is-na-cesta' : ''}`}
                disabled={vencido}
                onClick={() => onUsarNoPlano && onUsarNoPlano(tema, boletim)}
                aria-label={`Usar no plano de aula: ${tema.titulo}`}
              >
                <span aria-hidden="true" className="app-icon" data-icon="magic-wand" />
                {vencido
                  ? 'Boletim expirado'
                  : naCesta
                    ? 'Usar no plano de aula (habilidade já na cesta)'
                    : 'Usar no plano de aula'}
              </button>
            </article>
          );
        })}
      </div>
    </div>
  );
};
