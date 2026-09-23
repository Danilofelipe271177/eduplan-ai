// LocalAI — Wrapper Prompt API (LanguageModel / Gemini Nano) do Chrome
// Executa 100% no navegador do usuário — off-line, privado, sem custos de API
//
// Requer Chrome 138+ (LanguageModel API) ou Chrome 148+ (Prompt API completa)
// Origin Trial: samplingMode='creative' liberta parâmetros descritivos
//
// Hardware: 22 GB livres mínimo, GPU >4 GB VRAM ou CPU 16 GB RAM + 4 cores
// Model download: primeira execução apenas; uso subsequente é 100% off-line

import AIProvider from './ai-provider.js';

export class LocalAI extends AIProvider {
  constructor(options = {}) {
    super();
    this.name = AIProviderName.LOCAL;
    this.session = null;
    this._progressCb = null;
    this._systemPrompt = options.systemPrompt || 'Você é um assistente pedagógico especializado em planejamento de aulas alinhado à BNCC e Diretrizes do RN. Sempre responda em português do Brasil.';
    this._samplingMode = options.samplingMode || 'creative'; // 'creative' | 'balanced' | 'predictable' | 'most-creative'
    this._contextWindow = 0;
    this._contextUsage = 0;
    this._isInitialized = false;
  }

  // ── Cycle: checkAvailability ──

  async checkAvailability() {
    try {
      // Verificar se LanguageModel API existe
      const languageModelApi = window.LanguageModel || (window.ai ? window.ai.languageModel : null);

if (!languageModelApi) {
    return {
      available: 'no',
      status: 'unavailable',
      supported: false,
      message: 'Prompt API (LanguageModel) não encontrada. Requer Google Chrome 138+ (ou 128+ com flag em chrome://flags).',
      hardwareOk: false,
    };
  }

      // Verificar disponibilidade do modelo
      let cap;
      if (typeof languageModelApi.capabilities === 'function') {
        cap = await languageModelApi.capabilities();
      } else if (typeof languageModelApi.availability === 'function') {
        const avail = await languageModelApi.availability();
        cap = { available: avail };
      } else {
        cap = { available: 'readily' };
      }

      const available = cap.available || 'readily';
      let message = '';
      let supported = false;

      // Registrar contexto da sessão para telemetria
      if (available !== 'no' && available !== 'unavailable') {
        this._isInitialized = true;
      }

      if (available === 'readily') {
        supported = true;
        message = 'Gemini Nano pronto para uso imediato no dispositivo (100% Offline e Privado)!';
      } else if (available === 'after-download') {
        supported = true;
        message = 'Gemini Nano disponível no navegador, mas requer download inicial dos pesos do modelo (~22 GB).';
      } else if (available === 'no' || available === 'unavailable') {
        message = 'Gemini Nano não está ativado no momento para este hardware. Aguardando download do modelo no Optimization Guide.';
      } else {
        message = 'Status do modelo desconhecido.';
      }

      // Tentar criar sessão se suportado (para obter contextWindow, etc.)
      if (supported && !this.session) {
        try {
          const sessionOptions = {
            systemPrompt: this._systemPrompt,
            samplingMode: this._samplingMode,
          };

          // Adicionar responseConstraint support via options se o modelo permitir
          // Nota: structured output exige passar responseConstraint no prompt(), não no create()

          this.session = await languageModelApi.create(sessionOptions);

          // Capturar métricas de contexto
          if (this.session && this.session.contextWindow !== undefined) {
            this._contextWindow = this.session.contextWindow;
          }
          if (this.session && this.session.contextUsage !== undefined) {
            this._contextUsage = this.session.contextUsage;
          }

          // Listener para contexto overflow
          if (this.session && typeof this.session.addEventListener === 'function') {
            this.session.addEventListener('contextoverflow', () => {
              this._triggerProgress({
                type: 'system',
                event: 'context_overflow',
                message: 'Janela de contexto excedida — mensagens antigas serão removidas.',
              });
            });
          }
        } catch (sessionErr) {
          console.warn('Erro ao criar sessão LanguageModel:', sessionErr);
          // Continuar mesmo assim - sessão pode ser criada em prompt()
        }
      }

      return {
        available,
        status: available,
        supported,
        message,
        contextWindow: this._contextWindow,
        contextUsage: this._contextUsage,
        samplingMode: this._samplingMode,
      };
    } catch (err) {
      console.warn('Erro ao verificar capacidades do Chrome AI:', err);
      return {
        available: 'no',
        status: 'error',
        supported: false,
        message: `Erro ao detectar Chrome AI: ${err.message}`,
        contextWindow: this._contextWindow,
        contextUsage: this._contextUsage,
      };
    }
  }

