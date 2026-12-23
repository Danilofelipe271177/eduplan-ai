/**
 * Filtro "Diretrizes RN" do Explorador (utils/skill-origin.js).
 *
 * Regressão reportada pelo Danilo em 2026-12-22: o filtro listava
 * 1.942 habilidades com pílula "BNCC" porque usava `diretriz_rn`
 * (camada RN sobreposta: 609 RN + 1.333 BNCC adotadas) como origem.
 * O correto é listar as 609 habilidades próprias das Diretrizes do
 * RN (tag "RN Ensino Médio/Fundamental/Educação Infantil"), com
 * selo RN. Roda contra o catálogo real (3.632 itens).
 */
const fs = require('fs');
const path = require('path');

global.window = global;
const SkillOrigin = require('../app/static/js/utils/skill-origin.js');

const skills = JSON.parse(
  fs.readFileSync(path.join(__dirname, '../app/static/bncc_all_skills.json'), 'utf8')
);

describe('filtro Diretrizes RN', () => {
  const rn = skills.filter(s => SkillOrigin.isRn(s));

  test('lista as 609 habilidades próprias do RN, não a camada sobreposta', () => {
    expect(rn.length).toBe(609);
    expect(skills.filter(s => s.diretriz_rn).length).toBe(1942);
  });

  test('nenhuma habilidade BNCC vaza para o filtro RN (selo RN em todos)', () => {
    expect(rn.every(s => String(s.tag).startsWith('RN'))).toBe(true);
    expect(rn.some(s => s.tag === 'BNCC')).toBe(false);
    // EF01AR04 do print do Danilo é BNCC: fora do filtro, selo BNCC.
    const ar04 = skills.find(s => s.codigo === 'EF01AR04');
    expect(SkillOrigin.isRn(ar04)).toBe(false);
    expect(SkillOrigin.isBncc(ar04)).toBe(true);
  });

  test('códigos RN sem sufixo RN também são RN (ex.: RNMAT)', () => {
    expect(rn.some(s => s.codigo.startsWith('RNMAT'))).toBe(true);
  });

  test('EF01CO06 é BNCC Computação nacional, fora das Diretrizes RN', () => {
    // Regressão 2026-12-23: 31 habilidades nacionais do Complemento
    // BNCC Computação estavam com tag RN (origem Nacional (BNCC)).
    const co06 = skills.find(s => s.codigo === 'EF01CO06');
    expect(co06.origem).toBe('Nacional (BNCC)');
    expect(SkillOrigin.isRn(co06)).toBe(false);
    expect(SkillOrigin.isBnccComputacao(co06)).toBe(true);
    expect(co06.diretriz_rn).toBe(true); // adotada pela rede, não própria
    expect(rn.some(s => s.origem === 'Nacional (BNCC)')).toBe(false);
  });
});

describe('demais filtros por origem', () => {
  test('BNCC geral = 2.882 pela tag, sem RN nem Computação', () => {
    const bncc = skills.filter(s => SkillOrigin.isBncc(s));
    expect(bncc.length).toBe(2882);
    expect(bncc.some(s => SkillOrigin.isRn(s))).toBe(false);
  });

  test('BNCC Computação = 141 pela tag (total oficial do Complemento)', () => {
    expect(skills.filter(s => SkillOrigin.isBnccComputacao(s)).length).toBe(141);
  });

  test('origens somam o acervo: 2.882 + 141 + 609 = 3.632', () => {
    const total = skills.filter(s => SkillOrigin.isBncc(s)).length
      + skills.filter(s => SkillOrigin.isBnccComputacao(s)).length
      + skills.filter(s => SkillOrigin.isRn(s)).length;
    expect(total).toBe(skills.length);
  });
});
