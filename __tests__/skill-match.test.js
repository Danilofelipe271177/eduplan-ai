// Tests for utils/formatters.js -> skillSelection (filtro do Gerador de Plano)
const fs = require('fs');
const path = require('path');

const presetsCode = fs.readFileSync(
  path.join(__dirname, '../app/static/js/constants/presets.js'),
  'utf8'
);
eval(presetsCode);

const sourceCode = fs.readFileSync(
  path.join(__dirname, '../app/static/js/utils/formatters.js'),
  'utf8'
);
eval(sourceCode);

const CATALOGO = JSON.parse(
  fs.readFileSync(path.join(__dirname, '../app/static/bncc_all_skills.json'), 'utf8')
);

const sel = () => window.skillSelection;

describe('normKey', () => {
  test('remove acentos, ordinais e normaliza espaços', () => {
    expect(window.normKey('Ensino Médio')).toBe('ensino medio');
    expect(window.normKey('9º Ano - Ensino Fundamental')).toBe('9 ano - ensino fundamental');
    expect(window.normKey('Bebês (0 a 1 ano e 6 meses)')).toBe('bebes (0 a 1 ano e 6 meses)');
    expect(window.normKey(null)).toBe('');
    expect(window.normKey(undefined)).toBe('');
  });
});

describe('etapaDeSerie', () => {
  test('identifica as três etapas a partir dos rótulos do formulário', () => {
    expect(sel().etapaDeSerie('Bebês (0 a 1 ano e 6 meses)')).toBe('Educação Infantil');
    expect(sel().etapaDeSerie('Crianças pequenas (4 a 5 anos)')).toBe('Educação Infantil');
    expect(sel().etapaDeSerie('7º Ano - Ensino Fundamental')).toBe('Ensino Fundamental');
    expect(sel().etapaDeSerie('2ª Série - Ensino Médio')).toBe('Ensino Médio');
  });

  test('devolve vazio para série inválida', () => {
    expect(sel().etapaDeSerie('')).toBe('');
    expect(sel().etapaDeSerie('Qualquer coisa')).toBe('');
  });
});

describe('anosDoTexto', () => {
  test('códigos BNCC de dois dígitos', () => {
    expect(window.anosDoTexto('07')).toEqual([7]);
    expect(window.anosDoTexto('12')).toEqual([1, 2]);
    expect(window.anosDoTexto('35')).toEqual([3, 5]);
    expect(window.anosDoTexto('69')).toEqual([6, 9]);
    expect(window.anosDoTexto('89')).toEqual([8, 9]);
  });

  test('faixas com hífen e com "ao"', () => {
    expect(window.anosDoTexto('1-5 (Anos Iniciais)')).toEqual([1, 2, 3, 4, 5]);
    expect(window.anosDoTexto('6-9 (Anos Finais)')).toEqual([6, 7, 8, 9]);
    expect(window.anosDoTexto('3º ao 5º Ano')).toEqual([3, 4, 5]);
    expect(window.anosDoTexto('6º ao 9º Ano')).toEqual([6, 7, 8, 9]);
  });

  test('ano ordinal simples (Diretrizes do RN)', () => {
    expect(window.anosDoTexto('1º Ano')).toEqual([1]);
    expect(window.anosDoTexto('9º Ano')).toEqual([9]);
  });

  test('texto sem ano devolve vazio', () => {
    expect(window.anosDoTexto('')).toEqual([]);
    expect(window.anosDoTexto('Bebês (0 a 1a6m)')).toEqual([1, 6]);
  });
});

describe('matchAno', () => {
  test('Ensino Fundamental casa por código, ordinal e faixa', () => {
    const s7 = { codigo: 'EF07CI07', etapa: 'Ensino Fundamental', ano_ou_faixa: '07' };
    expect(sel().matchAno(s7, '7º Ano - Ensino Fundamental')).toBe(true);
    expect(sel().matchAno(s7, '6º Ano - Ensino Fundamental')).toBe(false);
    expect(sel().matchAno(s7, '1ª Série - Ensino Médio')).toBe(false);

    const rn = { codigo: 'EF01CO08RN', etapa: 'Ensino Fundamental', ano_ou_faixa: '1º Ano' };
    expect(sel().matchAno(rn, '1º Ano - Ensino Fundamental')).toBe(true);
    expect(sel().matchAno(rn, '2º Ano - Ensino Fundamental')).toBe(false);

    const faixa = { codigo: 'X', etapa: 'Ensino Fundamental', ano_ou_faixa: '6-9 (Anos Finais)' };
    expect(sel().matchAno(faixa, '8º Ano - Ensino Fundamental')).toBe(true);
    expect(sel().matchAno(faixa, '3º Ano - Ensino Fundamental')).toBe(false);
  });

  test('Educação Infantil casa pela faixa, não pelo componente', () => {
    const beb = { codigo: 'EI01CG01', etapa: 'Educação Infantil', ano_ou_faixa: 'Bebês (0 a 1a6m)' };
    const pequena = { codigo: 'EI03CO03', etapa: 'Educação Infantil', ano_ou_faixa: 'Crianças pequenas (4a a 5a11m)' };
    expect(sel().matchAno(beb, 'Bebês (0 a 1 ano e 6 meses)')).toBe(true);
    expect(sel().matchAno(beb, 'Crianças pequenas (4 a 5 anos)')).toBe(false);
    expect(sel().matchAno(pequena, 'Crianças pequenas (4 a 5 anos)')).toBe(true);
    expect(sel().matchAno(pequena, 'Crianças bem pequenas (1 a 3 anos)')).toBe(false);
  });

  test('Ensino Médio ignora ano_ou_faixa (catálogo é por área)', () => {
    const em = { codigo: 'EM13LGG101', etapa: 'Ensino Médio', ano_ou_faixa: '' };
    expect(sel().matchAno(em, '1ª Série - Ensino Médio')).toBe(true);
    expect(sel().matchAno(em, '3ª Série - Ensino Médio')).toBe(true);
    expect(sel().matchAno(em, '9º Ano - Ensino Fundamental')).toBe(false);
  });
});

