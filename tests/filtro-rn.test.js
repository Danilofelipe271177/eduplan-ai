/**
 * Filtro "Diretrizes RN" do Explorador (utils/skill-origin.js).
 *
 * Regressão reportada pelo Danilo em 2026-12-22: o filtro listava a
 * camada RN sobreposta inteira com pílula "BNCC" porque usava
 * `diretriz_rn` como origem. O correto é listar as 609 habilidades
 * próprias das Diretrizes do RN (tag "RN Ensino Médio/Fundamental"),
 * com selo RN. Roda contra o catálogo real (2.330 itens, após a
 * exclusão dos 1.302 sintéticos em 2026-12-23; camada sobreposta
 * restante: 640 = 609 RN + 31 Computação nacional adotadas).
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
    expect(skills.filter(s => s.diretriz_rn).length).toBe(640);
  });

  test('nenhuma habilidade BNCC vaza para o filtro RN (selo RN em todos)', () => {
    expect(rn.every(s => String(s.tag).startsWith('RN'))).toBe(true);
    expect(rn.some(s => s.tag === 'BNCC')).toBe(false);
    // EF01AR04 do print do Danilo era sintético (Arte nos anos
    // iniciais é bloco EF15AR*): excluído em 2026-12-23.
    expect(skills.find(s => s.codigo === 'EF01AR04')).toBeUndefined();
    expect(skills.find(s => s.codigo === 'EF15AR03')).toBeDefined();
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
  test('BNCC geral = 1.580 oficiais pela tag, sem RN nem Computação', () => {
    const bncc = skills.filter(s => SkillOrigin.isBncc(s));
    expect(bncc.length).toBe(1580);
    expect(bncc.some(s => SkillOrigin.isRn(s))).toBe(false);
  });

  test('BNCC Computação = 141 pela tag (total oficial do Complemento)', () => {
    expect(skills.filter(s => SkillOrigin.isBnccComputacao(s)).length).toBe(141);
  });

  test('origens somam o acervo: 1.580 + 141 + 609 = 2.330', () => {
    const total = skills.filter(s => SkillOrigin.isBncc(s)).length
      + skills.filter(s => SkillOrigin.isBnccComputacao(s)).length
      + skills.filter(s => SkillOrigin.isRn(s)).length;
    expect(total).toBe(skills.length);
  });
});