  // ── Cycle: generateObjectives ──

  async generateObjectives(params) {
    // Garantir disponibilidade antes
    if (!this.session) {
      const caps = await this.checkAvailability();
      if (!caps.supported) {
        throw new Error('Prompt API não disponível para geração de objetivos.');
      }
    }

    // Construir prompt pedagógico estruturado
    const prompt = this._buildObjectivesPrompt(params);

    // Usar responseConstraint para output estruturado (JSON Schema)
    const schema = this._OBJECTIVE_SCHEMA;

    let result;
    try {
      result = await this.session.prompt(prompt, {
        responseConstraint: schema,
      });
    } catch (err) {
      // Fallback: tentar sem constraint se o modelo não suportar
      console.warn('responseConstraint falhou, tentando fallback:', err.message);
      result = await this.session.prompt(prompt);
    }

    // Parsear JSON do resultado
    let objectives;
    try {
      objectives = JSON.parse(result);
      // Normalizar para o formato interno esperado
      return Array.isArray(objectives)
        ? objectives
        : [objectives];
    } catch (parseErr) {
      console.error('Falha ao parsear resposta JSON do Gemini Nano:', parseErr.message, '-- Raw:', result?.slice(0, 200));
      // Fallback pedagógico local
      return this._fallbackObjectives(params);
    }
  },

  // ── Cycle: generateLessonPlan ──

  async generateLessonPlan(params) {
    if (!this.session) {
      const caps = await this.checkAvailability();
      if (!caps.supported) {
        throw new Error('Prompt API não disponível para geração de plano de aula.');
      }
    }

    const prompt = this._buildLessonPlanPrompt(params);
    const schema = this._LESSON_PLAN_SCHEMA;

    let result;
    try {
      result = await this.session.prompt(prompt, {
        responseConstraint: schema,
      });
    } catch (err) {
      console.warn('responseConstraint falhou no lesson plan, fallback:', err.message);
      result = await this.session.prompt(prompt);
    }

    let plan;
    try {
      plan = JSON.parse(result);
      // Garantir campos mínimos caso o modelo retorne esquema parcial
      plan = {
        id: plan.id || `plan-${Date.now()}`,
        title: plan.title || plano.tema || 'Plano de Aula Gerado',
        overview: plan.overview || 'Visão geral não especificada.',
        objectives: plan.objectives || [],
        activities: plan.activities || [],
        assessment: plan.assessment || {},
        materials: plan.materials || [],
        durationMinutes: plan.durationMinutes || 50,
        methodology: plan.methodology || 'Não especificada',
        bloom_level: plan.bloom_level || 3,
        ai_engine: 'Gemini Nano (Local)',
        generated_at: new Date().toISOString(),
      };
    } catch (parseErr) {
      console.error('Falha ao parsear plano:', parseErr.message);
      return this._fallbackLessonPlan(params);
    }

    return plan;
  },

  // ── Cycle: generateMaterial ──

  async generateMaterial(params) {
    if (!this.session) {
      await this.checkAvailability();
    }

    const prompt = this._buildMaterialPrompt(params);
    const schema = this._MATERIAL_SCHEMA;

    let result;
    try {
      result = await this.session.prompt(prompt, {
        responseConstraint: schema,
      });
    } catch (err) {
      console.warn('responseConstraint falhou no material, fallback:', err.message);
      result = await this.session.prompt(prompt);
    }

    let material;
    try {
      material = JSON.parse(result);
      return {
        type: material.type || 'didactic_material',
        title: material.title || 'Material Didático',
        content: material.content || '',
        metadata: material.metadata || {},
        ai_engine: 'Gemini Nano (Local)',
        generated_at: new Date().toISOString(),
      };
    } catch (parseErr) {
      console.error('Falha ao parsear material:', parseErr.message);
      return this._fallbackMaterial(params);
    }
  },

  // ── Cycle: refineField ──

