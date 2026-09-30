/**
 * E2E do bug de componente curricular — camadas 2 e 4 contra o CÓDIGO JS real.
 *
 * Camadas:
 *  1. Resposta da API  -> travada em tests/test_e2e_component.py (pytest);
 *  2. Objeto salvo     -> AQUI: montagem espelhando app.jsx:947-1022 +
 *                         window.normalizePlanData (plan-normalizer.js real);
 *  3. DOCX             -> tests/test_e2e_component.py (generate_docx_plan);
 *  4. PDF/tela         -> AQUI: as mesmas strings que LessonPlan.jsx:105-150 manda
 *                         para o DOM (resolveSerieComponente /
 *                         resolveComponenteDoPlano / linhaAuditoriaHabilidades).
 *                         O PDF A4 oficial agora vem do backend (reportlab,
 *                         POST /api/export/pdf) com esse mesmo cabeçalho; o
 *                         html2pdf(#a4-plan-sheet) ficou como fallback offline,
 *                         então travamos a string que o DOM/fallback exibiria.
 *
 * Nenhum arquivo de produção é alterado por estes testes.
 */
const fs = require('fs');
const path = require('path');

const ler = (rel) => fs.readFileSync(path.join(__dirname, '..', rel), 'utf8');

// Fonte única de verdade usada pelo app (app/static/index.html:252 e :260).
eval(ler('app/static/js/utils/plan-normalizer.js'));
eval(ler('app/static/js/services/exports.js'));

const SKILLS = JSON.parse(ler('app/static/bncc_all_skills.json'));

const CI7 = 'EF07CI07';
const CI8 = 'EF07CI08';
const HI3 = 'EF08HI03';
const MA1 = 'EF06MA01';
const LP5 = 'EF05LP05';

const C_CI = SKILLS.find((s) => s.codigo === CI7).componente; // Ciências
const C_HI = SKILLS.find((s) => s.codigo === HI3).componente; // História
const C_MA = SKILLS.find((s) => s.codigo === MA1).componente; // Matemática
const C_LP = SKILLS.find((s) => s.codigo === LP5).componente; // Língua Portuguesa
const HISTORIA = C_HI;
const OUTRO = 'Geografia';
const NEUTRO = 'Componente Curricular';
const EM = '\u2014'; // U+2014, mesmo separador de exports.js:51 e docx_generator.py:283

const S7 = '7º Ano - Ensino Fundamental';
const S6 = '6º Ano - Ensino Fundamental';
const S8 = '8º Ano - Ensino Fundamental';
const S5 = '5º Ano - Ensino Fundamental';

const skillsDe = (...codigos) =>
  codigos.map((c) => SKILLS.find((s) => s.codigo === c));

const norm = (s) =>
  (s || '')
    .toString()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

// app.jsx:54 — componente embutido em 'Série: Componente'
const componenteEmSerieComponente = (serieComponente) => {
  const texto = String(serieComponente || '').trim();
  if (!texto || texto.indexOf(':') === -1) return '';
  return texto.slice(texto.lastIndexOf(':') + 1).trim();
};

/**
 * Espelho de normalizeFactoryPlan (app.jsx:60-108) — só a parte de componente.
 * app.jsx é JSX e não pode ser avaliado aqui; a lógica é a mesma que o app roda
 * antes de salvar o plano vindo da AIFactory (modo factory).
 */
const normalizeFactoryPlan = (raw, fb) => {
  const plan = Object.assign({}, raw);
  const fallback = fb || {};
  if (!plan.serie && fallback.serie) plan.serie = fallback.serie;
  const serie = plan.serie || '';
  const scBackend = String(plan.serie_componente || '').trim();
  const scComponente = componenteEmSerieComponente(scBackend);
  const derivada = fallback.disciplinaDerivada || '';
  if (scBackend) {
    plan.serie_componente = scBackend;
    if (scComponente) plan.disciplina = scComponente;
    else if (!plan.disciplina && fallback.disciplinaTouched) plan.disciplina = fallback.disciplina;
  } else {
    if (!plan.disciplina) {
      plan.disciplina = derivada || (fallback.disciplinaTouched ? fallback.disciplina : '');
    } else if (derivada && !fallback.disciplinaTouched && norm(plan.disciplina) !== norm(derivada)) {
      plan.disciplina = derivada;
    }
    if (plan.disciplina) plan.serie_componente = serie ? `${serie}: ${plan.disciplina}` : plan.disciplina;
    else if (serie) plan.serie_componente = serie;
  }
  return plan;
};

