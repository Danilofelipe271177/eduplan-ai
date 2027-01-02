"use strict";

// Temas de atualidades — página aprovada na prévia (Danilo,
// 2027-01-02). Lê os boletins versionados via
// window.TemasAtualidades; professor só vê boletim aprovado
// (revisão prévia). "Usar no plano de aula" entrega tema +
// habilidade ligada para o App, que põe na cesta existente e
// leva o contexto (com fonte citada) ao gerador — sem chamada
// extra de IA e sem tocar na quota.
window.TemasAtualidadesView = function TemasAtualidadesView({
  basket,
  onUsarNoPlano
}) {
  const api = window.TemasAtualidades;
  const [boletins, setBoletins] = React.useState(null);
  const [busca, setBusca] = React.useState('');
  const [componente, setComponente] = React.useState('todos');
  const [ano, setAno] = React.useState('todos');
  const [boletimData, setBoletimData] = React.useState('todos');
  React.useEffect(() => {
    let vivo = true;
    if (!api) {
      setBoletins([]);
      return undefined;
    }
    api.carregar().then(lista => {
      if (vivo) setBoletins(lista || []);
    });
    return () => {
      vivo = false;
    };
  }, []);
  const opcoes = React.useMemo(() => api && boletins ? api.opcoesFiltro(boletins) : {
    componentes: [],
    anos: [],
    boletins: []
  }, [boletins]);
  const itens = React.useMemo(() => api && boletins ? api.filtrarTemas(boletins, {
    busca,
    componente,
    ano,
    boletim: boletimData
  }) : [], [boletins, busca, componente, ano, boletimData]);
  const cesta = new Set(basket || []);
  return /*#__PURE__*/React.createElement("div", {
    className: "temas-view max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-5 md:py-6 w-full"
  }, /*#__PURE__*/React.createElement(window.PageHero, {
    badgeIcon: "newspaper",
    badge: "Atualidades",
    title: "Temas de atualidades",
    titleId: "temas-atualidades-title",
    subtitle: "Temas recentes de fontes oficiais, ligados a uma habilidade do cat\xE1logo. S\xF3 boletins aprovados na revis\xE3o aparecem aqui."
  }), /*#__PURE__*/React.createElement("div", {
    className: "temas-toolbar"
  }, /*#__PURE__*/React.createElement("div", {
    className: "temas-filtros",
    role: "search"
  }, /*#__PURE__*/React.createElement("div", {
    className: "temas-campo temas-campo--busca"
  }, /*#__PURE__*/React.createElement("label", {
    htmlFor: "temas-busca"
  }, "Buscar tema"), /*#__PURE__*/React.createElement("input", {
    id: "temas-busca",
    type: "search",
    value: busca,
    onChange: e => setBusca(e.target.value),
    placeholder: "Ex.: clima, ONU, infla\xE7\xE3o, EF09HI15"
  })), /*#__PURE__*/React.createElement("div", {
    className: "temas-campo"
  }, /*#__PURE__*/React.createElement("label", {
    htmlFor: "temas-componente"
  }, "Componente"), /*#__PURE__*/React.createElement("select", {
    id: "temas-componente",
    value: componente,
    onChange: e => setComponente(e.target.value)
  }, /*#__PURE__*/React.createElement("option", {
    value: "todos"
  }, "Todos"), opcoes.componentes.map(c => /*#__PURE__*/React.createElement("option", {
    key: c,
    value: c
  }, c)))), /*#__PURE__*/React.createElement("div", {
    className: "temas-campo"
  }, /*#__PURE__*/React.createElement("label", {
    htmlFor: "temas-ano"
  }, "Ano"), /*#__PURE__*/React.createElement("select", {
    id: "temas-ano",
    value: ano,
    onChange: e => setAno(e.target.value)
  }, /*#__PURE__*/React.createElement("option", {
    value: "todos"
  }, "Todos"), opcoes.anos.map(a => /*#__PURE__*/React.createElement("option", {
    key: a,
    value: String(a)
  }, a, "\xBA ano")))), /*#__PURE__*/React.createElement("div", {
    className: "temas-campo temas-campo--boletim"
  }, /*#__PURE__*/React.createElement("label", {
    htmlFor: "temas-boletim"
  }, "Boletim"), /*#__PURE__*/React.createElement("select", {
    id: "temas-boletim",
    value: boletimData,
    onChange: e => setBoletimData(e.target.value)
  }, /*#__PURE__*/React.createElement("option", {
    value: "todos"
  }, "Todos"), opcoes.boletins.map(d => /*#__PURE__*/React.createElement("option", {
    key: d,
    value: d
  }, api ? api.formatarData(d) : d))))), /*#__PURE__*/React.createElement("div", {
    className: "temas-toolbar-rodape"
  }, /*#__PURE__*/React.createElement("p", {
    className: "temas-contagem",
    "aria-live": "polite"
  }, boletins === null ? 'Carregando boletins aprovados…' : itens.length === 1 ? '1 tema de boletim aprovado' : `${itens.length} temas de boletim aprovado`), (busca || componente !== 'todos' || ano !== 'todos' || boletimData !== 'todos') && /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "temas-limpar",
    onClick: () => {
      setBusca('');
      setComponente('todos');
      setAno('todos');
      setBoletimData('todos');
    }
  }, "Limpar filtros"))), boletins !== null && itens.length === 0 && /*#__PURE__*/React.createElement("div", {
    className: "temas-vazio"
  }, /*#__PURE__*/React.createElement("p", null, /*#__PURE__*/React.createElement("strong", null, "Nenhum tema aprovado para esses filtros.")), /*#__PURE__*/React.createElement("p", null, "Boletins aguardando revis\xE3o n\xE3o aparecem para o professor. Limpe a busca ou escolha outro componente, ano ou boletim.")), /*#__PURE__*/React.createElement("div", {
    className: "temas-grid"
  }, itens.map(({
    boletim,
    tema
  }) => {
    const lig = tema.ligacao_curricular || {};
    const fonte = tema.fonte || {};
    const vencido = api ? api.expirado(boletim) : false;
    const sensivel = tema.sensibilidade === 'revisao-obrigatoria';
    const naCesta = (lig.habilidades || []).every(c => cesta.has(c));
    return /*#__PURE__*/React.createElement("article", {
      key: tema.id,
      className: "temas-card"
    }, /*#__PURE__*/React.createElement("div", {
      className: "temas-card-topo"
    }, /*#__PURE__*/React.createElement("span", {
      className: "temas-chip"
    }, lig.componente, (lig.anos || []).length > 0 ? ` · ${lig.anos.map(a => `${a}º ano`).join(', ')}` : ''), /*#__PURE__*/React.createElement("span", {
      className: `temas-status${vencido ? ' is-expirado' : ''}`
    }, /*#__PURE__*/React.createElement("span", {
      "aria-hidden": "true",
      className: "temas-status-dot"
    }), api ? api.statusRotulo(boletim.status) : boletim.status, ' · ', vencido ? `expirado em ${api.formatarData(boletim.expira_em)}` : `válido até ${api.formatarData(boletim.expira_em)}`)), /*#__PURE__*/React.createElement("h3", {
      className: "temas-titulo"
    }, tema.titulo), /*#__PURE__*/React.createElement("p", {
      className: "temas-resumo"
    }, tema.resumo), sensivel && /*#__PURE__*/React.createElement("p", {
      className: "temas-selo-sensivel"
    }, /*#__PURE__*/React.createElement("span", {
      "aria-hidden": "true",
      className: "app-icon",
      "data-icon": "warning"
    }), "Tema sens\xEDvel \u2014 revis\xE3o obrigat\xF3ria antes de usar em sala."), /*#__PURE__*/React.createElement("p", {
      className: "temas-fonte"
    }, "Fonte:", ' ', /*#__PURE__*/React.createElement("a", {
      href: fonte.url,
      target: "_blank",
      rel: "noopener noreferrer"
    }, fonte.nome), fonte.publicado_em ? ` · publicado em ${api.formatarData(fonte.publicado_em)}` : '', ` · boletim de ${api.formatarData(boletim.data)}`), /*#__PURE__*/React.createElement("div", {
      className: "temas-ligacao"
    }, /*#__PURE__*/React.createElement("p", {
      className: "temas-ligacao-rotulo"
    }, "Habilidade ligada"), /*#__PURE__*/React.createElement("p", {
      className: "temas-ligacao-codigos"
    }, (lig.habilidades || []).map(codigo => /*#__PURE__*/React.createElement("span", {
      key: codigo,
      className: `temas-codigo${cesta.has(codigo) ? ' is-na-cesta' : ''}`
    }, codigo, cesta.has(codigo) ? ' · na cesta' : ''))), /*#__PURE__*/React.createElement("p", {
      className: "temas-justificativa"
    }, lig.justificativa)), /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: `temas-usar${naCesta && !vencido ? ' is-na-cesta' : ''}`,
      disabled: vencido,
      onClick: () => onUsarNoPlano && onUsarNoPlano(tema, boletim),
      "aria-label": `Usar no plano de aula: ${tema.titulo}`
    }, /*#__PURE__*/React.createElement("span", {
      "aria-hidden": "true",
      className: "app-icon",
      "data-icon": "magic-wand"
    }), vencido ? 'Boletim expirado' : naCesta ? 'Usar no plano de aula (habilidade já na cesta)' : 'Usar no plano de aula'));
  })));
};
