// LocalAI — Fallback pedagógico determinístico (sem Prompt API, sem rede, sem modelo)
// Último recurso da cadeia de providers (chrome → cloud → local): gera objetivos,
// plano de aula, material e refinamento por regras pedagógicas BNCC quando o
// Gemini Nano (chrome) e o backend (cloud) estão indisponíveis.
// A implementação da Prompt API (LanguageModel) vive em services/chrome-ai.js.

import AIProvider, { AIProviderName } from './ai-provider.js';

export const LOCAL_AI_ENGINE = 'Fallback Pedagógico Local';

const BLOOM_LABELS = ['Lembrar', 'Compreender', 'Aplicar', 'Analisar', 'Evaluar', 'Criar'];

const BLOOM_ALIASES = {
  lembrar: 1,
  entender: 2,
  compreender: 2,
  aplicar: 3,
  analisar: 4,
  avaliar: 5,
  criar: 6,
};

function nowMs() {
  return typeof performance !== 'undefined' && performance && typeof performance.now === 'function'
    ? performance.now()
    : Date.now();
}

function normalizeBloomLevel(value, fallback) {
  if (typeof value === 'number' && isFinite(value)) {
    const level = Math.round(value);
    if (level >= 1 && level <= 6) return level;
    return fallback;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim().toLowerCase();
    if (!trimmed) return fallback;
    const parsed = parseInt(trimmed, 10);
    if (!Number.isNaN(parsed) && parsed >= 1 && parsed <= 6) return parsed;
    if (BLOOM_ALIASES[trimmed]) return BLOOM_ALIASES[trimmed];
    const index = BLOOM_LABELS.findIndex((label) => label.toLowerCase() === trimmed);
    if (index !== -1) return index + 1;
  }
  return fallback;
}

function pickField(params, keys) {
  for (const key of keys) {
    if (params[key] !== undefined && params[key] !== null) return params[key];
  }
  return '';
}