/** Payload do fallback local da AIFactory (local-ai.js:_fallbackLessonPlan). */
const planoDaFactory = (codigos) => ({
  id: 'plan-factory',
  title: 'Plano de Aula: Conteúdo Curricular',
  overview: 'Esta aula orienta os alunos na investigação crítica sobre o tema.',
  activities: [{ titulo: 'Atividade 1: Introdução', visao_geral: 'Apresentação do tema.',
                 descricao: 'Apresentar o tema.', diferenciacao: 'Glossário.' }],
  assessment: { tarefa: 'Responder em 5 a 8 linhas.', resposta_exemplar: 'Resposta fundamentada.' },
  materiais_necessarios: ['Textos e imagens impressas.'],
  preparacao_necessaria: ['Organizar a sala em grupos.'],
  equivocos_comuns: [{ equivoco: 'Compreensão superficial.', onde_abordar: 'Atividade 1',
                       estrategias: 'Perguntas reflexivas.' }],
  habilidades: codigos.map((c) => ({ codigo: c, descricao: SKILLS.find((s) => s.codigo === c).habilidade })),
  skill_codes: codigos.slice(),
  ai_engine: 'Gemini Nano (Local)',
});

/**
 * Espelho do objeto salvo por app.jsx handleGeneratePlan (app.jsx:947-1022).
 * `planData` é a resposta da API (guard já aplicado) ou o plano da factory.
 */
const montarPlanoSalvo = (planData, { basket, serie, disciplinaForm, disciplinaTouched, pool }) => {
  const dados = planData || {};
  const disciplinaDerivada = window.deriveComponente(basket, pool);
  const disciplinaManual = disciplinaTouched && disciplinaForm ? disciplinaForm : '';
  const disciplinaFinal =
    disciplinaManual || disciplinaDerivada || dados.disciplina || NEUTRO;

  const scBackend = String(dados.serie_componente || '').trim();
  const scComponente = componenteEmSerieComponente(scBackend);
  const serieComponenteFinal =
    scBackend && norm(scComponente) === norm(disciplinaFinal)
      ? scBackend
      : `${serie}: ${disciplinaFinal}`;

  const tema = dados.title || dados.tema || 'Plano de Aula Personalizado';
  return {
    id: 'plan-e2e0001',
    serie_componente: serieComponenteFinal,
    tema,
    disciplina: disciplinaFinal,
    disciplinaTouched: !!disciplinaManual,
    serie,
    duracao: '100 min',
    metodologia: 'Investigativa (Investigação guiada)',
    data: 'Hoje',
    ai_engine: dados.ai_engine || 'Motor Especialista BNCC',
    visao_geral: dados.visao_geral || `Esta aula orienta os alunos sobre ${tema} em ${disciplinaFinal}.`,
    materiais_necessarios: dados.materiais_necessarios || [`Fontes documentais sobre ${tema}.`],
    preparacao_necessaria: dados.preparacao_necessaria || ['Organizar a sala em grupos.'],
    equivocos_comuns: dados.equivocos_comuns || [{ equivoco: `Compreensão superficial de ${tema}.`,
      onde_abordar: 'Atividade 1', estrategias: 'Perguntas reflexivas.' }],
    atividades: dados.atividades || [{ titulo: 'Atividade 1: Investigação e Análise',
      visao_geral: `Compreensão das fontes sobre ${tema}.`,
      descricao: 'Apresentação das fontes disparadoras.', equivoco_comum: 'Compreensão simplista.',
      diferenciacao: 'Glossários e apoio visual.' }],
    avaliacao: dados.avaliacao || { tarefa: `Responder sobre ${tema}.`,
      resposta_exemplar: 'Resposta fundamentada.' },
    habilidades: basket.map((code) => ({
      codigo: code,
      descricao: (SKILLS.find((s) => s.codigo === code) || {}).habilidade || `Código ${code}.`,
    })),
  };
};

