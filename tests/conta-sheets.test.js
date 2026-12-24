// Fase 1 conta DocenteIA: cliente da ponte Apps Script (conta.js).
// Fetch mockado — nenhuma chamada real, nenhum e-mail disparado.
const fs = require('fs');
const path = require('path');

function carregarConta() {
  const src = fs.readFileSync(
    path.join(__dirname, '..', 'app/static/js/services/conta.js'), 'utf8');
  // eslint-disable-next-line no-eval
  eval(src);
  return window.DocenteConta;
}

function respostaJson(obj) {
  return Promise.resolve({ json: () => Promise.resolve(obj) });
}

beforeEach(() => {
  localStorage.clear();
  global.fetch = jest.fn();
});

test('valida domínio institucional e recusa e-mail pessoal', () => {
  const conta = carregarConta();
  expect(conta.emailInstitucionalValido('prof@educar.rn.gov.br')).toBe(true);
  expect(conta.emailInstitucionalValido('  PROF@EDUCAR.RN.GOV.BR ')).toBe(true);
  expect(conta.emailInstitucionalValido('prof@gmail.com')).toBe(false);
  expect(conta.emailInstitucionalValido('prof@educar.rn.gov.br.evil.com')).toBe(false);
  expect(conta.emailInstitucionalValido('')).toBe(false);
});

test('login posta text/plain na ponte e guarda sessão', async () => {
  const conta = carregarConta();
  global.fetch.mockReturnValue(respostaJson({
    ok: true, token: 'tok-123',
    usuario: { id: 'u1', email: 'prof@educar.rn.gov.br', nome: 'Prof', papel: 'professor' }
  }));
  const data = await conta.login(' Prof@educar.rn.gov.br ', 'segredo123');
  expect(data.usuario.nome).toBe('Prof');
  const [url, opts] = global.fetch.mock.calls[0];
  expect(url).toMatch(/script\.google\.com/);
  expect(opts.headers['Content-Type']).toMatch(/text\/plain/);
  expect(JSON.parse(opts.body)).toEqual({
    acao: 'login', email: 'prof@educar.rn.gov.br', senha: 'segredo123'
  });
  expect(conta.tokenGuardado()).toBe('tok-123');
  expect(conta.usuarioGuardado().nome).toBe('Prof');
  conta.sair();
  expect(conta.tokenGuardado()).toBe('');
  expect(conta.usuarioGuardado()).toBeNull();
});

test('erro da ponte vira mensagem amigável com código', async () => {
  const conta = carregarConta();
  global.fetch.mockReturnValue(respostaJson({
    ok: false, erro: 'credenciais_invalidas', mensagem: 'E-mail ou senha incorretos.'
  }));
  await expect(conta.login('prof@educar.rn.gov.br', 'errada123'))
    .rejects.toMatchObject({ message: 'E-mail ou senha incorretos.', codigo: 'credenciais_invalidas' });
});

test('falha de rede vira mensagem de conexão, sem vazar detalhe', async () => {
  const conta = carregarConta();
  global.fetch.mockRejectedValue(new TypeError('Failed to fetch'));
  await expect(conta.recuperar('prof@educar.rn.gov.br'))
    .rejects.toThrow(/Sem conexão com o servidor da conta/);
});

test('restaurarSessao valida token; sessão inválida limpa o guardado', async () => {
  const conta = carregarConta();
  localStorage.setItem('docenteia_conta_token', 'tok-x');
  localStorage.setItem('docenteia_conta_usuario',
    JSON.stringify({ id: 'u1', email: 'prof@educar.rn.gov.br', nome: 'Prof' }));
  global.fetch.mockReturnValue(respostaJson({
    ok: true, usuario: { id: 'u1', email: 'prof@educar.rn.gov.br', nome: 'Prof' }
  }));
  await expect(conta.restaurarSessao()).resolves.toMatchObject({ nome: 'Prof' });

  global.fetch.mockReturnValue(respostaJson({ ok: false, erro: 'sessao_invalida' }));
  await expect(conta.restaurarSessao()).resolves.toBeNull();
  expect(conta.tokenGuardado()).toBe('');
});

test('cadastrar/confirmar/redefinir montam as ações da ponte', async () => {
  const conta = carregarConta();
  global.fetch
    .mockReturnValueOnce(respostaJson({ ok: true, mensagem: 'código enviado' }))
    .mockReturnValueOnce(respostaJson({
      ok: true, token: 'tok-9',
      usuario: { id: 'u2', email: 'prof@educar.rn.gov.br', nome: 'Prof' }
    }))
    .mockReturnValueOnce(respostaJson({ ok: true, mensagem: 'Senha alterada.' }));
  await conta.cadastrar('Prof', 'prof@educar.rn.gov.br', 'segredo123');
  await conta.confirmar('prof@educar.rn.gov.br', '123456');
  await conta.redefinir('prof@educar.rn.gov.br', '654321', 'nova-senha-1');
  const acoes = global.fetch.mock.calls.map((c) => JSON.parse(c[1].body).acao);
  expect(acoes).toEqual(['cadastrar', 'confirmar', 'redefinir']);
  expect(conta.tokenGuardado()).toBe('tok-9');
});

test('biAgregado posta ação com token e limita dias a 1–90', async () => {
  const conta = carregarConta();
  localStorage.setItem('docenteia_conta_token', 'tok-admin');
  global.fetch.mockReturnValue(respostaJson({ ok: true, funil: { cadastrados: 0 } }));
  await conta.biAgregado(7);
  expect(JSON.parse(global.fetch.mock.calls[0][1].body)).toEqual({
    acao: 'bi_agregado', token: 'tok-admin', dias: 7
  });
  await conta.biAgregado(999);
  expect(JSON.parse(global.fetch.mock.calls[1][1].body).dias).toBe(90);
  await conta.biAgregado(0);
  expect(JSON.parse(global.fetch.mock.calls[2][1].body).dias).toBe(7);
});

test('biAgregado sem papel administrador vira erro genérico', async () => {
  const conta = carregarConta();
  global.fetch.mockReturnValue(respostaJson({ ok: false, erro: 'nao_autorizado', mensagem: '' }));
  await expect(conta.biAgregado(7)).rejects.toMatchObject({
    message: 'Esta área é só para a administração do piloto.',
    codigo: 'nao_autorizado'
  });
});
