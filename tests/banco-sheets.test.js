// Fase 2 banco Sheets: camada de sincronização (banco.js).
// Ponte mockada — nenhuma chamada real, nenhuma conta tocada.
// O isolamento entre professores é do script-ponte (dono injetado
// da sessão); aqui provamos que o cliente nunca manda owner e que
// a fila/mescla não mistura nem perde dados.
const fs = require('fs');
const path = require('path');

function carregarBanco() {
  const src = fs.readFileSync(
    path.join(__dirname, '..', 'app/static/js/services/banco.js'), 'utf8');
  // eslint-disable-next-line no-eval
  eval(src);
  return window.DocenteBanco;
}

function contaMock(remoto) {
  return {
    listarTudo: jest.fn(() => Promise.resolve(Object.assign(
      { ok: true, planos: [], turmas: [], diario: [] }, remoto || {}))),
    salvar: jest.fn(() => Promise.resolve({ ok: true })),
    excluir: jest.fn(() => Promise.resolve({ ok: true }))
  };
}

beforeEach(() => { localStorage.clear(); });

test('item vira linha com JSON inteiro e volta igual (materiais dentro do plano)', () => {
  const banco = carregarBanco();
  const plano = {
    id: 'p1', tema: 'Frações', disciplina: 'Matemática', class_id: 't1',
    materiais_de_apoio_professor: [{ id: 'm1', tipo: 'dever', titulo: 'Lista' }]
  };
  const linha = banco.itemParaLinha('planos', plano);
  expect(linha.titulo).toBe('Frações');
  expect(linha.owner_id).toBeUndefined(); // dono nunca vem do cliente
  expect(banco.linhaParaItem('planos', linha)).toEqual(plano);
  expect(banco.linhaParaItem('planos', { id: 'p2', dados_json: 'quebrado', titulo: 'X' }))
    .toMatchObject({ id: 'p2', tema: 'X' });
});

test('mescla: remoto entra, local novo sobe, conflito vence o mais novo', () => {
  const banco = carregarBanco();
  const remoto = [
    { id: 'a', tema: 'Remoto', updated_at: '2026-12-20' },
    { id: 'b', tema: 'Remoto novo', updated_at: '2026-12-22' }
  ];
  const local = [
    { id: 'b', tema: 'Local velho', updated_at: '2026-12-21' },
    { id: 'c', tema: 'Só local (migração)', updated_at: '2026-12-19' }
  ];
  const { itens, subir } = banco.mesclar(remoto, local);
  expect(itens.map((i) => i.id)).toEqual(['a', 'b', 'c']);
  expect(itens.find((i) => i.id === 'b').tema).toBe('Remoto novo');
  expect(subir.map((i) => i.id)).toEqual(['c']);
});

test('diferença detecta criar, editar e excluir', () => {
  const banco = carregarBanco();
  const antes = [{ id: 'a', tema: '1' }, { id: 'b', tema: '2' }];
  const depois = [{ id: 'a', tema: '1 editado' }, { id: 'c', tema: '3' }];
  const diff = banco.diferenca(antes, depois);
  expect(diff.salvar.map((i) => i.id)).toEqual(['a', 'c']);
  expect(diff.excluir).toEqual(['b']);
});

test('iniciar carrega em lote, importa local e grava sem owner', async () => {
  const banco = carregarBanco();
  const conta = contaMock({
    planos: [{ id: 'remoto-1', dados_json: JSON.stringify({ id: 'remoto-1', tema: 'Da conta' }) }]
  });
  const estados = [];
  const motor = banco.criarMotor({
    conta, debounceMs: 0, aoMudarEstado: (e) => estados.push(e.fase)
  });
  const resultado = await motor.iniciar(
    { id: 'prof-1' },
    { planos: [{ id: 'local-1', tema: 'Do navegador' }], turmas: [], diario: [] }
  );
  expect(conta.listarTudo).toHaveBeenCalledTimes(1); // lote, não por card
  expect(resultado.planos.map((p) => p.id)).toEqual(['remoto-1', 'local-1']);
  await new Promise((r) => setTimeout(r, 20));
  expect(conta.salvar).toHaveBeenCalledTimes(1);
  const [aba, linha] = conta.salvar.mock.calls[0];
  expect(aba).toBe('planos');
  expect(linha.id).toBe('local-1');
  expect(linha.owner_id).toBeUndefined();
  expect(estados).toContain('salvo');
});

test('edição e exclusão gravam; falha mantém fila e tentar de novo resolve', async () => {
  const banco = carregarBanco();
  const conta = contaMock();
  const motor = banco.criarMotor({ conta, debounceMs: 0 });
  await motor.iniciar({ id: 'prof-1' }, { planos: [], turmas: [], diario: [] });

  conta.salvar.mockRejectedValueOnce(new Error('Sem conexão'));
  motor.registrar('turmas', [], [{ id: 't1', name: '7º C' }]);
  await new Promise((r) => setTimeout(r, 20));
  expect(motor.estado().fase).toBe('erro');
  expect(motor.estado().pendentes).toBe(1);
  // Fila persistida sob o dono, para o próximo login dele.
  expect(JSON.parse(localStorage.getItem('docenteia_fila_sync_prof-1'))).toHaveLength(1);

  await motor.tentarNovamente();
  expect(motor.estado()).toMatchObject({ fase: 'salvo', pendentes: 0 });

  motor.registrar('turmas', [{ id: 't1', name: '7º C' }], []);
  await new Promise((r) => setTimeout(r, 20));
  expect(conta.excluir).toHaveBeenCalledWith('turmas', 't1');
});

test('fila coalesce: editar depois de excluir vira salvar (última intenção)', async () => {
  const banco = carregarBanco();
  const conta = contaMock();
  conta.salvar.mockRejectedValue(new Error('offline'));
  conta.excluir.mockRejectedValue(new Error('offline'));
  const motor = banco.criarMotor({ conta, debounceMs: 60000 });
  await motor.iniciar({ id: 'prof-1' }, { planos: [], turmas: [], diario: [] });
  motor.registrar('planos', [{ id: 'p1', tema: 'A' }], []);
  motor.registrar('planos', [], [{ id: 'p1', tema: 'A de volta' }]);
  const fila = JSON.parse(localStorage.getItem('docenteia_fila_sync_prof-1'));
  expect(fila).toHaveLength(1);
  expect(fila[0].tipo).toBe('salvar');
  motor.parar();
});

test('dono local marca quem é dono do cache neste aparelho', () => {
  const banco = carregarBanco();
  expect(banco.donoLocal()).toBe('visitante');
  banco.marcarDonoLocal('prof-1');
  expect(banco.donoLocal()).toBe('prof-1');
  banco.marcarDonoLocal('visitante');
  expect(banco.donoLocal()).toBe('visitante');
});
