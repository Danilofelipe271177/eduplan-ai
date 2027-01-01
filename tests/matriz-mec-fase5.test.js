/**
 * Fase 5 da adequação MEC (2027-01-01): cobertura e Central com
 * recorte EDM por objeto/eixo cognitivo dentro das 109, separado de
 * BNCC geral e de RN. Lacuna de matriz nunca é "atraso".
 */
const fs = require('fs');
const path = require('path');

global.window = global;
require('../app/static/js/utils/coverage.js');
require('../app/static/js/utils/matriz-edm.js');
const CN = require('../app/static/js/utils/central-notificacoes.js');

const ler = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
const dados = JSON.parse(ler('app/static/matriz-edm-mec-2026.json'));
const catalogo = JSON.parse(ler('app/static/bncc_all_skills.json'));

describe('cobertura EDM: denominadores da camada', () => {
  test('geral: 109, objetos somam 109 e particionam', () => {
    const cob = window.coberturaMatrizEdm([], dados);
    expect(cob.total).toBe(109);
    expect(cob.objetos).toHaveLength(24);
    expect(cob.objetos.reduce((a, o) => a + o.total, 0)).toBe(109);
  });

  test('por etapa: 41/42/26, nunca 141', () => {
    const ai = window.coberturaMatrizEdm([], dados,
      'Anos Iniciais do Ensino Fundamental');
    const af = window.coberturaMatrizEdm([], dados,
      'Anos Finais do Ensino Fundamental');
    const em = window.coberturaMatrizEdm([], dados, 'Ensino Médio');
    expect([ai.total, af.total, em.total]).toEqual([41, 42, 26]);
    expect(ai.objetos).toHaveLength(8);
    expect(af.objetos).toHaveLength(9);
    expect(em.objetos).toHaveLength(7);
  });

  test('objeto só de complementos: total 0, pct null', () => {
    const af = window.coberturaMatrizEdm([], dados,
      'Anos Finais do Ensino Fundamental');
    const obj = af.objetos.find(
      (o) => o.nome === 'Dados, algoritmos e plataformas digitais');
    expect(obj.total).toBe(0);
    expect(obj.pct).toBeNull();
  });

  test('trabalhadas só contam dentro das 109 e da etapa', () => {
    const cob = window.coberturaMatrizEdm(
      ['EF05CO08', 'EF05MA01', 'EI03CO01', 'EF08CO10', 'EF05CO08-NANO'],
      dados, 'Anos Iniciais do Ensino Fundamental');
    expect(cob.trabalhadas).toBe(1);
    expect(cob.codigos).toEqual(['EF05CO08']);
    const pesquisa = cob.objetos.find(
      (o) => o.nome === 'Pesquisa e avaliação de informações');
    expect(pesquisa.trabalhadas).toBe(1);
    expect(pesquisa.total).toBe(3);
  });

  test('eixos cognitivos por etapa, sem Criar nos AI nem Reconhecer nos AF', () => {
    const ai = window.coberturaMatrizEdm([], dados,
      'Anos Iniciais do Ensino Fundamental');
    expect(ai.eixos_cognitivos.map((e) => e.valor)).toEqual(
      ['Reconhecer', 'Compreender', 'Aplicar', 'Analisar', 'Avaliar']);
    const af = window.coberturaMatrizEdm([], dados,
      'Anos Finais do Ensino Fundamental');
    expect(af.eixos_cognitivos.map((e) => e.valor)).toEqual(
      ['Compreender', 'Aplicar', 'Analisar', 'Avaliar', 'Criar']);
    ai.eixos_cognitivos.forEach((e) => expect(e.total).toBeGreaterThan(0));
  });

  test('etapa da turma: ano e Ensino Médio; sem ano, null', () => {
    expect(window.etapaMatrizEdmDaTurma({ grade: '5º Ano' }))
      .toBe('Anos Iniciais do Ensino Fundamental');
    expect(window.etapaMatrizEdmDaTurma({ grade: '8º Ano - Ensino Fundamental' }))
      .toBe('Anos Finais do Ensino Fundamental');
    expect(window.etapaMatrizEdmDaTurma({ grade: 'Ensino Médio' }))
      .toBe('Ensino Médio');
    expect(window.etapaMatrizEdmDaTurma({ name: 'Turma A' })).toBeNull();
  });

  test('sem camada, cobertura é null (não finge)', () => {
    expect(window.coberturaMatrizEdm(['EF05CO08'], null)).toBeNull();
  });
});

