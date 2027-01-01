"use strict";

// ============================================================
// BOAS-VINDAS DOCENTEIA — página inicial da primeira abertura
// (2026-12-23, pedido do Danilo: "página de cadastro inicial
// bem bonita, quando abrir a primeira vez").
//
// Aparece só na primeira abertura: sem sessão e sem ter
// dispensado antes. Não prende o usuário — "Explorar sem
// conta" segue para o Explorador e a escolha fica lembrada;
// o caminho de volta é o botão Entrar do app. Logado nunca vê.
// Números conferidos no acervo: 2.330 habilidades no total,
// 609 próprias das Diretrizes do RN, 141 do Complemento
// BNCC Computação.
// ============================================================
(function () {
  var CHAVE_DISPENSA = 'docenteia_boas_vindas_vista';
  function dispensada() {
    try {
      return localStorage.getItem(CHAVE_DISPENSA) === '1';
    } catch (e) {
      return false;
    }
  }
  function marcarVista() {
    try {
      localStorage.setItem(CHAVE_DISPENSA, '1');
    } catch (e) {/* sem armazenamento: mostra de novo, sem prender */}
  }

  // Decisão pura de exibição (testável sem montar a tela).
  function deveMostrar(opcoes) {
    var o = opcoes || {};
    if (o.authUser) return false; // logado nunca vê
    if (o.temToken) return false; // sessão guardada restaurando
    if (o.dispensada) return false; // já viu/dispensou
    return true;
  }
  window.BoasVindas = {
    CHAVE_DISPENSA: CHAVE_DISPENSA,
    dispensada: dispensada,
    marcarVista: marcarVista,
    deveMostrar: deveMostrar
  };
  var DESTAQUES = [{
    icone: 'book-open',
    titulo: 'Planeje com BNCC e Diretrizes do RN',
    texto: 'Busque habilidades, monte a cesta da aula e gere o plano alinhado ao currículo da rede.'
  }, {
    icone: 'notebook',
    titulo: 'Caderno pedagógico das suas turmas',
    texto: 'Turmas, diário de bordo, grafo de conexões e cobertura curricular num lugar só.'
  }, {
    icone: 'sparkle',
    titulo: 'Materiais de apoio para a aula',
    texto: 'Atividades, dever de casa e avaliações gerados a partir do seu plano, prontos para usar.'
  }];
  var NUMEROS = [{
    valor: '2.330',
    rotulo: 'habilidades no acervo'
  }, {
    valor: '609',
    rotulo: 'das Diretrizes do RN'
  }, {
    valor: '141',
    rotulo: 'de Computação (BNCC)'
  }];
  window.WelcomeScreen = function WelcomeScreen({
    onCriarConta,
    onEntrar,
    onExplorar
  }) {
    var botaoPrincipalRef = React.useRef(null);
    React.useEffect(function () {
      if (botaoPrincipalRef.current) botaoPrincipalRef.current.focus();
      function aoTeclar(e) {
        if (e.key === 'Escape') onExplorar();
      }
      document.addEventListener('keydown', aoTeclar);
      return function () {
        document.removeEventListener('keydown', aoTeclar);
      };
    }, [onExplorar]);
    return /*#__PURE__*/React.createElement("div", {
      className: "bv-overlay",
      role: "dialog",
      "aria-modal": "true",
      "aria-labelledby": "bv-titulo"
    }, /*#__PURE__*/React.createElement("div", {
      className: "bv-card"
    }, /*#__PURE__*/React.createElement("section", {
      className: "bv-hero",
      "aria-label": "DocenteIA"
    }, /*#__PURE__*/React.createElement("div", {
      className: "bv-marca"
    }, /*#__PURE__*/React.createElement("img", {
      src: "app-logo.png",
      alt: "",
      className: "bv-logo",
      width: "72",
      height: "72"
    }), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("p", {
      className: "bv-marca-nome"
    }, "DocenteIA"), /*#__PURE__*/React.createElement("p", {
      className: "bv-marca-sub"
    }, "Planos de aula inteligentes"))), /*#__PURE__*/React.createElement("h1", {
      id: "bv-titulo",
      className: "bv-titulo"
    }, "Sua pr\xF3xima aula, planejada com o curr\xEDculo da rede."), /*#__PURE__*/React.createElement("p", {
      className: "bv-subtitulo"
    }, "Feita para o professor da rede p\xFAblica do Rio Grande do Norte: BNCC, Diretrizes do RN e Educação Digital e Midiática no mesmo lugar."), /*#__PURE__*/React.createElement("dl", {
      className: "bv-numeros"
    }, NUMEROS.map(function (n) {
      return /*#__PURE__*/React.createElement("div", {
        key: n.rotulo,
        className: "bv-numero"
      }, /*#__PURE__*/React.createElement("dt", {
        className: "bv-numero-valor"
      }, n.valor), /*#__PURE__*/React.createElement("dd", {
        className: "bv-numero-rotulo"
      }, n.rotulo));
    }))), /*#__PURE__*/React.createElement("section", {
      className: "bv-conteudo"
    }, /*#__PURE__*/React.createElement("ul", {
      className: "bv-destaques"
    }, DESTAQUES.map(function (d) {
      return /*#__PURE__*/React.createElement("li", {
        key: d.titulo,
        className: "bv-destaque"
      }, /*#__PURE__*/React.createElement("span", {
        className: "bv-destaque-icone",
        "aria-hidden": "true"
      }, /*#__PURE__*/React.createElement("span", {
        className: "app-icon",
        "data-icon": d.icone
      })), /*#__PURE__*/React.createElement("span", null, /*#__PURE__*/React.createElement("strong", {
        className: "bv-destaque-titulo"
      }, d.titulo), /*#__PURE__*/React.createElement("span", {
        className: "bv-destaque-texto"
      }, d.texto)));
    })), /*#__PURE__*/React.createElement("div", {
      className: "bv-acoes"
    }, /*#__PURE__*/React.createElement("button", {
      type: "button",
      ref: botaoPrincipalRef,
      onClick: onCriarConta,
      className: "bv-btn bv-btn--primario"
    }, "Criar minha conta", /*#__PURE__*/React.createElement("span", {
      "aria-hidden": "true",
      className: "app-icon",
      "data-icon": "arrow-right"
    })), /*#__PURE__*/React.createElement("button", {
      type: "button",
      onClick: onEntrar,
      className: "bv-btn bv-btn--secundario"
    }, "J\xE1 tenho conta"), /*#__PURE__*/React.createElement("button", {
      type: "button",
      onClick: onExplorar,
      className: "bv-btn bv-btn--fantasma"
    }, "Explorar sem conta")), /*#__PURE__*/React.createElement("p", {
      className: "bv-nota"
    }, "Conta gratuita com seu e-mail institucional ", /*#__PURE__*/React.createElement("strong", null, "@educar.rn.gov.br"), ". Sem conta, voc\xEA consulta o Explorador Curricular normalmente."))));
  };
})();
