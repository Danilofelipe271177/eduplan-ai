"use strict";

// ============================================================
// COMPARTILHAMENTO DE PLANO — níveis estilo Google Docs
// Visualizar / Comentar / Editar, por e-mail institucional.
// Quem valida é o script-ponte (só o dono compartilha/remove);
// aqui é a interface: convidar, ver quem tem acesso, remover,
// trocar nível. Comentários simples do plano vivem no mesmo
// arquivo (window.ComentariosPlano), usados na tela do plano.
// ============================================================
(function () {
  var NIVEIS_OPCOES = [{
    valor: 'visualizar',
    rotulo: 'Pode visualizar',
    ajuda: 'Só lê o plano'
  }, {
    valor: 'comentar',
    rotulo: 'Pode comentar',
    ajuda: 'Lê e comenta'
  }, {
    valor: 'editar',
    rotulo: 'Pode editar',
    ajuda: 'Altera o plano'
  }];
  function rotuloNivel(nivel) {
    var achado = NIVEIS_OPCOES.filter(function (o) {
      return o.valor === nivel;
    })[0];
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
    React.useEffect(function () {
      carregar();
    }, [carregar]);
    if (!plan) return null;
    var emailValido = api && api.emailInstitucionalValido ? api.emailInstitucionalValido(email) : /^[^\s@]+@educar\.rn\.gov\.br$/.test(String(email || '').trim().toLowerCase());
    function convidar() {
      if (!emailValido || ocupado) return;
      setOcupado(true);
      setErro('');
      setAviso('');
      api.compartilhar(plan.id, email, nivel).then(function (data) {
        setEmail('');
        var pendente = data.compartilhamento && data.compartilhamento.pendente;
        setAviso(pendente ? 'Convite registrado. O acesso vale quando a pessoa criar a conta com esse e-mail.' : 'Acesso liberado. Avisamos a pessoa por e-mail.');
        if (showNotification) showNotification('Plano compartilhado: ' + rotuloNivel(nivel) + '.');
        carregar();
      }).catch(function (e) {
        setErro(e.message || 'Não foi possível compartilhar.');
      }).then(function () {
        setOcupado(false);
      });
    }
    function trocarNivel(acesso, novoNivel) {
      if (ocupado || novoNivel === acesso.nivel) return;
      setOcupado(true);
      setErro('');
      setAviso('');
      api.compartilhar(plan.id, acesso.email, novoNivel).then(function () {
        setAviso('Nível de ' + acesso.email + ' atualizado para "' + rotuloNivel(novoNivel) + '".');
        carregar();
      }).catch(function (e) {
        setErro(e.message || 'Não foi possível trocar o nível.');
      }).then(function () {
        setOcupado(false);
      });
    }
    function remover(acesso) {
      if (ocupado) return;
      setOcupado(true);
      setErro('');
      setAviso('');
      api.removerAcesso(plan.id, acesso.email).then(function () {
        setAviso('Acesso de ' + acesso.email + ' removido.');
        carregar();
      }).catch(function (e) {
        setErro(e.message || 'Não foi possível remover o acesso.');
      }).then(function () {
        setOcupado(false);
      });
    }
    return /*#__PURE__*/React.createElement(window.ModalBase, {
      onClose: onClose,
      size: "md",
      labelledBy: "compartilhar-plano-title"
    }, /*#__PURE__*/React.createElement("div", {
      className: "nb-modal__cover"
    }, /*#__PURE__*/React.createElement("span", {
      "aria-hidden": "true",
      className: "app-icon nb-modal__cover-icon",
      "data-icon": "share-network"
    }), /*#__PURE__*/React.createElement("div", {
      className: "nb-modal__cover-text"
    }, /*#__PURE__*/React.createElement("p", {
      className: "nb-modal__eyebrow"
    }, "Compartilhamento"), /*#__PURE__*/React.createElement("h2", {
      id: "compartilhar-plano-title",
      className: "nb-modal__title"
    }, "Compartilhar plano")), /*#__PURE__*/React.createElement("button", {
      type: "button",
      onClick: onClose,
      "aria-label": "Fechar",
      className: "nb-modal__close"
    }, /*#__PURE__*/React.createElement("span", {
      "aria-hidden": "true",
      className: "app-icon",
      "data-icon": "x"
    }))), /*#__PURE__*/React.createElement("div", {
      className: "p-5 sm:p-6 space-y-5"
    }, /*#__PURE__*/React.createElement("p", {
      className: "text-sm text-muted-foreground"
    }, /*#__PURE__*/React.createElement("strong", {
      className: "text-foreground"
    }, plan.tema || 'Plano de aula'), ' — convide professores da rede pelo e-mail institucional. Só você, dono do plano, gerencia o acesso.'), /*#__PURE__*/React.createElement("div", {
      className: "space-y-2"
    }, /*#__PURE__*/React.createElement("label", {
      htmlFor: "compartilhar-email",
      className: "block text-xs font-bold uppercase tracking-wider text-muted-foreground"
    }, "E-mail institucional"), /*#__PURE__*/React.createElement("div", {
      className: "flex flex-col sm:flex-row gap-2"
    }, /*#__PURE__*/React.createElement("input", {
      id: "compartilhar-email",
      type: "email",
      autoComplete: "email",
      placeholder: "professor@educar.rn.gov.br",
      value: email,
      onChange: e => setEmail(e.target.value),
      onKeyDown: e => {
        if (e.key === 'Enter') convidar();
      },
      className: "flex-1 min-h-[48px] rounded-xl border border-border bg-background px-3.5 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    }), /*#__PURE__*/React.createElement("label", {
      className: "sr-only",
      htmlFor: "compartilhar-nivel"
    }, "N\xEDvel de acesso"), /*#__PURE__*/React.createElement("select", {
      id: "compartilhar-nivel",
      value: nivel,
      onChange: e => setNivel(e.target.value),
      className: "min-h-[48px] rounded-xl border border-border bg-background px-3 text-sm font-semibold text-foreground cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    }, NIVEIS_OPCOES.map(o => /*#__PURE__*/React.createElement("option", {
      key: o.valor,
      value: o.valor
    }, o.rotulo))), /*#__PURE__*/React.createElement("button", {
      type: "button",
      onClick: convidar,
      disabled: !emailValido || ocupado,
      className: "min-h-[48px] px-5 rounded-full bg-primary text-primary-foreground font-bold text-sm transition hover:brightness-95 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
    }, ocupado ? 'Enviando…' : 'Compartilhar')), email && !emailValido && /*#__PURE__*/React.createElement("p", {
      className: "text-xs text-muted-foreground"
    }, "Use um e-mail @educar.rn.gov.br."), /*#__PURE__*/React.createElement("p", {
      className: "text-xs text-muted-foreground"
    }, NIVEIS_OPCOES.filter(o => o.valor === nivel)[0].ajuda, '. Se a pessoa ainda não tem conta, o convite fica registrado e vale no cadastro.')), erro && /*#__PURE__*/React.createElement("p", {
      role: "alert",
      className: "rounded-xl border border-destructive/40 bg-destructive/10 px-3.5 py-2.5 text-sm font-semibold text-destructive"
    }, erro), aviso && /*#__PURE__*/React.createElement("p", {
      role: "status",
      className: "rounded-xl border border-border bg-muted/60 px-3.5 py-2.5 text-sm font-semibold text-foreground"
    }, aviso), /*#__PURE__*/React.createElement("div", {
      className: "space-y-2"
    }, /*#__PURE__*/React.createElement("h3", {
      className: "text-xs font-bold uppercase tracking-wider text-muted-foreground"
    }, "Quem tem acesso"), acessos === null ? /*#__PURE__*/React.createElement("p", {
      className: "text-sm text-muted-foreground"
    }, "Carregando\u2026") : acessos.length === 0 ? /*#__PURE__*/React.createElement("p", {
      className: "text-sm text-muted-foreground"
    }, "Ningu\xE9m ainda. S\xF3 voc\xEA v\xEA este plano.") : /*#__PURE__*/React.createElement("ul", {
      className: "divide-y divide-border rounded-2xl border border-border"
    }, acessos.map(acesso => /*#__PURE__*/React.createElement("li", {
      key: acesso.email,
      className: "flex flex-wrap items-center gap-2 px-3.5 py-2.5"
    }, /*#__PURE__*/React.createElement("span", {
      "aria-hidden": "true",
      className: "w-9 h-9 rounded-full bg-primary/10 text-primary flex items-center justify-center shrink-0"
    }, /*#__PURE__*/React.createElement("span", {
      "aria-hidden": "true",
      className: "app-icon text-[18px]",
      "data-icon": "user-circle"
    })), /*#__PURE__*/React.createElement("span", {
      className: "min-w-0 flex-1"
    }, /*#__PURE__*/React.createElement("span", {
      className: "block truncate text-sm font-semibold text-foreground"
    }, acesso.nome || acesso.email), /*#__PURE__*/React.createElement("span", {
      className: "block truncate text-xs text-muted-foreground"
    }, acesso.email, acesso.pendente ? ' • convite pendente (sem conta ainda)' : '')), /*#__PURE__*/React.createElement("label", {
      className: "sr-only",
      htmlFor: 'nivel-' + acesso.email
    }, 'Nível de ' + acesso.email), /*#__PURE__*/React.createElement("select", {
      id: 'nivel-' + acesso.email,
      value: acesso.nivel,
      disabled: ocupado,
      onChange: e => trocarNivel(acesso, e.target.value),
      className: "min-h-[44px] rounded-full border border-border bg-background px-2.5 text-xs font-bold text-foreground cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    }, NIVEIS_OPCOES.map(o => /*#__PURE__*/React.createElement("option", {
      key: o.valor,
      value: o.valor
    }, o.rotulo))), /*#__PURE__*/React.createElement("button", {
      type: "button",
      onClick: () => remover(acesso),
      disabled: ocupado,
      "aria-label": 'Remover acesso de ' + acesso.email,
      title: "Remover acesso",
      className: "min-h-[44px] min-w-[44px] rounded-full text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition cursor-pointer flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    }, /*#__PURE__*/React.createElement("span", {
      "aria-hidden": "true",
      className: "app-icon text-[18px]",
      "data-icon": "trash"
    }))))))));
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
    React.useEffect(function () {
      carregar();
    }, [carregar]);
    if (!plan) return null;
    function enviar() {
      var limpo = texto.trim();
      if (!limpo || ocupado) return;
      setOcupado(true);
      setErro('');
      api.comentar(plan.id, limpo).then(function () {
        setTexto('');
        carregar();
      }).catch(function (e) {
        setErro(e.message || 'Não foi possível comentar.');
      }).then(function () {
        setOcupado(false);
      });
    }
    function excluir(comentario) {
      if (ocupado) return;
      setOcupado(true);
      setErro('');
      api.excluirComentario(comentario.id).then(function () {
        carregar();
      }).catch(function (e) {
        setErro(e.message || 'Não foi possível excluir o comentário.');
      }).then(function () {
        setOcupado(false);
      });
    }
    return /*#__PURE__*/React.createElement("section", {
      "aria-labelledby": "comentarios-plano-title",
      className: "max-w-[820px] w-full mx-auto mt-4 rounded-2xl border border-border bg-card p-5 space-y-4"
    }, /*#__PURE__*/React.createElement("h2", {
      id: "comentarios-plano-title",
      className: "font-bold text-base text-foreground flex items-center gap-2"
    }, /*#__PURE__*/React.createElement("span", {
      "aria-hidden": "true",
      className: "app-icon text-[20px] text-primary",
      "data-icon": "chat-circle"
    }), "Coment\xE1rios", comentarios && comentarios.length > 0 && /*#__PURE__*/React.createElement("span", {
      className: "inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-primary/10 text-blue-700 text-[11px] font-bold"
    }, comentarios.length)), comentarios === null ? /*#__PURE__*/React.createElement("p", {
      className: "text-sm text-muted-foreground"
    }, "Carregando coment\xE1rios\u2026") : comentarios.length === 0 ? /*#__PURE__*/React.createElement("p", {
      className: "text-sm text-muted-foreground"
    }, "Nenhum coment\xE1rio ainda.") : /*#__PURE__*/React.createElement("ul", {
      className: "space-y-3"
    }, comentarios.map(c => /*#__PURE__*/React.createElement("li", {
      key: c.id,
      className: "flex items-start gap-2.5"
    }, /*#__PURE__*/React.createElement("span", {
      "aria-hidden": "true",
      className: "w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center shrink-0"
    }, /*#__PURE__*/React.createElement("span", {
      "aria-hidden": "true",
      className: "app-icon text-[16px]",
      "data-icon": "user-circle"
    })), /*#__PURE__*/React.createElement("div", {
      className: "min-w-0 flex-1 rounded-2xl bg-muted/60 px-3.5 py-2.5"
    }, /*#__PURE__*/React.createElement("p", {
      className: "text-xs font-bold text-foreground"
    }, c.autor_nome || 'Professor(a)', c.criado_em && /*#__PURE__*/React.createElement("span", {
      className: "ml-2 font-medium text-muted-foreground"
    }, new Date(c.criado_em).toLocaleDateString('pt-BR'))), /*#__PURE__*/React.createElement("p", {
      className: "text-sm text-foreground whitespace-pre-wrap break-words"
    }, c.texto)), usuarioId && String(c.autor_id) === String(usuarioId) && /*#__PURE__*/React.createElement("button", {
      type: "button",
      onClick: () => excluir(c),
      disabled: ocupado,
      "aria-label": "Excluir meu coment\xE1rio",
      title: "Excluir coment\xE1rio",
      className: "min-h-[44px] min-w-[44px] rounded-full text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition cursor-pointer flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    }, /*#__PURE__*/React.createElement("span", {
      "aria-hidden": "true",
      className: "app-icon text-[16px]",
      "data-icon": "trash"
    }))))), erro && /*#__PURE__*/React.createElement("p", {
      role: "alert",
      className: "rounded-xl border border-destructive/40 bg-destructive/10 px-3.5 py-2.5 text-sm font-semibold text-destructive"
    }, erro), podeComentar ? /*#__PURE__*/React.createElement("div", {
      className: "flex flex-col sm:flex-row gap-2"
    }, /*#__PURE__*/React.createElement("label", {
      className: "sr-only",
      htmlFor: "novo-comentario"
    }, "Escrever coment\xE1rio"), /*#__PURE__*/React.createElement("input", {
      id: "novo-comentario",
      type: "text",
      maxLength: 2000,
      placeholder: "Escreva um coment\xE1rio para quem tem acesso\u2026",
      value: texto,
      onChange: e => setTexto(e.target.value),
      onKeyDown: e => {
        if (e.key === 'Enter') enviar();
      },
      className: "flex-1 min-h-[48px] rounded-full border border-border bg-background px-4 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    }), /*#__PURE__*/React.createElement("button", {
      type: "button",
      onClick: enviar,
      disabled: !texto.trim() || ocupado,
      className: "min-h-[48px] px-5 rounded-full bg-primary text-primary-foreground font-bold text-sm transition hover:brightness-95 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
    }, ocupado ? 'Enviando…' : 'Comentar')) : /*#__PURE__*/React.createElement("p", {
      className: "text-xs text-muted-foreground"
    }, "Seu acesso a este plano \xE9 de visualiza\xE7\xE3o: voc\xEA l\xEA os coment\xE1rios, mas n\xE3o escreve."));
  };
})();
