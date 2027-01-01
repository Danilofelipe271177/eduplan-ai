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
    nano: 'verificando', // verificando | disponivel | indisponivel
    gerando: false,
    ouvintes: new Set()
  };

  function emitir() {
    store.ouvintes.forEach(function (fn) { fn(); });
  }

  // Ícones dos botões (traço consistente com o sino, 24x24).
  function icone(paths, largura) {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"
        strokeWidth={largura || 2.2} strokeLinecap="round"
        strokeLinejoin="round" aria-hidden="true">{paths}</svg>
    );
  }
  var ICONES = {
    lacunas: icone(<React.Fragment>
      <circle cx="11" cy="11" r="7" /><path d="m21 21-4.3-4.3" />
    </React.Fragment>),
    planejar: icone(<React.Fragment>
      <path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
    </React.Fragment>),
    lida: icone(<path d="M20 6 9 17l-5-5" />, 2.4),
    dispensar: icone(<path d="M18 6 6 18M6 6l12 12" />, 2.4),
    todas: icone(<React.Fragment>
      <path d="M18 6 7 17l-4-4" /><path d="m22 10-7.5 7.5L13 16" />
    </React.Fragment>, 2.4)
  };

  function lerEstado(dono) {
    try {
      var bruto = localStorage.getItem(window.CentralNotificacoes.chaveArmazenamento(dono));
      if (bruto) {
        var parsed = JSON.parse(bruto);
        if (parsed && Array.isArray(parsed.notificacoes)) {
          parsed.preferencias = Object.assign(
            { cobertura: true, lacunas: true, pedagogica: true, 'matriz-edm': true }, parsed.preferencias || {});
          parsed.geradasPorSemana = parsed.geradasPorSemana || {};
          return parsed;
        }
      }
    } catch (e) { /* armazenamento indisponível: segue em memória */ }
    return window.CentralNotificacoes.estadoPadrao();
  }

  function salvar() {
    try {
      localStorage.setItem(
        window.CentralNotificacoes.chaveArmazenamento(store.dono),
        JSON.stringify(store.estado));
    } catch (e) { /* sem persistência neste aparelho */ }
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
    }).catch(function () { return false; });
  }

  function gerarComNano(prompt) {
    return window.ChromeAI.generateWithChromeAI(
      prompt,
      'Você redige notificações pedagógicas curtas em português brasileiro, ' +
      'usando somente os fatos fornecidos, sem inventar números nem códigos.'
    );
  }

  // Geração ao abrir o app: máx. 2 novos/semana, só com Nano pronto.
  function talvezGerar(props) {
    if (store.gerando || store.nano !== 'disponivel') return;
    if (!props.catalogo || !props.catalogo.length) return;
    var CN = window.CentralNotificacoes;
    // Fase 5: camada da Matriz EDM sob demanda (só com Nano pronto);
    // sem ela, o candidato EDM simplesmente não nasce.
    var carregarMatriz = (typeof window.loadMatrizEdm === 'function')
      ? window.loadMatrizEdm().catch(function () { return null; })
      : Promise.resolve(null);
    carregarMatriz.then(function (matrizEdm) {
    if (store.gerando) return;
    var candidatos = CN.gerarCandidatos({
      turmas: props.turmas, planos: props.planos, catalogo: props.catalogo,
      matrizEdm: matrizEdm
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
          store.estado.geradasPorSemana[semana] =
            (store.estado.geradasPorSemana[semana] || 0) + 1;
          salvar();
          emitir();
        });
      });
    }, Promise.resolve()).then(function () {
      store.gerando = false;
      emitir();
    }).catch(function () { store.gerando = false; });
    });
  }

  var ROTULOS_TIPO = {
    cobertura: 'Cobertura da turma',
    lacunas: 'Lacunas BNCC · Computação · RN',
    pedagogica: 'Sugestão pedagógica',
    'matriz-edm': 'Matriz EDM (MEC) · objeto de aprendizagem'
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
      var fn = function () { setVersao(function (v) { return v + 1; }); };
      store.ouvintes.add(fn);
      return function () { store.ouvintes.delete(fn); };
    }, []);

    // Detecta o Nano uma vez por professor e gera ao abrir o app.
    React.useEffect(function () {
      if (store.nano !== 'verificando') { talvezGerar(props); return; }
      var cancelado = false;
      nanoDisponivel().then(function (ok) {
        if (cancelado) return;
        store.nano = ok ? 'disponivel' : 'indisponivel';
        emitir();
        if (ok) talvezGerar(props);
      });
      return function () { cancelado = true; };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [dono, props.catalogo && props.catalogo.length]);

    // Fecha ao clicar fora / Esc.
    React.useEffect(function () {
      if (!aberto) return;
      var aoClicar = function (e) {
        if (raizRef.current && !raizRef.current.contains(e.target)) setAberto(false);
      };
      var aoTeclar = function (e) { if (e.key === 'Escape') setAberto(false); };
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

    return (
      <div className="central-notif" ref={raizRef}>
        <button
          type="button"
          className="central-notif-sino"
          aria-label={contador > 0
            ? 'Central de Notificações, ' + contador + ' não lida' + (contador > 1 ? 's' : '')
            : 'Central de Notificações'}
          aria-haspopup="dialog"
          aria-expanded={aberto}
          title="Central de Notificações"
          onClick={function () { setAberto(!aberto); }}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
            strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
            <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
          </svg>
          {contador > 0 && (
            <span className="central-notif-contador" aria-hidden="true">
              {contador > 9 ? '9+' : contador}
            </span>
          )}
        </button>

        {aberto && (
          <section className="central-notif-painel" role="dialog" aria-label="Central de Notificações">
            <header className="central-notif-cabecalho">
              <div>
                <h2>Notificações</h2>
                <p>Insights das suas turmas, redigidos pelo Gemini Nano</p>
              </div>
              {visiveis.some(function (n) { return !n.lida; }) && (
                <button type="button" className="central-notif-acao-secundaria central-notif-marcar-todas"
                  onClick={function () {
                    atualizar(function (e) {
                      e.notificacoes.forEach(function (n) { n.lida = true; });
                    });
                  }}>
                  {ICONES.todas}<span>Marcar todas como lidas</span>
                </button>
              )}
            </header>

            {store.nano === 'verificando' && (
              <p className="central-notif-vazio">Verificando o Gemini Nano neste aparelho…</p>
            )}

            {store.nano === 'indisponivel' && (
              <div className="central-notif-vazio">
                <p><strong>Insights redigidos pelo Gemini Nano</strong></p>
                <p>Não disponível neste aparelho/navegador. Quando o Gemini Nano
                  estiver ativo, os insights das suas turmas aparecem aqui.</p>
              </div>
            )}

            {nanoOk && visiveis.length === 0 && (
              <p className="central-notif-vazio">
                Nenhum insight novo por enquanto. A Central gera no máximo
                2 por semana, ao abrir o app.
              </p>
            )}

            {nanoOk && visiveis.length > 0 && (
              <ul className="central-notif-lista">
                {visiveis.map(function (n) {
                  return (
                    <li key={n.id} className={'central-notif-card' + (n.lida ? ' lida' : '')}>
                      <div className="central-notif-card-topo">
                        <span className="central-notif-tipo">{ROTULOS_TIPO[n.tipo] || n.tipo}</span>
                        {!n.lida && <span className="central-notif-ponto" aria-hidden="true" />}
                      </div>
                      <h3>{n.titulo}</h3>
                      <p>{n.texto}</p>
                      <div className="central-notif-acoes">
                        {n.tipo === 'lacunas' || n.tipo === 'cobertura' || n.tipo === 'matriz-edm' ? (
                          <button type="button" className="central-notif-acao-principal central-notif-acao-tonal"
                            onClick={function () {
                              atualizar(function (e) {
                                var alvo = e.notificacoes.find(function (x) { return x.id === n.id; });
                                if (alvo) alvo.lida = true;
                              });
                              setAberto(false);
                              if (props.onVerLacunas) props.onVerLacunas(n);
                            }}>
                            {ICONES.lacunas}<span>Ver lacunas</span>
                          </button>
                        ) : null}
                        {n.acaoCodigo && (
                          <button type="button" className="central-notif-acao-principal central-notif-acao-destaque"
                            onClick={function () {
                              atualizar(function (e) {
                                var alvo = e.notificacoes.find(function (x) { return x.id === n.id; });
                                if (alvo) alvo.lida = true;
                              });
                              setAberto(false);
                              if (props.onPlanejar) props.onPlanejar(n);
                            }}>
                            {ICONES.planejar}<span>Planejar esta habilidade</span>
                          </button>
                        )}
                        {!n.lida && (
                          <button type="button" className="central-notif-acao-secundaria"
                            onClick={function () {
                              atualizar(function (e) {
                                var alvo = e.notificacoes.find(function (x) { return x.id === n.id; });
                                if (alvo) alvo.lida = true;
                              });
                            }}>
                            {ICONES.lida}<span>Marcar como lida</span>
                          </button>
                        )}
                        <button type="button" className="central-notif-acao-secundaria"
                          onClick={function () {
                            atualizar(function (e) {
                              var alvo = e.notificacoes.find(function (x) { return x.id === n.id; });
                              if (alvo) alvo.dispensada = true;
                            });
                          }}>
                          {ICONES.dispensar}<span>Dispensar</span>
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}

            {nanoOk && (
              <fieldset className="central-notif-preferencias">
                <legend>Receber insights de</legend>
                {CN.TIPOS.map(function (tipo) {
                  return (
                    <label key={tipo.id} className="central-notif-pref">
                      <span>{tipo.rotulo}</span>
                      <input
                        type="checkbox"
                        role="switch"
                        checked={estado.preferencias[tipo.id] !== false}
                        onChange={function (e) {
                          var ligado = e.target.checked;
                          atualizar(function (est) { est.preferencias[tipo.id] = ligado; });
                        }}
                      />
                    </label>
                  );
                })}
                <p>Todas as notificações são redigidas pelo Gemini Nano no
                  próprio aparelho, no máximo 2 novas por semana.</p>
              </fieldset>
            )}
          </section>
        )}
      </div>
    );
  };
})();
