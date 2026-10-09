// pedagogical-schemas.js — JSON Schemas validados para structured output do Prompt API
// Estes schemas são passados como `responseConstraint` em session.prompt(prompt, { responseConstraint: SCHEMA })
// Garantem que o modelo Gemini Nano responda com JSON válido no formato esperado pela aplicação EduPlan.
//
// Referência: https://developer.chrome.com/docs/ai/structured-output-for-prompt-api
// Disponível em Chrome 137+

/**
 * OBJECTIVE_SCHEMA — Formato de um objetivo de aprendizagem individual.
 * Used by: generateObjectives() via LocalAI
 * 
 * Constraints:
 - Cada item deve ter exatamente: codigo, descricao, bloomLevel, bloomLabel, verbo
 - Códigos seguir padrão BNCC: 2 letras + 3 letras + 2 dígitos (ex: RN-GEO-08)
 - bloomLevel de 1 a 6 (Taxonomia de Bloom: Lembrar → Criar)
 - verbo deve ser um dos verbos cognitivos específicos
 - máximo 10 objetivos por chamada; mínimo 1
 */
export const OBJECTIVE_SCHEMA = {
  type: 'array',
  items: {
    type: 'object',
    properties: {
      codigo: {
        type: 'string',
        pattern: '^[A-Z]{2}-[A-Z]{3}\\d{2}$',
        description: 'Código da habilidade BNCC (ex: RN-GEO-08, MA07PO01)',
      },
      descricao: {
        type: 'string',
        minLength: 20,
        maxLength: 500,
        description: 'Descrição completa do objetivo em português',
      },
      bloomLevel: {
        type: 'integer',
        minimum: 1,
        maximum: 6,
        description: 'Nível da Taxonomia de Bloom (1=Lembrar, 6=Criar)',
      },
      bloomLabel: {
        type: 'string',
        description: 'Rótulo textual do nível (Lembrar, Compreender, etc.)',
      },
      verbo: {
        type: 'string',
        pattern: '^(Lembrar|Compreender|Aplicar|Analisar|Evaluar|Criar)$',
        description: 'Verbo cognitivo específico para o nível especificado',
      },
    },
    required: ['codigo', 'descricao', 'bloomLevel', 'bloomLabel', 'verbo'],
    additionalProperties: false,
  },
  minItems: 1,
  maxItems: 10,
  additionalItems: false,
  description: 'Schema para array de objetivos de aprendizagem validados',
};

/**
 * LESSON_PLAN_SCHEMA — Formato completo do Plano de Aula gerado.
 * Used by: generateLessonPlan() via LocalAI
 * 
 * Constraints:
 - Campos obrigatórios: title, overview, objectives, activities, assessment, durationMinutes
 - objectives deve obedecer OBJECTIVE_SCHEMA (via $ref em validadores externos)
 - activities: array de objetos com titulo, visao_geral, descricao, diferenciacao
 - assessment: { tarefa, resposta_exemplar } ambos strings non-empty
 - durationMinutes: integer entre 10 e 600
 - methodology: string livre
 - bloom_level: integer 1-6
 - additionalProperties: false — nenhum campo extra permitido
 */