  async refineField(params) {
    if (!this.session) {
      await this.checkAvailability();
    }

    const prompt = this._buildRefineFieldPrompt(params);
    const schema = {
      type: 'object',
      properties: {
        content: { type: 'string' },
        corrected: { type: 'string' },
        explanation: { type: 'string' },
        confidence: { type: 'number', minimum: 0, maximum: 1 },
      },
      required: ['content', 'corrected', 'explanation'],
      additionalProperties: false,
    };

    let result;
    try {
      result = await this.session.prompt(prompt, {
        responseConstraint: schema,
      });
    } catch (err) {
      console.warn('responseConstraint falhou no refineField, fallback:', err.message);
      result = await this.session.prompt(prompt);
    }

    let refined;
    try {
      refined = JSON.parse(result);
      return {
        original: params.fieldValue,
        corrected: refined.content || refined.corrected || params.fieldValue,
        explanation: refined.explanation || '',
        confidence: typeof refined.confidence === 'number' ? refined.confidence : 0.85,
        ai_engine: 'Gemini Nano (Local)',
      };
    } catch (parseErr) {
      console.error('Falha ao parsear refineField:', parseErr.message);
      return {
        original: params.fieldValue,
        corrected: params.fieldValue,
        explanation: 'Ajuste manual recomendado.',
        confidence: 0.5,
      };
    }
  },

  // ── Cycle: uploadContext ──

  async uploadContext(file) {
    // O upload de contexto (RAG) ainda precisa do backend para processamento de PDF/extração
    // O Prompt API pode ler texto extraído, mas a extração de PDF cabe ao backend
    throw new Error('uploadContext não suportado diretamente pelo Prompt API — usar /api/ai/upload-context backend.');
  },

  // ── Session management ──

  async cloneSession() {
    if (!this.session) {
      throw new Error('Nenhuma sessão ativa para clonar.');
    }
    return await this.session.clone();
  }

  async appendContext(prompts) {
    if (!this.session) {
      throw new Error('Nenhuma sessão ativa para append.');
    }
    if (Array.isArray(prompts)) {
      for (const prompt of prompts) {
        await this.session.append(prompt);
      }
    } else {
      await this.session.append(prompts);
    }
  }

  destroySession() {
    if (this.session && typeof this.session.destroy === 'function') {
      this.session.destroy();
      this.session = null;
      this._contextWindow = 0;
      this._contextUsage = 0;
    }
  }

  // ── Private: prompt builders ──

  _buildObjectivesPrompt(params) {
    const { skill_codes, theme, target_grade, subject, bloom_level, document_text } = params;

    const skillsSection = skill_codes
      .map((code, i) => `${i + 1}. ${code}: ${this._getSkillDescription(code)}`)
      .join('\n');

    const bloomSection = bloom_level
      ? `Nível cognitivo (Taxonomia de Bloom): nível ${bloom_level}. Priorize verbos e atividades adequados a este nível.`
      : '';

    const docSection = document_text
      ? `CONTEXTO RAG (texto extraído de documento):\n${document_text.substring(
          0,
          3000
        )}\n---FIM DO CONTEXTO---`
      : 'Nenhum contexto RAG adicional.';

    return `# Tarefa: Gerar objetivos de aprendizagem alinhados à BNCC

Contexto curricular:
- Tema: "${theme}"
- Série/Anno: ${target_grade}
- Disciplina: ${subject}

Habilidades da BNCC selecionadas:
${skillsSection}

${bloomSection}

Instruções:
- Gere exatamente entre 3 a 7 objetivos.
- Cada objetivo deve conter: código da habilidade, descrição em português, nível de Bloom (1-6), verbo cognitivo específico.
- Output obrigatório em JSON estruturado conforme schema solicitado.
- Considere o contexto RAG se fornecido.
- Seja pedagógica e criteriosamente alinhado à BNCC ${target_grade} ${subject}.

${docSection}

# Restrições de formato:
- Output APENAS JSON válido com schema: ${JSON.stringify(this._OBJECTIVE_SCHEMA, null, 2)}
- Nenhum texto exterior ao JSON.
- Use codes exactly as provided (ex: "RN-GEO-08", "MA07PO01").`;

  }

