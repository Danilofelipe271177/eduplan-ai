/**
 * Fase 4 da adequação MEC (2027-01-01): geração/exportação usando a
 * evidência esperada do descritor nas 109, validação anti-invenção e
 * complemento como sugestão transversal nomeada. Fora das 109, nada.
 */
const fs = require('fs');
const path = require('path');

global.window = global;
require('../app/static/js/utils/matriz-edm.js');

const ler = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
const dados = JSON.parse(ler('app/static/matriz-edm-mec-2026.json'));

test('camada do frontend traz os 7 complementos com referência', () => {
  expect(dados.total_habilidades).toBe(109);
  expect(dados.complementos).toHaveLength(7);
  dados.complementos.forEach((c) => {
    expect(c.referencia_normativa).toBeTruthy();
    expect(c.codigo).toMatch(/^(AI|AF|EM)-[A-Z]{2}\d{2}$/);
  });
});

test('alinhamento de EF05CO08: objeto, eixos, descritores e transversal', () => {
  const [item] = window.alinhamentoMatrizEdm(['EF05CO08'], dados);
  expect(item.celulas.map((c) => c.eixo_cognitivo)).toEqual(['Aplicar', 'Avaliar']);
  expect(item.descritores.map((d) => d.codigo))
    .toEqual(['AI-PA02', 'AI-PA03', 'AI-PA04']);
  expect(item.complementos_transversais.length).toBeGreaterThan(0);
  expect(item.complementos_transversais[0].rotulo)
    .toContain('não é habilidade BNCC');
  expect(item.complementos_transversais[0].referencia_normativa)
    .toContain('CNE/CEB');
});

test('fora das 109 não cita nada', () => {
  expect(window.alinhamentoMatrizEdm(['EF05MA01', 'EI03CO01'], dados)).toEqual([]);
  expect(window.blocoPromptMatrizEdm(['EF05MA01'], dados)).toBe('');
  expect(window.linhasAlinhamentoMatrizEdm(['EF05MA01'], dados)).toEqual([]);
});

test('bloco de prompt usa evidência e respeita os proibidos', () => {
  const bloco = window.blocoPromptMatrizEdm(['EF05CO08'], dados);
  expect(bloco).toContain('AI-PA04');
  expect(bloco).toContain('O que se observa');
  expect(bloco).toContain('não nível nem escada');
  expect(bloco).toContain('complexidade não é proficiência');
  expect(bloco).toContain('Sugestão transversal');
});

test('validação: ligado aprova, inventado e de outra habilidade reprovam', () => {
  expect(window.validarDescritoresMatrizEdm(
    'ticket do descritor AI-PA04', ['EF05CO08'], dados).aprovado).toBe(true);
  const inventado = window.validarDescritoresMatrizEdm(
    'descritor AI-ZZ99', ['EF05CO08'], dados);
  expect(inventado.aprovado).toBe(false);
  expect(inventado.inventados).toEqual(['AI-ZZ99']);
  const outra = window.validarDescritoresMatrizEdm(
    'descritor AF-DP01', ['EF05CO08'], dados);
  expect(outra.aprovado).toBe(false);
  expect(outra.nao_autorizados).toEqual(['AF-DP01']);
});

test('linhas de exportação e fallback do alinhamento salvo', () => {
  const linhas = window.linhasAlinhamentoMatrizEdm(['EF05CO08'], dados);
  const texto = linhas.join('\n');
  expect(texto).toContain('MEC/SEB, dez/2026');
  expect(texto).toContain('descritor(es): AI-PA02, AI-PA03, AI-PA04');
  expect(texto).toContain('O que se observa (AI-PA04)');
  const salvo = window.alinhamentoMatrizEdm(['EF05CO08'], dados);
  const doSalvo = window.linhasAlinhamentoMatrizEdm(['EF05CO08'], null, salvo);
  expect(doSalvo.join('\n')).toContain('AI-PA04');
});

test('Nano e exportações ligam a camada sem chamada extra', () => {
  const nano = ler('app/static/js/services/chrome-ai-provider.js');
  expect(nano).toContain('loadMatrizEdm');
  expect(nano).toContain('blocoPromptMatrizEdm');
  expect(nano).toContain('alinhamento_matriz_edm');
  expect(nano).toContain('validarDescritoresMatrizEdm');
  const exportsJs = ler('app/static/js/services/exports.js');
  expect(exportsJs).toContain('blocoAlinhamentoMatrizHtml');
  const impressao = ler('app/static/js/services/impressao-paginada.js');
  expect(impressao).toContain('Alinhamento — Matriz EDM');
  const index = ler('app/static/index.html');
  expect(index).toContain('matriz-edm.js?v=1.3');
});
