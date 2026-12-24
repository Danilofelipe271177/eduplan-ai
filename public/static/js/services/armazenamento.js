// ============================================================
// ARMAZENAMENTO LOCAL DOCENTEIA — IndexedDB via Dexie.js
// Dexie 4.0.11 (Apache-2.0) vendorizado em js/vendor/dexie.min.js
// (94 KB, ~30 KB gzip), carregado sob demanda no primeiro uso —
// não pesa o carregamento inicial, sem CDN, CSP intacta.
//
// Guarda, sempre chaveado pelo dono ('visitante' ou usuario_id):
// - cache de planos/turmas/diário (antes: localStorage + IndexedDB
//   cru sem dono, que vazava entre professores no mesmo aparelho);
// - fila de sincronização (outbox) de cada professor, que sobrevive
//   a fechar o navegador offline e drena ao reconectar.
//
// Migração: na primeira abertura, o localStorage antigo é copiado
// para o IndexedDB, conferido e só então apagado. Se o Dexie ou o
// IndexedDB falharem, tudo cai para o localStorage de antes — o
// comportamento aprovado nunca quebra por causa desta camada.
// ============================================================
(function () {
  var VENDOR_SRC = './static/js/vendor/dexie.min.js?v=4.0.11';
  var ENTIDADES = ['planos', 'turmas', 'diario'];

  function clone(v) {
    return v == null ? v : JSON.parse(JSON.stringify(v));
  }

  function carregarDexiePadrao() {
    if (window.Dexie) return Promise.resolve(window.Dexie);
    return new Promise(function (resolve, reject) {
      if (typeof document === 'undefined' || !window.indexedDB) {
        reject(new Error('IndexedDB indisponível'));
        return;
      }
      var script = document.createElement('script');
      script.src = VENDOR_SRC;
      script.onload = function () {
        if (window.Dexie) resolve(window.Dexie);
        else reject(new Error('bundle do Dexie sem global Dexie'));
      };
      script.onerror = function () { reject(new Error('falha ao carregar o Dexie')); };
      document.head.appendChild(script);
    });
  }

  function criarArmazenamento(deps) {
    deps = deps || {};
    var carregarDexie = deps.carregarDexie || carregarDexiePadrao;
    var storage = deps.storage || window.localStorage;
    var dbPromise = null;
    var indisponivel = false;

    function db() {
      if (indisponivel) return Promise.resolve(null);
      if (!dbPromise) {
        dbPromise = carregarDexie().then(function (Dexie) {
          var instancia = new Dexie('docenteia_offline');
          instancia.version(1).stores({
            dados: 'chave, dono',
            fila: 'usuarioId',
            meta: 'chave'
          });
          return instancia.open().then(function () { return instancia; });
        }).catch(function () {
          // Falha não fica cacheada para sempre dentro da sessão se
          // for transitória de rede do vendor; mas IndexedDB negado
          // (modo privado antigo) não adianta martelar.
          indisponivel = true;
          dbPromise = null;
          return null;
        });
      }
      return dbPromise;
    }

    function chaveDados(dono, entidade) {
      return String(dono || 'visitante') + '|' + entidade;
    }

    var api = {
      disponivel: function () {
        return db().then(function (instancia) { return !!instancia; });
      },

      salvarCache: function (dono, entidade, itens) {
        return db().then(function (instancia) {
          if (!instancia) return false;
          return instancia.dados.put({
            chave: chaveDados(dono, entidade),
            dono: String(dono || 'visitante'),
            entidade: entidade,
            itens: clone(Array.isArray(itens) ? itens : []),
            atualizadoEm: new Date().toISOString()
          }).then(function () { return true; });
        }).catch(function () { return false; });
      },

      lerCache: function (dono, entidade) {
        return db().then(function (instancia) {
          if (!instancia) return null;
          return instancia.dados.get(chaveDados(dono, entidade)).then(function (linha) {
            return linha && Array.isArray(linha.itens) ? clone(linha.itens) : null;
          });
        }).catch(function () { return null; });
      },

      guardarFila: function (usuarioId, fila) {
        return db().then(function (instancia) {
          if (!instancia) return false;
          return instancia.fila.put({
            usuarioId: String(usuarioId),
            operacoes: clone(Array.isArray(fila) ? fila : []),
            atualizadoEm: new Date().toISOString()
          }).then(function () { return true; });
        }).catch(function () { return false; });
      },

      // Lê a fila do professor; se ainda estiver no localStorage
      // (versão anterior), migra: copia, confere e só então apaga.
      lerFila: function (usuarioId, chaveLocalStorage) {
        return db().then(function (instancia) {
          if (!instancia) return null; // chamador cai para o localStorage
          return instancia.fila.get(String(usuarioId)).then(function (linha) {
            if (linha && Array.isArray(linha.operacoes)) return clone(linha.operacoes);
            var bruto = null;
            try { bruto = chaveLocalStorage ? storage.getItem(chaveLocalStorage) : null; } catch (e) {}
            if (!bruto) return [];
            var antiga;
            try { antiga = JSON.parse(bruto); } catch (e) { antiga = []; }
            if (!Array.isArray(antiga)) antiga = [];
            return api.guardarFila(usuarioId, antiga).then(function (ok) {
              if (ok) {
                try { storage.removeItem(chaveLocalStorage); } catch (e) {}
              }
              return clone(antiga);
            });
          });
        }).catch(function () { return null; });
      },

      // Logout/troca de professor: apaga o cache de dados do dono.
      // A fila pendente NÃO é apagada: ela é o outbox do professor
      // (chaveada pelo usuario_id, invisível para outro) e apagá-la
      // num logout offline perderia edição ainda não sincronizada.
      limparCacheDono: function (dono) {
        return db().then(function (instancia) {
          if (!instancia) return false;
          return instancia.dados.where('dono').equals(String(dono || 'visitante')).delete()
            .then(function () { return true; });
        }).catch(function () { return false; });
      },

      // Migração transparente localStorage -> IndexedDB, por dono.
      // mapa: { planos: 'eduplan_saved_plans_v2', turmas: ..., diario: ... }
      // Sem IndexedDB, não toca em nada (localStorage segue a fonte).
      // Com a marca de migração já feita, chave antiga residual é
      // cópia velha e sai; sem a marca, o localStorage é a verdade
      // visível e vence, com conferência antes de apagar.
      migrar: function (dono, mapa) {
        dono = String(dono || 'visitante');
        return db().then(function (instancia) {
          if (!instancia) return { disponivel: false, migradas: [] };
          var marca = 'migracao_v1|' + dono;
          return instancia.meta.get(marca).then(function (jaMigrou) {
            var migradas = [];
            var cadeia = Promise.resolve();
            ENTIDADES.forEach(function (entidade) {
              var chaveLS = mapa && mapa[entidade];
              if (!chaveLS) return;
              cadeia = cadeia.then(function () {
                var bruto = null;
                try { bruto = storage.getItem(chaveLS); } catch (e) {}
                if (bruto == null) return null;
                if (jaMigrou) {
                  try { storage.removeItem(chaveLS); } catch (e) {}
                  return null;
                }
                var itens;
                try { itens = JSON.parse(bruto); } catch (e) { itens = null; }
                if (!Array.isArray(itens)) return null; // não apaga o que não entendeu
                return api.salvarCache(dono, entidade, itens).then(function (ok) {
                  if (!ok) return null;
                  return api.lerCache(dono, entidade).then(function (conferido) {
                    if (conferido && conferido.length === itens.length) {
                      try { storage.removeItem(chaveLS); } catch (e) {}
                      migradas.push(entidade);
                    }
                  });
                });
              });
            });
            return cadeia.then(function () {
              if (jaMigrou) return { disponivel: true, migradas: migradas };
              return instancia.meta.put({ chave: marca, em: new Date().toISOString() })
                .then(function () { return { disponivel: true, migradas: migradas }; });
            });
          });
        }).catch(function () { return { disponivel: false, migradas: [] }; });
      }
    };
    return api;
  }

  var padrao = null;
  window.DocenteArmazenamento = {
    ENTIDADES: ENTIDADES,
    criar: criarArmazenamento,
    padrao: function () {
      if (!padrao) padrao = criarArmazenamento();
      return padrao;
    }
  };
})();
