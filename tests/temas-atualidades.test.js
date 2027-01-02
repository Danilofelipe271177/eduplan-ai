/**
 * Temas de atualidades (prévia aprovada por Danilo; implementação
 * autorizada em 2027-01-02): professor só vê boletim aprovado,
 * filtros/busca funcionam, selo sensível permanece e o contexto
 * para o gerador cita a fonte sem chamada extra de IA.
 */
const fs = require('fs');
const path = require('path');

require('../app/static/js/utils/temas-atualidades.js');
const api = window.TemasAtualidades;

const pasta = path.join(__dirname, '..', 'app/static/atualidades');
const indice = JSON.parse(fs.readFileSync(path.join(pasta, 'indice.json'), 'utf8'));
const boletins = indice.boletins.map((nome) =>
  JSON.parse(fs.readFileSync(path.join(pasta, nome), 'utf8')));

test('só boletim aprovado é visível (2-4 aguardando revisão somem)', () => {
  const visiveis = api.boletinsVisiveis(boletins);
  expect(visiveis.map((b) => b.data)).toEqual(['2026-12-30']);
  expect(api.filtrarTemas(boletins, {})).toHaveLength(4);
  // Esquema futuro também não renderiza (degrada, não quebra).
  expect(api.boletinsVisiveis([
    { status: 'aprovado', versao_esquema: 99, data: '2027-01-03', temas: [] },
  ])).toEqual([]);
});

test('busca e filtros por componente, ano e boletim', () => {
  expect(api.filtrarTemas(boletins, { busca: 'unesco' })).toHaveLength(1);
  expect(api.filtrarTemas(boletins, { busca: 'EF09HI15' })).toHaveLength(1);
  expect(api.filtrarTemas(boletins, { componente: 'Geografia' }))
    .toHaveLength(1);
  expect(api.filtrarTemas(boletins, { ano: '8' })).toHaveLength(2);
  expect(api.filtrarTemas(boletins, { boletim: '2026-12-31' }))
    .toHaveLength(0); // aguardando revisão: nem pelo filtro
  const opcoes = api.opcoesFiltro(boletins);
  expect(opcoes.boletins).toEqual(['2026-12-30']);
  expect(opcoes.componentes).toContain('Computação');
  expect(opcoes.anos).toEqual([8, 9]);
});

test('validade, status e selo sensível do boletim aprovado', () => {
  const aprovado = boletins[0];
  expect(api.statusRotulo(aprovado.status)).toBe('Boletim aprovado');
  expect(api.expirado(aprovado, '2027-01-02')).toBe(false);
  expect(api.expirado(aprovado, '2027-01-06')).toBe(false);
  expect(api.expirado(aprovado, '2027-01-07')).toBe(true);
  const sensivel = aprovado.temas.find(
    (t) => t.sensibilidade === 'revisao-obrigatoria');
  expect(sensivel).toBeTruthy();
});

test('contexto para o plano cita fonte e proíbe inventar além do resumo', () => {
  const boletim = boletins[0];
  const tema = boletim.temas[0];
  const ctx = api.contextoParaPlano(tema, boletim);
  expect(ctx.titulo).toBe(tema.titulo);
  expect(ctx.fonte_nome).toBe(tema.fonte.nome);
  expect(ctx.fonte_url).toBe(tema.fonte.url);
  const instrucao = api.instrucaoContexto(ctx);
  expect(instrucao).toContain(tema.titulo);
  expect(instrucao).toContain(tema.resumo);
  expect(instrucao).toContain(tema.fonte.nome);
  expect(instrucao).toContain(tema.fonte.url);
  expect(instrucao).toContain('não invente');
  expect(api.instrucaoContexto(null)).toBe('');
});

test('carregar lê índice e boletins; arquivo fora do padrão é ignorado', async () => {
  const respostas = {
    './static/atualidades/indice.json?v=1.0': {
      boletins: ['boletim-2026-12-30.json', '../segredo.json'],
    },
    './static/atualidades/boletim-2026-12-30.json?v=1.0': boletins[0],
  };
  const fetchFalso = jest.fn((url) => Promise.resolve({
    ok: url in respostas,
    json: () => Promise.resolve(respostas[url]),
  }));
  const lista = await api.carregar(fetchFalso);
  expect(lista).toHaveLength(1);
  expect(fetchFalso).not.toHaveBeenCalledWith(
    expect.stringContaining('segredo'));
});

test('selecionarTurma: ano + disciplina do card, sem adivinhar', () => {
  const turmas = [
    { id: 't8geo', name: '8º Ano A - Vespertino', subject: 'Geografia',
      grade: '8º Ano - Ensino Fundamental' },
    { id: 't9his', name: '9º Ano B - Matutino', subject: 'História',
      grade: '9º Ano - Ensino Fundamental' },
    { id: 't9his2', name: '9º Ano C - Vespertino', subject: 'historia',
      grade: '9º Ano - Ensino Fundamental' },
  ];
  // Card História · 9º ano (print de Danilo): turma correspondente.
  expect(api.selecionarTurma(turmas,
    { componente: 'História', anos: [9] }).id).toBe('t9his');
  // Turma atual que também serve é mantida.
  expect(api.selecionarTurma(turmas,
    { componente: 'História', anos: [9] }, 't9his2').id).toBe('t9his2');
  // Sem correspondência exata: null (App limpa a anterior).
  expect(api.selecionarTurma(turmas,
    { componente: 'Computação', anos: [9] })).toBeNull();
  expect(api.selecionarTurma(turmas,
    { componente: 'História', anos: [8] })).toBeNull();
  expect(api.selecionarTurma([], { componente: 'História', anos: [9] }))
    .toBeNull();
  expect(api.selecionarTurma(turmas, {})).toBeNull();
});

test('fiação no App: cesta, contexto e nenhuma chamada nova de IA', () => {
  const app = fs.readFileSync(
    path.join(__dirname, '..', 'app/static/app.jsx'), 'utf8');
  expect(app).toContain("currentView === 'temas_atualidades'");
  expect(app).toContain('usarTemaAtualidade');
  expect(app).toContain('instrucaoContexto(temaAtualidadeContexto)');
  expect(app).toContain('tema_atualidade: temaAtualidadeContexto');
  // Disciplina e turma do card selecionadas; sem turma
  // correspondente, a anterior é limpa (class_id vazio).
  expect(app).toContain('selecionarTurma(');
  expect(app).toContain("class_id: turma ? turma.id : ''");
  expect(app).toContain("class_name: turma ? (turma.name || '') : ''");
  const view = fs.readFileSync(path.join(
    __dirname, '..', 'app/static/js/views/TemasAtualidades.jsx'), 'utf8');
  expect(view).toContain('Usar no plano de aula');
  expect(view).toContain('revisão obrigatória');
  expect(view).not.toMatch(/generateLessonPlan|generateObjectives|checkedFetch/);
});
