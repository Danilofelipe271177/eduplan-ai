import { AIProvider } from './ai-provider.js';
import { OBJECTIVE_SCHEMA, LESSON_PLAN_SCHEMA, SUPPORT_LESSON_SCHEMA, EXERCISES_SCHEMA, SUMMARY_SCHEMA } from '../schemas/pedagogical-schemas.js?v=7.8';

export const CHROME_AI_ENGINE = 'Gemini Nano (Local)';

const BLOOM_LABELS = ['Lembrar', 'Compreender', 'Aplicar', 'Analisar', 'Evaluar', 'Criar'];

const REFUSAL_PREFIXES = [
  'sorry',
  'i cannot',
  "i can't",
  'i am unable',
  'as an ai',
  'desculpe, n\u00e3o',
  'desculpe, nao',
  'n\u00e3o posso',
  'nao posso',
];

function getChromeAI() {
  if (typeof window !== 'undefined' && window.ChromeAI) return window.ChromeAI;
  if (typeof globalThis !== 'undefined' && globalThis.ChromeAI) return globalThis.ChromeAI;
  return null;
}

function getGlobal(name) {
  if (typeof window !== 'undefined' && window[name]) return window[name];
  if (typeof globalThis !== 'undefined' && globalThis[name]) return globalThis[name];
  return null;
}

function notSupported(message) {
  const err = new Error(message || 'not-supported');
  err.code = 'not-supported';
  return err;
}

function nowMs() {
  return typeof performance !== 'undefined' && performance && typeof performance.now === 'function'
    ? performance.now()
    : Date.now();
}

function looksLikeRefusal(text) {
  if (typeof text !== 'string') return true;
  const value = text.trim().toLowerCase();
  if (!value) return true;
  return REFUSAL_PREFIXES.some((prefix) => value.startsWith(prefix));
}

