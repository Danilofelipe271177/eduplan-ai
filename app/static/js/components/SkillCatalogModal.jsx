window.SkillCatalogModal = function SkillCatalogModal({
  open,
  onClose,
  skills,
  basket,
  toggleBasket,
  serieInicial,
  disciplinaInicial,
  showNotification
}) {
  // Retorna null quando modal fechado
  if (!open) return null;

  // Estado local do modal
  const [serieSelecionada, setSerieSelecionada] = React.useState(serieInicial || '');
  const [componenteSelecionado, setComponenteSelecionado] = React.useState(disciplinaInicial || '');
  const [busca, setBusca] = React.useState('');
  const [listaLimite, setListaLimite] = React.useState(100);
  const [abertoPorBusca, setAbertoPorBusca] = React.useState(false);
  const [origem, setOrigem] = React.useState(''); // BNCC | Computação | Diretrizes RN | Mapa de Foco | ''

  // ---- Cabeçalho do modal ----
  React.useEffect(() => {
    // Quando serie muda, reseta componente e paginação
    setComponenteSelecionado('');
    setListaLimite(100);
    setOrigem(''); // reset de origem quando série muda
  }, [serieSelecionada]);

  // ---- Helper: detecta se skill é de Computação ----
  const isComputacao = (s) => {
    const tag = s.tag || '';
    const comp = window.normComp(s.componente || '');
    // tag explícita
    if (tag === 'BNCC Computação') return true;
    // prefixo CO no código (EF01CO01 etc.)
    const codigo = s.codigo || '';
    if (codigo.indexOf('CO') !== -1) return true;
    // componente normalizado
    if (comp === 'computacao') return true;
    return false;
  };

  // ---- Helper: detecta se skill é Diretrizes RN ----
  const isRn = (s) => {
    const drn = s.diretriz_rn || false;
    const tag = s.tag || '';
    const codigo = s.codigo || '';
    // flag real (padrão)
    if (drn === true) return true;
    // códigos RN
    if (codigo.startsWith('RN') || codigo.startsWith('RN-COMP') || codigo.startsWith('RNLG')) return true;
    // tags de RN
    if (tag === 'RN Ensino Fundamental' || tag === 'RN Ensino Médio' || tag === 'RN Educação Infantil') return true;
    // origem
    if (s.origem && s.origem.includes('RN')) return true;
    return false;
  };

  // ---- Helper: detecta se skill é Mapa de Foco ----
  const isFoco = (s) => {
    return !!(s.em_foco || false);
  };

  // ---- Helper: classifica origem da skill ----
  const matchOrigem = (s, filtro) => {
    if (!filtro) return true; // 'Todas' = sem filtro
    if (filtro === 'bncc') {
      // BNCC = não RN e não computação
      return !isRn(s) && !isComputacao(s);
    }
    if (filtro === 'computacao') {
      return isComputacao(s);
    }
    if (filtro === 'rn') {
      return isRn(s);
    }
    if (filtro === 'foco') {
      return isFoco(s);
    }
    return true;
  };

  // ---- Derivar opções de etapa/ano a partir do catálogo ----
  // Reutiliza as mesmas strings do seletor do gerador
  const etapasOpcoes = React.useMemo(() => {
    return [
      { valor: '', label: 'Todas as etapas' },
      { valor: 'Bebês (0 a 1 ano e 6 meses)', label: 'Bebês (0 a 1 ano e 6 meses)' },
      { valor: 'Crianças bem pequenas (1 a 3 anos)', label: 'Crianças bem pequenas (1 a 3 anos)' },
      { valor: 'Crianças pequenas (4 a 5 anos)', label: 'Crianças pequenas (4 a 5 anos)' },
      { valor: '1º Ano - Ensino Fundamental', label: '1º Ano - Ensino Fundamental' },
      { valor: '2º Ano - Ensino Fundamental', label: '2º Ano - Ensino Fundamental' },
      { valor: '3º Ano - Ensino Fundamental', label: '3º Ano - Ensino Fundamental' },
      { valor: '4º Ano - Ensino Fundamental', label: '4º Ano - Ensino Fundamental' },
      { valor: '5º Ano - Ensino Fundamental', label: '5º Ano - Ensino Fundamental' },
      { valor: '6º Ano - Ensino Fundamental', label: '6º Ano - Ensino Fundamental' },
      { valor: '7º Ano - Ensino Fundamental', label: '7º Ano - Ensino Fundamental' },
      { valor: '8º Ano - Ensino Fundamental', label: '8º Ano - Ensino Fundamental' },
      { valor: '9º Ano - Ensino Fundamental', label: '9º Ano - Ensino Fundamental' },
      { valor: '1ª Série - Ensino Médio', label: '1ª Série - Ensino Médio' },
      { valor: '2ª Série - Ensino Médio', label: '2ª Série - Ensino Médio' },
      { valor: '3ª Série - Ensino Médio', label: '3ª Série - Ensino Médio' },
    ];
  }, []);

  // ---- Opções de componente derivadas da etapa selecionada ----
  const opcoesComponente = React.useMemo(() => {
    if (!serieSelecionada || serieSelecionada === '') {
      // Se "Todas as etapas", deriva todos os componentes distintos do catálogo
      const base = window.normComp(skills[0] && skills[0].componente);
      if (!base) return [''];
      const chaves = [base];
      const alias = window.SUBJECT_ALIASES[base];
      if (alias) chaves.push(alias);
      // adiciona também area e campo_experiência únicos
      const areas = new Set();
      const camposExp = new Set();
      skills.forEach(s => {
        const normA = window.normComp(s.area);
        if (normA) areas.add(normA);
        const normC = window.normComp(s.campo_experiencia);
        if (normC) camposExp.add(normC);
      });
      // ordena com localeCompare pt-BR
      const lista = Array.from(new Set([...chaves, ...Array.from(areas), ...Array.from(camposExp)]))
        .sort((a, b) => a.localeCompare(b, 'pt-BR'));
      return lista;
    }
    // Se etapa específica, usa skillSelection.listarOpcoes
    return window.skillSelection.listarOpcoes(skills, serieSelecionada);
  }, [serieSelecionada, skills]);

  // ---- Filtro por busca (código ou descrição) ----
  const habilidadesFiltradas = React.useMemo(() => {
    const termo = busca ? window.normKey(busca) : '';
    // 1° filtro: etapa/ano
    let base = skills || [];
    if (serieSelecionada && serieSelecionada !== '') {
      base = base.filter(s => window.skillSelection.matchAno(s, serieSelecionada));
    }
    // 2° filtro: componente
    if (componenteSelecionado && componenteSelecionado !== '') {
      base = base.filter(s => window.skillSelection.matchComponente(s, componenteSelecionado));
    }
    // 3° filtro: origem do catálogo (BNCC/Computação/RN/Mapa de Foco)
    if (origem && origem !== '') {
      base = base.filter(s => matchOrigem(s, origem));
    }
    // 4° filtro: busca por código OU descrição normalizada
    if (termo) {
      base = base.filter(s => {
        const codigoNorm = window.normKey(s.codigo || '');
        const habilidadeNorm = window.normKey(s.habilidade || '');
        return codigoNorm.indexOf(termo) !== -1 || habilidadeNorm.indexOf(termo) !== -1;
      });
    }
    // ordena por código
    return base.sort((a, b) => {
      const ac = String(a.codigo || '').localeCompare(String(b.codigo || ''), 'pt-BR');
      const ah = String(a.habilidade || '').localeCompare(String(b.habilidade || ''), 'pt-BR');
      return ac !== 0 ? ac : ah;
    });
  }, [busca, serieSelecionada, componenteSelecionado, origem, skills]);

  // ---- Paginação ----
  const paginaAtual = React.useMemo(() => {
    return habilidadesFiltradas.slice(0, listaLimite);
  }, [habilidadesFiltradas, listaLimite]);

  // ---- Handler: adicionar habilidade à cesta ----
  const handleAdicionar = (codigo) => {
    toggleBasket(codigo);
    // Notificação opcional — se showNotification existir, avisa
    if (showNotification) {
      showNotification(`${codigo} adicionada à cesta! ✨`);
    }
  };

  // ---- Contador de itens além da página atual ----
  const resto = habilidadesFiltradas.length - listaLimite;

  // ---- Ícones das origens (nomes legados Material, traduzidos via IconNameMap) ----
  const iconesOrigem = {
    bncc: 'menu_book',
    computacao: 'memory',
    rn: 'label',
    foco: 'target',
    todas: 'grid_on',
  };

  // ---- Classe da pílula (ativa/inativa) ----
  const classePilula = (ehAtiva) => {
    return `px-2.5 py-1.5 rounded-full text-xs font-bold transition flex items-center justify-center gap-1 border ${ehAtiva ? 'bg-primary text-primary-foreground border-primary shadow-xs' : 'border border-border hover:bg-muted text-foreground'}`;
  };

  return (
    <div>
      {!skills || !skills.length ? (
        <div className="p-4 text-center text-xs text-muted-foreground">
          Catálogo de habilidades indisponível. Verifique a conexão e recarregue a página.
        </div>
      ) : (
        <window.ModalBase size="2xl" onClose={onClose} labelledBy="skill-catalog-label" describedBy="skill-catalog-desc">
          {/* Topo: título + fechar (X) */}
          <window.PlanPageHeader
            variant="modal"
            icon="network"
            title="Catálogo completo de habilidades"
            subtitle="Lista todas as etapas, componentes e RN. Use os filtros abaixo."
            actions={
              <button
                type="button"
                onClick={onClose}
                className="text-muted-foreground hover:text-foreground p-2 rounded-full hover:bg-muted transition cursor-pointer shrink-0 plan-hit"
                aria-label="Fechar catálogo"
              >
                <span aria-hidden="true" className="app-icon" data-icon="x" />
              </button>
            }
          />

          {/* ---- Origem do catálogo (pílulas do kit: chips role="tab") ---- */}
          <div className="p-4 mb-3 flex flex-wrap gap-1.5" role="tablist" aria-label="Origem do catálogo">
            <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-1 block">
              Origem do catálogo
            </label>
            {/* Pílula "Todas" (padrão) */}
            <button
              type="button"
              role="tab"
              aria-selected={origem === ''}
              onClick={() => setOrigem('')}
              className={classePilula(origem === '')}
              title="Mostrar todas as habilidades"
            >
              <span className="app-icon text-[13px]" data-icon="grid-nine" />
              <span className="sr-only">Todas</span>
              <span className="text-[10px]">Todas</span>
            </button>

            {/* Pílula BNCC */}
            <button
              type="button"
              role="tab"
              aria-selected={origem === 'bncc'}
              onClick={() => setOrigem('bncc')}
              className={classePilula(origem === 'bncc')}
              title="Filtrar apenas BNCC"
            >
              <span className="app-icon text-[13px]" data-icon="book-open" />
              <span className="sr-only">BNCC</span>
              <span className="text-[10px]">BNCC</span>
            </button>

            {/* Pílula Computação */}
            <button
              type="button"
              role="tab"
              aria-selected={origem === 'computacao'}
              onClick={() => setOrigem('computacao')}
              className={classePilula(origem === 'computacao')}
              title="Filtrar apenas Computação"
            >
              <span className="app-icon text-[13px]" data-icon="cpu" />
              <span className="sr-only">Computação</span>
              <span className="text-[10px]">Comp.</span>
            </button>

            {/* Pílula Diretrizes RN */}
            <button
              type="button"
              role="tab"
              aria-selected={origem === 'rn'}
              onClick={() => setOrigem('rn')}
              className={classePilula(origem === 'rn')}
              title="Filtrar apenas Diretrizes RN"
            >
              <span className="app-icon text-[13px]" data-icon="tag" />
              <span className="sr-only">Diretrizes RN</span>
              <span className="text-[10px]">RN</span>
            </button>

            {/* Pílula Mapa de Foco */}
            <button
              type="button"
              role="tab"
              aria-selected={origem === 'foco'}
              onClick={() => setOrigem('foco')}
              className={classePilula(origem === 'foco')}
              title="Filtrar apenas Mapa de Foco"
            >
              <span className="app-icon text-[13px]" data-icon="target" />
              <span className="sr-only">Mapa de Foco</span>
              <span className="text-[10px]">Foco</span>
            </button>
          </div>

          {/* Filtros */}
          <div className="p-4 space-y-3">
            {/* Etapa/Ano select */}
            <div>
              <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-1 block">
                Etapa / Ano Escolar
              </label>
              <select
                value={serieSelecionada || ''}
                onChange={e => {
                  const val = e.target.value;
                  setSerieSelecionada(val);
                  setAbertoPorBusca(false);
                  setOrigem(''); // reset de origem quando troca etapa
                }}
                className="w-full bg-input border border-border rounded-xl px-3.5 py-2 text-sm text-foreground focus:ring-2 focus:ring-ring outline-none cursor-pointer transition"
                aria-label="Etapa / Ano Escolar"
              >
                {etapasOpcoes.map((opt) => (
                  <option key={opt.valor} value={opt.valor}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <p className="text-[11px] text-muted-foreground mt-1.5">
                Selecione a etapa/ano para filtrar o catálogo.
              </p>
            </div>

            {/* Componente select */}
            <div>
              <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-1 block">
                Componente Curricular
              </label>
              <select
                value={componenteSelecionado || ''}
                onChange={e => {
                  const val = e.target.value;
                  setComponenteSelecionado(val);
                  setListaLimite(100); // reset paginação
                  setAbertoPorBusca(false);
                }}
                className="w-full bg-input border border-border rounded-xl px-3.5 py-2 text-sm text-foreground focus:ring-2 focus:ring-ring outline-none cursor-pointer transition"
                aria-label="Componente Curricular"
                disabled={opcoesComponente.length <= 1 && opcoesComponente[0] === ''}
              >
                {opcoesComponente.map((comp) => (
                  <option key={comp} value={comp}>
                    {comp || 'Todos os componentes'}
                  </option>
                ))}
              </select>
              <p className="text-[11px] text-muted-foreground mt-1.5">
                Derivado da etapa selecionada. "Todos os componentes" lista todos os componentes do catálogo.
              </p>
            </div>

            {/* Busca por texto */}
            <div>
              <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-1 block">
                Buscar por código ou descrição
              </label>
              <input
                type="text"
                value={busca}
                onChange={e => setBusca(e.target.value)}
                placeholder="Buscar por código ou texto…"
                className="w-full bg-input border border-border rounded-xl px-3.5 py-2.5 text-sm text-foreground focus:ring-2 focus:ring-ring outline-none transition-all"
                aria-label="Buscar habilidade"
              />
              {habilidadesFiltradas.length === 0 && (
                <p className="text-[11px] text-muted-foreground mt-1.5">
                  Nenhuma habilidade encontrada com os filtros atuais.
                </p>
              )}
            </div>
          </div>

          {/* Lista de habilidades */}
          <div className="p-2 max-h-[50vh] overflow-y-auto">
            {habilidadesFiltradas.length === 0 ? (
              <div className="p-4 text-center text-xs text-muted-foreground">
                Nenhuma habilidade encontrada com os filtros atuais.
              </div>
            ) : (
              <>
                <ul role="listbox">
                  {paginaAtual.map((skill) => {
                    const codigo = skill.codigo || '';
                    const marcada = basket.indexOf(codigo) !== -1;
                    const isRn = skill.diretriz_rn === true || skill.tag === 'Diretrizes do RN' || codigo.endsWith('RN') || codigo.indexOf('RN-COMP') === 0;
                    const eixoInfo = window.EixoTheme.info(skill);

                    return (
                      <li
                        key={codigo}
                        role="option"
                        aria-selected={marcada}
                        className="flex items-start gap-3 px-3 py-2 rounded-xl transition-colors eixo-bar ${marcada ? 'bg-accent' : 'hover:bg-muted'}"
                        onClick={() => handleAdicionar(codigo)}
                      >
                        {/* Checkbox visual */}
                        <span
                          aria-hidden="true"
                          className={`mt-0.5 w-4 h-4 shrink-0 rounded border flex items-center justify-center text-[10px] font-bold ${marcada ? 'bg-primary border-primary text-primary-foreground' : 'border-border bg-input'}`}
                        >
                          {marcada ? '✓' : ''}
                        </span>

                        <span className="flex-1 min-w-0">
                          <span className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-mono text-[11px] font-bold text-primary">{codigo}</span>
                            {skill.em_foco && (
                              <span
                                className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-[#f7b928]/15 text-[#f7b928]">FOCO</span>
                            )}
                            {isRn && (
                              <span
                                className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-[#00b87a]/15 text-[#00b87a]">RN</span>
                            )}
                            {eixoInfo && (
                              <span
                                className={'eixo-chip eixo--' + eixoInfo.slug}
                                title={'Eixo: ' + eixoInfo.nome}
                              >
                                {eixoInfo.curto}
                              </span>
                            )}
                          </span>
                          <span
                            className="block text-xs text-foreground/90 mt-0.5"
                            style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}
                          >
                            {skill.habilidade}
                          </span>
                        </span>
                      </li>
                    );
                  })}
                </ul>

                {/* Paginação: "Mostrar mais" */}
                {habilidadesFiltradas.length > listaLimite && (
                  <button
                    type="button"
                    onClick={() => setListaLimite((prev) => prev + 100)}
                    className="w-full text-center text-[11px] font-bold text-primary py-2 rounded-xl hover:bg-muted transition-colors min-h-[44px]"
                    aria-label="Mostrar mais habilidades"
                  >
                    Mostrar mais ({resto} restantes)
                  </button>
                )}
              </>
            )}
          </div>

          {/* Rodapé: contador + Fechar — PlanActions do kit */}
          <window.PlanActions>
            <span className="text-xs text-muted-foreground">
              {basket.length} na cesta
            </span>
            <button
              type="button"
              onClick={onClose}
              className="plan-btn plan-btn--primary"
              aria-label="Fechar catálogo"
            >
              Fechar
            </button>
          </window.PlanActions>
        </window.ModalBase>
      )}
    </div>
  );
};