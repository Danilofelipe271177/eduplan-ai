// Offline real (Dexie): cache por dono, migração do localStorage e
// fila de sincronização persistida que drena ao reconectar.
// Dexie falso em memória com a mesma superfície usada pela camada
// (version/stores/open, put/get, where().equals().delete()).
const fs = require('fs');
const path = require('path');

function carregar(arquivo) {
  const src = fs.readFileSync(
    path.join(__dirname, '..', 'app/static/js/services', arquivo), 'utf8');
  // eslint-disable-next-line no-eval
  eval(src);
}

function dexieFalso() {
  const tabelas = {};
  function tabela(nome, chavePrimaria) {
    if (!tabelas[nome]) tabelas[nome] = new Map();
    const mapa = tabelas[nome];
    return {
      put: (linha) => { mapa.set(linha[chavePrimaria], JSON.parse(JSON.stringify(linha))); return Promise.resolve(linha[chavePrimaria]); },
      get: (chave) => Promise.resolve(mapa.has(chave) ? JSON.parse(JSON.stringify(mapa.get(chave))) : undefined),
      where: (campo) => ({
        equals: (valor) => ({
          delete: () => {
            let n = 0;
            mapa.forEach((linha, chave) => { if (linha[campo] === valor) { mapa.delete(chave); n += 1; } });
            return Promise.resolve(n);
          }
        })
      })
    };
  }
  function DexieFalso() {
    this.dados = tabela('dados', 'chave');
    this.fila = tabela('fila', 'usuarioId');
    this.meta = tabela('meta', 'chave');
  }
  DexieFalso.prototype.version = function () { return { stores: () => ({}) }; };
  DexieFalso.prototype.open = function () { return Promise.resolve(this); };
  return DexieFalso;
}

function novaLoja() {
  carregar('armazenamento.js');
  return window.DocenteArmazenamento.criar({
    carregarDexie: () => Promise.resolve(dexieFalso()),
    storage: window.localStorage
  });
}

const MAPA = {
  planos: 'eduplan_saved_plans_v2',
  turmas: 'eduplan_classes_v1',
  diario: 'eduplan_journal_entries'
};

beforeEach(() => { localStorage.clear(); });

test('migração copia do localStorage, confere e só então apaga', async () => {
  localStorage.setItem(MAPA.planos, JSON.stringify([{ id: 'p1', tema: 'Frações' }]));
  localStorage.setItem(MAPA.turmas, JSON.stringify([{ id: 't1', name: '7C' }]));
  const loja = novaLoja();
  const resultado = await loja.migrar('prof-1', MAPA);
  expect(resultado.disponivel).toBe(true);
  expect(resultado.migradas.sort()).toEqual(['planos', 'turmas']);
  expect(localStorage.getItem(MAPA.planos)).toBeNull();
  expect(await loja.lerCache('prof-1', 'planos')).toEqual([{ id: 'p1', tema: 'Frações' }]);
  // Segunda abertura: cópia velha residual sai, cache novo manda.
  await loja.salvarCache('prof-1', 'planos', [{ id: 'p2', tema: 'Novo' }]);
  localStorage.setItem(MAPA.planos, JSON.stringify([{ id: 'velho' }]));
  await loja.migrar('prof-1', MAPA);
  expect(localStorage.getItem(MAPA.planos)).toBeNull();
  expect(await loja.lerCache('prof-1', 'planos')).toEqual([{ id: 'p2', tema: 'Novo' }]);
});

test('sem IndexedDB a migração não toca no localStorage', async () => {
  localStorage.setItem(MAPA.planos, JSON.stringify([{ id: 'p1' }]));
  carregar('armazenamento.js');
  const loja = window.DocenteArmazenamento.criar({
    carregarDexie: () => Promise.reject(new Error('negado')),
    storage: window.localStorage
  });
  const resultado = await loja.migrar('prof-1', MAPA);
  expect(resultado.disponivel).toBe(false);
  expect(localStorage.getItem(MAPA.planos)).not.toBeNull();
  expect(await loja.lerFila('prof-1', 'docenteia_fila_sync_prof-1')).toBeNull();
});