export class LocalAI extends AIProvider {
  constructor() {
    super();
    this.name = AIProviderName.LOCAL;
    this.aiEngine = LOCAL_AI_ENGINE;
    this._telemetry = { sessions: 0, durations: [] };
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

  _timed(fn) {
    const start = nowMs();
    try {
      return fn();
    } finally {
      this._recordSession(nowMs() - start);
    }
  }

  // ── Cycle: checkAvailability ──

  async checkAvailability() {
    return {
      available: 'yes',
      status: 'available',
      supported: true,
      modelAvailable: false,
      message:
        'Fallback pedagógico local por regras BNCC — sem modelo de IA e sem rede; sempre disponível como último recurso.',
    };
  }

  // ── Cycle: generateObjectives ──

  async generateObjectives(params = {}) {
    return this._timed(() => this._fallbackObjectives(params));
  }

  // ── Cycle: generateLessonPlan ──

  async generateLessonPlan(params = {}) {
    return this._timed(() => this._fallbackLessonPlan(params));
  }

  // ── Cycle: generateMaterial ──

  async generateMaterial(params = {}) {
    return this._timed(() => this._fallbackMaterial(params));
  }

  // ── Cycle: refineField ──

  async refineField(params = {}) {
    return this._timed(() => {
      const original = String(pickField(params, ['fieldValue', 'current_value', 'value']));
      const corrected = original
        .replace(/[ \t]{2,}/g, ' ')
        .replace(/[ \t]+$/gm, '')
        .trim();
      return {
        original,
        corrected,
        explanation:
          'Refinamento pedagógico local: normalização de espaçamento aplicada, sem reescrita (sem modelo de IA disponível).',
        confidence: 0.5,
        ai_engine: LOCAL_AI_ENGINE,
      };
    });
  }

  // ── Cycle: uploadContext ──

  async uploadContext() {
    throw new Error('uploadContext não suportado pelo fallback pedagógico local — usar /api/ai/upload-context backend.');
  }

  // ── Fallback pedagógico determinístico ──

  _fallbackObjectives(params = {}) {
    const skillCodes = Array.isArray(params.skill_codes) ? params.skill_codes : [];
    const theme = params.theme || params.tema || 'conteúdo curricular';
    const bloomLevel = normalizeBloomLevel(params.bloom_level, 2);
    const label = BLOOM_LABELS[bloomLevel - 1];
    const codes = skillCodes.length ? skillCodes : ['BNCC'];

    return codes.map((code) => ({
      codigo: code,
      descricao: `Compreender e mobilizar os conceitos centrais de "${theme}", articulando conhecimentos prévios associados ao código ${code} da BNCC.`,
      bloomLevel,
      bloomLabel: label,
      verbo: label,
    }));
  }

  _fallbackLessonPlan(params = {}) {
    const skillCodes = Array.isArray(params.skill_codes) ? params.skill_codes : [];
    const theme = params.theme || params.tema || '';
    const methodology = params.methodology || 'Não especificada';
    const bloomLevel = normalizeBloomLevel(params.bloom_level, 3);
    const durationRaw = String(params.duration === undefined || params.duration === null ? '' : params.duration);
    const durationMatch = durationRaw.match(/\d+/);
    const durationParsed = durationMatch ? parseInt(durationMatch[0], 10) : 50;
    const durationMinutes = Math.min(600, Math.max(10, durationParsed));

    return {
      id: `plan-${Date.now()}`,
      title: `Plano de Aula: ${theme || 'Conteúdo Curricular'}`,
      overview: `Esta aula orienta os alunos na investigação crítica e reflexão temática sobre "${theme || 'conteúdo curricular'}", priorizando o nível cognitivo ${bloomLevel} (${BLOOM_LABELS[bloomLevel - 1]}).`,
      objectives: this._fallbackObjectives({
        skill_codes: skillCodes,
        theme,
        bloom_level: bloomLevel,
      }),
      activities: [
        {
          titulo: 'Atividade 1: Introdução e contextualização',
          visao_geral: 'Apresentação das fontes disparadoras e debate mediado.',
          descricao: 'Apresentar o tema e conectar com conhecimentos prévios dos alunos.',
          diferenciacao: params.dua_ativo
          ? 'DUA ATIVO: conteúdo em texto curto e esquema visual; registro por escrita, desenho ou fala em dupla, com os mesmos critérios para todos.'
          : 'Fornecer glossário com termos da época / disciplina.',
        },
        {
          titulo: 'Atividade 2: Desenvolvimento guiado',
          visao_geral: 'Compreensão das fontes primárias e secundárias.',
          descricao: 'Atividade prática alinhada à metodologia escolhida.',
          diferenciacao: params.dua_ativo
          ? 'DUA ATIVO: cada grupo escolhe um exemplo do cotidiano e assume papéis definidos; produção escrita, esquematizada ou oral.'
          : 'Apoio em grupos com recursos diferenciados.',
        },
      ],
      assessment: {
        tarefa: 'Os alunos devem responder em 5 a 8 linhas sobre as transformações estudadas.',
        resposta_exemplar:
          'O aluno deve argumentar demonstrando domínio conceitual e citando mecanismos institucionais e conflitos.',
      },
      materials: [],
      durationMinutes,
      methodology,
      bloom_level: bloomLevel,
      dua_ativo: !!params.dua_ativo,
      materiais_necessarios: [
        'Cópias de charges da época retratando o contexto histórico.',
        'Fragmentos de textos e fontes documentais.',
        'Cartões de estudo de caso e papel pardo com marcadores.',
      ],
      preparacao_necessaria: [
        'Organizar a sala em grupos de quatro a cinco alunos para promover a colaboração.',
        'Selecionar e imprimir os documentos de fontes primárias.',
        'Preparar um quadro comparativo coletivo para a síntese.',
      ],
      equivocos_comuns: [
        {
          equivoco: 'Compreensão superficial do contexto.',
          onde_abordar: 'Atividade 1',
          estrategias: 'Mediação com perguntas reflexivas baseadas em evidências.',
        },
      ],
      habilidades: skillCodes.map((code) => ({
        codigo: code,
        descricao: `Desenvolver competências curriculares essenciais associadas ao código ${code}.`,
      })),
      skill_codes: skillCodes,
      ai_engine: LOCAL_AI_ENGINE,
      generated_at: new Date().toISOString(),
      fallback: true,
    };
  }

  _fallbackMaterial(params = {}) {
    const { type = 'didactic_material', theme } = params;
    return {
      type,
      title: theme ? `Material: ${theme}` : 'Material Didático',
      content: `# Material Didático\n\n${new Date().toLocaleDateString()}\n\n*Conteúdo gerado por fallback pedagógico determinístico, sem modelo de IA.*`,
      metadata: { fallback: true, generated: new Date().toISOString() },
      ai_engine: LOCAL_AI_ENGINE,
      generated_at: new Date().toISOString(),
    };
  }
}

// Schemas pedagógicos exportados para compatibilidade com testes e consumidores
export const OBJECTIVE_SCHEMA = {
  type: 'array',
  items: {
    type: 'object',
    properties: {
      codigo: { type: 'string', pattern: '^[A-Z]{2}-[A-Z]{3}\\d{2}$' },
      descricao: { type: 'string', minLength: 20 },
      bloomLevel: { type: 'integer', minimum: 1, maximum: 6 },
      bloomLabel: { type: 'string' },
      verbo: { type: 'string', pattern: '^(Lembrar|Compreender|Aplicar|Analisar|Evaluar|Criar)$' },
    },
    required: ['codigo', 'descricao', 'bloomLevel', 'bloomLabel', 'verbo'],
    additionalProperties: false,
  },
  minItems: 1,
  maxItems: 10,
};

export const LESSON_PLAN_SCHEMA = {
  type: 'object',
  properties: {
    id: { type: 'string' },
    title: { type: 'string' },
    overview: { type: 'string' },
    objectives: OBJECTIVE_SCHEMA,
    activities: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          titulo: { type: 'string' },
          visao_geral: { type: 'string' },
          descricao: { type: 'string' },
          diferenciacao: { type: 'string' },
        },
        required: ['titulo', 'visao_geral', 'descricao'],
        additionalProperties: false,
      },
    },
    assessment: {
      type: 'object',
      properties: {
        tarefa: { type: 'string' },
        resposta_exemplar: { type: 'string' },
      },
      required: ['tarefa', 'resposta_exemplar'],
      additionalProperties: false,
    },
    materials: {
      type: 'array',
      items: { type: 'string' },
    },
    durationMinutes: { type: 'integer', minimum: 10, maximum: 600 },
    methodology: { type: 'string' },
    bloom_level: { type: 'integer', minimum: 1, maximum: 6 },
  },
  required: [
    'title',
    'overview',
    'objectives',
    'activities',
    'assessment',
    'durationMinutes',
  ],
  additionalProperties: false,
};

export const MATERIAL_SCHEMA = {
  type: 'object',
  properties: {
    type: {
      type: 'string',
      enum: ['slides', 'worksheet', 'quiz', 'rubric', 'lesson_plan', 'didactic_material'],
    },
    title: { type: 'string' },
    content: { type: 'string' },
    metadata: { type: 'object', properties: {}, additionalProperties: false },
  },
  required: ['type', 'title', 'content'],
  additionalProperties: false,
};

export { OBJECTIVE_SCHEMA as objectiveSchema, LESSON_PLAN_SCHEMA as lessonPlanSchema, MATERIAL_SCHEMA as materialSchema };
