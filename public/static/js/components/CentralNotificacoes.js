"use strict";

// Central de Notificações (2026-12-30, pedido de Danilo): sino na
// barra superior direita, entre Instalar e Modo Claro; painel
// dropdown no desktop, folha no celular. TODAS as notificações são
// redigidas pelo Gemini Nano no aparelho — sem Nano disponível, a
// Central abre com estado vazio honesto e contador zero, sem
// redação alternativa. Números/códigos vêm das regras puras de
// js/utils/central-notificacoes.js e a redação é validada contra
// eles antes de aparecer.
//
// Desktop e celular montam o componente ao mesmo tempo (um escondido
// por CSS): o estado vive num store de módulo compartilhado e a
// geração roda uma única vez por professor/semana.
(function () {
  'use strict';

  var store = {
    dono: null,
    estado: null,
    nano: 'verificando',
    // verificando | disponivel | indisponivel
    gerando: false,
    ouvintes: new Set()
  };
  function emitir() {
    store.ouvintes.forEach(function (fn) {
      fn();
    });
  }

  // Ícones dos botões (traço consistente com o sino, 24x24).
  function icone(paths, largura) {
    return /*#__PURE__*/React.createElement("svg", {
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "currentColor",
      strokeWidth: largura || 2.2,
      strokeLinecap: "round",
      strokeLinejoin: "round",
      "aria-hidden": "true"
    }, paths);
  }
  var ICONES = {
    lacunas: icone(/*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("circle", {
      cx: "11",
      cy: "11",
      r: "7"
    }), /*#__PURE__*/React.createElement("path", {
      d: "m21 21-4.3-4.3"
    }))),
    planejar: icone(/*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
      d: "M12 20h9"
    }), /*#__PURE__*/React.createElement("path", {
      d: "M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"
    }))),
    lida: icone(/*#__PURE__*/React.createElement("path", {
      d: "M20 6 9 17l-5-5"
    }), 2.4),
    dispensar: icone(/*#__PURE__*/React.createElement("path", {
      d: "M18 6 6 18M6 6l12 12"
    }), 2.4),
    todas: icone(/*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
      d: "M18 6 7 17l-4-4"
    }), /*#__PURE__*/React.createElement("path", {
      d: "m22 10-7.5 7.5L13 16"
    })), 2.4)
  };
  function lerEstado(dono) {
    try {
      var bruto = localStorage.getItem(window.CentralNotificacoes.chaveArmazenamento(dono));
      if (bruto) {
        var parsed = JSON.parse(bruto);
        if (parsed && Array.isArray(parsed.notificacoes)) {
          parsed.preferencias = Object.assign({
            cobertura: true,
            lacunas: true,
            pedagogica: true
          }, parsed.preferencias || {});
          parsed.geradasPorSemana = parsed.geradasPorSemana || {};
          return parsed;
        }
      }
    } catch (e) {/* armazenamento indisponível: segue em memória */}
    return window.CentralNotificacoes.estadoPadrao();
  }
  function salvar() {
    try {
      localStorage.setItem(window.CentralNotificacoes.chaveArmazenamento(store.dono), JSON.stringify(store.estado));
    } catch (e) {/* sem persistência neste aparelho */}
  }
  function garantirEstado(dono) {
    if (store.dono !== dono || !store.estado) {
      store.dono = dono;
      store.estado = lerEstado(dono);
      store.nano = 'verificando';
      store.gerando = false;
    }
    return store.estado;
  }
  function nanoDisponivel() {
    var chrome = window.ChromeAI;
    if (!chrome || typeof chrome.detectCapabilities !== 'function') {
      return Promise.resolve(false);
    }
    return chrome.detectCapabilities().then(function (caps) {
      var disp = caps && caps.prompt && caps.prompt.availability;
      return disp === 'available' || disp === 'readily';
    }).catch(function () {
      return false;
    });
  }
  function gerarComNano(prompt) {
    return window.ChromeAI.generateWithChromeAI(prompt, 'Você redige notificações pedagógicas curtas em português brasileiro, ' + 'usando somente os fatos fornecidos, sem inventar números nem códigos.');
  }

  // Geração ao abrir o app: máx. 2 novos/semana, só com Nano pronto.
  function talvezGerar(props) {
    if (store.gerando || store.nano !== 'disponivel') return;
    if (!props.catalogo || !props.catalogo.length) return;
    var CN = window.CentralNotificacoes;
    var candidatos = CN.gerarCandidatos({
      turmas: props.turmas,
      planos: props.planos,
      catalogo: props.catalogo
    });
    var novos = CN.selecionarNovos(candidatos, store.estado, new Date());
    if (!novos.length) return;
    store.gerando = true;
    var semana = CN.semanaKey(new Date());
    novos.reduce(function (cadeia, candidato) {
      return cadeia.then(function () {
        return CN.redigirComNano(candidato, gerarComNano).then(function (texto) {
          if (!texto) return; // divergiu 2x: descarta, não mostra
          store.estado.notificacoes.unshift({
            id: candidato.id + '@' + semana,
            candidatoId: candidato.id,
            tipo: candidato.tipo,
            titulo: candidato.titulo,
            texto: texto,
            codigos: candidato.codigos,
            acaoCodigo: candidato.acaoCodigo,
            turmaId: candidato.turmaId,
            disciplina: candidato.disciplina,
            criadaEm: new Date().toISOString(),
            lida: false,
            dispensada: false
          });
          store.estado.geradasPorSemana[semana] = (store.estado.geradasPorSemana[semana] || 0) + 1;
          salvar();
          emitir();
        });
      });
    }, Promise.resolve()).then(function () {
      store.gerando = false;
      emitir();
    }).catch(function () {
      store.gerando = false;
    });
  }
  var ROTULOS_TIPO = {
    cobertura: 'Cobertura da turma',
    lacunas: 'Lacunas BNCC · Computação · RN',
    pedagogica: 'Sugestão pedagógica'
  };
  window.CentralNotificacoesBell = function CentralNotificacoesBell(props) {
    var CN = window.CentralNotificacoes;
    var dono = props.dono || 'local';
    garantirEstado(dono);
    var abertoState = React.useState(false);
    var aberto = abertoState[0];
    var setAberto = abertoState[1];
    var versaoState = React.useState(0);
    var setVersao = versaoState[1];
    var raizRef = React.useRef(null);
    React.useEffect(function () {
      var fn = function () {
        setVersao(function (v) {
          return v + 1;
        });
      };
      store.ouvintes.add(fn);
      return function () {
        store.ouvintes.delete(fn);
      };
    }, []);

    // Detecta o Nano uma vez por professor e gera ao abrir o app.
    React.useEffect(function () {
      if (store.nano !== 'verificando') {
        talvezGerar(props);
        return;
      }
      var cancelado = false;
      nanoDisponivel().then(function (ok) {
        if (cancelado) return;
        store.nano = ok ? 'disponivel' : 'indisponivel';
        emitir();
        if (ok) talvezGerar(props);
      });
      return function () {
        cancelado = true;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [dono, props.catalogo && props.catalogo.length]);

    // Fecha ao clicar fora / Esc.
    React.useEffect(function () {
      if (!aberto) return;
      var aoClicar = function (e) {
        if (raizRef.current && !raizRef.current.contains(e.target)) setAberto(false);
      };
      var aoTeclar = function (e) {
        if (e.key === 'Escape') setAberto(false);
      };
      document.addEventListener('mousedown', aoClicar);
      document.addEventListener('keydown', aoTeclar);
      return function () {
        document.removeEventListener('mousedown', aoClicar);
        document.removeEventListener('keydown', aoTeclar);
      };
    }, [aberto]);
    var estado = store.estado;
    var nanoOk = store.nano === 'disponivel';
    var visiveis = nanoOk ? estado.notificacoes.filter(function (n) {
      return !n.dispensada && estado.preferencias[n.tipo] !== false;
    }) : [];
    var contador = nanoOk ? CN.naoLidas(estado) : 0;
    var atualizar = function (mutar) {
      mutar(store.estado);
      salvar();
      emitir();
    };
    return /*#__PURE__*/React.createElement("div", {
      className: "central-notif",
      ref: raizRef
    }, /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "central-notif-sino",
      "aria-label": contador > 0 ? 'Central de Notificações, ' + contador + ' não lida' + (contador > 1 ? 's' : '') : 'Central de Notificações',
      "aria-haspopup": "dialog",
      "aria-expanded": aberto,
      title: "Central de Notifica\xE7\xF5es",
      onClick: function () {
        setAberto(!aberto);
      }
    }, /*#__PURE__*/React.createElement("svg", {
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "currentColor",
      strokeWidth: "2",
      strokeLinecap: "round",
      strokeLinejoin: "round",
      "aria-hidden": "true"
    }, /*#__PURE__*/React.createElement("path", {
      d: "M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"
    }), /*#__PURE__*/React.createElement("path", {
      d: "M10.3 21a1.94 1.94 0 0 0 3.4 0"
    })), contador > 0 && /*#__PURE__*/React.createElement("span", {
      className: "central-notif-contador",
      "aria-hidden": "true"
    }, contador > 9 ? '9+' : contador)), aberto && /*#__PURE__*/React.createElement("section", {
      className: "central-notif-painel",
      role: "dialog",
      "aria-label": "Central de Notifica\xE7\xF5es"
    }, /*#__PURE__*/React.createElement("header", {
      className: "central-notif-cabecalho"
    }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("h2", null, "Notifica\xE7\xF5es"), /*#__PURE__*/React.createElement("p", null, "Insights das suas turmas, redigidos pelo Gemini Nano")), visiveis.some(function (n) {
      return !n.lida;
    }) && /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "central-notif-acao-secundaria central-notif-marcar-todas",
      onClick: function () {
        atualizar(function (e) {
          e.notificacoes.forEach(function (n) {
            n.lida = true;
          });
        });
      }
    }, ICONES.todas, /*#__PURE__*/React.createElement("span", null, "Marcar todas como lidas"))), store.nano === 'verificando' && /*#__PURE__*/React.createElement("p", {
      className: "central-notif-vazio"
    }, "Verificando o Gemini Nano neste aparelho\u2026"), store.nano === 'indisponivel' && /*#__PURE__*/React.createElement("div", {
      className: "central-notif-vazio"
    }, /*#__PURE__*/React.createElement("p", null, /*#__PURE__*/React.createElement("strong", null, "Insights redigidos pelo Gemini Nano")), /*#__PURE__*/React.createElement("p", null, "N\xE3o dispon\xEDvel neste aparelho/navegador. Quando o Gemini Nano estiver ativo, os insights das suas turmas aparecem aqui.")), nanoOk && visiveis.length === 0 && /*#__PURE__*/React.createElement("p", {
      className: "central-notif-vazio"
    }, "Nenhum insight novo por enquanto. A Central gera no m\xE1ximo 2 por semana, ao abrir o app."), nanoOk && visiveis.length > 0 && /*#__PURE__*/React.createElement("ul", {
      className: "central-notif-lista"
    }, visiveis.map(function (n) {
      return /*#__PURE__*/React.createElement("li", {
        key: n.id,
        className: 'central-notif-card' + (n.lida ? ' lida' : '')
      }, /*#__PURE__*/React.createElement("div", {
        className: "central-notif-card-topo"
      }, /*#__PURE__*/React.createElement("span", {
        className: "central-notif-tipo"
      }, ROTULOS_TIPO[n.tipo] || n.tipo), !n.lida && /*#__PURE__*/React.createElement("span", {
        className: "central-notif-ponto",
        "aria-hidden": "true"
      })), /*#__PURE__*/React.createElement("h3", null, n.titulo), /*#__PURE__*/React.createElement("p", null, n.texto), /*#__PURE__*/React.createElement("div", {
        className: "central-notif-acoes"
      }, n.tipo === 'lacunas' || n.tipo === 'cobertura' ? /*#__PURE__*/React.createElement("button", {
        type: "button",
        className: "central-notif-acao-principal central-notif-acao-tonal",
        onClick: function () {
          atualizar(function (e) {
            var alvo = e.notificacoes.find(function (x) {
              return x.id === n.id;
            });
            if (alvo) alvo.lida = true;
          });
          setAberto(false);
          if (props.onVerLacunas) props.onVerLacunas(n);
        }
      }, ICONES.lacunas, /*#__PURE__*/React.createElement("span", null, "Ver lacunas")) : null, n.acaoCodigo && /*#__PURE__*/React.createElement("button", {
        type: "button",
        className: "central-notif-acao-principal central-notif-acao-destaque",
        onClick: function () {
          atualizar(function (e) {
            var alvo = e.notificacoes.find(function (x) {
              return x.id === n.id;
            });
            if (alvo) alvo.lida = true;
          });
          setAberto(false);
          if (props.onPlanejar) props.onPlanejar(n);
        }
      }, ICONES.planejar, /*#__PURE__*/React.createElement("span", null, "Planejar esta habilidade")), !n.lida && /*#__PURE__*/React.createElement("button", {
        type: "button",
        className: "central-notif-acao-secundaria",
        onClick: function () {
          atualizar(function (e) {
            var alvo = e.notificacoes.find(function (x) {
              return x.id === n.id;
            });
            if (alvo) alvo.lida = true;
          });
        }
      }, ICONES.lida, /*#__PURE__*/React.createElement("span", null, "Marcar como lida")), /*#__PURE__*/React.createElement("button", {
        type: "button",
        className: "central-notif-acao-secundaria",
        onClick: function () {
          atualizar(function (e) {
            var alvo = e.notificacoes.find(function (x) {
              return x.id === n.id;
            });
            if (alvo) alvo.dispensada = true;
          });
        }
      }, ICONES.dispensar, /*#__PURE__*/React.createElement("span", null, "Dispensar"))));
    })), nanoOk && /*#__PURE__*/React.createElement("fieldset", {
      className: "central-notif-preferencias"
    }, /*#__PURE__*/React.createElement("legend", null, "Receber insights de"), CN.TIPOS.map(function (tipo) {
      return /*#__PURE__*/React.createElement("label", {
        key: tipo.id,
        className: "central-notif-pref"
      }, /*#__PURE__*/React.createElement("span", null, tipo.rotulo), /*#__PURE__*/React.createElement("input", {
        type: "checkbox",
        role: "switch",
        checked: estado.preferencias[tipo.id] !== false,
        onChange: function (e) {
          var ligado = e.target.checked;
          atualizar(function (est) {
            est.preferencias[tipo.id] = ligado;
          });
        }
      }));
    }), /*#__PURE__*/React.createElement("p", null, "Todas as notifica\xE7\xF5es s\xE3o redigidas pelo Gemini Nano no pr\xF3prio aparelho, no m\xE1ximo 2 novas por semana."))));
  };
})();