/** Resposta da API com o guard de componente já aplicado (tests/test_e2e_component.py). */
const planApi = (codigos, serie) => ({
  id: 'plan-api0001',
  title: 'Plano de Aula - Propagação do Calor',
  disciplina: SKILLS.find((s) => s.codigo === codigos[0]).componente,
  serie_componente: `${serie}: ${SKILLS.find((s) => s.codigo === codigos[0]).componente}`,
  habilidades: skillsDe(...codigos),
  habilidades_bncc_selecionadas: codigos.slice(),
  visao_geral: 'Sequência didática investigativa sobre propagação do calor.',
  materiais_necessarios: ['Folhas de registro'],
  preparacao_necessaria: ['Organizar a sala em ilhas'],
  equivocos_comuns: [],
  atividades: [{ titulo: 'Atividade 1: Sondagem', visao_geral: 'Ativação de saberes prévios',
                 descricao: 'Levantamento de hipóteses.' }],
  avaliacao: { tarefa: 'Resuma o que aprendeu.', resposta_exemplar: 'Resposta fundamentada.' },
});

const condicaoForm = (cond, esperadoApi) => {
  if (cond === 'correta') return { disciplinaForm: esperadoApi, touched: false };
  if (cond === 'historia_fixada') return { disciplinaForm: HISTORIA, touched: false };
  if (cond === 'override_manual') return { disciplinaForm: HISTORIA, touched: true };
  throw new Error(`condição desconhecida: ${cond}`);
};

const componenteErrado = (esperadoSalvo) =>
  norm(esperadoSalvo) === norm(HISTORIA) ? OUTRO : HISTORIA;

// Mesma matriz do pytest: 3 modos × 3 condições + subject + cesta mista = 12 casos.
const CASOS = [
  { id: 'ia-correta-ciencias', modo: 'ia', cesta: [CI7, CI8], serie: S7, cond: 'correta' },
  { id: 'ia-historia-fixada-ciencias', modo: 'ia', cesta: [CI7], serie: S7, cond: 'historia_fixada' },
  { id: 'ia-override-manual-matematica', modo: 'ia', cesta: [MA1], serie: S6, cond: 'override_manual' },
  { id: 'factory-correta-portugues', modo: 'factory', cesta: [LP5], serie: S5, cond: 'correta' },
  { id: 'factory-historia-fixada-matematica', modo: 'factory', cesta: [MA1], serie: S6, cond: 'historia_fixada' },
  { id: 'factory-override-manual-portugues', modo: 'factory', cesta: [LP5], serie: S5, cond: 'override_manual' },
  { id: 'offline-correta-historia', modo: 'offline', cesta: [HI3], serie: S8, cond: 'correta' },
  { id: 'offline-historia-fixada-ciencias', modo: 'offline', cesta: [CI7, CI8], serie: S7, cond: 'historia_fixada' },
  { id: 'offline-override-manual-ciencias', modo: 'offline', cesta: [CI7], serie: S7, cond: 'override_manual' },
  { id: 'ia-subject-historia-cesta-ciencias', modo: 'ia', cesta: [CI7], serie: S7, cond: 'correta' },
  { id: 'ia-cesta-mista-ciencias-historia', modo: 'ia', cesta: [CI7, HI3], serie: S7, cond: 'correta' },
  { id: 'factory-cesta-mista-historia-ciencias', modo: 'factory', cesta: [HI3, CI7], serie: S8, cond: 'correta' },
];

const montarCenario = (caso) => {
  const basket = caso.cesta;
  const esperadoApi = SKILLS.find((s) => s.codigo === basket[0]).componente;
  const { disciplinaForm, touched } = condicaoForm(caso.cond, esperadoApi);
  const esperadoSalvo = touched ? disciplinaForm : esperadoApi;

  let planData;
  if (caso.modo === 'factory') {
    // AIFactory gera no cliente (app.jsx:962-972) e nunca chama /api/ai.
    planData = normalizeFactoryPlan(planoDaFactory(basket), {
      serie: caso.serie,
      disciplina: disciplinaForm,
      disciplinaDerivada: esperadoApi,
      disciplinaTouched: touched,
    });
  } else {
    // Modos ia e offline diferem no backend (pytest); para o frontend ambos se
    // resumem à payload da resposta, já com o guard de componente aplicado.
    planData = planApi(basket, caso.serie);
  }

  const salvo = montarPlanoSalvo(planData, {
    basket, serie: caso.serie, disciplinaForm, disciplinaTouched: touched, pool: SKILLS,
  });
  return { salvo, esperadoApi, esperadoSalvo, errado: componenteErrado(esperadoSalvo) };
};

