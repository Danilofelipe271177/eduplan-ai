// ============================================================
// COMPARTILHAMENTO DE PLANO — níveis estilo Google Docs
// Visualizar / Comentar / Editar, por e-mail institucional.
// Quem valida é o script-ponte (só o dono compartilha/remove);
// aqui é a interface: convidar, ver quem tem acesso, remover,
// trocar nível. Comentários simples do plano vivem no mesmo
// arquivo (window.ComentariosPlano), usados na tela do plano.
// ============================================================
(function () {
  var NIVEIS_OPCOES = [
    { valor: 'visualizar', rotulo: 'Pode visualizar', ajuda: 'Só lê o plano' },
    { valor: 'comentar', rotulo: 'Pode comentar', ajuda: 'Lê e comenta' },
    { valor: 'editar', rotulo: 'Pode editar', ajuda: 'Altera o plano' }
  ];

  function rotuloNivel(nivel) {
    var achado = NIVEIS_OPCOES.filter(function (o) { return o.valor === nivel; })[0];
    return achado ? achado.rotulo : nivel;
  }

  window.CompartilharPlanoModal = function CompartilharPlanoModal({
    plan,
    onClose,
    showNotification,
    conta
  }) {
    var api = conta || window.DocenteConta;
    var [email, setEmail] = React.useState('');
    var [nivel, setNivel] = React.useState('visualizar');
    var [acessos, setAcessos] = React.useState(null); // null = carregando
    var [erro, setErro] = React.useState('');
    var [aviso, setAviso] = React.useState('');
    var [ocupado, setOcupado] = React.useState(false);

    var carregar = React.useCallback(function () {
      if (!plan || !api) return;
      api.listarCompartilhamentos(plan.id).then(function (data) {
        setAcessos(data.compartilhamentos || data.acessos || []);
      }).catch(function (e) {
        setAcessos([]);
        setErro(e.message || 'Não foi possível carregar quem tem acesso.');
      });
    }, [plan, api]);

    React.useEffect(function () { carregar(); }, [carregar]);

    if (!plan) return null;

    var emailValido = api && api.emailInstitucionalValido
      ? api.emailInstitucionalValido(email)
      : /^[^\s@]+@educar\.rn\.gov\.br$/.test(String(email || '').trim().toLowerCase());

    function convidar() {
      if (!emailValido || ocupado) return;
      setOcupado(true); setErro(''); setAviso('');
      api.compartilhar(plan.id, email, nivel).then(function (data) {
        setEmail('');
        var pendente = data.compartilhamento && data.compartilhamento.pendente;
        setAviso(pendente
          ? 'Convite registrado. O acesso vale quando a pessoa criar a conta com esse e-mail.'
          : 'Acesso liberado. Avisamos a pessoa por e-mail.');
        if (showNotification) showNotification('Plano compartilhado: ' + rotuloNivel(nivel) + '.');
        carregar();
      }).catch(function (e) {
        setErro(e.message || 'Não foi possível compartilhar.');
      }).then(function () { setOcupado(false); });
    }

    function trocarNivel(acesso, novoNivel) {
      if (ocupado || novoNivel === acesso.nivel) return;
      setOcupado(true); setErro(''); setAviso('');
      api.compartilhar(plan.id, acesso.email, novoNivel).then(function () {
        setAviso('Nível de ' + acesso.email + ' atualizado para "' + rotuloNivel(novoNivel) + '".');
        carregar();
      }).catch(function (e) {
        setErro(e.message || 'Não foi possível trocar o nível.');
      }).then(function () { setOcupado(false); });
    }

    function remover(acesso) {
      if (ocupado) return;
      setOcupado(true); setErro(''); setAviso('');
      api.removerAcesso(plan.id, acesso.email).then(function () {
        setAviso('Acesso de ' + acesso.email + ' removido.');
        carregar();
      }).catch(function (e) {
        setErro(e.message || 'Não foi possível remover o acesso.');
      }).then(function () { setOcupado(false); });
    }

    return (
      <window.ModalBase onClose={onClose} size="md" labelledBy="compartilhar-plano-title">
        <div className="nb-modal__cover">
          <span aria-hidden="true" className="app-icon nb-modal__cover-icon" data-icon="share-network" />
          <div className="nb-modal__cover-text">
            <p className="nb-modal__eyebrow">Compartilhamento</p>
            <h2 id="compartilhar-plano-title" className="nb-modal__title">Compartilhar plano</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Fechar" className="nb-modal__close">
            <span aria-hidden="true" className="app-icon" data-icon="x" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-5">
          <p className="text-sm text-muted-foreground">
            <strong className="text-foreground">{plan.tema || 'Plano de aula'}</strong>
            {' — convide professores da rede pelo e-mail institucional. Só você, dono do plano, gerencia o acesso.'}
          </p>

          <div className="space-y-2">
            <label htmlFor="compartilhar-email" className="block text-xs font-bold uppercase tracking-wider text-muted-foreground">
              E-mail institucional
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                id="compartilhar-email"
                type="email"
                autoComplete="email"
                placeholder="professor@educar.rn.gov.br"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') convidar(); }}
                className="flex-1 min-h-[48px] rounded-xl border border-border bg-background px-3.5 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
              <label className="sr-only" htmlFor="compartilhar-nivel">Nível de acesso</label>
              <select
                id="compartilhar-nivel"
                value={nivel}
                onChange={(e) => setNivel(e.target.value)}
                className="min-h-[48px] rounded-xl border border-border bg-background px-3 text-sm font-semibold text-foreground cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {NIVEIS_OPCOES.map((o) => (
                  <option key={o.valor} value={o.valor}>{o.rotulo}</option>
                ))}
              </select>
              <button
                type="button"
                onClick={convidar}
                disabled={!emailValido || ocupado}
                className="min-h-[48px] px-5 rounded-full bg-primary text-primary-foreground font-bold text-sm transition hover:brightness-95 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                {ocupado ? 'Enviando…' : 'Compartilhar'}
              </button>
            </div>
            {email && !emailValido && (
              <p className="text-xs text-muted-foreground">Use um e-mail @educar.rn.gov.br.</p>
            )}
            <p className="text-xs text-muted-foreground">
              {NIVEIS_OPCOES.filter((o) => o.valor === nivel)[0].ajuda}
              {'. Se a pessoa ainda não tem conta, o convite fica registrado e vale no cadastro.'}
            </p>
          </div>

          {erro && (
            <p role="alert" className="rounded-xl border border-destructive/40 bg-destructive/10 px-3.5 py-2.5 text-sm font-semibold text-destructive">
              {erro}
            </p>
          )}
          {aviso && (
            <p role="status" className="rounded-xl border border-border bg-muted/60 px-3.5 py-2.5 text-sm font-semibold text-foreground">
              {aviso}
            </p>
          )}

          <div className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Quem tem acesso
            </h3>
            {acessos === null ? (
              <p className="text-sm text-muted-foreground">Carregando…</p>
            ) : acessos.length === 0 ? (
              <p className="text-sm text-muted-foreground">Ninguém ainda. Só você vê este plano.</p>
            ) : (
              <ul className="divide-y divide-border rounded-2xl border border-border">
                {acessos.map((acesso) => (
                  <li key={acesso.email} className="flex flex-wrap items-center gap-2 px-3.5 py-2.5">
                    <span aria-hidden="true" className="w-9 h-9 rounded-full bg-primary/10 text-primary flex items-center justify-center shrink-0">
                      <span aria-hidden="true" className="app-icon text-[18px]" data-icon="user-circle" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-foreground">
                        {acesso.nome || acesso.email}
                      </span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {acesso.email}
                        {acesso.pendente ? ' • convite pendente (sem conta ainda)' : ''}
                      </span>
                    </span>
                    <label className="sr-only" htmlFor={'nivel-' + acesso.email}>
                      {'Nível de ' + acesso.email}
                    </label>
                    <select
                      id={'nivel-' + acesso.email}
                      value={acesso.nivel}
                      disabled={ocupado}
                      onChange={(e) => trocarNivel(acesso, e.target.value)}
                      className="min-h-[44px] rounded-full border border-border bg-background px-2.5 text-xs font-bold text-foreground cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {NIVEIS_OPCOES.map((o) => (
                        <option key={o.valor} value={o.valor}>{o.rotulo}</option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => remover(acesso)}
                      disabled={ocupado}
                      aria-label={'Remover acesso de ' + acesso.email}
                      title="Remover acesso"
                      className="min-h-[44px] min-w-[44px] rounded-full text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition cursor-pointer flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <span aria-hidden="true" className="app-icon text-[18px]" data-icon="trash" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </window.ModalBase>
    );
  };

  // Comentários simples do plano: dono/comentar/editar escrevem,
  // visualizar só lê. Sem conta (visitante) a seção nem aparece.
  window.ComentariosPlano = function ComentariosPlano({
    plan,
    podeComentar,
    usuarioId,
    conta
  }) {
    var api = conta || window.DocenteConta;
    var [comentarios, setComentarios] = React.useState(null);
    var [texto, setTexto] = React.useState('');
    var [erro, setErro] = React.useState('');
    var [ocupado, setOcupado] = React.useState(false);

    var carregar = React.useCallback(function () {
      if (!plan || !api || !api.listarComentarios) return;
      api.listarComentarios(plan.id).then(function (data) {
        setComentarios(data.comentarios || []);
      }).catch(function () {
        // Ponte antiga ou sem acesso: seção some sem quebrar o plano.
        setComentarios([]);
      });
    }, [plan, api]);

    React.useEffect(function () { carregar(); }, [carregar]);

    if (!plan) return null;

    function enviar() {
      var limpo = texto.trim();
      if (!limpo || ocupado) return;
      setOcupado(true); setErro('');
      api.comentar(plan.id, limpo).then(function () {
        setTexto('');
        carregar();
      }).catch(function (e) {
        setErro(e.message || 'Não foi possível comentar.');
      }).then(function () { setOcupado(false); });
    }

    function excluir(comentario) {
      if (ocupado) return;
      setOcupado(true); setErro('');
      api.excluirComentario(comentario.id).then(function () {
        carregar();
      }).catch(function (e) {
        setErro(e.message || 'Não foi possível excluir o comentário.');
      }).then(function () { setOcupado(false); });
    }

    return (
      <section aria-labelledby="comentarios-plano-title" className="max-w-[820px] w-full mx-auto mt-4 rounded-2xl border border-border bg-card p-5 space-y-4">
        <h2 id="comentarios-plano-title" className="font-bold text-base text-foreground flex items-center gap-2">
          <span aria-hidden="true" className="app-icon text-[20px] text-primary" data-icon="chat-circle" />
          Comentários
          {comentarios && comentarios.length > 0 && (
            <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-primary/10 text-blue-700 text-[11px] font-bold">
              {comentarios.length}
            </span>
          )}
        </h2>

        {comentarios === null ? (
          <p className="text-sm text-muted-foreground">Carregando comentários…</p>
        ) : comentarios.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhum comentário ainda.</p>
        ) : (
          <ul className="space-y-3">
            {comentarios.map((c) => (
              <li key={c.id} className="flex items-start gap-2.5">
                <span aria-hidden="true" className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center shrink-0">
                  <span aria-hidden="true" className="app-icon text-[16px]" data-icon="user-circle" />
                </span>
                <div className="min-w-0 flex-1 rounded-2xl bg-muted/60 px-3.5 py-2.5">
                  <p className="text-xs font-bold text-foreground">
                    {c.autor_nome || 'Professor(a)'}
                    {c.criado_em && (
                      <span className="ml-2 font-medium text-muted-foreground">
                        {new Date(c.criado_em).toLocaleDateString('pt-BR')}
                      </span>
                    )}
                  </p>
                  <p className="text-sm text-foreground whitespace-pre-wrap break-words">{c.texto}</p>
                </div>
                {usuarioId && String(c.autor_id) === String(usuarioId) && (
                  <button
                    type="button"
                    onClick={() => excluir(c)}
                    disabled={ocupado}
                    aria-label="Excluir meu comentário"
                    title="Excluir comentário"
                    className="min-h-[44px] min-w-[44px] rounded-full text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition cursor-pointer flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span aria-hidden="true" className="app-icon text-[16px]" data-icon="trash" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}

        {erro && (
          <p role="alert" className="rounded-xl border border-destructive/40 bg-destructive/10 px-3.5 py-2.5 text-sm font-semibold text-destructive">
            {erro}
          </p>
        )}

        {podeComentar ? (
          <div className="flex flex-col sm:flex-row gap-2">
            <label className="sr-only" htmlFor="novo-comentario">Escrever comentário</label>
            <input
              id="novo-comentario"
              type="text"
              maxLength={2000}
              placeholder="Escreva um comentário para quem tem acesso…"
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') enviar(); }}
              className="flex-1 min-h-[48px] rounded-full border border-border bg-background px-4 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
            <button
              type="button"
              onClick={enviar}
              disabled={!texto.trim() || ocupado}
              className="min-h-[48px] px-5 rounded-full bg-primary text-primary-foreground font-bold text-sm transition hover:brightness-95 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {ocupado ? 'Enviando…' : 'Comentar'}
            </button>
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">
            Seu acesso a este plano é de visualização: você lê os comentários, mas não escreve.
          </p>
        )}
      </section>
    );
  };
})();