describe('matchComponente', () => {
  test('componente direto', () => {
    const s = { componente: 'Matemática', area: null, campo_experiencia: '' };
    expect(sel().matchComponente(s, 'Matemática')).toBe(true);
    expect(sel().matchComponente(s, 'História')).toBe(false);
  });

  test('alias "Ciências da Natureza" -> "Ciências" (Ensino Fundamental)', () => {
    const s = { componente: 'Ciências', area: null, campo_experiencia: '' };
    expect(sel().matchComponente(s, 'Ciências da Natureza')).toBe(true);
    expect(sel().matchComponente(s, 'Ciências')).toBe(true);
  });

  test('Ensino Médio casa por área via AREA_CROSS_MAP', () => {
    const em = { componente: '', area: 'Ciências da Natureza e suas Tecnologias', campo_experiencia: null };
    expect(sel().matchComponente(em, 'Física')).toBe(true);
    expect(sel().matchComponente(em, 'Biologia')).toBe(true);
    expect(sel().matchComponente(em, 'História')).toBe(false);

    const ling = { componente: '', area: 'Linguagens e suas Tecnologias', campo_experiencia: null };
    expect(sel().matchComponente(ling, 'Língua Inglesa')).toBe(true);
    expect(sel().matchComponente(ling, 'Linguagens e suas Tecnologias')).toBe(true);
  });

  test('Educação Infantil casa por Campo de Experiência', () => {
    const ei = { componente: '', area: null, campo_experiencia: 'Corpo, gestos e movimentos' };
    expect(sel().matchComponente(ei, 'Corpo, gestos e movimentos')).toBe(true);
    expect(sel().matchComponente(ei, 'Educação Física')).toBe(true);
    expect(sel().matchComponente(ei, 'Matemática')).toBe(false);
  });
});

describe('listarOpcoes + filtrar (catálogo real)', () => {
  test('Ensino Fundamental - 1º Ano só oferece componentes da etapa', () => {
    const ops = sel().listarOpcoes(CATALOGO, '1º Ano - Ensino Fundamental');
    expect(ops).toContain('Ciências da Natureza');
    expect(ops).toContain('Matemática');
    expect(ops).toContain('Computação');
    expect(ops).not.toContain('Biologia');
    expect(ops).not.toContain('Língua Inglesa');
    expect(ops.length).toBeGreaterThan(3);
  });

  test('Ensino Médio oferece áreas + disciplinas específicas + Computação', () => {
    const ops = sel().listarOpcoes(CATALOGO, '1ª Série - Ensino Médio');
    expect(ops).toContain('Ciências da Natureza e suas Tecnologias');
    expect(ops).toContain('Computação');
    // Ensino Médio agora tem disciplinas específicas como Biologia, Física, Química
    expect(ops).toContain('Biologia');
    expect(ops).toContain('Física');
    expect(ops).toContain('Química');
  });

  test('Educação Infantil oferece Campos de Experiência', () => {
    const ops = sel().listarOpcoes(CATALOGO, 'Bebês (0 a 1 ano e 6 meses)');
    expect(ops).toContain('Corpo, gestos e movimentos');
    expect(ops).not.toContain('Matemática');
  });

  test('filtrar devolve apenas habilidades da combinação', () => {
    const res = sel().filtrar(CATALOGO, {
      serie: '7º Ano - Ensino Fundamental',
      disciplina: 'Ciências da Natureza'
    });
    expect(res.length).toBeGreaterThan(0);
    expect(res.every(s => s.etapa === 'Ensino Fundamental')).toBe(true);
    // matchComponente aceita alias "Ciências" -> "Ciências da Natureza"
    expect(res.every(s => sel().matchComponente(s, 'Ciências da Natureza'))).toBe(true);
    expect(res.some(s => s.codigo === 'EF07CI07')).toBe(true);
  });

  test('filtrar com relaxamento do componente amplia o resultado', () => {
    const estrito = sel().filtrar(CATALOGO, {
      serie: '7º Ano - Ensino Fundamental',
      disciplina: 'Ciências'
    });
    const relaxado = sel().filtrar(CATALOGO, {
      serie: '7º Ano - Ensino Fundamental',
      disciplina: 'Ciências',
      relaxarComponente: true
    });
    expect(relaxado.length).toBeGreaterThan(estrito.length);
  });

  test('toda opção listada retorna ao menos uma habilidade', () => {
    [
      'Bebês (0 a 1 ano e 6 meses)',
      'Crianças bem pequenas (1 a 3 anos)',
      'Crianças pequenas (4 a 5 anos)',
      '1º Ano - Ensino Fundamental',
      '5º Ano - Ensino Fundamental',
      '9º Ano - Ensino Fundamental',
      '1ª Série - Ensino Médio'
    ].forEach(serie => {
      sel().listarOpcoes(CATALOGO, serie).forEach(op => {
        const res = sel().filtrar(CATALOGO, { serie, disciplina: op });
        expect(res.length).toBeGreaterThan(0);
      });
    });
  });
});
