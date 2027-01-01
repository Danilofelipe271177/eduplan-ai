/**
 * Fase 3 da adequação MEC (2027-01-01): filtro da matriz EDM no
 * Explorador (etapa da matriz → objeto → eixo cognitivo), contagens
 * derivadas, célula vazia como recorte. Critério do plano: Anos
 * Finais + Cultura Digital + Avaliar devolve exatamente as
 * habilidades das células correspondentes.
 */
const fs = require('fs');
const path = require('path');

global.window = global;
require('../app/static/js/utils/matriz-edm.js');

const ler = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
const dados = JSON.parse(ler('app/static/matriz-edm-mec-2026.json'));
const catalogo = JSON.parse(ler('app/static/bncc_all_skills.json'));
const AF = 'Anos Finais do Ensino Fundamental';
const AI = 'Anos Iniciais do Ensino Fundamental';

test('sem critério devolve as 109; etapa devolve 41/42/26', () => {
  expect(window.codigosFiltroMatrizEdm({}, dados)).toHaveLength(109);
  expect(window.codigosFiltroMatrizEdm({ etapa: AI }, dados)).toHaveLength(41);
  expect(window.codigosFiltroMatrizEdm({ etapa: AF }, dados)).toHaveLength(42);
  expect(window.codigosFiltroMatrizEdm({ etapa: 'Ensino Médio' }, dados)).toHaveLength(26);
});

test('critério do plano: Anos Finais + Cultura Digital + Avaliar', () => {
  const codigos = window.codigosFiltroMatrizEdm(
    { etapa: AF, eixo_conhecimento: 'Cultura Digital', eixo_cognitivo: 'Avaliar' }, dados);
  expect(codigos).toEqual(
    ['EF07CO09', 'EF08CO10', 'EF08CO11', 'EF09CO07', 'EF09CO08', 'EF09CO10']);
  // Conferido contra as células, uma a uma.
  codigos.forEach((codigo) => {
    const celulas = dados.habilidades[codigo].celulas;
    expect(celulas.some((c) => c.eixo_conhecimento === 'Cultura Digital'
      && c.eixo_cognitivo === 'Avaliar')).toBe(true);
  });
});

test('objeto + eixo cognitivo recorta a célula; célula vazia é []', () => {
  const celula = window.codigosFiltroMatrizEdm(
    { etapa: AI, objeto: 'Pesquisa e avaliação de informações', eixo_cognitivo: 'Avaliar' },
    dados);
  expect(celula).toContain('EF05CO08');
  celula.forEach((c) => expect(dados.habilidades[c].etapa).toBe(AI));
  // Operações lógicas não tem enunciado em Avaliar nos Anos Iniciais.
  expect(window.codigosFiltroMatrizEdm(
    { etapa: AI, objeto: 'Operações lógicas', eixo_cognitivo: 'Avaliar' }, dados))
    .toEqual([]);
  // Objeto só de complementos: existe na lista, zero habilidades.
  expect(window.codigosFiltroMatrizEdm(
    { objeto: 'Dados, algoritmos e plataformas digitais' }, dados)).toEqual([]);
});

test('opções com contagens derivadas batem com o dado', () => {
  const opcoes = window.opcoesFiltroMatrizEdm({ etapa: AF }, dados);
  expect(opcoes.etapas.map((e) => e.total)).toEqual([41, 42, 26]);
  expect(opcoes.objetos).toHaveLength(9);
  const somaObjetos = opcoes.objetos.reduce((s, o) => s + o.total, 0);
  expect(somaObjetos).toBe(42);
  expect(opcoes.objetos.find(
    (o) => o.valor === 'Dados, algoritmos e plataformas digitais').total).toBe(0);
  expect(opcoes.eixos_cognitivos.map((e) => e.valor))
    .toEqual(['Compreender', 'Aplicar', 'Analisar', 'Avaliar', 'Criar']);
  // Eixo dentro de objeto: contagem da célula.
  const comObjeto = window.opcoesFiltroMatrizEdm(
    { etapa: AI, objeto: 'Operações lógicas' }, dados);
  expect(comObjeto.eixos_cognitivos.find((e) => e.valor === 'Avaliar').total).toBe(0);
  expect(comObjeto.eixos_cognitivos.map((e) => e.valor))
    .toEqual(['Reconhecer', 'Compreender', 'Aplicar', 'Analisar', 'Avaliar']);
});

test('filtro só recorta as 109 e combina com o catálogo sem inventar', () => {
  const codigos = new Set(window.codigosFiltroMatrizEdm(
    { etapa: AF, eixo_cognitivo: 'Avaliar' }, dados));
  const noCatalogo = catalogo.filter((s) => codigos.has(s.codigo));
  expect(noCatalogo).toHaveLength(codigos.size);
  noCatalogo.forEach((s) => expect(String(s.codigo)).not.toMatch(/RN$/));
  // Interseção com RN é vazia honesta; com Computação, o próprio recorte.
  const rn = catalogo.filter((s) => String(s.codigo).endsWith('RN'));
  expect(rn.filter((s) => codigos.has(s.codigo))).toHaveLength(0);
});

test('Explorador declara o recorte e os proibidos; app filtra de verdade', () => {
  const explorer = ler('app/static/js/views/Explorer.jsx');
  expect(explorer).toContain('Matriz EDM (MEC)');
  expect(explorer).toContain('109 habilidades da matriz');
  expect(explorer).toContain('recorte avaliativo, não currículo');
  expect(explorer).toContain('operação predominante, não nível');
  expect(explorer).toContain('Sem enunciado nesta matriz');
  expect(explorer).toContain('não quer dizer que não se ensina');
  expect(explorer).not.toMatch(/nível cognitivo|escada/);
  const app = ler('app/static/app.jsx');
  expect(app).toContain('codigosFiltroMatrizEdm');
  expect(app).toContain('apenas_matriz');
});