export const LESSON_PLAN_SCHEMA = {
  type: 'object',
  properties: {
    id: {
      type: 'string',
      description: 'Identificador único do plano (ex: plan-20260920-1430)',
    },
    title: {
      type: 'string',
      minLength: 5,
      maxLength: 200,
      description: 'Título curto e resumido da aula',
    },
    overview: {
      type: 'string',
      minLength: 10,
      maxLength: 2000,
      description: 'Visão geral da abordagem pedagógica da aula',
    },
    objectives: OBJECTIVE_SCHEMA, // $ref em validadores externos
    activities: {
      type: 'array',
      minItems: 1,
      maxItems: 10,
      items: {
        type: 'object',
        properties: {
          titulo: {
            type: 'string',
            minLength: 3,
            description: 'Título da atividade',
          },
          visao_geral: {
            type: 'string',
            minLength: 10,
            description: 'Objetivo geral da atividade',
          },
          descricao: {
            type: 'string',
            minLength: 10,
            description: 'Descrição detalhada da atividade',
          },
          diferenciacao: {
            type: 'string',
            description: 'Como atender necessidades de aprendizagem diversas (DUA)',
          },
        },
        required: ['titulo', 'visao_geral', 'descricao'],
        additionalProperties: false,
      },
    },
    assessment: {
      type: 'object',
      properties: {
        tarefa: {
          type: 'string',
          minLength: 3,
          description: 'Tarefa proposta para avaliação dos alunos',
        },
        resposta_exemplar: {
          type: 'string',
          minLength: 3,
          description: 'Resposta exemplar esperada dos alunos',
        },
      },
      required: ['tarefa', 'resposta_exemplar'],
      additionalProperties: false,
    },
    materials: {
      type: 'array',
      items: { type: 'string' },
      description: 'Lista de materiais/recursos necessários',
    },
    durationMinutes: {
      type: 'integer',
      minimum: 10,
      maximum: 600,
      description: 'Duração estimada da aula em minutos',
    },
    methodology: {
      type: 'string',
      description: 'Abordagem metodológica (ex: expositiva dialogada, gamificada maker, ativas)',
    },
    bloom_level: {
      type: 'integer',
      minimum: 1,
      maximum: 6,
      description: 'Nível da Taxonomia de Bloom dominante na aula',
    },
    recursos_digitais_ids: {
      type: 'array',
      items: { type: 'string' },
      maxItems: 8,
      description: 'Ids do catálogo /static/recursos_catalog.json sugeridos para a aula (máx. 8)',
    },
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
  description: 'Schema completo para plano de aula gerado pelo Gemini Nano',
};

/**
 * MATERIAL_SCHEMA — Formato do Material Didático gerado.
 * Used by: generateMaterial() via LocalAI
 * 
 * Constraints:
 - type: enum limitado a tipos conhecidos
 - title: string não-vazio
 - content: string (pode ser Markdown ou texto estruturado)
 - metadata: objeto opcional para informações adicionais
 - additionalProperties: false
 */
export const MATERIAL_SCHEMA = {
  type: 'object',
  properties: {
    type: {
      type: 'string',
      enum: [
        'slides',
        'worksheet',
        'quiz',
        'rubric',
        'lesson_plan',
        'didactic_material',
      ],
      description: 'Tipo de material didático a ser gerado',
    },
    title: {
      type: 'string',
      minLength: 3,
      maxLength: 150,
      description: 'Título do material',
    },
    content: {
      type: 'string',
      description: 'Conteúdo do material (Markdown estruturado ou texto enriquecido)',
    },
    metadata: {
      type: 'object',
      properties: {},
      additionalProperties: false,
      description: 'Metadados adicionais (ex: grau de dificuldade, series target)',
    },
  },
  required: ['type', 'title', 'content'],
  additionalProperties: false,
  description: 'Schema para material didático gerado pelo Gemini Nano',
};

 /**
  * EXERCISES_SCHEMA — Formato de exercícios gerados pelo Gemini Nano.
  * Used by: generateMaterial() via Chrome AI
  * 
  * Constraints:
  - type: deve ser "exercises"
  - questions: array de objetos com statement, options (5 itens: A-E), correct_answer, explanation
  - answer_key: array opcional com número e gabarito
  - maximum 10 questions per call
  */
 export const EXERCISES_SCHEMA = {
   type: 'object',
   properties: {
     type: {
       type: 'string',
       enum: ['exercises'],
       description: 'Tipo de material: exercises',
     },
     title: {
       type: 'string',
       minLength: 3,
       maxLength: 150,
       description: 'Título do material',
     },
     questions: {
       type: 'array',
       minItems: 1,
       maxItems: 10,
       items: {
         type: 'object',
         properties: {
           statement: {
             type: 'string',
             description: 'Enunciado da questão',
           },
           options: {
             type: 'array',
             minItems: 4,
             maxItems: 5,
               items: {
                 type: 'string',
                 description: 'Alternativa (A, B, C, D ou E)',
               },
             },
           correct_answer: {
             type: 'string',
             description: 'Texto da alternativa correta (deve estar em options)',
           },
           explanation: {
             type: 'string',
             description: 'Explicação detalhada do gabarito',
           },
         },
         required: ['statement', 'options', 'correct_answer'],
       },
       additionalProperties: false,
     },
     answer_key: {
       type: 'array',
       minItems: 1,
       maxItems: 10,
       items: {
         type: 'object',
         properties: {
           number: { type: 'integer', minimum: 1, maximum: 10 },
           answer: { type: 'string', description: 'Texto da alternativa correta' },
           comment: { type: 'string', description: 'Comentário do gabarito' },
         },
         required: ['number', 'answer'],
       },
       description: 'Gabarito comentado das questões',
     },
   },
   required: ['type', 'title', 'questions'],
   additionalProperties: false,
   description: 'Schema para exercícios gerados pelo Gemini Nano',
 };

 /**
  * SUMMARY_SCHEMA — Formato de resumo gerado pelo Gemini Nano.
  * Used by: generateMaterial() via Chrome AI
  * 
  * Constraints:
  - type: deve ser "summary"
  - title: string não-vazio
  - overview: string 4-6 linhas
  - core_concepts: array mínimo 3 itens com term e definition
  - mind_map: texto hierárquico com indentação
  - study_tips: array mínimo 3 dicas
  */
 export const SUMMARY_SCHEMA = {
   type: 'object',
   properties: {
     type: {
       type: 'string',
       enum: ['summary'],
       description: 'Tipo de material: summary',
     },
     title: {
       type: 'string',
       minLength: 3,
       maxLength: 150,
       description: 'Título do resumo',
     },
     overview: {
       type: 'string',
       minLength: 10,
       maxLength: 500,
       description: 'Visão geral em 4-6 linhas',
     },
     core_concepts: {
       type: 'array',
       minItems: 3,
       maxItems: 6,
       items: {
         type: 'object',
         properties: {
           term: { type: 'string', description: 'Termo/conceito' },
           definition: { type: 'string', description: 'Definição clara' },
         },
         required: ['term', 'definition'],
       },
       description: 'Conceitos centrais do resumo',
     },
     mind_map: {
       type: 'string',
       description: 'Mapa mental em texto hierárquico (use indentação/├── └──)',
     },
     study_tips: {
       type: 'array',
       minItems: 3,
       maxItems: 6,
       items: { type: 'string', description: 'Dica de estudo' },
       description: 'Dicas de estudo',
     },
   },
   required: ['type', 'title', 'overview', 'core_concepts', 'study_tips'],
   additionalProperties: false,
   description: 'Schema para resumo gerado pelo Gemini Nano',
 };

/**
 * Schema de Resultado da Sessão (para telemetria/recordSessionResult)
 * Used internamente pelo AIFactory para tracking de decisões
 */
export const SESSION_RESULT_SCHEMA = {
  type: 'object',
  properties: {
    sessionId: { type: 'string' },
    providerUsed: { type: 'string', enum: ['local', 'cloud', 'unknown'] },
    success: { type: 'boolean' },
    fallbackReason: { type: 'string', enum: [
      'download_pending',
      'hardware_incompatible', 
      'unsupported',
      'user_preference',
      null
    ] },
    latencyMs: { type: 'integer', minimum: 0 },
    hardwareOk: { type: 'boolean' },
    downloadCompleted: { type: 'boolean' },
  },
  required: ['providerUsed', 'success'],
  additionalProperties: false,
};

/**
 * Helper: validar resultado contra schema (uso opcional)
 * @param {any} result - Resultado bruto do prompt()
 * @param {Object} schema - Um dos schemas OBJECTIVE_SCHEMA, LESSON_PLAN_SCHEMA, MATERIAL_SCHEMA
 * @returns {boolean} true se válido, false se inválido
 */
export function validateAgainstSchema(result, schema) {
  try {
    const parsed = typeof result === 'string' ? JSON.parse(result) : result;
    // Validação simples: verificar se o tipo corresponde
    if (schema.type && typeof parsed !== schema.type) {
      return false;
    }
    // Verificar propriedades obrigatórias se o objeto tem as keys esperadas
    if (schema.required && typeof parsed === 'object' && parsed !== null) {
      const missing = schema.required.filter((key) => !(key in parsed));
      if (missing.length > 0) {
        return false;
      }
    }
    return true;
  } catch (e) {
    return false;
  }
}