describe('E2E componente — camada 2 (objeto salvo -> normalizePlanData) e camada 4 (DOM/PDF)', () => {
  test.each(CASOS.map((c) => [c.id, c]))('%s', (_id, caso) => {
    const { salvo, esperadoSalvo, esperadoApi, errado } = montarCenario(caso);

    // --- Camada 2: objeto salvo + normalização real -------------------------
    const normPlan = window.normalizePlanData(salvo, SKILLS);
    expect(normPlan.disciplina).toBe(esperadoSalvo);
    expect(normPlan.serie_componente).toBe(`${caso.serie}: ${esperadoSalvo}`);
    expect(normPlan.serie).toBe(caso.serie);
    expect(normPlan.habilidades.map((h) => h.codigo)).toEqual(caso.cesta);
    expect(salvo.disciplinaTouched).toBe(caso.cond === 'override_manual');

    const blob = JSON.stringify({ salvo, normPlan });
    expect(blob).not.toContain('EF09HI01');
    expect(blob).not.toContain(errado);
    // em qualquer modo/condição o componente derivado da 1ª skill nunca é trocado
    expect(window.deriveComponente(caso.cesta, SKILLS)).toBe(esperadoApi);

    // --- Camada 4: strings da tela/fallback (PDF oficial = reportlab) ------
    // LessonPlan.jsx:8-10 (plano salvo bruto)
    expect(window.resolveComponenteDoPlano(salvo, SKILLS)).toBe(esperadoSalvo);
    // LessonPlan.jsx:105 (plano normalizado) -> :106-110
    const serieCompTela = window.resolveSerieComponente(normPlan, SKILLS);
    const componenteTela = window.resolveComponenteDoPlano(normPlan, SKILLS);
    const auditoriaTela = window.linhaAuditoriaHabilidades(normPlan, SKILLS);

    expect(serieCompTela).toBe(`${caso.serie}: ${esperadoSalvo}`);
    expect(componenteTela).toBe(esperadoSalvo);
    expect(auditoriaTela).toBe(`Habilidades: ${caso.cesta.join(', ')} ${EM} ${esperadoSalvo}`);
    expect(auditoriaTela).toMatch(
      new RegExp(`^Habilidades: ${caso.cesta.join(', ')} ${EM} ${esperadoSalvo}$`)
    );
    expect(serieCompTela).not.toContain(errado);
    expect(componenteTela).not.toContain(errado);
  });

  test('auditoria da tela usa o mesmo formato exato do DOCX (U+2014, ", ")', () => {
    const salvo = montarPlanoSalvo(planApi([CI7, CI8], S7), {
      basket: [CI7, CI8], serie: S7, disciplinaForm: C_CI,
      disciplinaTouched: false, pool: SKILLS,
    });
    const normPlan = window.normalizePlanData(salvo, SKILLS);
    const linha = window.linhaAuditoriaHabilidades(normPlan, SKILLS);
    expect(linha).toBe(`Habilidades: ${CI7}, ${CI8} ${EM} ${C_CI}`);
    // U+2014 de verdade (não o hífen ASCII) e separador ", " entre códigos
    expect(linha.indexOf(EM)).toBeGreaterThan(-1);
    expect(linha.charCodeAt(linha.indexOf(EM))).toBe(0x2014);
    expect(linha).not.toContain(' - ');
  });
});

