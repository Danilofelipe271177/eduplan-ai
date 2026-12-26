// ============================================================
// PAINEL DO PILOTO (BI) — só administrador
// Lê os agregados do endpoint bi_agregado da ponte v4 com o
// token da sessão aberta. Só contagens e distribuições do
// grupo: nenhum nome, e-mail ou conteúdo de plano. Professor
// comum não vê o item na sidebar e, se forçar a tela, não
// recebe dado algum — a ponte recusa sem papel administrador.
// Visual v2 aprovado por Danilo em 2026-12-24: glassmorphism
// escuro só nesta tela (área do administrador); o restante do
// aplicativo segue no design system azul claro. Nenhuma
// métrica nova: anéis e trilhas derivam das taxas e dos
// números que o endpoint já retorna, sem histórico inventado.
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
      <main className="painel-bi flex-1 min-w-0" aria-label="Painel do piloto">
        <div className="painel-bi__conteudo">
          <h1 className="painel-bi__titulo">Painel do piloto</h1>
          <p className="painel-bi__descricao">
            Esta área é só para a administração do piloto.
          </p>
        </div>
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

  const gradientesDisciplina = [
    'linear-gradient(90deg,#0866ff,#22d3ee)',
    'linear-gradient(90deg,#0e9f6e,#2ee6a8)',
    'linear-gradient(90deg,#d97706,#fbbf24)',
    'linear-gradient(90deg,#7c3aed,#c4b5fd)',
    'linear-gradient(90deg,#db2777,#f9a8d4)',
    'linear-gradient(90deg,#0891b2,#67e8f9)'
  ];
  const disciplinas = dados && dados.producao
    ? Object.entries(dados.producao.planos_por_disciplina_periodo || {})
      .sort((a, b) => b[1] - a[1])
    : [];
  const maiorDisciplina = disciplinas.length ? disciplinas[0][1] : 1;
  const semDados = dados && dados.funil && Number(dados.funil.cadastrados || 0) === 0;
  const pendentes48 = dados && dados.atrito ? Number(dados.atrito.pendentes_mais_48h || 0) : 0;
  const pendentes = dados
    ? Number((dados.funil && dados.funil.pendentes) ??
      (dados.atrito && dados.atrito.pendentes) ?? 0)
    : 0;

  const proporcao = (parte, total) => {
    const t = Number(total || 0);
    if (!t) return 0;
    return Math.max(0, Math.min(100, Math.round((Number(parte || 0) / t) * 100)));
  };

  const linha = (rotulo, valor) => (
    <div className="painel-bi__linha">
      <span>{rotulo}</span>
      <b>{valor}</b>
    </div>
  );

  const anelTaxa = (taxa) => {
    const circunferencia = 132;
    const fracao = Math.max(0, Math.min(1, Number(taxa || 0)));
    return (
      <svg className="painel-bi__anel" viewBox="0 0 52 52" aria-hidden="true">
        <circle className="painel-bi__anel-fundo" cx="26" cy="26" r="21" />
        <circle
          className="painel-bi__anel-valor"
          cx="26" cy="26" r="21"
          strokeDasharray={circunferencia}
          strokeDashoffset={Math.round(circunferencia * (1 - fracao))}
        />
      </svg>
    );
  };

  const icones = {
    cadastrados: (
      <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.6-6 8-6s8 2 8 6" /></svg>
    ),
    confirmados: (
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12.5l5 5L20 6.5" /></svg>
    ),
    ativados: (
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2L4.5 13.5H11L9.5 22 19 10h-6.5L13 2z" /></svg>
    ),
    ativos: (
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12h4l3-8 4 16 3-8h4" /></svg>
    )
  };

  const cartaoFunil = ({ numero, nome, detalhe, taxa, taxaValor, trilha, icone, glow, cor }) => (
    <div className="painel-bi__cartao painel-bi__cartao--funil" style={{ '--bi-glow': glow, '--bi-cor': cor }}>
      {taxa && anelTaxa(taxaValor)}
      <div className="painel-bi__icone">{icone}</div>
      <div className="painel-bi__numero">{fmtInt(numero)}</div>
      <div className="painel-bi__nome">{nome}</div>
      <div className="painel-bi__detalhe">{detalhe}</div>
      {taxa && <span className="painel-bi__taxa">{taxa}</span>}
      {typeof trilha === 'number' && (
        <div className="painel-bi__mini" aria-hidden="true">
          <i style={{ width: trilha + '%' }} />
        </div>
      )}
    </div>
  );

  return (
    <main className="painel-bi flex-1 min-w-0" aria-label="Painel do piloto">
      <div className="painel-bi__conteudo">
        <div className="painel-bi__cabeca">
          <h1 className="painel-bi__titulo">Painel do piloto</h1>
          <span className="painel-bi__selo">Área do administrador</span>
          <nav className="painel-bi__periodo" aria-label="Período">
            {[7, 14, 30].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDias(d)}
                aria-pressed={dias === d}
                className={dias === d ? 'ativo' : ''}
              >
                {d} dias
              </button>
            ))}
          </nav>
          <p className="painel-bi__descricao">
            Como os professores do piloto estão avançando — somente professores: a conta do administrador não entra nestes números, sem nome nem conteúdo de plano.
          </p>
        </div>

        {erro && (
          <div role="alert" className="painel-bi__aviso">
            <span>{erro}</span>
            <button
              type="button"
              onClick={() => setTentativa((t) => t + 1)}
              className="painel-bi__tentar"
            >
              Tentar de novo
            </button>
            {horaLeitura && dados && (
              <span className="painel-bi__aviso-nota">
                Números abaixo são da leitura das {horaLeitura}.
              </span>
            )}
          </div>
        )}

        {carregando && !dados && (
          <p role="status" className="painel-bi__estado">
            Carregando os números do piloto…
          </p>
        )}

        {semDados && !carregando && (
          <div className="painel-bi__cartao painel-bi__vazio">
            <p className="painel-bi__vazio-titulo">O piloto ainda não começou</p>
            <p className="painel-bi__detalhe">
              Assim que os primeiros professores se cadastrarem, o funil aparece aqui. Somente professores entram nestes números — a sua conta de administrador fica fora.
            </p>
          </div>
        )}

        {dados && !semDados && (
          <div className={carregando ? 'painel-bi__atualizando' : ''} aria-busy={carregando}>
            <section className="painel-bi__secao" aria-label="Funil do piloto">
              <h2 className="painel-bi__rotulo">Funil dos professores</h2>
              <div className="painel-bi__funil">
                {cartaoFunil({
                  numero: dados.funil.cadastrados,
                  nome: 'Cadastrados',
                  detalhe: fmtInt(dados.funil.cadastrados_periodo) + ' no período',
                  trilha: proporcao(dados.funil.cadastrados_periodo, dados.funil.cadastrados),
                  icone: icones.cadastrados,
                  glow: 'rgba(47,139,255,.45)', cor: '#7dd3fc'
                })}
                {cartaoFunil({
                  numero: dados.funil.confirmados,
                  nome: 'Confirmados',
                  detalhe: fmtInt(dados.funil.confirmados_periodo) + ' no período',
                  taxa: fmtPct(dados.funil.taxa_confirmacao) + ' confirmam',
                  taxaValor: dados.funil.taxa_confirmacao,
                  icone: icones.confirmados,
                  glow: 'rgba(34,211,238,.4)', cor: '#67e8f9'
                })}
                {cartaoFunil({
                  numero: dados.funil.ativados,
                  nome: 'Ativados',
                  detalhe: 'já geraram o 1º plano',
                  taxa: fmtPct(dados.funil.taxa_ativacao) + ' dos confirmados',
                  taxaValor: dados.funil.taxa_ativacao,
                  icone: icones.ativados,
                  glow: 'rgba(46,230,168,.38)', cor: '#7bf0c4'
                })}
                {cartaoFunil({
                  numero: dados.funil.ativos_periodo,
                  nome: 'Ativos no período',
                  detalhe: 'acessaram nos últimos ' + dias + ' dias',
                  trilha: proporcao(dados.funil.ativos_periodo, dados.funil.confirmados),
                  icone: icones.ativos,
                  glow: 'rgba(139,92,246,.42)', cor: '#c4b5fd'
                })}
              </div>
            </section>

            <section className="painel-bi__secao" aria-label="Produção, colaboração, IA e atrito">
              <div className="painel-bi__grade">
                <div className="painel-bi__cartao">
                  <h2 className="painel-bi__rotulo">Produção</h2>
                  <div className="painel-bi__grande">{fmtInt(dados.producao.planos_periodo)}</div>
                  <div className="painel-bi__grande-rotulo">
                    planos no período · {fmtInt(dados.producao.planos_total)} no total
                  </div>
                  <div className="painel-bi__linhas painel-bi__linhas--respiro">
                    {linha('Por professor ativo', fmtDec(dados.producao.planos_por_professor_ativo))}
                    {linha('Turmas atualizadas', fmtInt(dados.producao.turmas_atualizadas_periodo))}
                    {linha('Diário atualizado', fmtInt(dados.producao.diario_atualizados_periodo))}
                  </div>
                  <h2 className="painel-bi__rotulo painel-bi__rotulo--respiro">Planos por disciplina (período)</h2>
                  <div className="painel-bi__linhas">
                    {disciplinas.length === 0 && (
                      <p className="painel-bi__detalhe">Nenhum plano no período.</p>
                    )}
                    {disciplinas.map(([nome, valor], i) => (
                      <div key={nome} className="painel-bi__barra-disc">
                        <span title={nome}>{nome}</span>
                        <div className="painel-bi__trilha">
                          <div
                            className="painel-bi__preenche"
                            style={{
                              width: Math.round((valor / maiorDisciplina) * 100) + '%',
                              background: gradientesDisciplina[i % gradientesDisciplina.length]
                            }}
                          />
                        </div>
                        <b>{fmtInt(valor)}</b>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="painel-bi__coluna">
                  <div className="painel-bi__cartao">
                    <h2 className="painel-bi__rotulo">Colaboração</h2>
                    <div className="painel-bi__linhas">
                      {linha('Compartilhamentos', fmtInt(dados.colaboracao.compartilhamentos_periodo))}
                      {linha('Visualizar', fmtInt(dados.colaboracao.compartilhamentos_por_nivel.visualizar))}
                      {linha('Comentar', fmtInt(dados.colaboracao.compartilhamentos_por_nivel.comentar))}
                      {linha('Editar', fmtInt(dados.colaboracao.compartilhamentos_por_nivel.editar))}
                      {linha('Comentários', fmtInt(dados.colaboracao.comentarios_periodo))}
                    </div>
                  </div>
                  <div className="painel-bi__cartao">
                    <h2 className="painel-bi__rotulo">Uso de IA</h2>
                    <div className="painel-bi__linhas">
                      {linha('Gerações no período', fmtInt(dados.ia.geracoes_periodo))}
                      {linha('Professores que usaram', fmtInt(dados.ia.professores_periodo))}
                      {linha('Por professor ativo', fmtDec(dados.ia.geracoes_por_professor_ativo))}
                      {dados.quota_ia_hoje && linha(
                        'Quota paga de hoje',
                        fmtInt(dados.quota_ia_hoje.usado) + ' de ' + fmtInt(dados.quota_ia_hoje.teto)
                      )}
                      {dados.quota_ia_hoje && linha('Restam hoje', fmtInt(dados.quota_ia_hoje.restante))}
                    </div>
                  </div>
                </div>

                <div className="painel-bi__cartao painel-bi__atrito">
                  <h2 className="painel-bi__rotulo">Atrito — precisa de atenção</h2>
                  <div className="painel-bi__alerta">
                    <div className="painel-bi__alerta-numero">{fmtInt(pendentes48)}</div>
                    {pendentes48 > 0 ? (
                      <p>
                        <b>{pendentes48 === 1 ? 'cadastro pendente' : 'cadastros pendentes'} há mais de 48h</b>
                        <br />provável código preso no spam — vale chamar o professor.
                      </p>
                    ) : (
                      <p>
                        <b>nenhum cadastro pendente</b>
                        <br />quando alguém travar no código, aparece aqui.
                      </p>
                    )}
                  </div>
                  <div className="painel-bi__linhas">
                    {linha('Cadastros pendentes', fmtInt(pendentes))}
                    {linha('Pendentes há mais de 48h', fmtInt(pendentes48))}
                    {linha('Falhas de login no período', fmtInt(dados.atrito.logins_falha_periodo))}
                    {linha('Contas bloqueadas agora', fmtInt(dados.atrito.bloqueados_agora))}
                    {linha('Exclusões no período', fmtInt(dados.atrito.exclusoes_periodo))}
                  </div>
                </div>
              </div>
            </section>

            <p className="painel-bi__rodape">
              {horaLeitura && <>Atualizado às {horaLeitura}. </>}
              Convidados e feedback do piloto vivem fora da planilha e não entram nestes números.
            </p>
          </div>
        )}
      </div>
    </main>
  );
};
