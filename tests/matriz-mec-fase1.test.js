/**
 * Fase 1 da adequação MEC (2027-01-01): nomes oficiais da Educação
 * Digital e Midiática no que já existe + nota de fonte honesta.
 * Trava de terminologia: nenhum texto chama eixo de nível, matriz
 * de avaliação de currículo ou complexidade de proficiência; a
 * contagem 141 (Computação) nunca é exibida como se fosse a
 * matriz (109).
 */
const fs = require('fs');
const path = require('path');

const ler = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');

test('boas-vindas nomeia a área como Educação Digital e Midiática, sem trocar o 141', () => {
  const boasVindas = ler('app/static/js/components/WelcomeScreen.jsx');
  expect(boasVindas).toContain('Educação Digital e Midiática');
  expect(boasVindas).toContain("{ valor: '141', rotulo: 'de Computação (BNCC)' }");
  expect(boasVindas).not.toMatch(/141[^<]{0,40}matriz/i);
});

test('Explorador: eixos do conhecimento + nota de fonte MEC com recorte 109 de 141', () => {
  const explorer = ler('app/static/js/views/Explorer.jsx');
  expect(explorer).toContain('Educação Digital e Midiática — eixos do conhecimento:');
  expect(explorer).toContain('Matriz de Referência para Avaliação de Competências');
  expect(explorer).toContain('MEC/SEB, dez/2026 (Anexo VII do GT, Portaria');
  expect(explorer).toContain('SEB/MEC nº 56/2026');
  expect(explorer).toContain('recorte avaliativo sobre 109 das 141 habilidades');
  expect(explorer).toContain('não currículo');
  expect(explorer).toContain('Cidadania digital é dimensão');
  expect(explorer).toContain('transversal, não um quarto eixo');
  expect(explorer).not.toContain('Eixos de Computação');
});

test('ficha da habilidade rotula eixo do conhecimento, não eixo de Computação', () => {
  const modal = ler('app/static/js/components/SkillDetailModal.jsx');
  expect(modal).toContain("rotulo: 'Eixo do conhecimento'");
  expect(modal).not.toContain('Eixo de Computação');
});

test('Caderno não chama o acervo de matriz (matriz é a do MEC)', () => {
  const caderno = ler('app/static/js/views/SecondBrain.jsx');
  expect(caderno).not.toContain('Matriz Total');
  expect(caderno).toContain('Acervo total');
});

test('prompts (backend e Nano) usam terminologia oficial e os três proibidos', () => {
  const backend = ler('bncc_mcp/source_guard.py');
  const nano = ler('app/static/js/services/chrome-ai-provider.js');
  for (const texto of [backend, nano]) {
    expect(texto).toContain('Educação');
    expect(texto).toContain('Digital e Midiática');
    expect(texto).toContain('eixos do conhecimento');
    expect(texto).toContain('cidadania digital é dimensão transversal, não um quarto');
    expect(texto).toContain('Não');
    expect(texto).toMatch(/reduza a EDM a uso instrumental/);
    expect(texto).toMatch(/não chame eixo de nível/);
    expect(texto).toMatch(/matriz de avaliação de currículo nem complexidade de proficiência/);
  }
});