  _buildLessonPlanPrompt(params) {
    const {
      skill_codes,
      target_grade,
      discipline,
      duration,
      methodology,
      bloom_level,
      custom_instructions,
      classroom_description,
      curated_objectives,
      document_text,
    } = params;

    const skillsSection = skill_codes.map((c) => `- ${c}`).join('\n');
    const objectivesSection = curated_objectives
      ? `Objetivos préviais (curados):\n${curated_objectives
          .map((o) => `- ${o}`)
          .join('\n')}\n---`
      : 'Sem objetivos préviais.';

    const methodologySection = methodology
      ? `Metodologia escolhida: ${methodology}. As atividades devem priorizar esta abordagem.`
      : '';

    const bloomSection = bloom_level
      ? `Taxonomia de Bloom: nível ${bloom_level}. Todas as atividades, objetivos e avaliação devem priorizar este nível cognitivo.`
      : '';

    const docSection = document_text
      ? `CONTEXTO RAG (texto estruturado):\n${document_text.substring(0, 2000)}\n---FIM DO CONTEXTO---`
      : 'Sem contexto RAG adicional.';

    const instructionsSection = `# Instruções detalhadas:
1. Estrutura o plano em seções claras: visão geral, objetivos, atividades, materiais, avaliação.
2. Duração: ${duration || 'a definir'} minutos.
3. Meta-cognição: o nível ${bloom_level || 'escolhido pelo usuário'} deve ser o foco central.
4. Inclusão DUA: considere necessidades de aprendizagem diversas.
5. Conecte as habilidades BNCC (${skillsSection}) aos objetivos e atividades.
6. A justificativa pedagógica deve estar alinhada à BNCC e Diretrizes do RN.
7. Output OBRIGATÓRIO em JSON com schema solicitado.

# Contexto da turma:
${classroom_description || 'Não fornecido.'}

${objectivesSection}

${methodologySection}

${bloomSection}

${docSection}

# Schema de saída obrigatório:
${JSON.stringify(this._LESSON_PLAN_SCHEMA, null, 2)}`;

    return `# Gerador de Plano de Aula Inteligente (Gemini Nano Local)

${instructionsSection}`;
  }

  _buildMaterialPrompt(params) {
    const { type, theme, series, discipline, duration, methodology, bloom_level, rag_context } = params;

    const contextSection = rag_context
      ? `CONTEXTO RAG:\n${typeof rag_context === 'string' ? rag_context : JSON.stringify(rag_context, null, 2)}\n---FIM---`
      : 'Sem contexto RAG.';

    const typeDescriptor = type
      ? `Tipo de material: ${type}. `
      : '';

    return `# Gerador de Material Didático com IA (Gemini Nano Local)

${typeDescriptor}Contexto:
- Tema: "${theme}"
- Série: ${series}
- Disciplina: ${discipline}
- Duração: ${duration} min
- Metodologia: ${methodology || 'Não especificada'}
- Nível Bloom: ${bloom_level || 'Não especificado'}

${contextSection}

Instruções:
- Gere material didático estruturado em formato Markdown ou JSON (conforme schema solicitado).
- Conteúdo deve ser relevante para a série e disciplina especificadas.
- Inclua atividades práticas, sugestões de avaliação e recursos necessários.
- Seja criativo pedagógico mas fundamentado em BNCC.
- Considere as diretrizes da BNCC ${series} ${discipline}.

${JSON.stringify(this._MATERIAL_SCHEMA, null, 2)}

Output APENAS JSON com schema acima.`;  }

  _buildRefineFieldPrompt(params) {
    const { fieldName, fieldValue, context, correctionGoal } = params;

    return `# Refine Field — Gemini Nano Local

Field: ${fieldName}
Current Value: "${fieldValue}"
Context: ${context || 'Nenhum contexto adicional.'}
Goal: ${correctionGoal || 'Refinar e melhorar o texto.'}

Instructions:
- Output APENAS JSON com schema: { content: string, corrected: string, explanation: string, confidence: number }
- Mantenha o significado original mas melhore clareza, gramática e pedagogia.
- Seja conciso.
- confidence deve ser entre 0 e 1.

Schema: ${JSON.stringify(
      {
        type: 'object',
        properties: {
          content: { type: 'string' },
          corrected: { type: 'string' },
          explanation: { type: 'string' },
          confidence: { type: 'number', minimum: 0, maximum: 1 },
        },
        required: ['content', 'corrected', 'explanation'],
        additionalProperties: false,
      },
      null,
      2
    )}`;
  }

  // ── Private: fallback pedagógico (quando modelo indisponível ou erro) ──