describe('E2E componente — regressão do bug original', () => {
  test('test_regressao_cesta_ciencias_form_historia: todas as camadas JS viram Ciências', () => {
    const basket = [CI7];
    const serie = S7;
    // Form com 'História' fixado e disciplinaTouched=false (o bug original) e,
    // como pior caso, uma resposta de API ainda com História (sem o guard do
    // backend — a camada 1 fica no pytest): o frontend não pode deixar vazar.
    const planData = { ...planApi(basket, serie), disciplina: HISTORIA,
      serie_componente: `${serie}: ${HISTORIA}` };
    const salvo = montarPlanoSalvo(planData, {
      basket, serie, disciplinaForm: HISTORIA, disciplinaTouched: false, pool: SKILLS,
    });

    expect(salvo.disciplina).toBe(C_CI);
    expect(salvo.serie_componente).toBe(`${serie}: ${C_CI}`);
    expect(salvo.disciplinaTouched).toBe(false);

    const normPlan = window.normalizePlanData(salvo, SKILLS);
    expect(normPlan.disciplina).toBe(C_CI);
    expect(normPlan.serie_componente).toBe(`${serie}: ${C_CI}`);

    const blob = JSON.stringify({ salvo, normPlan });
    expect(blob).not.toContain('História');
    expect(blob).not.toContain('EF09HI01');

    expect(window.resolveSerieComponente(normPlan, SKILLS)).toBe(`${serie}: ${C_CI}`);
    expect(window.resolveComponenteDoPlano(normPlan, SKILLS)).toBe(C_CI);
    expect(window.linhaAuditoriaHabilidades(normPlan, SKILLS)).toBe(
      `Habilidades: ${CI7} ${EM} ${C_CI}`
    );
  });

  test('test_regressao_plano_sem_serie_componente_nem_disciplina: pool de Ciências nunca vira História/EF09HI01', () => {
    const poolCiencias = skillsDe(CI7, CI8);

    const semCampos = window.normalizePlanData(
      { tema: 'Ecossistemas Brasileiros', skill_codes: [CI7, CI8] },
      poolCiencias
    );
    expect(semCampos.disciplina).toBe(C_CI);
    expect(semCampos.serie_componente).toContain(C_CI);
    expect(semCampos.habilidades.map((h) => h.codigo)).toEqual([CI7, CI8]);

    const nulo = window.normalizePlanData(null, poolCiencias);
    expect(nulo.disciplina).toBe(C_CI);
    expect(nulo.habilidades).toEqual([]);

    // Legado: disciplina 'História' gravada sem serie_componente e SEM a flag —
    // a cesta tem de mandar (nada de História vinda do plano antigo).
    const legado = window.normalizePlanData(
      { disciplina: HISTORIA, disciplinaTouched: false, skill_codes: [CI7] },
      poolCiencias
    );
    expect(legado.disciplina).toBe(C_CI);
    expect(legado.serie_componente).toContain(C_CI);

    // Sem cesta alguma: componente neutro — nunca o fallback fixo 'História'.
    const vazio = window.normalizePlanData({}, []);
    expect(vazio.disciplina).toBe(NEUTRO);
    expect(vazio.serie_componente).toContain(NEUTRO);

    [semCampos, nulo, legado, vazio].forEach((resultado) => {
      const blob = JSON.stringify(resultado);
      expect(blob).not.toContain('História');
      expect(blob).not.toContain('EF09HI01');
      expect(window.linhaAuditoriaHabilidades(resultado, poolCiencias)).not.toContain('História');
    });
    expect(window.linhaAuditoriaHabilidades(semCampos, poolCiencias)).toBe(
      `Habilidades: ${CI7}, ${CI8} ${EM} ${C_CI}`
    );
    // Camada 4 sem plano nenhum também cai no neutro (não em História).
    expect(window.resolveComponenteDoPlano({}, SKILLS)).toBe(NEUTRO);
    expect(window.resolveSerieComponente({}, SKILLS)).toBe(NEUTRO);
  });

  test('disciplina manual (disciplinaTouched=true) é respeitada; sem a flag, a cesta manda', () => {
    const basket = [CI7];
    const pool = SKILLS;

    const manual = window.normalizePlanData(
      { disciplina: HISTORIA, disciplinaTouched: true, serie: S7, skill_codes: basket },
      pool
    );
    expect(manual.disciplina).toBe(HISTORIA);
    expect(manual.serie_componente).toContain(HISTORIA);

    const semFlag = window.normalizePlanData(
      { disciplina: HISTORIA, disciplinaTouched: false, serie: S7, skill_codes: basket },
      pool
    );
    expect(semFlag.disciplina).toBe(C_CI);
    expect(semFlag.serie_componente).toContain(C_CI);
  });
});

describe('E2E componente — contrato do formulário (NovoPlano.jsx)', () => {
  const fonte = ler('app/static/js/views/NovoPlano.jsx');

  test('override manual é apenas pelo onChange do select e seta disciplinaTouched=true', () => {
    expect(fonte).toContain('disciplina: e.target.value, disciplinaTouched: true');
  });

  test('divergência sem toque é auto-corrigida e a divergência com toque emite aviso', () => {
    // sem disciplinaTouched o campo volta para o componente derivado da cesta
    expect(fonte).toContain('if (!novoPlanoForm.disciplinaTouched)');
    expect(fonte).toContain('prev.disciplina === disciplinaDerivada ? prev');
    // com disciplinaTouched o usuário é avisado e o valor manual é mantido
    expect(fonte).toContain('Aviso: a cesta é de ${disciplinaDerivada}');
    expect(fonte).toContain('mas o campo está em ${disciplinaAtual}');
  });

  test('o derivado da cesta continua sendo a fonte da verdade do form', () => {
    expect(fonte).toContain('window.deriveComponente(basket, catalogoSkills)');
  });
});
