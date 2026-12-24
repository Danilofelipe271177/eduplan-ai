// ============================================================
// BANCO DOCENTEIA — sincronização com a planilha via ponte
// Fase 2 (2026-12-23): logado, planos/turmas/diário (materiais
// vão dentro do plano) carregam em lote da ponte e toda
// criação/edição/exclusão grava nela, com fila offline
// persistida por usuário. O isolamento é do script-ponte: ele
// injeta o dono da sessão e nunca aceita owner do cliente.
// Visitante não usa esta camada (segue 100% local).
// ============================================================
(function () {
  var ENTIDADES = ['planos', 'turmas', 'diario'];
  var FILA_PREFIXO = 'docenteia_fila_sync_';
  var DONO_KEY = 'docenteia_dados_dono';
  var DEBOUNCE_MS = 1200;

  function clone(v) {
    return v == null ? v : JSON.parse(JSON.stringify(v));
  }
  function mesmoItem(a, b) {
    return JSON.stringify(a) === JSON.stringify(b);
  }
  function lista(v) {
    return (Array.isArray(v) ? v : []).filter(function (i) { return i && i.id; });
  }

  // ---- Compartilhamento: nível de acesso do plano neste aparelho ----
  // O metadado _compartilhamento é só de exibição/proteção no cliente;
  // quem manda é o script-ponte (dono/nível derivados da sessão).
  // Plano sem metadado = plano próprio (visitante ou dono).
  var NIVEIS = { visualizar: 1, comentar: 2, editar: 3, dono: 4 };
  var ROTULOS_NIVEL = {
    visualizar: 'Pode visualizar', comentar: 'Pode comentar',
    editar: 'Pode editar', dono: 'Dono'
  };
  function nivelDoPlano(item) {
    var meta = item && item._compartilhamento;
    return meta && NIVEIS[meta.nivel] ? meta.nivel : 'dono';
  }
  function ehCompartilhadoComigo(item) { return nivelDoPlano(item) !== 'dono'; }
  function podeEditarPlano(item) { return NIVEIS[nivelDoPlano(item)] >= NIVEIS.editar; }
  function podeComentarPlano(item) { return NIVEIS[nivelDoPlano(item)] >= NIVEIS.comentar; }

  // Item do app -> linha da planilha (colunas de índice + JSON inteiro).
  // O metadado de compartilhamento nunca sobe dentro do JSON.
  function itemParaLinha(entidade, item) {
    var limpo = clone(item) || {};
    delete limpo._compartilhamento;
    var linha = { id: String(item.id), dados_json: JSON.stringify(limpo) };
    if (entidade === 'planos') {
      linha.titulo = item.tema || item.title || item.titulo || '';
      linha.disciplina = item.disciplina || '';
      linha.turma_id = item.class_id || item.turma_id || '';
      linha.criado_em = item.created_at || item.criado_em || '';
    } else if (entidade === 'turmas') {
      linha.nome = item.name || item.nome || '';
      linha.disciplina = item.subject || item.disciplina || '';
      linha.serie = item.grade || item.serie || '';
    } else if (entidade === 'diario') {
      linha.turma_id = item.class_id || item.turma_id || '';
      linha.data = item.date || item.data || '';
    }
    return linha;
  }

  // Linha da planilha -> item do app. dados_json é a fonte; colunas
  // servem de reserva se o JSON estiver ausente/corrompido.
  function linhaParaItem(entidade, linha) {
    if (!linha || !linha.id) return null;
    try {
      var item = JSON.parse(linha.dados_json || '');
      if (item && typeof item === 'object') {
        if (!item.id) item.id = linha.id;
        delete item._compartilhamento;
        // Metadado da ponte: nível de acesso + dono (compartilhado
        // comigo) ou nº de pessoas (meu plano compartilhado).
        if (linha._acesso && linha._acesso !== 'dono') {
          item._compartilhamento = {
            nivel: linha._acesso,
            donoNome: linha._dono_nome || '',
            donoEmail: linha._dono_email || ''
          };
        } else if (Number(linha._compartilhado_com || 0) > 0) {
          item._compartilhamento = {
            nivel: 'dono',
            compartilhadoCom: Number(linha._compartilhado_com)
          };
        }
        return item;
      }
    } catch (e) { /* cai para as colunas */ }
    if (entidade === 'planos') {
      return { id: linha.id, tema: linha.titulo || '', disciplina: linha.disciplina || '',
        class_id: linha.turma_id || '' };
    }
    if (entidade === 'turmas') {
      return { id: linha.id, name: linha.nome || '', subject: linha.disciplina || '',
        grade: linha.serie || '' };
    }
    return { id: linha.id, class_id: linha.turma_id || '', date: linha.data || '' };
  }

  function carimbo(item) {
    var bruto = item && (item.updated_at || item.atualizado_em || item.created_at || item.criado_em || item.date || item.data);
    var t = bruto ? Date.parse(bruto) : NaN;
    return isNaN(t) ? 0 : t;
  }

  // Mescla remoto (planilha) com local importável:
  // - só no remoto: entra;
  // - só no local: entra e sobe (importação/migração);
  // - nos dois e diferente: vence o carimbo mais novo; local mais
  //   novo sobe, remoto mais novo (ou empate) fica.
  function mesclar(remotos, locais) {
    var porId = {};
    var ordem = [];
    lista(remotos).forEach(function (item) {
      porId[item.id] = item; ordem.push(item.id);
    });
    var subir = [];
    lista(locais).forEach(function (item) {
      var remoto = porId[item.id];
      if (!remoto) {
        porId[item.id] = item; ordem.push(item.id); subir.push(item);
      } else if (!mesmoItem(remoto, item) && carimbo(item) > carimbo(remoto)) {
        porId[item.id] = item; subir.push(item);
      }
    });
    return {
      itens: ordem.map(function (id) { return porId[id]; }),
      subir: subir
    };
  }

  // Diferença entre a foto anterior e a atual: o que gravar/excluir.
  function diferenca(anterior, atual) {
    var antes = {};
    lista(anterior).forEach(function (i) { antes[i.id] = i; });
    var agora = {};
    lista(atual).forEach(function (i) { agora[i.id] = i; });
    var salvar = lista(atual).filter(function (i) {
      return !antes[i.id] || !mesmoItem(antes[i.id], i);
    });
    var excluir = Object.keys(antes).filter(function (id) { return !agora[id]; });
    return { salvar: salvar, excluir: excluir };
  }

  function criarMotor(deps) {
    deps = deps || {};
    var conta = deps.conta || window.DocenteConta;
    var storage = deps.storage || window.localStorage;
    // Outbox no IndexedDB (Dexie) quando disponível; sem ele, a fila
    // segue no localStorage como antes. estaOnline injetável p/ teste.
    var filaStore = deps.filaStore || null;
    var estaOnline = deps.estaOnline || function () {
      return typeof navigator === 'undefined' || navigator.onLine !== false;
    };
    var debounceMs = deps.debounceMs != null ? deps.debounceMs : DEBOUNCE_MS;
    var aoMudarEstado = deps.aoMudarEstado || function () {};

    var usuarioId = '';
    var fila = [];
    var processando = false;
    var timer = null;
    var estado = { fase: 'visitante', pendentes: 0, mensagem: '' };

    function emitir(fase, mensagem) {
      estado = { fase: fase, pendentes: fila.length, mensagem: mensagem || '' };
      aoMudarEstado(clone(estado));
    }
    function chaveFila() { return FILA_PREFIXO + usuarioId; }
    var guardandoFila = Promise.resolve();
    function guardarFila() {
      if (!usuarioId) return;
      var donoFila = usuarioId;
      var foto = clone(fila);
      if (filaStore) {
        // Escrita serializada: fechar o navegador logo após editar
        // não pode gravar uma foto velha por cima da nova.
        guardandoFila = guardandoFila.then(function () {
          return filaStore.guardarFila(donoFila, foto);
        }).then(function (ok) {
          if (!ok) {
            try { storage.setItem(FILA_PREFIXO + donoFila, JSON.stringify(foto)); } catch (e) {}
          }
        }).catch(function () {});
        return;
      }
      try { storage.setItem(chaveFila(), JSON.stringify(fila)); } catch (e) {}
    }
    function carregarFilaLocal() {
      try {
        var bruto = storage.getItem(chaveFila());
        fila = bruto ? JSON.parse(bruto) : [];
        if (!Array.isArray(fila)) fila = [];
      } catch (e) { fila = []; }
    }
    function carregarFila() {
      if (!filaStore) { carregarFilaLocal(); return Promise.resolve(); }
      return filaStore.lerFila(usuarioId, chaveFila()).then(function (operacoes) {
        if (Array.isArray(operacoes)) fila = operacoes;
        else carregarFilaLocal(); // IndexedDB indisponível: fonte antiga
      }).catch(function () { carregarFilaLocal(); });
    }

    // Enfileira coalescendo por entidade+id: a última intenção vence
    // (editar depois de excluir vira salvar; excluir depois de editar
    // vira excluir) — nada se perde se a ponte estiver fora do ar.
    function enfileirar(operacoes) {
      operacoes.forEach(function (op) {
        fila = fila.filter(function (f) {
          return !(f.entidade === op.entidade && f.id === op.id);
        });
        fila.push(op);
      });
      guardarFila();
      agendar();
    }
    function agendar() {
      if (!usuarioId || !fila.length) return;
      if (!estaOnline()) { emitir('offline'); return; }
      emitir(processando ? 'salvando' : 'pendente');
      if (timer) clearTimeout(timer);
      timer = setTimeout(processar, debounceMs);
    }

    function processar() {
      if (processando || !usuarioId || !fila.length) return Promise.resolve();
      if (!estaOnline()) { emitir('offline'); return Promise.resolve(); }
      processando = true;
      emitir('salvando');
      var op = fila[0];
      var chamada = op.tipo === 'excluir'
        ? conta.excluir(op.entidade, op.id)
        : conta.salvar(op.entidade, itemParaLinha(op.entidade, op.item));
      return chamada.then(function () {
        // Remove só se ninguém coalesceu uma intenção mais nova no meio.
        if (fila[0] === op) fila.shift();
        guardarFila();
        processando = false;
        if (fila.length) return processar();
        emitir('salvo');
      }).catch(function (e) {
        processando = false;
        guardarFila();
        if (!estaOnline()) emitir('offline');
        else emitir('erro', (e && e.message) || 'Não foi possível sincronizar.');
        // Fila fica guardada: tentar de novo é manual ou no próximo
        // login/edição — sem loop martelando a ponte.
      });
    }

    return {
      estado: function () { return clone(estado); },

      // Carrega tudo em lote, mescla com o local importável e
      // enfileira o que precisa subir. Devolve {planos, turmas, diario}.
      iniciar: function (usuario, locais) {
        usuarioId = usuario && usuario.id ? String(usuario.id) : '';
        if (!usuarioId) return Promise.reject(new Error('Sessão sem usuário.'));
        emitir('carregando');
        return carregarFila().then(function () {
          return conta.listarTudo();
        }).then(function (data) {
          var resultado = {};
          var operacoes = [];
          ENTIDADES.forEach(function (entidade) {
            var remotos = (data[entidade] || [])
              .map(function (linha) { return linhaParaItem(entidade, linha); })
              .filter(Boolean);
            // Plano compartilhado comigo em cache local nunca é
            // "importado" como próprio: quem manda é a ponte.
            var locaisEntidade = (locais || {})[entidade];
            if (entidade === 'planos') {
              locaisEntidade = lista(locaisEntidade).filter(function (item) {
                return !ehCompartilhadoComigo(item);
              });
            }
            var mescla = mesclar(remotos, locaisEntidade);
            resultado[entidade] = mescla.itens;
            mescla.subir.forEach(function (item) {
              operacoes.push({ tipo: 'salvar', entidade: entidade, id: String(item.id), item: clone(item) });
            });
          });
          if (operacoes.length) enfileirar(operacoes);
          else if (fila.length) agendar();
          else emitir('salvo');
          return resultado;
        }).catch(function (e) {
          // Offline na abertura: o cache local (IndexedDB) é a tela;
          // a fila guardada drena quando a conexão voltar.
          if (!estaOnline()) emitir('offline');
          else emitir('erro', (e && e.message) || 'Não foi possível carregar seus dados.');
          throw e;
        });
      },

      // Registra a mudança de uma entidade (foto anterior -> atual).
      registrar: function (entidade, anterior, atual) {
        if (!usuarioId || ENTIDADES.indexOf(entidade) < 0) return;
        var diff = diferenca(anterior, atual);
        var antesPorId = {};
        lista(anterior).forEach(function (i) { antesPorId[i.id] = i; });
        var operacoes = diff.salvar.filter(function (item) {
          // Visualizar/comentar não grava plano alheio (a ponte também
          // recusa); editar grava no plano do dono.
          return entidade !== 'planos' || podeEditarPlano(item);
        }).map(function (item) {
          return { tipo: 'salvar', entidade: entidade, id: String(item.id), item: clone(item) };
        }).concat(diff.excluir.filter(function (id) {
          // Só o dono exclui: sumir da minha lista um plano
          // compartilhado comigo nunca apaga o plano do dono.
          return entidade !== 'planos' || !ehCompartilhadoComigo(antesPorId[id]);
        }).map(function (id) {
          return { tipo: 'excluir', entidade: entidade, id: String(id) };
        }));
        if (operacoes.length) enfileirar(operacoes);
      },

      tentarNovamente: function () {
        if (timer) clearTimeout(timer);
        return processar();
      },

      // Logout/troca de usuário: para de processar, mas a fila fica
      // guardada sob o dono para o próximo login dele.
      parar: function () {
        if (timer) clearTimeout(timer);
        timer = null;
        usuarioId = '';
        fila = [];
        emitir('visitante');
      }
    };
  }

  // Dono dos dados locais neste navegador: 'visitante' ou usuario_id.
  // É o que impede importar os planos de um professor para a conta
  // de outro no mesmo aparelho (escola: computador compartilhado).
  function donoLocal() {
    try { return window.localStorage.getItem(DONO_KEY) || 'visitante'; }
    catch (e) { return 'visitante'; }
  }
  function marcarDonoLocal(dono) {
    try { window.localStorage.setItem(DONO_KEY, dono || 'visitante'); } catch (e) {}
  }

  window.DocenteBanco = {
    ENTIDADES: ENTIDADES,
    NIVEIS: NIVEIS,
    ROTULOS_NIVEL: ROTULOS_NIVEL,
    nivelDoPlano: nivelDoPlano,
    ehCompartilhadoComigo: ehCompartilhadoComigo,
    podeEditarPlano: podeEditarPlano,
    podeComentarPlano: podeComentarPlano,
    itemParaLinha: itemParaLinha,
    linhaParaItem: linhaParaItem,
    mesclar: mesclar,
    diferenca: diferenca,
    criarMotor: criarMotor,
    donoLocal: donoLocal,
    marcarDonoLocal: marcarDonoLocal
  };
})();