function sanitizeJsonText(text) {
  return text
    .replace(/```(?:json)?/gi, '')
    .replace(/,\s*([\}\]])/g, '$1')
    .replace(/[\u0000-\u001F\u007F-\u009F]/g, '')
    .trim();
}

function extractJsonCandidate(text, open, close) {
  const first = text.indexOf(open);
  const last = text.lastIndexOf(close);
  if (first === -1 || last <= first) return null;
  return text.slice(first, last + 1);
}

export function parseModelJson(raw) {
  if (raw && typeof raw === 'object') return raw;
  if (raw === null || raw === undefined) throw new Error('Resposta vazia do Gemini Nano.');
  const text = String(raw).trim();
  if (!text) throw new Error('Resposta vazia do Gemini Nano.');

  const helpers = [getGlobal('parseJsonFromAi'), getGlobal('jsonParse')];
  for (const helper of helpers) {
    if (typeof helper === 'function') {
      try {
        return helper(text);
      } catch (err) {
      }
    }
  }

  const candidates = [text];
  const arrayCandidate = extractJsonCandidate(text, '[', ']');
  const objectCandidate = extractJsonCandidate(text, '{', '}');
  if (objectCandidate) candidates.push(objectCandidate);
  if (arrayCandidate) candidates.push(arrayCandidate);

  for (const candidate of candidates) {
    try {
      return JSON.parse(candidate);
    } catch (err) {
    }
    try {
      return JSON.parse(sanitizeJsonText(candidate));
    } catch (err) {
    }
  }

  throw new Error(`Não foi possível interpretar o JSON gerado pelo Gemini Nano: ${text.slice(0, 120)}`);
}

function toBloomLevel(value, fallback) {
  if (typeof value === 'number' && value >= 1 && value <= 6) return Math.round(value);
  if (value !== null && value !== undefined && value !== '') {
    const parsed = parseInt(String(value), 10);
    if (!Number.isNaN(parsed) && parsed >= 1 && parsed <= 6) return parsed;
    const label = String(value).trim().toLowerCase();
    const index = BLOOM_LABELS.findIndex((item) => item.toLowerCase() === label);
    if (index >= 0) return index + 1;
    if (label === 'avaliar') return 5;
  }
  return fallback;
}

function pickLabel(value, level) {
  if (typeof value === 'string' && value.trim()) {
    const label = value.trim();
    const index = BLOOM_LABELS.findIndex((item) => item.toLowerCase() === label.toLowerCase());
    if (index >= 0) return BLOOM_LABELS[index];
    if (!/^\d+$/.test(label)) return label;
  }
  return BLOOM_LABELS[level - 1];
}

function pickVerbo(value, level) {
  if (typeof value === 'string' && value.trim()) {
    const verbo = value.trim();
    const index = BLOOM_LABELS.findIndex((item) => item.toLowerCase() === verbo.toLowerCase());
    if (index >= 0) return BLOOM_LABELS[index];
  }
  return BLOOM_LABELS[level - 1];
}

function normalizeObjective(item, index, params) {
  if (!item || typeof item !== 'object') return null;
  const descricao = String(
    item.descricao || item.description || item.objetivo || item.objective || ''
  ).trim();
  if (!descricao) return null;

  const rawLevel =
    item.bloomLevel !== undefined
      ? item.bloomLevel
      : item.bloom_level !== undefined
        ? item.bloom_level
        : item.nivel !== undefined
          ? item.nivel
          : params.bloom_level;
  const bloomLevel = toBloomLevel(rawLevel, 2);

  const codes = Array.isArray(params.skill_codes) ? params.skill_codes : [];
  let codigo = item.codigo || item.code || item.skill_code || '';
  if (codes.length && codes.indexOf(codigo) === -1) {
    codigo = codes[index] || codes[0];
  }
  if (!codigo) codigo = 'BNCC';

  return {
    codigo,
    descricao,
    bloomLevel,
    bloomLabel: pickLabel(item.bloomLabel || item.bloom_label, bloomLevel),
    verbo: pickVerbo(item.verbo, bloomLevel),
  };
}

function asArray(value) {
  if (Array.isArray(value)) return value;
  if (value && typeof value === 'object' && Array.isArray(value.objectives)) return value.objectives;
  if (value && typeof value === 'object' && Array.isArray(value.items)) return value.items;
  if (value === null || value === undefined) return [];
  return [value];
}

function normalizeAssessment(value) {
  if (typeof value === 'string') {
    return { tarefa: value, resposta_exemplar: 'Resposta fundamentada demonstrando domínio dos conceitos.' };
  }
  const source = value && typeof value === 'object' ? value : {};
  return {
    tarefa: source.tarefa || source.task || 'Os alunos devem responder em 5 a 8 linhas sobre o tema estudado.',
    resposta_exemplar:
      source.resposta_exemplar || source.resposta_exemplar_modelo || source.sample_answer ||
      'Resposta fundamentada demonstrando domínio conceitual e uso correto da terminologia da disciplina.',
  };
}

function normalizeActivity(item, index) {
  if (typeof item === 'string') {
    return {
      titulo: `Atividade ${index + 1}`,
      visao_geral: item,
      descricao: item,
      diferenciacao: 'Apoio diferenciado conforme necessidades da turma.',
    };
  }
  const source = item && typeof item === 'object' ? item : {};
  return {
    titulo: source.titulo || source.title || `Atividade ${index + 1}`,
    visao_geral: source.visao_geral || source.overview || source.objective || 'Desenvolvimento da atividade proposta.',
    descricao: source.descricao || source.description || source.content || 'Atividade proposta para a aula.',
    diferenciacao: source.diferenciacao || source.differentiation || 'Atendimento a necessidades diversas (DUA).',
    ...(source.equivoco_comum ? { equivoco_comum: source.equivoco_comum } : {}),
  };
}

function firstError(err) {
  return err && err.message ? err.message : String(err);
}

// Padrão profissional dos materiais de apoio ao professor (os 5 presets do modal do
// plano). É injetado nos templates de generateMaterial: sem ele o material vira uma
// lista de exercícios genérica — sem contexto, sem o padrão de item do ENEM e com risco
// de o modelo inventar dados "atuais" que não pode verificar.
const SUPPORT_QUALITY_RULES = `Padrão de qualidade obrigatório (vale para todo o material):
1. Português do Brasil, linguagem clara e direta de professor para professor, adequada à etapa informada (Educação Infantil, Anos Iniciais, Anos Finais ou Ensino Médio), sem jargão acadêmico e sem ambiguidade.
2. Contextualize sempre: cada questão ou atividade parte de uma situação concreta do cotidiano do estudante (casa, escola, bairro, transporte, mercado, esporte, redes sociais, trabalho da família) ou de um tema contemporâneo real (meio ambiente e clima, água e energia, saúde e alimentação, tecnologia e inteligência artificial, cidadania e convivência, consumo e sustentabilidade, mídia e desinformação, diversidade e cultura local). Prefira temas atuais que continuam relevantes por anos, não modismos.
3. Nunca invente informação: não crie estatística, data, notícia, lei, pesquisa ou citação. Quando precisar de número, tabela ou gráfico, use dados simples e plausíveis, apresentados como "dados simplificados para fins didáticos".
4. Padrão de item do ENEM (aplicar apenas em Anos Finais e Ensino Médio): o item começa pelo contexto/situação-problema (2 a 4 linhas) e só então apresenta o comando; as alternativas têm extensão e estrutura parecidas, com uma única correta e as demais como distratores plausíveis derivados de erros conceituais típicos da etapa; quando ajudar, apoie o item em tabela, gráfico, esquema ou texto de divulgação; explicite a interdisciplinaridade e a área do conhecimento (Linguagens, Matemática, Ciências da Natureza, Ciências Humanas) quando ela existir. Nunca afirme que a questão "caiu no ENEM" e nunca cite ano, número de questão ou prova específica do exame.
5. Progressão cognitiva: distribua os itens pelos níveis da Taxonomia de Bloom (do lembrar ao criar), com pelo menos um item de aplicação ou de análise.
6. Comentário que ensina: explique por que a alternativa correta está correta e qual erro de raciocínio a principal distratora revela.
7. Inclusão (DUA/AEE): quando houver barreira de leitura ou de registro, indique a adaptação simples (leitura em voz alta, apoio visual, tempo adicional, resposta oral).
8. Material pronto para usar: derive tudo do plano de aula anexado (tema, habilidade BNCC, o que vem antes e depois), não repita o plano e não exija recurso que a escola não tem (sem laboratório ou internet se não estiverem previstos).`;

export class ChromeAIProvider extends AIProvider {
  constructor(options = {}) {
    super();
    this.name = 'chrome';
    this.aiEngine = CHROME_AI_ENGINE;
    this._telemetry = { sessions: 0, durations: [] };
    this._systemPrompt =
      options.systemPrompt ||
      'Você é um assistente pedagógico especializado em planejamento de aulas alinhado à BNCC e Diretrizes do RN. Sempre responda em português do Brasil, sem textos introdutórios ou explicações fora do formato solicitado.';
  }

  _recordSession(ms) {
    if (!this._telemetry) this._telemetry = { sessions: 0, durations: [] };
    const value = Math.max(0, Math.round(ms || 0));
    this._telemetry.sessions += 1;
    this._telemetry.durations.push(value);
    if (this._telemetry.durations.length > 100) this._telemetry.durations.shift();
  }

  getTelemetry() {
    const t = this._telemetry || { sessions: 0, durations: [] };
    const durations = Array.isArray(t.durations) ? t.durations : [];
    const avg = durations.length ? durations.reduce((a, b) => a + b, 0) / durations.length : 0;
    const rounded = Math.round(avg);
    return { sessions: t.sessions || 0, avgLatencyMs: rounded, avgLatency: rounded };
  }

  async checkAvailability() {
    try {
      const chrome = getChromeAI();
      if (!chrome || typeof chrome.detectCapabilities !== 'function') {
        return {
          available: 'no',
          status: 'unavailable',
          supported: false,
          message: 'window.ChromeAI indisponível neste navegador.',
        };
      }
      const caps = await chrome.detectCapabilities();
      const availability = (caps.prompt && caps.prompt.availability) || 'unavailable';
      const available =
        availability === 'available'
          ? 'readily'
          : availability === 'downloadable' || availability === 'downloading'
            ? 'after-download'
            : 'no';
      return {
        available,
        status: available,
        supported: !!(caps.supported && caps.prompt && caps.prompt.supported),
        message: caps.message,
        capabilities: caps.prompt,
        hardware: caps.hardware,
        engine: this.aiEngine,
      };
    } catch (err) {
      return {
        available: 'no',
        status: 'error',
        supported: false,
        message: `Erro ao detectar Chrome AI: ${firstError(err)}`,
      };
    }
  }

  async _generate(promptText, schema) {
    const chrome = getChromeAI();
    if (!chrome || typeof chrome.generateWithChromeAI !== 'function') {
      throw new Error('window.ChromeAI.generateWithChromeAI indisponível neste navegador.');
    }
    const start = nowMs();
    try {
      const onProgress = (progress) => this._triggerProgress(progress);
      if (schema) {
        try {
          return await chrome.generateWithChromeAI(promptText, this._systemPrompt, onProgress, {
            responseConstraint: schema,
          });
        } catch (err) {
          console.warn('ChromeAI: responseConstraint falhou, repetindo sem constraint:', firstError(err));
        }
      }
      return await chrome.generateWithChromeAI(promptText, this._systemPrompt, onProgress);
    } finally {
      this._recordSession(nowMs() - start);
    }
  }

  async generateObjectives(params = {}) {
    const prompt = this._buildObjectivesPrompt(params);
    const raw = await this._generate(prompt, OBJECTIVE_SCHEMA);
    const parsed = parseModelJson(raw);
    const list = asArray(parsed);
    const objectives = list
      .map((item, index) => normalizeObjective(item, index, params))
      .filter(Boolean);
    if (!objectives.length) {
      throw new Error('Gemini Nano retornou objetivos inválidos.');
    }
    return objectives;
  }

  async generateLessonPlan(params = {}) {
    const prompt = this._buildLessonPlanPrompt(params);
    const raw = await this._generate(prompt, LESSON_PLAN_SCHEMA);
    const parsed = parseModelJson(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('Gemini Nano retornou um plano de aula inválido.');
    }
    return this._normalizePlan(parsed, params);
  }

  async generateMaterial(params = {}) {
    const materialType = (params.material_type || '').toLowerCase().trim();
    const chrome = getChromeAI();
    if (!chrome || typeof chrome.generateWithChromeAI !== 'function') {
      throw new Error('window.ChromeAI.generateWithChromeAI indisponível neste navegador.');
    }

    // Build context from params
    const theme = params.theme || params.tema || '';
    const educationLevel = params.education_level || params.serie || '';
    const bnccCode = params.bncc_code || '';
    const customPrompt = (params.custom_prompt || params.instruction || '').trim();
    const ragContext = (params.rag_context || '').trim();
    const numQuestions = params.num_questions || 5;
    const numOptions = params.num_options || 4;

    // Bloco de contexto comum — injeta a instrução específica do preset
    // (custom_prompt) e o conteúdo do plano ativo (rag_context). Sem isso o
    // material de apoio vira um tema genérico em vez de derivar do plano.
    const contextLines = [];
    if (customPrompt) {
      contextLines.push('INSTRUÇÃO ESPECÍFICA (siga exatamente):', customPrompt, '');
    }
    if (ragContext) {
      contextLines.push('CONTEXTO DO PLANO DE AULA (use como base):', ragContext, '');
    }
    const contextBlock = contextLines.join('\n');

    // Build prompt based on material type
    const prompts = {
      exercises: `
Gere ${numQuestions} questões de múltipla escolha em PT-BR, em JSON válido.

- Tipo: exercícios alinhados à BNCC
- Tema: ${theme}
- Série/etapa: ${educationLevel}
- Código BNCC: ${bnccCode}
- Alternativas por questão: ${numOptions}
- Nível de Taxonomia de Bloom dominante: ${params.bloom_level || 'compreender'}

${SUPPORT_QUALITY_RULES}

${contextBlock}
Estrutura JSON obrigatoria:
{
  "type": "exercises",
  "title": "Título curto e específico (tema + etapa)",
  "instructions": "Orientações ao estudante: o que fazer, tempo estimado, o que entregar e critério de conclusão",
  "questions": [
    {
      "statement": "Contexto/situação-problema (2 a 4 linhas) e, na sequência, o comando da questão",
      "options": ["Alternativa A", "Alternativa B", "Alternativa C", "Alternativa D"],
      "correct_answer": "Texto exato da alternativa correta",
      "explanation": "Por que a correta está certa e qual erro conceitual a principal distratora revela"
    }
  ],
  "answer_key": [
    {"number": 1, "answer": "Texto exato da alternativa correta", "comment": "Observação de ensino: retomada rápida, adaptação DUA/AEE ou conexão com o cotidiano"}
  ]
}

Regras de forma:
- "options" tem EXATAMENTE ${numOptions} alternativas, sem os prefixos "A)", "B)" etc.
- "correct_answer" repete literalmente o texto de uma das alternativas.
- "instructions" diz o que o estudante deve fazer, o tempo estimado, o que entregar e o critério de conclusão.
- Gere EXATAMENTE ${numQuestions} questões.
- Responda APENAS com JSON puro válido, sem markdown e sem texto fora do JSON.
      `.trim(),

      summary: `
Gere um resumo didatico em PT-BR, em JSON valido.

- Tema: ${theme}
- Serie: ${educationLevel}
- Codigo BNCC: ${bnccCode}
- Nivel da Taxonomia de Bloom: ${params.bloom_level || 'compreender'}

${contextBlock}
Estrutura JSON obrigatoria:
{
  "type": "summary",
  "title": "Titulo do resumo",
  "overview": "Visao geral em 4-6 linhas",
  "core_concepts": [
    {"term": "Termo", "definition": "Definicao clara"}
  ],
  "mind_map": "Mapa mental em texto hierarquico",
  "study_tips": ["Dica 1", "Dica 2", "Dica 3"]
}

Inclua no minimo 3 conceitos centrais (core_concepts) e 3 dicas de estudo (study_tips).
Responda APENAS com JSON puro valido.
      `.trim(),

      lesson_plan: `
Gere um COMPLEMENTO de roteiro de aula em PT-BR, em JSON válido.

Você recebe um plano de aula já pronto (CONTEXTO DO PLANO, abaixo). Produza apenas o
complemento pedido na INSTRUÇÃO ESPECÍFICA: não repita o plano, mantenha o tema, a
habilidade BNCC e a progressão da aula.

- Tema: ${theme}
- Série/etapa: ${educationLevel}
- Código BNCC: ${bnccCode}
- Duração da aula: ${params.duration || '1 Aula (50 min)'}
- Metodologia: ${params.methodology || 'Investigativa'}
- Nível de Taxonomia de Bloom dominante: ${params.bloom_level || 'compreender'}

${SUPPORT_QUALITY_RULES}

${contextBlock}
Estrutura JSON obrigatoria:
{
  "type": "lesson_plan",
  "title": "Título curto do complemento",
  "overview": "Visão geral em 2 a 3 linhas: o que este complemento entrega e para quem",
  "objective": "Objetivo de aprendizagem mensurável (verbo observável + o que o estudante faz)",
  "timeline": [
    {"time": "0-10 min", "teacher_action": "O que o professor faz ou diz, com os recursos necessários entre parênteses", "student_activity": "O que o estudante faz (registro, discussão, produção)"}
  ],
  "formative_eval": "Como verificar a aprendizagem, com critérios de êxito observáveis"
}

Regras de forma:
- De 3 a 6 momentos na timeline, cada um de 5 a 15 minutos e compatível com a duração da aula informada.
- Cada "teacher_action" termina com os recursos necessários entre parênteses, sem exigir o que a escola não tem.
- "formative_eval" descreve o que o professor observa e como registra, não uma prova.
- Responda APENAS com JSON puro válido, sem markdown e sem texto fora do JSON.
      `.trim(),


      default: `
Gere um material didatico em PT-BR, em JSON valido.

- Tema: ${theme}
- Serie: ${educationLevel}
- Codigo BNCC: ${bnccCode}
- Tipo: ${params.material_type || 'didactic_material'}

${contextBlock}
Responda APENAS com JSON puro valido.
      `.trim(),
    };

    const prompt = (prompts[materialType] || prompts.default).trim();

    // Selecionar schema baseado no tipo
    const schemaMap = {
      exercises: EXERCISES_SCHEMA,
      summary: SUMMARY_SCHEMA,
      // Complemento de roteiro: schema próprio (objective/timeline/formative_eval).
      // LESSON_PLAN_SCHEMA é o plano completo e tem additionalProperties: false, o que
      // proibia justamente os campos pedidos no prompt.
      lesson_plan: SUPPORT_LESSON_SCHEMA,
    };
    const schema = schemaMap[materialType] || MATERIAL_SCHEMA;

    try {
      const raw = await this._generate(prompt, schema);
      const parsed = parseModelJson(raw);

      // Normalizar resultado baseado no tipo
      if (materialType === 'exercises') {
        const questions = parsed.questions || [];
        const answerKey = parsed.answer_key || [];
        return {
          status: 'success',
          type: 'exercises',
          title: parsed.title || `${theme} - Exercícios`,
          instructions: parsed.instructions || '',
          questions: questions.map((q, i) => ({
            statement: q.statement || `Questão ${i + 1}`,
            options: q.options || ['A', 'B', 'C', 'D'],
            correct_answer: q.correct_answer || q.answer || '',
            explanation: q.explanation || '',
          })),
          answer_key: answerKey.map((k) => ({
            number: k.number || k,
            answer: typeof k.answer === 'string' ? k.answer : '',
            comment: k.comment || '',
          })),
          ai_engine: CHROME_AI_ENGINE,
        };
      }

      if (materialType === 'summary') {
        return {
          status: 'success',
          type: 'summary',
          title: parsed.title || `${theme} - Resumo`,
          overview: parsed.overview || '',
          core_concepts: parsed.core_concepts || [],
          mind_map: parsed.mind_map || '',
          study_tips: parsed.study_tips || [],
          ai_engine: CHROME_AI_ENGINE,
        };
      }

      if (materialType === 'lesson_plan') {
        // Prioriza a timeline no formato do prompt (time/teacher_action/student_activity).
        let timeline = [];
        if (Array.isArray(parsed.timeline) && parsed.timeline.length > 0) {
          // Normaliza cada item com fallbacks legados (etapa→time, descricao→teacher_action).
          timeline = parsed.timeline.map((t, i) => ({
            time: t.time || t.etapa || `Momento ${i + 1}`,
            teacher_action: t.teacher_action || t.descricao || '',
            student_activity: t.student_activity || '',
          }));
        } else {
          // Fallback: mapeia activities do LESSON_PLAN_SCHEMA para o formato do render.
          const activities = parsed.activities || [];
          timeline = activities.map((a, i) => ({
            time: `Etapa ${i + 1} — ${a.titulo || 'Atividade'}`,
            teacher_action: [a.visao_geral, a.descricao].filter(Boolean).join(' — '),
            student_activity: a.diferenciacao || '',
          }));
        }
        // Retorna sempre o contrato esperado pelo render (app.jsx).
        return {
          status: 'success',
          type: 'lesson_plan',
          title: parsed.title || `${theme} — Complemento`,
          overview: parsed.overview || '',
          objective: parsed.objective || (parsed.objectives && parsed.objectives[0] && parsed.objectives[0].descricao) || '',
          timeline,
          formative_eval: parsed.formative_eval || (parsed.assessment && parsed.assessment.tarefa) || '',
          ai_engine: CHROME_AI_ENGINE,
        };
      }

      return {
        status: 'success',
        type: parsed.type || 'didactic_material',
        title: parsed.title || theme,
        content: parsed.content || '',
        metadata: parsed.metadata || {},
        ai_engine: CHROME_AI_ENGINE,
      };
    } catch (err) {
      console.error(`[chrome-ai] generateMaterial falhou para ${materialType}:`, err);
      throw new Error(`Falha ao gerar material via Gemini Nano: ${err.message}`);
    }
  }

  async refineField(params = {}) {
    const chrome = getChromeAI();
    if (!chrome || typeof chrome.generateWithChromeAI !== 'function') {
      throw new Error('window.ChromeAI.generateWithChromeAI indisponível neste navegador.');
    }
    const fieldKey = params.field_key || params.field || params.fieldKey || 'campo';
    const currentValue =
      params.current_value !== undefined
        ? params.current_value
        : params.value !== undefined
          ? params.value
          : params.fieldValue !== undefined
            ? params.fieldValue
            : '';
    const instruction = params.instruction || params.correctionGoal || '';
    if (!instruction) throw new Error('Instrução de refinamento ausente.');
    const context = params.plan_context || params.context || null;

    const contextLine = context
      ? `Contexto do plano: ${typeof context === 'string' ? context : JSON.stringify(context)}`
      : '';
    const prompt = [
      '# Refine Field — Gemini Nano (Local)',
      '',
      `Campo: ${fieldKey}`,
      'Valor atual:',
      '"""',
      String(currentValue),
      '"""',
      contextLine,
      '',
      `Instrução: ${instruction}`,
      '',
      'Reescreva o valor atual aplicando exatamente a instrução acima.',
      '- Mantenha o sentido pedagógico e o alinhamento à BNCC.',
      '- Responda apenas com o texto reescrito, sem aspas, sem preâmbulo e sem comentários.',
    ].join('\n');

    const onProgress = (progress) => this._triggerProgress(progress);
    const start = nowMs();
    let raw;
    try {
      raw = await chrome.generateWithChromeAI(prompt, this._systemPrompt, onProgress);
    } catch (err) {
      throw new Error(`Falha ao refinar campo com Gemini Nano: ${firstError(err)}`);
    } finally {
      this._recordSession(nowMs() - start);
    }

    const refined = this._extractRefinedValue(raw, currentValue);
    if (!refined) throw new Error('Gemini Nano não retornou um valor refinado válido.');

    return {
      status: 'success',
      refined_value: refined,
      ai_engine: this.aiEngine,
    };
  }

  async uploadContext() {
    throw notSupported('Upload de contexto exige o backend nesta fase.');
  }

  async summarize(text, options = {}) {
    const chrome = getChromeAI();
    if (!chrome || typeof chrome.summarizeText !== 'function') return null;
    try {
      return await chrome.summarizeText(text, options);
    } catch (err) {
      console.warn('ChromeAI summarize falhou:', firstError(err));
      return null;
    }
  }

  async write(task, context) {
    const chrome = getChromeAI();
    if (!chrome || typeof chrome.writeText !== 'function') return null;
    try {
      return await chrome.writeText(task, context);
    } catch (err) {
      console.warn('ChromeAI write falhou:', firstError(err));
      return null;
    }
  }

  _extractRefinedValue(raw, currentValue) {
    if (raw === null || raw === undefined) return null;
    if (typeof raw === 'object') {
      const value = raw.refined_value || raw.refined || raw.content || raw.corrected || raw.text;
      return typeof value === 'string' && value.trim() ? value.trim() : null;
    }
    let text = String(raw).trim();
    if (!text) return null;
    if (/^```/.test(text)) {
      const fenced = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
      if (fenced && fenced[1]) text = fenced[1].trim();
    }
    if (text.startsWith('{') || text.startsWith('[')) {
      try {
        const parsed = parseModelJson(text);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          const value = parsed.refined_value || parsed.refined || parsed.content || parsed.corrected || parsed.text;
          if (typeof value === 'string' && value.trim()) return value.trim();
        }
      } catch (err) {
      }
    }
    if (text.startsWith('"') && text.endsWith('"') && text.length > 1) {
      text = text.slice(1, -1).trim();
    }
    if (looksLikeRefusal(text)) return null;
    if (!text) return null;
    if (currentValue && text === String(currentValue).trim() && text.length < 3) return null;
    return text;
  }

  _normalizePlan(plan, params) {
    const nowIso = new Date().toISOString();
    const id = plan.id || `plan-${Date.now()}`;
    const theme = params.theme || params.tema || plan.title || plan.tema || 'Plano de Aula';
    const title = plan.title || plan.tema || theme;
    const overview =
      plan.overview || plan.visao_geral || 'Visão geral da abordagem pedagógica da aula.';
    const disciplina = params.discipline || params.subject || params.disciplina || '';
    const serie = params.target_grade || params.serie || '';
    const durationMinutes =
      typeof plan.durationMinutes === 'number' && plan.durationMinutes > 0
        ? Math.round(plan.durationMinutes)
        : parseInt(params.duration, 10) || 50;
    const methodology = plan.methodology || plan.metodologia || params.methodology || 'Metodologias ativas';
    const bloomLevel = toBloomLevel(
      plan.bloom_level !== undefined ? plan.bloom_level : params.bloom_level,
      3
    );

    const rawActivities = Array.isArray(plan.activities)
      ? plan.activities
      : Array.isArray(plan.atividades)
        ? plan.atividades
        : [];
    const atividades = rawActivities.map(normalizeActivity);
    const assessment = normalizeAssessment(plan.assessment || plan.avaliacao);
    const materials = Array.isArray(plan.materials)
      ? plan.materials
      : Array.isArray(plan.materiais_necessarios)
        ? plan.materiais_necessarios
        : [];

    const structuredObjectives = asArray(plan.objectives || plan.objetivos)
      .map((item, index) => normalizeObjective(item, index, params))
      .filter(Boolean);

    const recursos_digitais_ids = asArray(plan.recursos_digitais_ids)
      .filter((id) => typeof id === 'string' && id.trim() !== '');
    let recursos_digitais = asArray(plan.recursos_digitais).filter(
      (item) => item && typeof item === 'object' && typeof item.url === 'string' && typeof item.titulo === 'string'
    );
    if (recursos_digitais.length === 0 && recursos_digitais_ids.length > 0) {
      const seletor = typeof window !== 'undefined' ? window.RecursosSelector : null;
      if (seletor && typeof seletor.resolveRecursosIds === 'function') {
        try {
          const resolvidos = seletor.resolveRecursosIds(recursos_digitais_ids);
          if (Array.isArray(resolvidos) && resolvidos.length > 0) recursos_digitais = resolvidos;
        } catch (err) {
          recursos_digitais = [];
        }
      }
    }

    const skillCodes = Array.isArray(params.skill_codes) ? params.skill_codes : [];
    const habilidades = (Array.isArray(plan.habilidades) && plan.habilidades.length
      ? plan.habilidades
      : skillCodes).map((item) =>
      typeof item === 'string'
        ? { codigo: item, descricao: '' }
        : { codigo: item.codigo || item.code || 'BNCC', descricao: item.descricao || '' }
    );

    const mapped = {
      id,
      title,
      tema: title,
      overview,
      visao_geral: overview,
      disciplina,
      serie,
      serie_componente: serie && disciplina ? `${serie}: ${disciplina}` : (serie || disciplina || title),
      duracao: `${durationMinutes} min`,
      durationMinutes,
      methodology,
      metodologia: methodology,
      bloom_level: bloomLevel,
      objectives: structuredObjectives.map((item) => item.descricao),
      objetivos: structuredObjectives.map((item) => item.descricao),
      activities: atividades,
      atividades,
      assessment,
      avaliacao: assessment,
      materials,
      materiais_necessarios: materials,
      preparacao_necessaria: plan.preparacao_necessaria || plan.preparacao || [],
      equivocos_comuns: plan.equivocos_comuns || plan.equivocos || [],
      habilidades,
      skill_codes: skillCodes,
      recursos_digitais,
      recursos_digitais_ids,
      ai_engine: this.aiEngine,
      generated_at: nowIso,
    };

    let normalized = mapped;
    try {
      if (typeof window !== 'undefined' && typeof window.normalizePlanData === 'function') {
        const pool =
          typeof window._bncc_skills_cache !== 'undefined' && Array.isArray(window._bncc_skills_cache)
            ? window._bncc_skills_cache
            : [];
        normalized = window.normalizePlanData(mapped, pool) || mapped;
      }
    } catch (err) {
      console.warn('ChromeAI: normalizador de plano indisponível:', firstError(err));
      normalized = mapped;
    }

    return Object.assign({}, mapped, normalized, {
      id,
      title,
      tema: normalized.tema || title,
      overview,
      visao_geral: normalized.visao_geral || overview,
      objectives: structuredObjectives,
      objetivos: structuredObjectives.map((item) => item.descricao),
      activities: atividades,
      atividades: normalized.atividades || atividades,
      assessment,
      avaliacao: normalized.avaliacao || assessment,
      materials,
      materiais_necessarios: normalized.materiais_necessarios || materials,
      durationMinutes,
      methodology,
      bloom_level: bloomLevel,
      ai_engine: this.aiEngine,
      generated_at: nowIso,
    });
  }

  _buildObjectivesPrompt(params) {
    const skillCodes = Array.isArray(params.skill_codes) ? params.skill_codes : [];
    const skillsSection = skillCodes.length
      ? skillCodes.map((code, index) => `${index + 1}. ${code}`).join('\n')
      : 'Nenhuma habilidade informada.';
    const bloomLevel = toBloomLevel(params.bloom_level, 0) || '';
    const docSection = params.document_text
      ? `CONTEXTO DO DOCUMENTO (RAG):\n${String(params.document_text).slice(0, 3000)}\n---FIM DO CONTEXTO---`
      : 'Nenhum documento de contexto.';

    return `# Tarefa: gerar objetivos de aprendizagem alinhados à BNCC

Contexto curricular:
- Tema: ${params.theme || params.tema || 'não informado'}
- Série/Ano: ${params.target_grade || 'não informado'}
- Disciplina: ${params.subject || params.discipline || 'não informada'}
${bloomLevel ? `- Nível de Bloom: ${bloomLevel}` : ''}

Habilidades da BNCC selecionadas:
${skillsSection}

Instruções:
- Gere entre 3 e 7 objetivos de aprendizagem.
- Cada objetivo precisa ter: codigo, descricao, bloomLevel, bloomLabel, verbo.
- Use exatamente os códigos informados acima, um para cada objetivo relevante.
- Descrição em português do Brasil, com no mínimo 20 caracteres.
- Responda somente com o JSON no formato solicitado.

${docSection}

Formato de saída (JSON):
{"codigo":"EF07CI07","descricao":"...","bloomLevel":3,"bloomLabel":"Aplicar","verbo":"Aplicar"}`;
  }

  _buildLessonPlanPrompt(params) {
    const skillCodes = Array.isArray(params.skill_codes) ? params.skill_codes : [];
    const skillsSection = skillCodes.length ? skillCodes.map((code) => `- ${code}`).join('\n') : '- Nenhuma habilidade informada.';
    const bloomLevel = toBloomLevel(params.bloom_level, 0) || '';
    const objectives = Array.isArray(params.curated_objectives) && params.curated_objectives.length
      ? `Objetivos aprovados:\n${params.curated_objectives.map((item) => `- ${item}`).join('\n')}`
      : typeof params.curated_objectives === 'string' && params.curated_objectives.trim()
        ? `Objetivos aprovados:\n${params.curated_objectives}`
        : 'Sem objetivos prévios aprovados.';
    const docSection = params.document_text
      ? `CONTEXTO DO DOCUMENTO (RAG):\n${String(params.document_text).slice(0, 2000)}\n---FIM DO CONTEXTO---`
      : 'Nenhum documento de contexto.';

    return `# Tarefa: gerar um plano de aula completo e alinhado à BNCC

Contexto:
- Tema: ${params.theme || params.tema || 'não informado'}
- Série/Ano: ${params.target_grade || 'não informado'}
- Disciplina: ${params.discipline || params.subject || 'não informada'}
- Duração (minutos): ${params.duration || 50}
- Metodologia: ${params.methodology || 'não informada'}
${bloomLevel ? `- Nível de Bloom: ${bloomLevel}` : ''}

Habilidades da BNCC:
${skillsSection}

${objectives}

Descrição da turma: ${params.classroom_description || 'não informada.'}

Instruções:
- Estruture o plano em: title, overview, objectives, activities, assessment, materials, durationMinutes, methodology, bloom_level.
- activities deve ter de 2 a 5 atividades, cada uma com titulo, visao_geral, descricao e diferenciacao.
- assessment precisa de tarefa e resposta_exemplar.
- Inclusão (DUA): considere necessidades diversas de aprendizagem.
- Responda somente com o JSON no formato solicitado.

${docSection}`;
  }
}

export default ChromeAIProvider;