  _fallbackObjectives(params) {
    const { skill_codes, theme, target_grade, bloom_level } = params;
    const levelNames = ['Lembrar', 'Compreender', 'Aplicar', 'Analisar', 'Evaluar', 'Criar'];
    const verbMap = {
      1: 'Lembrar',
      2: 'Compreender',
      3: 'Aplicar',
      4: 'Analisar',
      5: 'Evaluar',
      6: 'Criar',
    };

    return skill_codes.map((code) => ({
      codigo: code,
      descricao: `Compreender as características e conceitos centrais de "${theme || 'conteudo curricular'}', articulando conhecimentos previos associados ao código ${code}.`,
      bloomLevel: bloom_level || 2,
      bloomLabel: levelNames[bloom_level - 1] || 'Compreender',
      verbo: verbMap[bloom_level - 1] || 'Compreender',
    }));
  }

  _fallbackLessonPlan(params) {
    const {
      skill_codes,
      theme,
      target_grade,
      duration = 50,
      methodology = 'Não especificada',
      bloom_level = 3,
    } = params;
    const levelNames = ['Lembrar', 'Compreender', 'Aplicar', 'Analisar', 'Evaluar', 'Criar'];

    return {
      id: `plan-${Date.now()}`,
      title: `Plano de Aula: ${theme || 'Conteúdo Curricular'}`,
      overview: `Esta aula orienta os alunos na investigação crítica e reflexão temática com fontes primárias e secundárias, priorizando o nível cognitivo ${bloom_level}.`,
      objectives: this._fallbackObjectives({
        skill_codes,
        theme,
        target_grade,
        bloom_level,
      }),
      activities: [
        {
          titulo: 'Atividade 1: Introdução e contextualização',
          visao_geral: 'Apresentação das fontes disparadoras e debate mediado.',
          descricao: 'Apresentar o tema e conectar com conhecimentos prévios dos alunos.',
          diferenciacao: 'Fornecer glossário com termos da época / disciplina.',
        },
        {
          titulo: 'Atividade 2: Desenvolvimento guiado',
          visao_geral: 'Compreensão das fontes primárias e secundárias.',
          descricao: 'Atividade prática alinhada à metodologia escolhida.',
          diferenciacao: 'Apoio em grupos com recursos diferenciados.',
        },
      ],
      assessment: {
        tarefa: 'Os alunos devem responder em 5 a 8 linhas sobre as transformações estudadas.',
        resposta_exemplar:
          'O aluno deve argumentar demonstrando domínio conceitual e citando mecanismos institucionais e conflitos.',
      },
      materiales_necessarios: [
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
      habilidades: skill_codes.map((code) => ({
        codigo: code,
        descricao: `Desenvolver competências curriculares essenciais associadas ao código ${code}.`,
      })),
      ai_engine: 'Gemini Nano (Local - Fallback)',
      generated_at: new Date().toISOString(),
      fallback: true,
    };
  }

  _fallbackMaterial(params) {
    const { type = 'didactic_material', theme } = params;
    return {
      type,
      title: theme ? `Material: ${theme}` : 'Material Didático',
      content: `# Material Didático\n\n${new Date().toLocaleDateString()}\n\n*Conteúdo gerado por fallback pedagógico.*`,
      metadata: { fallback: true, generated: new Date().toISOString() },
      ai_engine: 'Gemini Nano (Local - Fallback)',
      generated_at: new Date().toISOString(),
    };
  }

  // ── Helper privado ──

  _getSkillDescription(codigo) {
    // Base de descrições simplificada; em produção puxaria do IndexedDB ou API
    const skillMap = {
      'RN-GEO-08': 'Geografia do Brasil: relevo, hidrografia e unidade de fachada costeira',
      'MA07PO01': 'Polinômios: operações algebricas e fatoração',
      'PT07LC01': 'Língua Portuguesa: produção textual argumentativa',
      'CH05QU01': 'Química: estrutura atômica e ligações químicas',
      'BB05BI01': 'Biologia: células como unidade estrutural e funcional dos seres vivos',
    };
    return skillMap[codigo] || `Habilidade ${codigo}`;
  }
}

// Exportar schemas pedagógicos estáticos (usados como responseConstraint)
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

// Aliases para compatibilidade com imports antigos
export { OBJECTIVE_SCHEMA as objectiveSchema, LESSON_PLAN_SCHEMA as lessonPlanSchema, MATERIAL_SCHEMA as materialSchema };