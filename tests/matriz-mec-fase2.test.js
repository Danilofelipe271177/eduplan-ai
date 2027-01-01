/**
 * Fase 2 da adequação MEC (2027-01-01): ficha da habilidade com o
 * lugar na matriz EDM (objeto, eixo cognitivo, enunciado, descritor
 * com contexto e evidência) só nas 109, e sinônimos oficiais na
 * busca sem inflar. Critério do plano: EF05CO08 mostra Avaliar /
 * confiabilidade com fonte-autoria-propósito; fora das 109, sem selo.
 */
const fs = require('fs');
const path = require('path');

global.window = global;
require('../app/static/js/constants/concepts.js');
require('../app/static/js/utils/formatters.js');
require('../app/static/js/utils/semantic-search.js');
require('../app/static/js/utils/matriz-edm.js');
require('../app/static/js/vendor/orama.bundle.js');
require('../app/static/js/utils/orama-search.js');

const ler = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
const dados = JSON.parse(ler('app/static/matriz-edm-mec-2026.json'));
window.__matrizEdmDados = dados;
const catalogo = JSON.parse(ler('app/static/bncc_all_skills.json'));

test('dado do frontend confere com a fonte da Fase 0: 109 e 24 objetos', () => {
  const fonte = JSON.parse(ler('data/matriz_edm_mec_2026.json'));
  expect(dados.total_habilidades).toBe(109);
  expect(Object.keys(dados.habilidades)).toHaveLength(109);
  expect(dados.objetos).toHaveLength(24);
  const codigosFonte = new Set();
  fonte.etapas.forEach((e) => e.objetos.forEach((o) => o.celulas.forEach(
    (c) => c.enunciados.forEach((en) => (en.codigos_bncc || []).forEach(
      (codigo) => codigosFonte.add(codigo))))));
  expect(Object.keys(dados.habilidades).sort()).toEqual([...codigosFonte].sort());
  const totalDescritores = Object.values(dados.habilidades)
    .reduce((soma, h) => soma + h.descritores.length, 0);
  const esperado = fonte.descritores
    .reduce((soma, d) => soma + (d.codigos_bncc || []).length, 0);
  expect(totalDescritores).toBe(esperado);
});

test('EF05CO08: Avaliar, confiabilidade com fonte, autoria e propósito', () => {
  const entrada = window.matrizEdmDaHabilidade('EF05CO08', dados);
  expect(entrada).not.toBeNull();
  const avaliar = entrada.celulas.find((c) => c.eixo_cognitivo === 'Avaliar');
  expect(avaliar.objeto).toBe('Pesquisa e avaliação de informações');
  expect(avaliar.enunciado).toContain('fonte, autoria, propósito e evidências');
  expect(avaliar.referencia_normativa).toContain('CNE/CEB nº 2/2025');
  const descritor = entrada.descritores.find((d) => d.codigo === 'AI-PA04');
  expect(descritor.evidencia_esperada).toContain('confiabilidade');
  expect(descritor.contexto.length).toBeGreaterThan(0);
});

test('fora das 109 não há entrada: EI, faixa, RN e BNCC geral', () => {
  for (const codigo of ['EI03CO01', 'EF15CO01', 'EF69CO01', 'EF03CO10RN', 'EF01CI02']) {
    expect(window.matrizEdmDaHabilidade(codigo, dados)).toBeNull();
  }
});

test('ficha exibe fonte e proibidos; sem selo inventado', () => {
  const modal = ler('app/static/js/components/SkillDetailModal.jsx');
  expect(modal).toContain('Na Matriz de Competências Digitais e Midiáticas');
  expect(modal).toContain('MEC/SEB, dez/2026');
  expect(modal).toContain('recorte avaliativo sobre 109 das 141');
  expect(modal).toContain('não currículo');
  expect(modal).toContain('operação predominante, não nível');
  expect(modal).toContain('complexidade do descritor');
  expect(modal).toContain('O que se observa');
  expect(modal).not.toMatch(/proficiência do estudante|nível do estudante/);
});

test('sinônimos oficiais devolvem recorte exato, sem despejar as 109', () => {
  const cidadania = window.codigosMatrizEdmPorTermo('cidadania digital', dados);
  expect(cidadania.length).toBeGreaterThan(0);
  expect(cidadania.length).toBeLessThan(40);
  cidadania.forEach((c) => expect(dados.habilidades[c]).toBeDefined());
  const objeto = window.codigosMatrizEdmPorTermo(
    'Pesquisa e avaliação de informações', dados);
  expect(objeto).toContain('EF05CO08');
  expect(window.codigosMatrizEdmPorTermo('fotossíntese', dados)).toBeNull();
});

test('busca híbrida: cidadania digital e objeto respeitam filtros', async () => {
  const res = await window.searchSkillsHybrid('cidadania digital', catalogo);
  expect(res.length).toBeGreaterThan(0);
  expect(res.length).toBeLessThan(40);
  res.forEach((r) => expect(dados.habilidades[r.item.codigo]).toBeDefined());
  const rn = catalogo.filter((s) => String(s.codigo).endsWith('RN'));
  const filtrado = await window.searchSkillsHybrid('cidadania digital', catalogo, rn);
  expect(filtrado).toHaveLength(0);
});
