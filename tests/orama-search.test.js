/**
 * Busca híbrida Orama do Explorador (app/static/js/utils/orama-search.js).
 *
 * BM25 com stemming em português fundido com o grafo de conceitos e as
 * regras honestas da busca anterior: código exato em 1º sem vizinhos,
 * recusa fora do domínio, teto em dezenas e filtros (conjunto permitido)
 * valendo. Ganho medido: consulta longa de plano, que antes recusava.
 * Roda contra o catálogo real (2.330 itens).
 */
const fs = require('fs');
const path = require('path');

global.window = global;
require('../app/static/js/constants/concepts.js');
require('../app/static/js/utils/formatters.js');
require('../app/static/js/utils/semantic-search.js');
require('../app/static/js/vendor/orama.bundle.js');
require('../app/static/js/utils/orama-search.js');

const skills = JSON.parse(
  fs.readFileSync(path.join(__dirname, '../app/static/bncc_all_skills.json'), 'utf8')
);

const codigos = res => res.map(r => r.item.codigo);

describe('busca híbrida Orama', () => {
  test('código exato em 1º, sem vizinhos', async () => {
    const res = await window.searchSkillsHybrid('EF01CI02', skills);
    expect(codigos(res)).toEqual(['EF01CI02']);
    expect(res[0].percent).toBe(100);
  });

  test('código sintético removido na limpeza não volta', async () => {
    const res = await window.searchSkillsHybrid('EF01AR04', skills);
    expect(res).toHaveLength(0);
  });

  test('fora do domínio recusa: receita de bolo retorna zero', async () => {
    const res = await window.searchSkillsHybrid('receita de bolo de chocolate', skills);
    expect(res).toHaveLength(0);
  });

  test('consulta longa de plano casa com EF04CI04 no topo', async () => {
    const res = await window.searchSkillsHybrid(
      'fotossíntese e cadeia alimentar 4º ano ciências', skills);
    expect(res.length).toBeGreaterThan(0);
    expect(res[0].item.codigo).toBe('EF04CI04');
  });

  test('tema conceitual acha o esperado no top 5 e fica em dezenas', async () => {
    const res = await window.searchSkillsHybrid('sustentabilidade', skills);
    expect(codigos(res).slice(0, 5)).toContain('EF09CI13');
    expect(res.length).toBeLessThanOrEqual(window.SEMANTIC_RESULT_LIMIT);
  });

  test('fake news acha EM13LP39 no top 5', async () => {
    const res = await window.searchSkillsHybrid('fake news', skills);
    expect(codigos(res).slice(0, 5)).toContain('EM13LP39');
  });

  test('conjunto permitido (filtros) é respeitado', async () => {
    const rn = skills.filter(s => String(s.tag || '').startsWith('RN'));
    const res = await window.searchSkillsHybrid('sustentabilidade', skills, rn);
    expect(res.length).toBeGreaterThan(0);
    res.forEach(r => expect(String(r.item.tag)).toMatch(/^RN/));
  });

  test('consulta vazia retorna zero', async () => {
    expect(await window.searchSkillsHybrid('   ', skills)).toHaveLength(0);
  });
});