describe('Central: insight de lacuna por objeto EDM', () => {
  const turmas = [{
    id: 'class-8a', name: '8º Ano A', subject: 'Computação',
    grade: '8º Ano - Ensino Fundamental',
    taught_skills: ['EF08CO10'],
  }];
  const planos = [];

  test('com camada e turma que já começou, nasce candidato matriz-edm', () => {
    const candidatos = CN.gerarCandidatos(
      { turmas, planos, catalogo, matrizEdm: dados });
    const edm = candidatos.find((c) => c.tipo === 'matriz-edm');
    expect(edm).toBeTruthy();
    expect(edm.fatos.trabalhadas_no_objeto).toBe(0);
    expect(edm.fatos.total_no_objeto).toBeGreaterThan(0);
    expect(edm.fatos.observacao).toContain('não atraso');
    expect(dados.habilidades[edm.acaoCodigo]).toBeTruthy();
    expect(turmas[0].taught_skills).not.toContain(edm.acaoCodigo);
  });

  test('sem camada, nenhum candidato EDM inventado', () => {
    const candidatos = CN.gerarCandidatos({ turmas, planos, catalogo });
    expect(candidatos.find((c) => c.tipo === 'matriz-edm')).toBeUndefined();
  });

  test('turma que não começou na matriz não recebe cobrança', () => {
    const zerada = [{ ...turmas[0], taught_skills: ['EF08MA01'] }];
    const candidatos = CN.gerarCandidatos(
      { turmas: zerada, planos, catalogo, matrizEdm: dados });
    expect(candidatos.find((c) => c.tipo === 'matriz-edm')).toBeUndefined();
  });

  test('redação fiel passa; chamar de atraso/nível reprova', () => {
    const edm = CN.gerarCandidatos(
      { turmas, planos, catalogo, matrizEdm: dados })
      .find((c) => c.tipo === 'matriz-edm');
    const fiel = `Na turma 8º Ano A, o objeto ${edm.fatos.objeto_de_aprendizagem} ` +
      `da Matriz EDM ainda está com 0 de ${edm.fatos.total_no_objeto} habilidades ` +
      `registradas. Que tal planejar ${edm.acaoCodigo} como próximo passo?`;
    expect(CN.validarRedacao(fiel, edm)).toEqual({ ok: true });
    expect(CN.validarRedacao(
      fiel.replace('ainda está', 'está em atraso,'), edm).ok).toBe(false);
    expect(CN.validarRedacao(
      fiel + ' É o próximo nível da turma.', edm).ok).toBe(false);
  });

  test('preferência do novo tipo existe e teto semanal segue 2', () => {
    expect(CN.TIPOS.map((t) => t.id)).toContain('matriz-edm');
    expect(CN.estadoPadrao().preferencias['matriz-edm']).toBe(true);
    expect(CN.MAX_POR_SEMANA).toBe(2);
  });
});

describe('telas da fase 5', () => {
  test('Caderno mostra recorte EDM com denominador honesto', () => {
    const sb = ler('app/static/js/views/SecondBrain.jsx');
    expect(sb).toContain('Matriz EDM (MEC)');
    expect(sb).toContain('das 141 habilidades de');
    expect(sb).toContain('Eixo cognitivo é operação predominante, não nível');
    expect(sb).not.toContain('atraso');
  });

  test('Central carrega camada sob demanda e rotula o tipo', () => {
    const jsx = ler('app/static/js/components/CentralNotificacoes.jsx');
    expect(jsx).toContain('loadMatrizEdm');
    expect(jsx).toContain('matrizEdm: matrizEdm');
    expect(jsx).toContain('Matriz EDM (MEC) · objeto de aprendizagem');
  });
});
