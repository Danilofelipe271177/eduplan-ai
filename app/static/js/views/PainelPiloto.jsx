// ============================================================
// PAINEL DO PILOTO (BI) — só administrador
// Lê os agregados do endpoint bi_agregado da ponte v3 com o
// token da sessão aberta. Só contagens e distribuições do
// grupo: nenhum nome, e-mail ou conteúdo de plano. Professor
// comum não vê o item na sidebar e, se forçar a tela, não
// recebe dado algum — a ponte recusa sem papel administrador.
// Visual aprovado por Danilo em 2026-12-24: seção própria
// "Administração" na sidebar e bloco de atrito em âmbar.
// ============================================================

window.PainelPiloto = function PainelPiloto({ authPapel }) {
  const ehAdmin = String(authPapel || '').toLowerCase() === 'administrador';
  const [dias, setDias] = React.useState(7);
  const [dados, setDados] = React.useState(null);
  const [carregando, setCarregando] = React.useState(false);
  const [erro, setErro] = React.useState('');
  const [tentativa, setTentativa] = React.useState(0);

  React.useEffect(() => {
    if (!ehAdmin) return undefined;
    let cancelado = false;
    setCarregando(true);
    setErro('');
    const conta = window.DocenteConta;
    if (!conta || typeof conta.biAgregado !== 'function') {
      setCarregando(false);
      setErro('Não consegui atualizar os números agora.');
      return undefined;
    }
    conta.biAgregado(dias)
      .then((resposta) => {
        if (cancelado) return;
        setDados(resposta);
        setCarregando(false);
      })
      .catch((e) => {
        if (cancelado) return;
        setCarregando(false);
        setErro(e && e.codigo === 'sessao_invalida'
          ? 'Sua sessão expirou. Entre novamente para ver o painel.'
          : 'Não consegui atualizar os números agora.');
      });
    return () => { cancelado = true; };
  }, [ehAdmin, dias, tentativa]);

  if (!ehAdmin) {
    return (
      <main className="flex-1 min-w-0 px-4 py-6 md:px-8" aria-label="Painel do piloto">
        <h1 className="text-[22px] font-extrabold text-foreground">Painel do piloto</h1>
        <p className="text-sm text-muted-foreground mt-2">
          Esta área é só para a administração do piloto.
        </p>
      </main>
    );
  }

  const fmtInt = (v) => Number(v || 0).toLocaleString('pt-BR');
  const fmtDec = (v) => Number(v || 0).toLocaleString('pt-BR', {
    minimumFractionDigits: 2, maximumFractionDigits: 2
  });
  const fmtPct = (v) => Math.round(Number(v || 0) * 100) + '%';
  const horaLeitura = dados && dados.periodo && dados.periodo.fim
    ? new Date(dados.periodo.fim).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
    : '';

  const coresDisciplina = ['#0866ff', '#0e9f6e', '#f59e0b', '#8b5cf6', '#ec4899', '#06b6d4'];
  const disciplinas = dados && dados.producao
    ? Object.entries(dados.producao.planos_por_disciplina_periodo || {})
      .sort((a, b) => b[1] - a[1])
    : [];
  const maiorDisciplina = disciplinas.length ? disciplinas[0][1] : 1;
  const semDados = dados && dados.funil && Number(dados.funil.cadastrados || 0) === 0;
  const pendentes48 = dados && dados.atrito ? Number(dados.atrito.pendentes_mais_48h || 0) : 0;

  const cartao = 'bg-card border border-border rounded-[14px] p-3.5';
  const rotuloSecao = 'text-[13px] font-bold uppercase tracking-wide text-muted-foreground mb-2';
  const linha = (rotulo, valor) => (
    <div className="flex justify-between gap-2.5 text-sm">
      <span className="text-muted-foreground">{rotulo}</span>
      <b>{valor}</b>
    </div>
  );
  const cartaoFunil = (numero, nome, detalhe, taxa) => (
    <div className={cartao}>
      <div className="text-[30px] font-extrabold leading-none">{fmtInt(numero)}</div>
      <div className="font-bold text-sm mt-1">{nome}</div>
      <div className="text-xs text-muted-foreground mt-0.5">{detalhe}</div>
      {taxa && (
        <span className="inline-block mt-2 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-xs font-bold rounded-full px-2.5 py-0.5">
          {taxa}
        </span>
      )}
    </div>
  );

  return (
    <main className="flex-1 min-w-0 px-3.5 py-4 md:px-6 md:py-5" aria-label="Painel do piloto">
      <div className="flex flex-wrap items-center gap-2.5">
        <h1 className="text-[22px] font-extrabold text-foreground">Painel do piloto</h1>
        <span className="bg-[#e8f1ff] dark:bg-blue-950/60 text-[#0653cc] dark:text-blue-300 border border-blue-200 dark:border-blue-800 text-xs font-bold rounded-full px-2.5 py-0.5">
          Área do administrador
        </span>
        <nav className="ml-auto flex bg-muted rounded-full p-[3px]" aria-label="Período">
          {[7, 14, 30].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDias(d)}
              aria-pressed={dias === d}
              className={`border-0 rounded-full px-3.5 py-1 text-[13px] font-semibold cursor-pointer ${
                dias === d ? 'bg-[#0866ff] text-white' : 'bg-transparent text-muted-foreground'
              }`}
            >
              {d} dias
            </button>
          ))}
        </nav>
        <p className="w-full text-[13px] text-muted-foreground -mt-1">
          Como os professores do piloto estão avançando — só números do grupo, sem nome nem conteúdo de plano.
        </p>
      </div>

      {erro && (
        <div role="alert" className="mt-4 flex flex-wrap items-center gap-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 rounded-xl px-3.5 py-2.5 text-sm">
          <span>{erro}</span>
          <button
            type="button"
            onClick={() => setTentativa((t) => t + 1)}
            className="font-bold text-[#0653cc] dark:text-blue-300 cursor-pointer"
          >
            Tentar de novo
          </button>
          {horaLeitura && (
            <span className="text-xs text-muted-foreground">
              Números abaixo são da leitura das {horaLeitura}.
            </span>
          )}
        </div>
      )}

      {carregando && !dados && (
        <p role="status" className="mt-6 text-sm text-muted-foreground">
          Carregando os números do piloto…
        </p>
      )}

      {semDados && !carregando && (
        <div className={`${cartao} mt-4`}>
          <p className="font-bold text-sm">O piloto ainda não começou</p>
          <p className="text-sm text-muted-foreground mt-1">
            Assim que os primeiros professores se cadastrarem, o funil aparece aqui.
          </p>
        </div>
      )}

      {dados && !semDados && (
        <div className={carregando ? 'opacity-60' : ''} aria-busy={carregando}>
          <section className="mt-4" aria-label="Funil do piloto">
            <h2 className={rotuloSecao}>Funil dos professores</h2>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
              {cartaoFunil(dados.funil.cadastrados, 'Cadastrados',
                fmtInt(dados.funil.cadastrados_periodo) + ' no período')}
              {cartaoFunil(dados.funil.confirmados, 'Confirmados',
                fmtInt(dados.funil.confirmados_periodo) + ' no período',
                fmtPct(dados.funil.taxa_confirmacao) + ' confirmam')}
              {cartaoFunil(dados.funil.ativados, 'Ativados',
                'já geraram o 1º plano',
                fmtPct(dados.funil.taxa_ativacao) + ' dos confirmados')}
              {cartaoFunil(dados.funil.ativos_periodo, 'Ativos no período',
                'acessaram nos últimos ' + dias + ' dias')}
            </div>
          </section>

          <section className="mt-4" aria-label="Produção, colaboração, IA e atrito">
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
              <div className={cartao}>
                <h2 className={rotuloSecao}>Produção</h2>
                <div className="grid gap-2">
                  {linha('Planos no período', fmtInt(dados.producao.planos_periodo))}
                  {linha('Planos no total', fmtInt(dados.producao.planos_total))}
                  {linha('Por professor ativo', fmtDec(dados.producao.planos_por_professor_ativo))}
                  {linha('Turmas atualizadas', fmtInt(dados.producao.turmas_atualizadas_periodo))}
                  {linha('Diário atualizado', fmtInt(dados.producao.diario_atualizados_periodo))}
                </div>
                <h2 className={`${rotuloSecao} mt-3.5`}>Planos por disciplina (período)</h2>
                <div className="grid gap-2">
                  {disciplinas.length === 0 && (
                    <p className="text-sm text-muted-foreground">Nenhum plano no período.</p>
                  )}
                  {disciplinas.map(([nome, valor], i) => (
                    <div key={nome} className="grid items-center gap-2 text-[13px]"
                      style={{ gridTemplateColumns: '118px 1fr 26px' }}>
                      <span className="truncate">{nome}</span>
                      <div className="bg-muted rounded-full h-2.5 overflow-hidden">
                        <div className="h-full rounded-full" style={{
                          width: Math.round((valor / maiorDisciplina) * 100) + '%',
                          background: coresDisciplina[i % coresDisciplina.length]
                        }} />
                      </div>
                      <b>{fmtInt(valor)}</b>
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid gap-2.5 content-start">
                <div className={cartao}>
                  <h2 className={rotuloSecao}>Colaboração</h2>
                  <div className="grid gap-2">
                    {linha('Compartilhamentos', fmtInt(dados.colaboracao.compartilhamentos_periodo))}
                    {linha('Visualizar', fmtInt(dados.colaboracao.compartilhamentos_por_nivel.visualizar))}
                    {linha('Comentar', fmtInt(dados.colaboracao.compartilhamentos_por_nivel.comentar))}
                    {linha('Editar', fmtInt(dados.colaboracao.compartilhamentos_por_nivel.editar))}
                    {linha('Comentários', fmtInt(dados.colaboracao.comentarios_periodo))}
                  </div>
                </div>
                <div className={cartao}>
                  <h2 className={rotuloSecao}>Uso de IA</h2>
                  <div className="grid gap-2">
                    {linha('Gerações no período', fmtInt(dados.ia.geracoes_periodo))}
                    {linha('Professores que usaram', fmtInt(dados.ia.professores_periodo))}
                    {linha('Por professor ativo', fmtDec(dados.ia.geracoes_por_professor_ativo))}
                  </div>
                </div>
              </div>

              <div className={`${cartao} ${pendentes48 > 0 ? 'border-amber-300 dark:border-amber-800 bg-amber-50/60 dark:bg-amber-950/30' : ''}`}>
                <h2 className={rotuloSecao}>Atrito — precisa de atenção</h2>
                {pendentes48 > 0 && (
                  <div className="flex gap-2.5 items-center bg-[#fef3c7] dark:bg-amber-950/60 border border-amber-300 dark:border-amber-800 rounded-[10px] px-3 py-2.5 mb-2.5">
                    <div className="text-[26px] font-extrabold text-[#b45309] dark:text-amber-300">
                      {fmtInt(pendentes48)}
                    </div>
                    <p className="text-[13px]">
                      <b>{pendentes48 === 1 ? 'cadastro pendente' : 'cadastros pendentes'} há mais de 48h</b>
                      <br />provável código preso no spam — vale chamar o professor.
                    </p>
                  </div>
                )}
                <div className="grid gap-2">
                  {linha('Cadastros pendentes', fmtInt(dados.atrito.pendentes))}
                  {linha('Falhas de login no período', fmtInt(dados.atrito.logins_falha_periodo))}
                  {linha('Contas bloqueadas agora', fmtInt(dados.atrito.bloqueados_agora))}
                  {linha('Exclusões no período', fmtInt(dados.atrito.exclusoes_periodo))}
                </div>
              </div>
            </div>
          </section>

          <p className="text-xs text-muted-foreground mt-4 leading-relaxed">
            {horaLeitura && <>Atualizado às {horaLeitura}. </>}
            Convidados e feedback do piloto vivem fora da planilha e não entram nestes números.
          </p>
        </div>
      )}
    </main>
  );
};
