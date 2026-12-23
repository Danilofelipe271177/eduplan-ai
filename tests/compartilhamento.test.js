// Compartilhamento de planos: camada de dados (banco.js) + cliente
// da ponte (conta.js). Ponte mockada — o servidor valida de novo;
// aqui provamos que o cliente respeita os níveis e nunca transforma
// plano compartilhado em plano próprio.
const fs = require('fs');
const path = require('path');

function carregar(arquivo) {
  const src = fs.readFileSync(
    path.join(__dirname, '..', 'app/static/js/services', arquivo), 'utf8');
  // eslint-disable-next-line no-eval
  eval(src);
}
function carregarBanco() { carregar('banco.js'); return window.DocenteBanco; }

beforeEach(() => { localStorage.clear(); jest.restoreAllMocks(); });

test('níveis: sem metadado é dono; visualizar não edita nem comenta', () => {
  const banco = carregarBanco();
  expect(banco.nivelDoPlano({ id: 'a' })).toBe('dono');
  expect(banco.podeEditarPlano({ id: 'a' })).toBe(true);
  const leitura = { id: 'b', _compartilhamento: { nivel: 'visualizar' } };
  expect(banco.ehCompartilhadoComigo(leitura)).toBe(true);
  expect(banco.podeEditarPlano(leitura)).toBe(false);
  expect(banco.podeComentarPlano(leitura)).toBe(false);
  const comentario = { id: 'c', _compartilhamento: { nivel: 'comentar' } };
  expect(banco.podeEditarPlano(comentario)).toBe(false);
  expect(banco.podeComentarPlano(comentario)).toBe(true);
  const edicao = { id: 'd', _compartilhamento: { nivel: 'editar' } };
  expect(banco.podeEditarPlano(edicao)).toBe(true);
  expect(banco.podeComentarPlano(edicao)).toBe(true);
});

test('linha da ponte vira item com nível e dono; metadado não sobe no JSON', () => {
  const banco = carregarBanco();
  const item = banco.linhaParaItem('planos', {
    id: 'p1', dados_json: JSON.stringify({ id: 'p1', tema: 'Frações' }),
    _acesso: 'editar', _dono_nome: 'Maria Souza', _dono_email: 'maria@educar.rn.gov.br'
  });
  expect(item._compartilhamento).toEqual({
    nivel: 'editar', donoNome: 'Maria Souza', donoEmail: 'maria@educar.rn.gov.br'
  });
  const linha = banco.itemParaLinha('planos', item);
  expect(JSON.parse(linha.dados_json)._compartilhamento).toBeUndefined();
  expect(linha.owner_id).toBeUndefined();

  const meu = banco.linhaParaItem('planos', {
    id: 'p2', dados_json: JSON.stringify({ id: 'p2', tema: 'Meu' }),
    _acesso: 'dono', _compartilhado_com: 3
  });
  expect(meu._compartilhamento).toEqual({ nivel: 'dono', compartilhadoCom: 3 });
});

function contaMock(remoto) {
  return {
    listarTudo: jest.fn(() => Promise.resolve(Object.assign(
      { ok: true, planos: [], turmas: [], diario: [] }, remoto || {}))),
    salvar: jest.fn(() => Promise.resolve({ ok: true })),
    excluir: jest.fn(() => Promise.resolve({ ok: true }))
  };
}
const tick = () => new Promise((r) => setTimeout(r, 30));

test('motor: plano compartilhado em cache local não é importado como próprio', async () => {
  const banco = carregarBanco();
  const conta = contaMock({
    planos: [{
      id: 'alheio', dados_json: JSON.stringify({ id: 'alheio', tema: 'Da Maria' }),
      _acesso: 'visualizar', _dono_nome: 'Maria'
    }]
  });
  const motor = banco.criarMotor({ conta, debounceMs: 1 });
  const resultado = await motor.iniciar({ id: 'u1' }, {
    planos: [
      { id: 'alheio', tema: 'Cópia velha', _compartilhamento: { nivel: 'visualizar' } },
      { id: 'meu', tema: 'Meu plano local' }
    ],
    turmas: [], diario: []
  });
  await tick();
  expect(resultado.planos.map((p) => p.id).sort()).toEqual(['alheio', 'meu']);
  // Só o plano próprio sobe; o compartilhado nunca é salvo como meu.
  const salvos = conta.salvar.mock.calls.map((c) => c[1].id);
  expect(salvos).toEqual(['meu']);
});

test('motor: visualizador não grava nem exclui plano alheio; editor grava', async () => {
  const banco = carregarBanco();
  const conta = contaMock();
  const motor = banco.criarMotor({ conta, debounceMs: 1 });
  const leitura = { id: 'p1', tema: 'Original', _compartilhamento: { nivel: 'visualizar' } };
  const edicao = { id: 'p2', tema: 'Original', _compartilhamento: { nivel: 'editar' } };
  await motor.iniciar({ id: 'u1' }, { planos: [], turmas: [], diario: [] });

  motor.registrar('planos', [leitura, edicao], [
    { ...leitura, tema: 'Tentativa de edição' },
    { ...edicao, tema: 'Editado pelo editor' }
  ]);
  await tick();
  expect(conta.salvar.mock.calls.map((c) => c[1].id)).toEqual(['p2']);

  // Sumir da lista não apaga plano compartilhado (só o dono exclui).
  motor.registrar('planos', [leitura, edicao], []);
  await tick();
  expect(conta.excluir).not.toHaveBeenCalled();
});

test('cliente da ponte: compartilhar manda ação/nível e ponte antiga degrada claro', async () => {
  carregar('conta.js');
  const chamadas = [];
  global.fetch = jest.fn((url, opts) => {
    chamadas.push(JSON.parse(opts.body));
    return Promise.resolve({
      json: () => Promise.resolve({ ok: true, compartilhamento: { email: 'a@educar.rn.gov.br', nivel: 'editar', pendente: false } })
    });
  });
  localStorage.setItem('docenteia_conta_token', 'token-teste');
  const data = await window.DocenteConta.compartilhar('p1', ' A@educar.rn.gov.br ', 'editar');
  expect(data.ok).toBe(true);
  expect(chamadas[0]).toMatchObject({
    acao: 'compartilhar', plano_id: 'p1', email: 'a@educar.rn.gov.br', nivel: 'editar'
  });

  global.fetch = jest.fn(() => Promise.resolve({
    json: () => Promise.resolve({ ok: false, erro: 'acao_desconhecida' })
  }));
  await expect(window.DocenteConta.listarCompartilhamentos('p1'))
    .rejects.toThrow(/ainda não foi ativado no servidor/);
});
