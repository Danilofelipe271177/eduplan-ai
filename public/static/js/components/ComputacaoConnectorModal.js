"use strict";

// Modal do "Conector Transversal Computação": sugestões de BNCC Computação
// conectadas semanticamente às habilidades que já estão na cesta.
// Selo Matriz EDM (MEC): só leitura — quando a sugestão está nas 109
// da matriz, o card mostra selo + objeto de aprendizagem. O ranking
// não muda: nenhuma habilidade sobe ou desce por estar na matriz.
window.ComputacaoConnectorModal = function ComputacaoConnectorModal({
  open,
  onClose,
  suggestions,
  loading,
  error,
  basketCount,
  onAdd,
  onAddAll,
  onRegenerate
}) {
  const [matrizEdmDados, setMatrizEdmDados] = React.useState(null);
  const [grafoDados, setGrafoDados] = React.useState(null);

  // Camada da matriz EDM carregada sob demanda, só com o modal aberto.
  // Fora das 109 (EI, faixa, RN) o card fica como hoje, sem buraco.
  React.useEffect(() => {
    let cancelled = false;
    if (!open || typeof window.loadMatrizEdm !== 'function') {
      return () => {
        cancelled = true;
      };
    }
    window.loadMatrizEdm().then(dados => {
      if (!cancelled && dados) setMatrizEdmDados(dados);
    }).catch(() => {});
    // Grafo derivado sob demanda: só explica a conexão com caminho
    // oficial e fonte; sem relação, nenhum texto. Ranking intacto.
    if (typeof window.loadGrafoDerivado === 'function') {
      window.loadGrafoDerivado().then(dados => {
        if (!cancelled && dados) setGrafoDados(dados);
      }).catch(() => {});
    }
    return () => {
      cancelled = true;
    };
  }, [open]);
  if (!open) return null;
  const itens = Array.isArray(suggestions) ? suggestions : [];
  const codigoDe = entry => {
    const skill = entry && entry.skill ? entry.skill : entry;
    return String(skill && (skill.codigo || skill.code || skill.id) || '');
  };
  const objetosEdmDe = codigo => {
    if (!matrizEdmDados || typeof window.matrizEdmDaHabilidade !== 'function') return [];
    const entrada = window.matrizEdmDaHabilidade(codigo, matrizEdmDados);
    if (!entrada || !Array.isArray(entrada.celulas)) return [];
    const objetos = [];
    entrada.celulas.forEach(celula => {
      if (celula.objeto && !objetos.includes(celula.objeto)) objetos.push(celula.objeto);
    });
    return objetos;
  };
  const temSeloEdm = itens.some(entry => objetosEdmDe(codigoDe(entry)).length > 0);
  return /*#__PURE__*/React.createElement(window.ModalBase, {
    onClose: onClose,
    labelledBy: "connector-title",
    describedBy: "connector-desc",
    size: "lg"
  }, /*#__PURE__*/React.createElement("div", {
    className: "connector-modal-head"
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("h2", {
    id: "connector-title",
    className: "connector-modal-title"
  }, "Conector Transversal Computa\xE7\xE3o"), /*#__PURE__*/React.createElement("p", {
    id: "connector-desc",
    className: "connector-modal-sub"
  }, basketCount, " habilidade(s) da cesta \u2022 sugest\xF5es de BNCC Computa\xE7\xE3o conectadas semanticamente")), /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: onClose,
    "aria-label": "Fechar conector",
    className: "connector-modal-close"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "app-icon",
    "data-icon": "x"
  }))), /*#__PURE__*/React.createElement("div", {
    className: "connector-modal-list",
    "data-testid": "connector-list"
  }, loading ? /*#__PURE__*/React.createElement("p", {
    className: "connector-state"
  }, "Conectando com a cesta\u2026") : error ? /*#__PURE__*/React.createElement("p", {
    className: "connector-state",
    role: "alert"
  }, error) : itens.length === 0 ? /*#__PURE__*/React.createElement("p", {
    className: "connector-state"
  }, "Nenhuma conex\xE3o nova encontrada para a cesta atual. Ajuste as habilidades ou gere novamente.") : itens.map(entry => {
    const skill = entry.skill || entry;
    const codigo = codigoDe(entry);
    const conectaCom = Array.isArray(entry.conectaCom) ? entry.conectaCom : [];
    const objetosEdm = objetosEdmDe(codigo);
    const explicacoes = grafoDados && typeof window.explicacaoConectorGrafo === 'function' ? window.explicacaoConectorGrafo(codigo, conectaCom, grafoDados) : [];
    return /*#__PURE__*/React.createElement("article", {
      key: codigo,
      className: "connector-card",
      "data-code": codigo
    }, /*#__PURE__*/React.createElement("div", {
      className: "connector-card-body"
    }, /*#__PURE__*/React.createElement("div", {
      className: "connector-code-row"
    }, /*#__PURE__*/React.createElement("span", {
      className: "connector-code"
    }, codigo), /*#__PURE__*/React.createElement("span", {
      className: "connector-badge"
    }, "Computa\xE7\xE3o"), objetosEdm.length > 0 && /*#__PURE__*/React.createElement("span", {
      className: "connector-badge connector-badge--edm"
    }, "Matriz EDM (MEC)")), /*#__PURE__*/React.createElement("p", {
      className: "connector-skill-name"
    }, skill.habilidade || skill.nome || ''), objetosEdm.length > 0 && /*#__PURE__*/React.createElement("p", {
      className: "connector-edm-objeto"
    }, "Objeto de aprendizagem: ", objetosEdm.join(' · ')), explicacoes.length > 0 && /*#__PURE__*/React.createElement("p", {
      className: "connector-explicacao"
    }, "conecta porque: ", explicacoes.map(e => `${e.texto} (com ${e.com_codigo} · ${e.fonte})`).join('; ')), conectaCom.length > 0 && /*#__PURE__*/React.createElement("div", {
      className: "connector-links"
    }, /*#__PURE__*/React.createElement("span", null, "conecta com"), conectaCom.map(code => /*#__PURE__*/React.createElement("span", {
      key: code,
      className: "connector-link-chip"
    }, code)))), /*#__PURE__*/React.createElement("button", {
      type: "button",
      onClick: () => onAdd(codigo),
      "aria-label": `Adicionar ${codigo}`,
      className: "connector-add"
    }, "Adicionar"));
  })), temSeloEdm && /*#__PURE__*/React.createElement("p", {
    className: "connector-edm-nota"
  }, "Matriz EDM (MEC/SEB, dez/2026): recorte avaliativo sobre 109 das 141 habilidades de Computa\xE7\xE3o, n\xE3o curr\xEDculo \u2014 o selo n\xE3o muda a ordem das sugest\xF5es."), /*#__PURE__*/React.createElement("div", {
    className: "connector-modal-foot"
  }, /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: onRegenerate,
    className: "btn-catalogo-secondary"
  }, "Gerar novas sugest\xF5es"), /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: onAddAll,
    disabled: loading || itens.length === 0,
    className: "connector-add connector-add-all"
  }, "Adicionar todas")));
};