test('isolamento por dono: cache de um professor não aparece para outro', async () => {
  const loja = novaLoja();
  await loja.salvarCache('prof-1', 'planos', [{ id: 'p1', tema: 'Do um' }]);
  await loja.salvarCache('prof-2', 'planos', [{ id: 'p2', tema: 'Do dois' }]);
  expect(await loja.lerCache('prof-1', 'planos')).toEqual([{ id: 'p1', tema: 'Do um' }]);
  expect(await loja.lerCache('prof-2', 'planos')).toEqual([{ id: 'p2', tema: 'Do dois' }]);
  expect(await loja.lerCache('visitante', 'planos')).toBeNull();
  // Logout do prof-1 limpa o cache dele e não toca no do prof-2.
  await loja.limparCacheDono('prof-1');
  expect(await loja.lerCache('prof-1', 'planos')).toBeNull();
  expect(await loja.lerCache('prof-2', 'planos')).toEqual([{ id: 'p2', tema: 'Do dois' }]);
});

test('fila antiga do localStorage migra e a nova sobrevive à reabertura', async () => {
  localStorage.setItem('docenteia_fila_sync_prof-1',
    JSON.stringify([{ tipo: 'salvar', entidade: 'planos', id: 'p1', item: { id: 'p1' } }]));
  const loja = novaLoja();
  const fila = await loja.lerFila('prof-1', 'docenteia_fila_sync_prof-1');
  expect(fila).toHaveLength(1);
  expect(localStorage.getItem('docenteia_fila_sync_prof-1')).toBeNull();
  // Logout não apaga o outbox: limparCacheDono preserva a fila.
  await loja.limparCacheDono('prof-1');
  expect(await loja.lerFila('prof-1', 'docenteia_fila_sync_prof-1')).toHaveLength(1);
  expect(await loja.lerFila('prof-2', 'docenteia_fila_sync_prof-2')).toEqual([]);
});

test('motor: edita offline, fila persiste e drena ao reconectar', async () => {
  carregar('banco.js');
  const loja = novaLoja();
  let online = true;
  const salvos = [];
  const conta = {
    listarTudo: jest.fn(() => Promise.resolve({ planos: [], turmas: [], diario: [] })),
    salvar: jest.fn((entidade, linha) => { salvos.push(linha.id); return Promise.resolve({ ok: true }); }),
    excluir: jest.fn(() => Promise.resolve({ ok: true }))
  };
  const estados = [];
  const motor = window.DocenteBanco.criarMotor({
    conta,
    filaStore: loja,
    estaOnline: () => online,
    debounceMs: 1,
    aoMudarEstado: (e) => estados.push(e.fase)
  });
  await motor.iniciar({ id: 'prof-1' }, { planos: [], turmas: [], diario: [] });

  online = false;
  motor.registrar('planos', [], [{ id: 'p1', tema: 'Offline' }]);
  await new Promise((r) => setTimeout(r, 20));
  expect(estados).toContain('offline');
  expect(salvos).toEqual([]);
  // Fila guardada no IndexedDB, chaveada pelo professor.
  expect(await loja.lerFila('prof-1', 'docenteia_fila_sync_prof-1')).toHaveLength(1);

  // "Reabre o navegador" ainda offline: novo motor lê a mesma fila.
  const motor2 = window.DocenteBanco.criarMotor({
    conta, filaStore: loja, estaOnline: () => online, debounceMs: 1,
    aoMudarEstado: (e) => estados.push(e.fase)
  });
  conta.listarTudo.mockRejectedValueOnce(new Error('sem rede'));
  await expect(motor2.iniciar({ id: 'prof-1' }, {})).rejects.toThrow('sem rede');
  expect(motor2.estado().fase).toBe('offline');
  expect(motor2.estado().pendentes).toBe(1);

  online = true;
  await motor2.tentarNovamente();
  expect(salvos).toEqual(['p1']);
  expect(motor2.estado().fase).toBe('salvo');
  expect(await loja.lerFila('prof-1', 'docenteia_fila_sync_prof-1')).toEqual([]);
});

test('motor: troca de usuário não mistura filas', async () => {
  carregar('banco.js');
  const loja = novaLoja();
  await loja.guardarFila('prof-1', [{ tipo: 'salvar', entidade: 'planos', id: 'p1', item: { id: 'p1' } }]);
  const conta = {
    listarTudo: jest.fn(() => Promise.resolve({ planos: [], turmas: [], diario: [] })),
    salvar: jest.fn(() => Promise.resolve({ ok: true })),
    excluir: jest.fn(() => Promise.resolve({ ok: true }))
  };
  const motor = window.DocenteBanco.criarMotor({
    conta, filaStore: loja, estaOnline: () => false, debounceMs: 1
  });
  await motor.iniciar({ id: 'prof-2' }, { planos: [], turmas: [], diario: [] });
  expect(motor.estado().pendentes).toBe(0);
  expect(await loja.lerFila('prof-1', 'x')).toHaveLength(1);
});
