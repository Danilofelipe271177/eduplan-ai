// EduPlan AI - Sistema Inteligente de Planos de Aula & Explorador BNCC
// Arquitetura moderna baseada nas especificações do Stitch MCP Design System
const { useState, useEffect, useMemo, useCallback, useRef } = React;

// Formatação amigável de série/ano
function formatGradeLabel(skill) {
  if (!skill) return '';
  const ano = (skill.ano_ou_faixa || '').trim();
  const etapa = skill.etapa || '';

  if (etapa === 'Ensino Médio') return 'Ensino Médio (1º ao 3º Ano)';
  if (ano === '01') return '1º Ano (EF)';
  if (ano === '02') return '2º Ano (EF)';
  if (ano === '03') return '3º Ano (EF)';
  if (ano === '04') return '4º Ano (EF)';
  if (ano === '05') return '5º Ano (EF)';
  if (ano === '06') return '6º Ano (EF)';
  if (ano === '07') return '7º Ano (EF)';
  if (ano === '08') return '8º Ano (EF)';
  if (ano === '09') return '9º Ano (EF)';
  if (ano === '12') return '1º e 2º Anos (EF)';
  if (ano === '35') return '3º ao 5º Ano (EF)';
  if (ano === '15' || ano.includes('1-5')) return '1º ao 5º Ano (EF)';
  if (ano === '67') return '6º e 7º Anos (EF)';
  if (ano === '89') return '8º e 9º Anos (EF)';
  if (ano === '69' || ano.includes('6-9')) return '6º ao 9º Ano (EF)';
  return ano ? `Ano: ${ano}` : (etapa || 'Educação Básica');
}

// Helper: Limpeza e formatação ABNT para parágrafos naturais
function cleanAndFormatSkillText(text) {
  if (!text) return [];
  let cleaned = text.replace(/\r\n/g, '\n').replace(/\t/g, ' ');
  cleaned = cleaned.replace(/\s*([•\-\*]|(?:\d+[\.\)]))\s+/g, '\n\n$1 ');
  
  const rawBlocks = cleaned.split(/\n{2,}/);
  const paragraphs = [];
  
  for (let block of rawBlocks) {
    const lines = block.split('\n').map(l => l.trim()).filter(Boolean);
    if (lines.length === 0) continue;
    
    const isShortList = lines.length > 2 && lines.every(l => l.length < 45 && !/[.,;]$/.test(l));
    if (isShortList) {
      paragraphs.push(lines.join(' • '));
    } else {
      const joined = lines.join(' ').replace(/\s{2,}/g, ' ').trim();
      if (joined) paragraphs.push(joined);
    }
  }
  return paragraphs.length > 0 ? paragraphs : [text];
}

// Catálogo de Presets de Duração e Formato de Aulas
const DURATION_PRESETS = [
  {
    minutos: 50,
    aulas: '1 Aula Padrão',
    tipo: '50 min',
    emoji: '⚡',
    icon: 'timer_10',
    descricao: 'Introdução contextual + Atividade prática direta',
    color: 'text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800'
  },
  {
    minutos: 100,
    aulas: '2 Aulas Geminadas',
    tipo: '100 min',
    emoji: '⏱️',
    icon: 'schedule',
    descricao: 'Investigação aprofundada + Produção em grupo e síntese',
    color: 'text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/40 border-indigo-200 dark:border-indigo-800'
  },
  {
    minutos: 150,
    aulas: '3 Aulas Integradas',
    tipo: '150 min',
    emoji: '🚀',
    icon: 'hourglass_top',
    descricao: 'Desenvolvimento de projetos, criação maker e prototipagem',
    color: 'text-cyan-600 dark:text-cyan-400 bg-cyan-50 dark:bg-cyan-950/40 border-cyan-200 dark:border-cyan-800'
  },
  {
    minutos: 200,
    aulas: '4 Aulas / Oficina',
    tipo: '200 min',
    emoji: '🛠️',
    icon: 'handyman',
    descricao: 'Sequência didática ampliada, workshops e projetos transversais',
    color: 'text-purple-600 dark:text-purple-400 bg-purple-50 dark:bg-purple-950/40 border-purple-200 dark:border-purple-800'
  }
];

function getDurationInfo(mins) {
  const num = parseInt(mins, 10);
  const found = DURATION_PRESETS.find(d => d.minutos === num);
  if (found) return { ...found, label: `${found.minutos} min`, sublabel: found.aulas };
  if (!num || isNaN(num)) return { minutos: 50, label: '50 min', sublabel: '1 Aula Padrão', emoji: '⏱️', icon: 'schedule', descricao: '50 min de aula' };
  const aulasCalc = (num / 50).toFixed(1).replace('.0', '');
  return {
    minutos: num,
    label: `${num} min`,
    sublabel: `${num} min (${aulasCalc} ${num <= 50 ? 'aula' : 'aulas'})`,
    emoji: '⏱️',
    icon: 'schedule',
    descricao: `${num} minutos de carga horária personalizada`
  };
}

// Catálogo Oficial das 8 Macroabordagens Metodológicas e Exemplos
const MACRO_ABORDAGENS = [
  {
    id: 'investigativa',
    emoji: '🔎',
    icon: 'travel_explore',
    nome: 'Investigativa',
    exemplos: 'Investigação, descoberta, experimentação',
    descricao: 'Investigação científica, descoberta guiada, experimentação e formulação de hipóteses.',
    color: 'text-cyan-600 dark:text-cyan-400 bg-cyan-50 dark:bg-cyan-950/40 border-cyan-200 dark:border-cyan-800'
  },
  {
    id: 'problematizadora',
    emoji: '🧩',
    icon: 'extension',
    nome: 'Problematizadora',
    exemplos: 'PBL, situações-problema, estudos de caso',
    descricao: 'PBL (Problem-Based Learning), situações-problema reais e estudos de caso contextualizados.',
    color: 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800'
  },
  {
    id: 'ativa',
    emoji: '🚀',
    icon: 'rocket_launch',
    nome: 'Ativa',
    exemplos: 'Sala invertida, rotação, aprendizagem entre pares',
    descricao: 'Sala de aula invertida, rotação por estações de aprendizagem e peer instruction.',
    color: 'text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800'
  },
  {
    id: 'gamificada',
    emoji: '🎮',
    icon: 'sports_esports',
    nome: 'Gamificada',
    exemplos: 'Gamificação, desafios, missões',
    descricao: 'Mecânicas de jogos pedagógicos, narrativas imersivas, missões e desafios progressivos.',
    color: 'text-purple-600 dark:text-purple-400 bg-purple-50 dark:bg-purple-950/40 border-purple-200 dark:border-purple-800'
  },
  {
    id: 'maker',
    emoji: '🔨',
    icon: 'handyman',
    nome: 'Maker',
    exemplos: 'Prototipagem, construção, programação',
    descricao: 'Cultura Maker, prototipagem manual e digital, construção de artefatos e programação.',
    color: 'text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800'
  },
  {
    id: 'colaborativa',
    emoji: '🤝',
    icon: 'groups',
    nome: 'Colaborativa',
    exemplos: 'Jigsaw, peer instruction, trabalho em equipe',
    descricao: 'Aprendizagem colaborativa, método Jigsaw e resolução cooperativa em equipes estruturadas.',
    color: 'text-orange-600 dark:text-orange-400 bg-orange-50 dark:bg-orange-950/40 border-orange-200 dark:border-orange-800'
  },
  {
    id: 'hibrida_digital',
    emoji: '🌐',
    icon: 'language',
    nome: 'Híbrida e Digital',
    exemplos: 'Ensino híbrido, multimodal, tecnologias digitais',
    descricao: 'Ensino híbrido integrado, percursos multimodais e recursos tecnológicos interativos.',
    color: 'text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/40 border-blue-200 dark:border-blue-800'
  },
  {
    id: 'inclusiva_personalizada',
    emoji: '♿',
    icon: 'accessible_forward',
    nome: 'Inclusiva e Personalizada',
    exemplos: 'DUA, diferenciação, trilhas personalizadas',
    descricao: 'DUA (Desenho Universal para a Aprendizagem), diferenciação pedagógica e trilhas personalizadas.',
    color: 'text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/40 border-indigo-200 dark:border-indigo-800'
  }
];

function getMethodologyInfo(methodId) {
  if (!methodId) return MACRO_ABORDAGENS[0];
  const found = MACRO_ABORDAGENS.find(m => m.id === methodId);
  if (found) return found;
  const lower = String(methodId).toLowerCase();
  if (lower.includes('investig')) return MACRO_ABORDAGENS[0];
  if (lower.includes('problem') || lower.includes('pbl') || lower.includes('caso')) return MACRO_ABORDAGENS[1];
  if (lower.includes('ativ') || lower.includes('invertid') || lower.includes('rotac')) return MACRO_ABORDAGENS[2];
  if (lower.includes('gamif') || lower.includes('miss')) return MACRO_ABORDAGENS[3];
  if (lower.includes('maker') || lower.includes('prototip') || lower.includes('construc') || lower.includes('programac')) return MACRO_ABORDAGENS[4];
  if (lower.includes('colaborat') || lower.includes('jigsaw') || lower.includes('equipe') || lower.includes('grupo')) return MACRO_ABORDAGENS[5];
  if (lower.includes('hibrid') || lower.includes('digital') || lower.includes('multimodal') || lower.includes('tecno')) return MACRO_ABORDAGENS[6];
  if (lower.includes('inclusiv') || lower.includes('dua') || lower.includes('diferenciac') || lower.includes('personaliz')) return MACRO_ABORDAGENS[7];
  return MACRO_ABORDAGENS[0];
}

// ============================================================================
// CAMADA DE INTEGRAÇÃO GOOGLE CHROME BUILT-IN AI (PROMPT API / GEMINI NANO)
// ============================================================================

/**
 * Detecta as capacidades do Chrome Built-in AI / Prompt API (Gemini Nano) no navegador.
 * Suporta o padrão atual (window.ai.languageModel) e versões em evolução.
 * @returns {Promise<{available: string, status: string, supported: boolean, message: string, defaultTemperature?: number, maxTopK?: number, defaultTopK?: number, capabilities?: any}>}
 */
async function checkChromeAICapabilities() {
  try {
    // Chrome 150+ moveu a API para o namespace global `window.LanguageModel`
    // Versões 128-149 usavam `window.ai.languageModel`
    const languageModelApi = window.LanguageModel || (window.ai ? window.ai.languageModel : null);

    if (!languageModelApi) {
      return {
        available: 'no',
        status: 'unavailable',
        supported: false,
        message: 'Prompt API não encontrada. Requer Google Chrome 128+ com flags habilitadas em chrome://flags.'
      };
    }

    let cap = {};
    if (typeof languageModelApi.capabilities === 'function') {
      cap = await languageModelApi.capabilities();
    } else if (typeof languageModelApi.availability === 'function') {
      const avail = await languageModelApi.availability();
      cap = { available: avail };
    } else {
      cap = { available: 'readily' }; // fallback
    }

    const available = cap.available || 'readily';
    let message = '';
    if (available === 'readily') {
      message = 'Gemini Nano pronto para uso imediato no dispositivo (100% Offline e Privado)!';
    } else if (available === 'after-download') {
      message = 'Gemini Nano disponível no navegador, mas requer download inicial dos pesos do modelo.';
    } else if (available === 'no' || available === 'unavailable') {
      message = 'Gemini Nano não está ativado no momento para este hardware. Aguardando download do modelo no Optimization Guide.';
    } else {
      message = 'Status do modelo desconhecido.';
    }

    return {
      available,
      status: available,
      supported: available === 'readily' || available === 'after-download',
      defaultTemperature: cap.defaultTemperature ?? 0.7,
      maxTopK: cap.maxTopK ?? 8,
      defaultTopK: cap.defaultTopK ?? 3,
      capabilities: cap,
      message
    };
  } catch (err) {
    console.warn('Erro ao verificar capacidades do Chrome AI:', err);
    return {
      available: 'no',
      status: 'error',
      supported: false,
      message: `Erro ao detectar Chrome AI: ${err.message}`
    };
  }
}

/**
 * Testa o envio de um prompt simples para medir a latência e conectividade com o Gemini Nano.
 * @returns {Promise<{success: boolean, message: string, latency_ms: number, reply?: string, available?: string}>}
 */
async function testChromeAIConnection() {
  const startTime = (typeof performance !== 'undefined') ? performance.now() : Date.now();
  try {
    const caps = await checkChromeAICapabilities();
    if (!caps.supported || caps.available === 'no' || caps.available === 'unavailable') {
      const latency = Math.round(((typeof performance !== 'undefined') ? performance.now() : Date.now()) - startTime);
      return {
        success: false,
        message: caps.message || 'Gemini Nano indisponível no navegador. Verifique chrome://flags.',
        latency_ms: latency,
        available: caps.available
      };
    }

    const languageModelApi = window.LanguageModel || (window.ai ? window.ai.languageModel : null);

    let session = null;
    if (languageModelApi && typeof languageModelApi.create === 'function') {
      session = await languageModelApi.create({
        systemPrompt: 'Você é um assistente rápido e objetivo. Responda apenas com a palavra solicitada.',
        temperature: 0.1,
        topK: 1
      });
    } else {
      throw new Error('Método de criação de sessão do Chrome AI não encontrado.');
    }

    try {
      const testPrompt = 'Responda apenas OK em uma palavra.';
      let reply = '';
      if (typeof session.promptStreaming === 'function') {
        const stream = session.promptStreaming(testPrompt);
        for await (const chunk of stream) {
          reply = chunk;
        }
      } else if (typeof session.prompt === 'function') {
        reply = await session.prompt(testPrompt);
      }
      const latency = Math.round(((typeof performance !== 'undefined') ? performance.now() : Date.now()) - startTime);
      return {
        success: true,
        message: `Gemini Nano conectado com sucesso! Resposta: "${(reply || 'OK').trim().slice(0, 30)}"`,
        latency_ms: latency,
        reply: (reply || 'OK').trim(),
        available: caps.available
      };
    } finally {
      if (session && typeof session.destroy === 'function') {
        session.destroy();
      }
    }
  } catch (err) {
    const latency = Math.round(((typeof performance !== 'undefined') ? performance.now() : Date.now()) - startTime);
    return {
      success: false,
      message: `Erro ao testar Chrome AI: ${err.message}`,
      latency_ms: latency
    };
  }
}

/**
 * Cria uma sessão do Gemini Nano com parâmetros ideais e obtém a resposta (com streaming e monitoramento de download).
 * @param {string} prompt Prompt do usuário
 * @param {string} systemPrompt Instrução de sistema pedagógica
 * @param {function} onProgress Callback para eventos de download e streaming
 * @returns {Promise<string>} Texto completo gerado
 */
async function generateWithChromeAI(prompt, systemPrompt = '', onProgress = null) {
  const languageModelApi = window.LanguageModel || (window.ai ? window.ai.languageModel : null);

  if (!languageModelApi) {
    throw new Error('Prompt API do Chrome (LanguageModel) não está disponível neste navegador.');
  }

  const caps = await checkChromeAICapabilities();
  if (caps.available === 'no' || caps.available === 'unavailable') {
    throw new Error('Gemini Nano não está habilitado ou suportado neste navegador.');
  }

  const sessionOptions = {};
  if (systemPrompt) {
    sessionOptions.systemPrompt = systemPrompt;
  }
  if (caps.defaultTemperature !== undefined) {
    sessionOptions.temperature = 0.7;
  }
  if (caps.defaultTopK !== undefined) {
    sessionOptions.topK = Math.min(caps.maxTopK || 8, 3);
  }

  // Monitorar progresso caso o modelo precise ser baixado pelo navegador
  sessionOptions.monitor = (m) => {
    if (m && typeof m.addEventListener === 'function') {
      m.addEventListener('downloadprogress', (e) => {
        if (onProgress && e.total > 0) {
          const percent = Math.round((e.loaded / e.total) * 100);
          onProgress({ type: 'download', percent, loaded: e.loaded, total: e.total });
        }
      });
    }
  };

  let session = null;
  if (typeof languageModelApi.create === 'function') {
    session = await languageModelApi.create(sessionOptions);
  } else {
    throw new Error('Não foi possível inicializar a sessão do Chrome AI.');
  }

  try {
    let fullText = '';
    if (typeof session.promptStreaming === 'function') {
      const stream = session.promptStreaming(prompt);
      for await (const chunk of stream) {
        fullText = chunk; // No Chrome Prompt API, chunks são o texto cumulativo
        if (onProgress) {
          onProgress({ type: 'stream', chunk, fullText });
        }
      }
    } else if (typeof session.prompt === 'function') {
      fullText = await session.prompt(prompt);
      if (onProgress) {
        onProgress({ type: 'stream', chunk: fullText, fullText });
      }
    } else {
      throw new Error('Sessão criada não possui método prompt() ou promptStreaming().');
    }
    return fullText;
  } finally {
    if (session && typeof session.destroy === 'function') {
      session.destroy();
    }
  }
}

/**
 * Parser robusto de JSON para respostas de modelos de IA locais/edge (remove markdown fences, extrai chaves e corrige artefatos).
 * @param {string} rawText 
 * @returns {any} Objeto ou array parseado
 */
function parseJsonFromAi(rawText) {
  if (!rawText || typeof rawText !== 'string') {
    throw new Error('Texto vazio retornado pela IA.');
  }

  let text = rawText.trim();

  // 1. Remover blocos de código Markdown ```json ... ``` ou ``` ... ```
  const codeBlockMatch = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (codeBlockMatch && codeBlockMatch[1]) {
    text = codeBlockMatch[1].trim();
  }

  // 2. Tentar JSON.parse direto
  try {
    return JSON.parse(text);
  } catch (e1) {
    // 3. Extrair substring entre primeiro '{' e último '}'
    const firstBrace = text.indexOf('{');
    const lastBrace = text.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      const jsonCandidate = text.slice(firstBrace, lastBrace + 1);
      try {
        return JSON.parse(jsonCandidate);
      } catch (e2) {
        // Limpar vírgulas trailing antes de fechar chaves/colchetes e caracteres de controle
        const sanitized = jsonCandidate
          .replace(/,\s*([\}\]])/g, '$1')
          .replace(/[\u0000-\u001F\u007F-\u009F]/g, '');
        try {
          return JSON.parse(sanitized);
        } catch (e3) {
          // continuar
        }
      }
    }

    // 4. Extrair substring entre primeiro '[' e último ']'
    const firstBracket = text.indexOf('[');
    const lastBracket = text.lastIndexOf(']');
    if (firstBracket !== -1 && lastBracket > firstBracket) {
      const jsonCandidate = text.slice(firstBracket, lastBracket + 1);
      try {
        return JSON.parse(jsonCandidate);
      } catch (e4) {
        const sanitized = jsonCandidate
          .replace(/,\s*([\}\]])/g, '$1')
          .replace(/[\u0000-\u001F\u007F-\u009F]/g, '');
        try {
          return JSON.parse(sanitized);
        } catch (e5) {
          // continuar
        }
      }
    }

    throw new Error(`Não foi possível interpretar o JSON gerado pela IA: ${e1.message}`);
  }
}

// Expor utilitários globalmente para inspeção e testes no console do navegador
if (typeof window !== 'undefined') {
  window.checkChromeAICapabilities = checkChromeAICapabilities;
  window.testChromeAIConnection = testChromeAIConnection;
  window.generateWithChromeAI = generateWithChromeAI;
  window.parseJsonFromAi = parseJsonFromAi;
}

// Helper: Normalização completa de dados do plano de aula no novo formato pedagógico Aprofundado
function normalizePlanData(plan, skillsPool = []) {
  if (!plan) return {
    serie_componente: '9º Ano: História do Brasil',
    tema: 'De Súditos a Cidadãos? A Transição para a República e seus Conflitos',
    disciplina: 'História',
    serie: '9º Ano - Ensino Fundamental',
    duracao: '2 aulas (100 min)',
    metodologia: 'Ensino por Investigação e Análise Crítica de Mídias',
    ai_engine: 'ollama/gemma3:4b',
    visao_geral: 'Esta aula orienta os alunos na investigação crítica da transição do Brasil Império para a República Velha, focando nas tensões entre a modernização institucional e a exclusão social. Os estudantes analisarão fontes primárias e secundárias para compreender como a Proclamação da República manteve estruturas de poder oligárquico e como isso gerou focos de resistência e conflitos sociais.',
    materiais_necessarios: [
      'Cópias de charges da época (ex: Angelo Agostini) retratando a Proclamação.',
      'Fragmentos de textos da Constituição de 1891 (artigos sobre voto e cidadania).',
      'Cartões de estudo de caso sobre a Revolta da Vacina, Canudos e a Greve de 1917.',
      'Papel pardo ou cartolinas e marcadores.'
    ],
    preparacao_necessaria: [
      'Organizar a sala em grupos de quatro a cinco alunos para promover a colaboração.',
      'Selecionar e imprimir os documentos de fontes primárias que evidenciem a exclusão política (critérios de voto).',
      'Preparar um quadro comparativo (Império vs. República) que será preenchido coletivamente durante a síntese das atividades.'
    ],
    equivocos_comuns: [
      {
        equivoco: 'A ideia de que a Proclamação da República foi um movimento popular massivo.',
        onde_abordar: 'Atividade 1',
        estrategias: 'Pedir que identifiquem os atores presentes nas imagens da Proclamação e questionar: "Onde está o \'povo\' nestas representações?".'
      },
      {
        equivoco: 'A crença de que os conflitos sociais (como Canudos) eram apenas desavenças religiosas ou fanatismo.',
        onde_abordar: 'Atividade 3',
        estrategias: 'Apresentar dados sobre a posse de terra e pobreza na região, perguntando: "Quais motivos econômicos poderiam levar alguém a abandonar tudo para viver em Canudos?".'
      }
    ],
    atividades: [
      {
        titulo: 'Atividade 1: O "Bestializado" na Proclamação',
        visao_geral: 'Os alunos compreenderão que a transição republicana foi um arranjo de elites com pouca participação popular direta, analisando o conceito de "povo bestializado" de Aristides Lobo.',
        descricao: 'Apresente aos grupos uma imagem clássica da Proclamação e a famosa citação de Aristides Lobo ("O povo assistiu àquilo bestializado..."). Instrua os alunos a listar quem são os protagonistas da imagem (militares e elites civis) e a interpretar o significado do termo "bestializado" no contexto de 1889. Facilite uma breve discussão com a pergunta: "Se a República significa \'coisa pública\', por que a população não participou da sua fundação?". Sintetize as respostas focando na transição como uma mudança de regime "pelo alto", mantendo a estrutura social intacta.',
        equivoco_comum: 'Achar que a República trouxe democracia plena imediata. O professor deve intervir apresentando os critérios de exclusão de voto (analfabetos e mulheres) da Constituição de 1891 para mostrar a continuidade da exclusão.',
        diferenciacao: 'Fornecer glossários com termos da época para apoiar a leitura da fonte escrita e permitir que a interpretação da imagem seja feita por meio de desenhos ou diagramas visuais.'
      },
      {
        titulo: 'Atividade 2: O Mecanismo da República Velha',
        visao_geral: 'Os alunos analisarão o funcionamento do Coronelismo e da Política dos Governadores, entendendo como o sistema garantia a permanência das oligarquias no poder.',
        descricao: 'Entregue um infográfico ou esquema representando a troca de favores entre o Governo Federal, Governadores e Coronéis. Peça que os grupos desenhem um "fluxograma do poder", indicando o caminho do voto de cabresto e onde ocorria a fraude eleitoral. Aprofunde a análise com a pergunta de facilitação: "Como o controle do voto local (município) garantia a estabilidade do presidente da República?". Finalize pedindo que identifiquem o papel do "voto" nesse sistema: ele era um exercício de liberdade ou uma ferramenta de troca?',
        equivoco_comum: 'Confundir o coronelismo apenas com o uso da força física. O professor deve ressaltar que o coronelismo também funcionava através do clientelismo (troca de favores como remédios e empregos).',
        diferenciacao: 'Utilizar a estratégia de "papéis atribuídos" (um aluno é o coronel, outro o eleitor, outro o governador) para que representem o ciclo de troca de favores oralmente, facilitando a compreensão cinestésica.'
      },
      {
        titulo: 'Atividade 3: A República em Chamas – Conflitos e Resistência',
        visao_geral: 'Os estudantes conectarão a exclusão política e econômica da República Velha com as explosões de revolta social no campo e na cidade.',
        descricao: 'Distribua diferentes casos para os grupos (Revolta da Vacina, Canudos ou Greve de 1917) com breves dossiês sobre as causas. Desafie os alunos a criar uma "Manchete de Jornal" da época que ligue a revolta analisada à falta de direitos ou de representação política. Promova um debate rápido: "Esses conflitos foram causados por \'desordem\' ou eram uma resposta direta ao modelo de cidadania da República Velha?". Conclua solicitando que cada grupo escreva uma frase conectando seu conflito à desigualdade social herdada do período imperial.',
        equivoco_comum: 'Ver as revoltas como eventos isolados e sem conexão política. O professor deve intervir questionando o que todos esses movimentos tinham em comum em relação ao Estado.',
        diferenciacao: 'Oferecer os dossiês em múltiplos formatos (textos curtos e imagens icônicas das revoltas) para atender a diferentes níveis de proficiência em leitura.'
      }
    ],
    avaliacao: {
      tarefa: 'Os alunos devem escrever um breve parágrafo (5 a 8 linhas) respondendo à seguinte pergunta: "A transição do Império para a República no Brasil significou uma mudança real na vida da população mais pobre? Justifique sua resposta citando um mecanismo político e um conflito social estudado hoje."',
      resposta_exemplar: 'O aluno deve argumentar que a mudança foi limitada, pois a República manteve a exclusão social. Deve citar mecanismos como o "voto de cabresto" ou o "coronelismo" para mostrar como o poder continuava nas mãos das elites. Além disso, deve mencionar um conflito (ex: Revolta da Vacina ou Canudos) como prova de que a população reagia contra as opressões e a falta de participação no novo regime.'
    },
    habilidades: [{ codigo: 'EF09HI01', descricao: 'Descrever e contextualizar os principais aspectos da transição para a República no Brasil.' }]
  };

  const disciplina = plan.disciplina || plan.componente || plan.area || 'História';
  const tema = plan.tema || plan.title || plan.tema_central || 'Plano de Aula';
  const serie = plan.serie || plan.ano || plan.grade || '9º Ano - Ensino Fundamental';
  const duracao = plan.duracao || plan.duration || '2 aulas (100 min)';
  const serie_componente = plan.serie_componente || `${serie}: ${disciplina}`;
  const data = plan.data || plan.created_at || 'Hoje';
  const metodologia = plan.metodologia || (plan.methodology === 'investigativa' ? 'Ensino por Investigação e Análise Crítica' : 'Metodologias Ativas e Aprendizagem Colaborativa');
  const ai_engine = plan.ai_engine || plan._ai_engine || 'ollama/gemma3:4b';

  // Visão Geral
  const visao_geral = plan.visao_geral || plan.overview || `Esta aula orienta os estudantes na investigação crítica e reflexão sobre ${tema}, articulando os conceitos curriculares de ${disciplina} com a análise de fontes, situações práticas e engajamento colaborativo.`;

  // Materiais Necessários
  let materiais_necessarios = plan.materiais_necessarios || plan.materiais || plan.resources || plan.recursos || [];
  if (typeof materiais_necessarios === 'string') materiais_necessarios = [materiais_necessarios];
  if (!Array.isArray(materiais_necessarios) || materiais_necessarios.length === 0) {
    materiais_necessarios = [
      `Cópias de textos, charges e fontes documentais sobre ${tema}.`,
      'Cartões de estudo de caso e questões orientadoras para pequenos grupos.',
      'Papel pardo, cartolinas e marcadores para produção coletiva.'
    ];
  }

  // Preparação Necessária
  let preparacao_necessaria = plan.preparacao_necessaria || plan.preparacao || [];
  if (typeof preparacao_necessaria === 'string') preparacao_necessaria = [preparacao_necessaria];
  if (!Array.isArray(preparacao_necessaria) || preparacao_necessaria.length === 0) {
    preparacao_necessaria = [
      'Organizar a sala em grupos de quatro a cinco alunos para promover a colaboração ativa.',
      `Selecionar e imprimir as fontes de estudo e documentos orientadores de ${disciplina}.`,
      'Preparar um quadro comparativo coletivo que será preenchido durante a síntese das atividades.'
    ];
  }

  // Equívocos Comuns
  let equivocos_comuns = plan.equivocos_comuns || plan.equivocos || [];
  if (!Array.isArray(equivocos_comuns) || equivocos_comuns.length === 0) {
    equivocos_comuns = [
      {
        equivoco: `A ideia simplificada de que os processos de ${tema} ocorreram sem tensões ou divergências sociais.`,
        onde_abordar: 'Atividade 1',
        estrategias: `Questionar os estudantes sobre quem eram os protagonistas envolvidos e quais interesses orientavam as ações no contexto estudado.`
      },
      {
        equivoco: `A crença de que as consequências de ${disciplina} foram homogêneas para toda a sociedade.`,
        onde_abordar: 'Atividade 3',
        estrategias: `Apresentar dados e relatos comparativos para demonstrar o impacto diferenciado entre diferentes segmentos sociais.`
      }
    ];
  }

  // Atividades
  let atividades = plan.atividades || [];
  if (!Array.isArray(atividades) || atividades.length === 0) {
    // Se tiver etapas antigas, converte
    if (plan.etapas && Array.isArray(plan.etapas) && plan.etapas.length > 0) {
      atividades = plan.etapas.map((et, idx) => ({
        titulo: et.titulo || `Atividade ${idx + 1}`,
        visao_geral: `Os estudantes analisarão os pontos centrais propostos nesta etapa.`,
        descricao: et.descricao || 'Desenvolvimento das práticas educativas previstas para a aula.',
        equivoco_comum: 'Compreensão parcial dos conceitos. O professor intervém com perguntas disparadoras.',
        diferenciacao: 'Disponibilização de materiais com diferentes níveis de apoio e formatos visuais.'
      }));
    } else {
      atividades = [
        {
          titulo: 'Atividade 1: Investigação Inicial e Levantamento de Hipóteses',
          visao_geral: 'Os alunos compreenderão o contexto inicial e as tensões fundamentais do tema.',
          descricao: 'Apresente aos grupos uma fonte disparadora sobre o tema. Instrua os alunos a listar as características principais. Facilite uma discussão mediada com uma pergunta provocadora. Sintetize as respostas focando na estrutura do conceito.',
          equivoco_comum: 'Achar que o processo foi uniforme. O professor intervém apresentando critérios críticos e fontes históricas.',
          diferenciacao: 'Fornecer glossários com termos da época e permitir representações visuais ou esquemáticas.'
        },
        {
          titulo: 'Atividade 2: Análise dos Mecanismos e Relações de Causa',
          visao_geral: 'Os alunos analisarão os mecanismos institucionais e o funcionamento do sistema estudado.',
          descricao: 'Entregue um esquema representativo aos grupos. Peça que desenhem um fluxograma indicando as relações de causa e efeito. Aprofunde com a pergunta de facilitação. Finalize solicitando uma síntese do papel dos atores sociais.',
          equivoco_comum: 'Confundir aspectos superficiais com causas estruturais. O professor ressalta as conexões institucionais.',
          diferenciacao: 'Utilizar a estratégia de papéis atribuídos no grupo para representação das dinâmicas.'
        },
        {
          titulo: 'Atividade 3: Conflitos, Resistências e Conexões Contemporâneas',
          visao_geral: 'Os estudantes conectarão as transformações estudadas às reações sociais e impactos práticos.',
          descricao: 'Distribua estudos de caso para os grupos com breves dossiês. Desafie os alunos a criar uma manchete ou tomada de posição. Promova um debate mediado. Conclua com uma frase-síntese de cada grupo.',
          equivoco_comum: 'Ver os eventos como fatos isolados. O professor questiona as continuidades e rupturas em relação ao Estado.',
          diferenciacao: 'Oferecer dossiês em múltiplos formatos para atender a diferentes níveis de proficiência em leitura.'
        }
      ];
    }
  }

  // Avaliação / Ticket de Saída
  let avaliacao = plan.avaliacao || {};
  if (typeof avaliacao === 'string') {
    avaliacao = { tarefa: avaliacao, resposta_exemplar: 'Resposta fundamentada demonstrando domínio dos conceitos.' };
  } else if (!avaliacao.tarefa) {
    avaliacao = {
      tarefa: `Os alunos devem escrever um breve parágrafo (5 a 8 linhas) respondendo à seguinte pergunta: "Como as transformações estudadas em ${tema} impactaram a vida da população e a organização social? Justifique citando um mecanismo institucional e um exemplo concreto."`,
      resposta_exemplar: `O aluno deve argumentar demonstrando compreensão dos mecanismos de poder e das consequências sociais, citando exemplos de como as estruturas foram preservadas ou transformadas e justificando com base nas evidências analisadas.`
    };
  }

  // Habilidades
  const pool = (Array.isArray(skillsPool) && skillsPool.length > 0) ? skillsPool : (window._bncc_skills_cache || []);
  let rawHabs = plan.habilidades || plan.skills || plan.skill_codes || [];
  let habilidades = [];
  if (Array.isArray(rawHabs) && rawHabs.length > 0) {
    habilidades = rawHabs.map(h => {
      if (typeof h === 'string') {
        const found = pool.find(s => s.codigo === h);
        return { 
          codigo: h, 
          descricao: found?.habilidade || found?.descricao || `Desenvolver competências curriculares essenciais associadas ao código ${h}.` 
        };
      }
      const cod = h.codigo || h.code || 'BNCC';
      const found = pool.find(s => s.codigo === cod);
      return { 
        codigo: cod, 
        descricao: (h.descricao && !h.descricao.startsWith('Habilidade curricular')) 
          ? h.descricao 
          : (found?.habilidade || h.descricao || found?.descricao || `Desenvolver competências curriculares essenciais associadas ao código ${cod}.`)
      };
    });
  } else {
    habilidades = [{ codigo: 'EF09HI01', descricao: 'Descrever e contextualizar os principais aspectos sociais, culturais, econômicos e políticos da emergência da República no Brasil.' }];
  }

  return {
    id: plan.id,
    serie_componente,
    tema,
    disciplina,
    serie,
    duracao,
    metodologia,
    ai_engine,
    data,
    visao_geral,
    materiais_necessarios,
    preparacao_necessaria,
    equivocos_comuns,
    atividades,
    avaliacao,
    habilidades,
    recursos: materiais_necessarios,
    objetivos: plan.objectives || plan.objetivos || [
      `Analisar criticamente os principais aspectos de ${tema}.`,
      `Investigar fontes e evidências relacionando causas e consequências em ${disciplina}.`
    ]
  };
}

// ============================================================
// ADAPTER DE ARMAZENAMENTO ASSÍNCRONO INDEXEDDB (EduPlanDB v3)
// ============================================================
const EduPlanDB = {
  dbName: 'eduplan_database_v3',
  version: 3,
  _db: null,

  async init() {
    if (this._db) return this._db;
    if (typeof window === 'undefined' || !window.indexedDB) return null;

    return new Promise((resolve) => {
      try {
        const request = window.indexedDB.open(this.dbName, this.version);

        request.onupgradeneeded = (event) => {
          const db = event.target.result;
          if (!db.objectStoreNames.contains('plans')) {
            db.createObjectStore('plans', { keyPath: 'id' });
          }
          if (!db.objectStoreNames.contains('materials')) {
            db.createObjectStore('materials', { keyPath: 'id' });
          }
          if (!db.objectStoreNames.contains('documents')) {
            db.createObjectStore('documents', { keyPath: 'id' });
          }
          if (!db.objectStoreNames.contains('settings')) {
            db.createObjectStore('settings', { keyPath: 'key' });
          }
          // Correção: Adicionados ObjectStores do Segundo Cérebro que estavam ausentes
          if (!db.objectStoreNames.contains('classes')) {
            db.createObjectStore('classes', { keyPath: 'id', autoIncrement: true });
          }
          if (!db.objectStoreNames.contains('journal_entries')) {
            db.createObjectStore('journal_entries', { keyPath: 'id', autoIncrement: true });
          }
        };

        request.onsuccess = (event) => {
          this._db = event.target.result;
          resolve(this._db);
        };

        request.onerror = () => {
          console.warn('[EduPlanDB] IndexedDB indisponível, usando fallback localStorage.');
          resolve(null);
        };
      } catch (e) {
        console.warn('[EduPlanDB] Erro ao abrir IndexedDB:', e);
        resolve(null);
      }
    });
  },

  async getAll(storeName) {
    const db = await this.init();
    if (!db) return null;

    return new Promise((resolve) => {
      try {
        const tx = db.transaction(storeName, 'readonly');
        const store = tx.objectStore(storeName);
        const req = store.getAll();
        req.onsuccess = () => resolve(req.result || []);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  },

  async put(storeName, item) {
    const db = await this.init();
    if (!db) return false;

    return new Promise((resolve) => {
      try {
        const tx = db.transaction(storeName, 'readwrite');
        const store = tx.objectStore(storeName);
        const req = store.put(item);
        req.onsuccess = () => resolve(true);
        req.onerror = () => resolve(false);
      } catch {
        resolve(false);
      }
    });
  },

  async putBulk(storeName, items) {
    const db = await this.init();
    if (!db || !Array.isArray(items)) return false;

    return new Promise((resolve) => {
      try {
        const tx = db.transaction(storeName, 'readwrite');
        const store = tx.objectStore(storeName);
        items.forEach(item => store.put(item));
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      } catch {
        resolve(false);
      }
    });
  },

  async delete(storeName, id) {
    const db = await this.init();
    if (!db) return false;

    return new Promise((resolve) => {
      try {
        const tx = db.transaction(storeName, 'readwrite');
        const store = tx.objectStore(storeName);
        const req = store.delete(id);
        req.onsuccess = () => resolve(true);
        req.onerror = () => resolve(false);
      } catch {
        resolve(false);
      }
    });
  },

  async clear(storeName) {
    const db = await this.init();
    if (!db) return false;

    return new Promise((resolve) => {
      try {
        const tx = db.transaction(storeName, 'readwrite');
        const store = tx.objectStore(storeName);
        const req = store.clear();
        req.onsuccess = () => resolve(true);
        req.onerror = () => resolve(false);
      } catch {
        resolve(false);
      }
    });
  }
};

// ============================================================
// DADOS DO SEGUNDO CÉREBRO & MEMÓRIA DE TURMAS (EduPlan Brain)
// ============================================================
const INITIAL_CLASSES = [
  {
    id: 'class-8a-geo',
    name: '8º Ano A - Vespertino',
    subject: 'Geografia',
    grade: '8º Ano - Ensino Fundamental',
    shift: 'Vespertino',
    students_count: 28,
    aee_notes: '2 estudantes com TEA e 1 com Baixa Visão (necessitam de materiais com contraste ampliado e enunciados objetivos).',
    pedagogical_style: 'Aprendizagem Baseada em Problemas (PBL), estudos de caso regionais e cartografia tátil.',
    taught_skills: ['EF08GE15', 'EF08GE20', 'RN-GEO-08'],
    created_at: '2026-02-10'
  },
  {
    id: 'class-9b-hist',
    name: '9º Ano B - Matutino',
    subject: 'História',
    grade: '9º Ano - Ensino Fundamental',
    shift: 'Matutino',
    students_count: 32,
    aee_notes: '1 estudante com TDAH (beneficia-se de segmentação de tarefas e dinâmicas mão na massa).',
    pedagogical_style: 'Sala de Aula Invertida e debates investigativos com fontes primárias.',
    taught_skills: ['EF09HI01', 'EF09HI02', 'RN-HIST-08'],
    created_at: '2026-02-12'
  },
  {
    id: 'class-7c-cienc',
    name: '7º Ano C - Integral',
    subject: 'Ciências',
    grade: '7º Ano - Ensino Fundamental',
    shift: 'Integral',
    students_count: 25,
    aee_notes: 'Turma heterogênea com alta resposta a experimentos práticos em laboratório e gamificação.',
    pedagogical_style: 'Metodologia Investigativa e Cultura Maker.',
    taught_skills: ['EF07CI07', 'EF07CI08'],
    created_at: '2026-02-15'
  }
];

const INITIAL_JOURNAL_ENTRIES = [
  {
    id: 'journal-1',
    class_id: 'class-8a-geo',
    class_name: '8º Ano A - Vespertino',
    theme: 'Geografia do RN: Matriz Eólica e Salinas da Costa Branca',
    date: '2026-08-22',
    what_worked: 'O estudo de caso sobre os ventos alísios e a análise das fotos das salinas de Macau geraram enorme engajamento. A divisão em trios cooperativos facilitou a participação dos alunos de AEE.',
    what_to_improve: 'A atividade de cálculo de proporcionalidade de energia eólica levou 15 minutos a mais do que o planejado. Na próxima aula, fornecer a tabela já pré-estruturada.',
    rating: 5,
    bncc_codes: ['EF08GE20', 'RN-GEO-08']
  },
  {
    id: 'journal-2',
    class_id: 'class-9b-hist',
    class_name: '9º Ano B - Matutino',
    theme: 'Proclamação da República e Cidadania',
    date: '2026-08-20',
    what_worked: 'O debate sobre os símbolos republicanos e a charge histórica despertou discussões críticas muito maduras.',
    what_to_improve: 'Reservar mais 10 minutos para a síntese escrita individual no Ticket de Saída.',
    rating: 4,
    bncc_codes: ['EF09HI01']
  }
];

const INITIAL_RECENT_PLANS = [
  {
    id: 'plan-geo-rn',
    class_id: 'class-8a-geo',
    class_name: '8º Ano A - Vespertino',
    tema: 'Geografia do Rio Grande do Norte: Da Caatinga aos Ventos e Salinas da Costa Branca',
    disciplina: 'Geografia',
    serie: '8º Ano - Ensino Fundamental (Diretrizes do RN)',
    duracao: '2 Aulas (100 minutos)',
    tema_central: 'Dinâmica Socioespacial, Recursos Naturais e Matriz Eólica',
    data: 'Recém-gerado',
    badge_cor: 'border-l-indigo-600',
    visao_geral: 'Esta sequência didática investigativa conduz os estudantes do 8º ano a analisar criticamente a organização do espaço potiguar sob a perspectiva da Aprendizagem Baseada em Problemas (PBL). Os alunos articulam os fatores físico-naturais (relevo da Depressão Sertaneja e Chapada do Apodi, clima semiárido com chuvas irregulares e bioma Caatinga) à rede hidrográfica (bacias do Piranhas-Açu e Apodi-Mossoró). A investigação avança para os vetores econômicos modernos: a produção salineira da Costa Branca (favorecida por alta insolação e ventos constantes) e o protagonismo do RN na matriz eólica nacional, analisando seus benefícios de transição energética e seus impactos socioambientais nas comunidades locais.',
    objetivos: [
      'Compreender a configuração socioespacial e a regionalização do Rio Grande do Norte a partir dos seus polos econômicos e condicionantes geográficos.',
      'Analisar a evolução das atividades econômicas potiguares (salinas de Macau/Areia Branca, fruticultura irrigada no Vale do Açu e complexos eólicos no Mato Grande).',
      'Avaliar os impactos socioambientais e as desigualdades regionais no RN, formulando hipóteses de desenvolvimento territorial sustentável.'
    ],
    habilidades: [
      {
        codigo: 'EF08GE20',
        descricao: 'Analisar características de países e regiões no que se refere aos aspectos populacionais, urbanos, políticos e econômicos, e discutir as desigualdades e as pressões sobre a natureza.',
        componente: 'Geografia',
        ano: '8º Ano'
      },
      {
        codigo: 'RN-GEO08',
        descricao: 'Reconhecer as especificidades físico-naturais, os domínios morfoclimáticos (Caatinga e Litoral), a hidrografia potiguar e o potencial de energias renováveis (eólica e solar) no RN.',
        componente: 'Geografia',
        ano: '8º Ano / Diretrizes do RN'
      },
      {
        codigo: 'EF08GE15',
        descricao: 'Analisar a importância dos recursos hídricos, bacias hidrográficas e os desafios relacionados à gestão da água no semiárido.',
        componente: 'Geografia',
        ano: '8º Ano'
      }
    ],
    materiais_necessarios: [
      'Cartogramas físicos e temáticos do Rio Grande do Norte (hipsometria, isoieta, bacias hidrográficas e parques eólicos).',
      'Dossiês de Estudo de Caso impressos: Caso A (Fruticultura no Vale do Açu) e Caso B (Complexos eólicos no Mato Grande).',
      'Fichas estruturadas de Análise de Problemas (PBL) com matriz de causas, impactos e propostas.',
      'Fichas individuais do Ticket de Saída impressas.'
    ],
    preparacao_necessaria: [
      'Organizar o espaço da sala de aula em 4 a 5 bancadas colaborativas de investigação temática.',
      'Disponibilizar os cartogramas regionais e infográficos comparativos entre a bacia do Piranhas-Açu e a do Apodi-Mossoró.',
      'Estruturar o roteiro do Fórum Potiguar de Sustentabilidade para o fechamento reflexivo da aula.'
    ],
    equivocos_comuns: [
      {
        equivoco: 'Considerar o semiárido potiguar como um ambiente homogêneo e sem vida, ignorando a biodiversidade da Caatinga e as áreas úmidas de exceção.',
        onde_abordar: 'Atividade 1 (Investigação e Mapeamento)',
        estrategias: 'Apresentar dados sobre a flora/fauna endêmica da Caatinga e os aquíferos locais.'
      },
      {
        equivoco: 'Supor que fontes de energia renovável (como parques eólicos) são 100% isentas de impactos socioambientais sobre comunidades rurais.',
        onde_abordar: 'Atividade 3 (Fórum PBL)',
        estrategias: 'Apresentar relatos sobre uso do solo, ruído acústico e arrendamento de terras.'
      }
    ],
    atividades: [
      {
        titulo: 'Atividade 1: Cartografia Problematizadora — Relevo, Bacias e Clima do RN (25 min)',
        visao_geral: 'Os alunos analisarão as conexões espaciais entre relevo, dinâmica atmosférica e disponibilidade hídrica no estado.',
        descricao: '1. O professor apresenta o mapa hipsométrico e hidrográfico do RN com a questão disparadora: Por que o RN concentra 95% do sal marinho do Brasil e ventos tão intensos, mas enfrenta escassez hídrica no sertão? 2. Análise das bacias do Piranhas-Açu e Apodi-Mossoró. 3. Síntese em quadro comparativo.',
        equivoco_comum: 'Achar que a escassez de água no sertão decorre apenas da ausência de chuvas, em vez da sazonalidade e taxa de evapotranspiração.',
        diferenciacao: 'Fornecer cartogramas com legendas simplificadas e apoio visual para AEE.'
      },
      {
        titulo: 'Atividade 2: Investigação Socioeconômica — Ouro Branco (Sal) e Gigantes dos Ventos (45 min)',
        visao_geral: 'Exame dos mecanismos econômicos e vantagens geográficas que tornaram o RN líder em sal marinho e energia eólica.',
        descricao: '1. Distribuição de infográficos sobre as salinas de Macau/Areia Branca e complexos eólicos do Mato Grande. 2. Mapeamento da latitude, constância dos ventos alísios e relevo plano costeiro. 3. Esquematização do fluxo de produção e exportação.',
        equivoco_comum: 'Confundir energia limpa com ausência de planejamento territorial.',
        diferenciacao: 'Organização em duplas cooperativas com papéis complementares (leitor-analista e relator-sintetizador).'
      },
      {
        titulo: 'Atividade 3: Fórum PBL — Convivência com o Semiárido e Sustentabilidade (30 min)',
        visao_geral: 'Aplicação do conhecimento para propor soluções a dilemas reais da realidade potiguar.',
        descricao: '1. Apresentação dos dossiês de estudo de caso com dilemas reais. 2. Cada grupo atua como Conselho Territorial e elabora 2 propostas de mitigação. 3. Mini-debate simulado e síntese coletiva no quadro.',
        equivoco_comum: 'Propor soluções genéricas sem considerar as especificidades regionais do RN.',
        diferenciacao: 'Permitir manifestação em múltiplos formatos: síntese escrita, mapa mental ou pitch oral.'
      }
    ],
    etapas: [
      {
        titulo: 'Momento 1: Sondagem e Cartografia (25 min)',
        descricao: 'Apresentação do mapa hidrográfico do RN, relevo da Depressão Sertaneja e questão disparadora sobre o semiárido e a Costa Branca.'
      },
      {
        titulo: 'Momento 2: Ilhas de Investigação ABP (45 min)',
        descricao: 'Análise dos polos de sal marinho (Macau/Areia Branca), energia eólica (Mato Grande) e fruticultura irrigada (Vale do Açu).'
      },
      {
        titulo: 'Momento 3: Fórum Potiguar e Debate (30 min)',
        descricao: 'Apresentação das propostas de desenvolvimento sustentável e síntese territorial mediada pelo professor.'
      }
    ],
    avaliacao: {
      criterios: [
        'Compreensão dos condicionantes geográficos do RN (ventos alísios, semiárido e litoral).',
        'Capacidade de análise crítica sobre impactos socioambientais da energia eólica e salinas.',
        'Participação colaborativa no estudo de caso e preenchimento do Ticket de Saída.'
      ],
      tarefa: 'Ticket de Saída: Explique como as condições geográficas e naturais do RN impulsionaram sua economia e aponte um desafio socioambiental a ser superado.',
      resposta_exemplar: 'O relevo e o clima semiárido com alta insolação explicam tanto a irregularidade hídrica das bacias do Piranhas-Açu e Apodi quanto a elevada evaporação propícia para o sal marinho na Costa Branca. Os ventos alísios constantes viabilizam a liderança em energia eólica. O desafio é assegurar que esses empreendimentos beneficiem diretamente as populações locais, minimizando impactos na Caatinga e em comunidades rurais.'
    },
    sugestao_ia: 'Utilize o Google Earth para sobrevoar virtualmente as salinas de Macau e os aerogeradores do Mato Grande para enriquecer o letramento cartográfico digital.'
  },
  {
    id: 'plan-1',
    class_id: 'class-7c-cienc',
    class_name: '7º Ano C - Integral',
    tema: 'Ecossistemas Brasileiros e Sustentabilidade',
    disciplina: 'Ciências',
    serie: '7º Ano - Ensino Fundamental',
    duracao: '2 Aulas (100 minutos)',
    tema_central: 'Biodiversidade e Biomas',
    data: '24 Out',
    badge_cor: 'border-l-secondary',
    objetivos: [
      'Compreender o conceito de ecossistema e identificar seus componentes bióticos e abióticos.',
      'Caracterizar os principais biomas brasileiros (Amazônia, Cerrado, Caatinga, Mata Atlântica, Pantanal e Pampa).',
      'Analisar os impactos ambientais e a importância da preservação da biodiversidade nacional.'
    ],
    habilidades: [
      {
        codigo: 'EF07CI07',
        descricao: 'Caracterizar os principais ecossistemas brasileiros quanto à paisagem, à quantidade de água, ao tipo de solo, à disponibilidade de luz solar, à temperatura etc., correlacionando essas características à flora e fauna específicas.'
      },
      {
        codigo: 'EF07CI08',
        descricao: 'Avaliar como os impactos provocados por catástrofes naturais ou mudanças nos componentes físicos, biológicos ou sociais de um ecossistema afetam suas populações, podendo ameaçar ou provocar a extinção de espécies.'
      }
    ],
    etapas: [
      {
        titulo: 'Introdução (20 min)',
        descricao: 'Apresentação de imagens contrastantes dos biomas brasileiros. Levantamento de conhecimentos prévios: "O que torna a Amazônia diferente da Caatinga?" Tempestade de ideias no quadro sobre os fatores que influenciam essas diferenças.'
      },
      {
        titulo: 'Desenvolvimento: Sala Invertida (50 min)',
        descricao: 'Divisão da turma em 6 grupos (um para cada bioma). Cada grupo receberá material de apoio (textos curtos e tablets) para pesquisar clima, solo, flora e fauna típicas do seu bioma. Confecção de um mapa mental colaborativo em cartolina.'
      },
      {
        titulo: 'Fechamento e Sistematização (30 min)',
        descricao: 'Breve exposição de cada grupo. Fixação do mapa mental no painel da sala. Discussão guiada sobre um impacto ambiental recente (ex: queimadas no Pantanal) e como afeta aquele ecossistema específico.'
      }
    ],
    avaliacao: {
      criterios: [
        'Participação ativa: Engajamento durante o levantamento prévio e discussões.',
        'Produção Colaborativa: Qualidade e precisão das informações no mapa mental (avaliação por rubrica).',
        'Autoavaliação (Ticket de Saída): Os alunos preencherão um pequeno cartão respondendo: "Uma coisa nova que aprendi hoje" e "Uma dúvida que ainda tenho".'
      ]
    },
    sugestao_ia: 'Que tal adicionar uma atividade prática de construção de terrários para ilustrar um microecossistema na próxima aula?'
  },
  {
    id: 'plan-2',
    tema: 'Introdução a Frações com Elementos Visuais',
    disciplina: 'Matemática',
    serie: '5º Ano - Ensino Fundamental',
    duracao: '2 Aulas (100 minutos)',
    tema_central: 'Números Racionais e Frações',
    data: '22 Out',
    badge_cor: 'border-l-primary',
    objetivos: [
      'Compreender o conceito de fração como parte de um todo.',
      'Representar frações geometricamente e em situações cotidianas.'
    ],
    habilidades: [
      {
        codigo: 'EF05MA03',
        descricao: 'Identificar e representar frações (menores e maiores que a unidade), associando-as ao resultado de uma divisão ou à ideia de parte de um todo.'
      }
    ],
    etapas: [
      {
        titulo: 'Introdução Lúdica (25 min)',
        descricao: 'Dinâmica da pizza de papel dobrada em partes iguais para ilustrar denominadores e numeradores.'
      },
      {
        titulo: 'Atividade Prática em Grupo (45 min)',
        descricao: 'Resolução de desafios com barras de frações e material dourado.'
      },
      {
        titulo: 'Avaliação Formativa (30 min)',
        descricao: 'Quiz interativo gamificado com perguntas rápidas sobre representações visuais.'
      }
    ],
    avaliacao: {
      criterios: [
        'Capacidade de representar frações unitárias.',
        'Interação colaborativa nos exercícios em duplas.'
      ]
    },
    sugestao_ia: 'Utilize blocos de montar (Lego) para representar visualmente frações equivalentes de forma tátil.'
  },
  {
    id: 'plan-3',
    class_id: 'class-9b-hist',
    class_name: '9º Ano B - Matutino',
    tema: 'Revolução Industrial: Impactos Sociais e Tecnologia',
    disciplina: 'História',
    serie: '8º Ano - Ensino Fundamental',
    duracao: '2 Aulas (100 minutos)',
    tema_central: 'Transformações do Mundo do Trabalho',
    data: 'Editado ontem',
    badge_cor: 'border-l-outline',
    objetivos: [
      'Analisar os impactos da mecanização nas relações de trabalho e urbanização.',
      'Relacionar a Revolução Industrial com os avanços tecnológicos contemporâneos.'
    ],
    habilidades: [
      {
        codigo: 'EF08HI03',
        descricao: 'Analisar os impactos da Revolução Industrial na produção e circulação de povos, produtos e culturas.'
      }
    ],
    etapas: [
      {
        titulo: 'Contextualização Histórica (20 min)',
        descricao: 'Exibição de trecho do filme "Tempos Modernos" e debate sobre a linha de montagem.'
      },
      {
        titulo: 'Pesquisa e Análise de Fontes (50 min)',
        descricao: 'Leitura de relatos de operários do século XIX e comparação com o trabalho digital atual.'
      },
      {
        titulo: 'Produção Textual Coletiva (30 min)',
        descricao: 'Elaboração de um manifesto ou artigo de opinião sobre direitos trabalhistas e IA.'
      }
    ],
    avaliacao: {
      criterios: [
        'Argumentação crítica na comparação entre revoluções industriais e digitais.'
      ]
    },
    sugestao_ia: 'Proponha uma roda de conversa conectando a automação histórica com a Inteligência Artificial atual.'
  }
];

// ============================================================
// COMPONENTE: Logo Brand Oficial EduPlan AI
// ============================================================
function EduPlanLogo({ 
  size = 'md',           // 'sm' | 'md' | 'lg'
  variant = 'full',      // 'full' | 'icon-only' | 'compact'
  subtitle = null,       // Subtítulo opcional (ex: "Área do Professor")
  onClick = null,        // Ação de clique / navegação
  className = '' 
}) {
  const sizeConfig = {
    sm: {
      box: 'w-8 h-8 rounded-lg',
      mainIcon: 'text-[17px]',
      sparkle: 'text-[9px] -top-1 -right-1 p-0.5',
      title: 'text-base',
      badge: 'text-[10px] px-1 py-0.2',
      gap: 'gap-2'
    },
    md: {
      box: 'w-10 h-10 rounded-xl',
      mainIcon: 'text-[22px]',
      sparkle: 'text-[11px] -top-1 -right-1.5 p-0.5',
      title: 'text-xl',
      badge: 'text-xs px-1.5 py-0.5',
      gap: 'gap-2.5'
    },
    lg: {
      box: 'w-12 h-12 rounded-2xl',
      mainIcon: 'text-[26px]',
      sparkle: 'text-[13px] -top-1.5 -right-2 p-1',
      title: 'text-2xl',
      badge: 'text-sm px-2 py-0.5',
      gap: 'gap-3'
    }
  };

  const cfg = sizeConfig[size] || sizeConfig.md;

  return (
    <div 
      onClick={onClick}
      className={`inline-flex items-center ${cfg.gap} select-none group ${onClick ? 'cursor-pointer' : ''} ${className}`}
    >
      {/* Brand Mark: Ícone Oficial da Aplicação */}
      <div className="relative flex-shrink-0">
        <img 
          src="/icons/icon-192.png" 
          alt="EduPlan AI" 
          className={`${cfg.box} object-cover rounded-xl shadow-md transition-all duration-300 group-hover:scale-105`} 
        />
      </div>

      {/* Typography */}
      {variant !== 'icon-only' && (
        <div className="flex flex-col leading-none">
          <div className="flex items-center gap-1.5">
            <span className={`font-['Plus_Jakarta_Sans',sans-serif] ${cfg.title} font-extrabold tracking-tight text-slate-900 dark:text-white transition-colors group-hover:text-primary`}>
              EduPlan
            </span>
            <span className={`font-mono font-bold ${cfg.badge} bg-gradient-to-r from-primary to-indigo-600 text-white rounded-md shadow-xs uppercase tracking-wider`}>
              AI
            </span>
          </div>

          {subtitle && (
            <span className="font-label-sm text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-1">
              {subtitle}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

// Componente de Botão Deslizante Moderno (Day / Night Slider Switch)
function ThemeToggle({ isDarkMode, onToggle, showLabel = true }) {
  return (
    <div className="flex items-center justify-between w-full px-3 py-2 text-slate-700 dark:text-slate-300 rounded-xl font-label-sm text-label-sm hover:bg-slate-100/70 dark:hover:bg-slate-800/50 transition-colors select-none">
      {showLabel && (
        <span className="flex items-center gap-2 font-medium">
          <span className="material-symbols-outlined text-[18px] text-slate-500 dark:text-slate-400">
            {isDarkMode ? 'dark_mode' : 'light_mode'}
          </span>
          <span>{isDarkMode ? 'Modo Escuro' : 'Modo Claro'}</span>
        </span>
      )}

      {/* Switch Deslizante Moderno */}
      <button
        type="button"
        role="switch"
        aria-checked={isDarkMode}
        onClick={onToggle}
        className={`relative inline-flex h-7 w-14 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-all duration-300 ease-in-out focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 overflow-hidden shadow-inner ${
          isDarkMode 
            ? 'bg-[#181829] shadow-slate-950/60 border-slate-700/60' 
            : 'bg-[#38bdf8] shadow-sky-600/30 border-sky-300/50'
        }`}
        title={isDarkMode ? 'Alternar para Modo Claro' : 'Alternar para Modo Escuro'}
      >
        {/* Decoração de Fundo (Lua, Estrelas, Sol, Nuvens) */}
        {isDarkMode ? (
          <div className="absolute inset-0 flex items-center justify-start pl-1.5 pointer-events-none transition-opacity duration-300">
            <div className="relative flex items-center justify-center w-4 h-4">
              <span className="text-[11px] select-none text-amber-300 drop-shadow-[0_0_3px_rgba(252,211,77,0.8)]">🌙</span>
              <span className="absolute -top-0.5 right-0 w-1 h-1 bg-white rounded-full opacity-90 animate-pulse"></span>
              <span className="absolute bottom-0 right-1 w-0.5 h-0.5 bg-white rounded-full opacity-70"></span>
            </div>
          </div>
        ) : (
          <div className="absolute inset-0 flex items-center justify-end pr-1.5 pointer-events-none transition-opacity duration-300">
            <div className="relative flex items-center justify-center w-4 h-4">
              <span className="text-[12px] select-none text-amber-100 drop-shadow-[0_0_3px_rgba(254,240,138,0.9)]">☀️</span>
              <span className="absolute bottom-0 -left-1 w-2.5 h-1.5 bg-white/80 rounded-full"></span>
            </div>
          </div>
        )}

        {/* Thumb Deslizante Circular */}
        <span
          className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow-md ring-0 transition-transform duration-300 ease-in-out flex items-center justify-center ${
            isDarkMode ? 'translate-x-7 bg-slate-100' : 'translate-x-0 bg-white'
          }`}
        >
          <span className={`material-symbols-outlined text-[13px] transition-colors duration-300 ${isDarkMode ? 'text-indigo-900' : 'text-amber-500'}`}>
            {isDarkMode ? 'bedtime' : 'wb_sunny'}
          </span>
        </span>
      </button>
    </div>
  );
}

// Helper para obter cores baseadas na disciplina
const getSubjectColors = (disciplina) => {
  const d = (disciplina || '').toLowerCase();
  if (d.includes('matemática') || d.includes('matematica')) {
    return { border: 'border-l-blue-500', bg: 'bg-blue-50 dark:bg-blue-950/60', text: 'text-blue-700 dark:text-blue-300', dot: 'bg-blue-400', gradient: 'from-blue-400 to-blue-600', icon: 'calculate', btn_bg: 'bg-blue-600 hover:bg-blue-700', border_light: 'border-blue-200 dark:border-blue-800' };
  }
  if (d.includes('ciência') || d.includes('ciencia') || d.includes('biologia')) {
    return { border: 'border-l-emerald-500', bg: 'bg-emerald-50 dark:bg-emerald-950/60', text: 'text-emerald-700 dark:text-emerald-300', dot: 'bg-emerald-400', gradient: 'from-emerald-400 to-emerald-600', icon: 'science', btn_bg: 'bg-emerald-600 hover:bg-emerald-700', border_light: 'border-emerald-200 dark:border-emerald-800' };
  }
  if (d.includes('história') || d.includes('historia')) {
    return { border: 'border-l-amber-500', bg: 'bg-amber-50 dark:bg-amber-950/60', text: 'text-amber-700 dark:text-amber-300', dot: 'bg-amber-400', gradient: 'from-amber-400 to-amber-600', icon: 'history_edu', btn_bg: 'bg-amber-600 hover:bg-amber-700', border_light: 'border-amber-200 dark:border-amber-800' };
  }
  if (d.includes('geografia')) {
    return { border: 'border-l-orange-500', bg: 'bg-orange-50 dark:bg-orange-950/60', text: 'text-orange-700 dark:text-orange-300', dot: 'bg-orange-400', gradient: 'from-orange-400 to-orange-600', icon: 'public', btn_bg: 'bg-orange-600 hover:bg-orange-700', border_light: 'border-orange-200 dark:border-orange-800' };
  }
  if (d.includes('português') || d.includes('portugues') || d.includes('linguagem')) {
    return { border: 'border-l-rose-500', bg: 'bg-rose-50 dark:bg-rose-950/60', text: 'text-rose-700 dark:text-rose-300', dot: 'bg-rose-400', gradient: 'from-rose-400 to-rose-600', icon: 'menu_book', btn_bg: 'bg-rose-600 hover:bg-rose-700', border_light: 'border-rose-200 dark:border-rose-800' };
  }
  if (d.includes('artes') || d.includes('arte')) {
    return { border: 'border-l-fuchsia-500', bg: 'bg-fuchsia-50 dark:bg-fuchsia-950/60', text: 'text-fuchsia-700 dark:text-fuchsia-300', dot: 'bg-fuchsia-400', gradient: 'from-fuchsia-400 to-fuchsia-600', icon: 'palette', btn_bg: 'bg-fuchsia-600 hover:bg-fuchsia-700', border_light: 'border-fuchsia-200 dark:border-fuchsia-800' };
  }
  if (d.includes('física') || d.includes('fisica')) {
    return { border: 'border-l-sky-500', bg: 'bg-sky-50 dark:bg-sky-950/60', text: 'text-sky-700 dark:text-sky-300', dot: 'bg-sky-400', gradient: 'from-sky-400 to-sky-600', icon: 'bolt', btn_bg: 'bg-sky-600 hover:bg-sky-700', border_light: 'border-sky-200 dark:border-sky-800' };
  }
  if (d.includes('química') || d.includes('quimica')) {
    return { border: 'border-l-cyan-500', bg: 'bg-cyan-50 dark:bg-cyan-950/60', text: 'text-cyan-700 dark:text-cyan-300', dot: 'bg-cyan-400', gradient: 'from-cyan-400 to-cyan-600', icon: 'biotech', btn_bg: 'bg-cyan-600 hover:bg-cyan-700', border_light: 'border-cyan-200 dark:border-cyan-800' };
  }
  if (d.includes('inglês') || d.includes('ingles') || d.includes('espanhol')) {
    return { border: 'border-l-violet-500', bg: 'bg-violet-50 dark:bg-violet-950/60', text: 'text-violet-700 dark:text-violet-300', dot: 'bg-violet-400', gradient: 'from-violet-400 to-violet-600', icon: 'translate', btn_bg: 'bg-violet-600 hover:bg-violet-700', border_light: 'border-violet-200 dark:border-violet-800' };
  }
  if (d.includes('computação') || d.includes('tecnologia') || d.includes('pensamento')) {
    return { border: 'border-l-indigo-500', bg: 'bg-indigo-50 dark:bg-indigo-950/60', text: 'text-indigo-700 dark:text-indigo-300', dot: 'bg-indigo-400', gradient: 'from-indigo-400 to-indigo-600', icon: 'computer', btn_bg: 'bg-indigo-600 hover:bg-indigo-700', border_light: 'border-indigo-200 dark:border-indigo-800' };
  }
  if (d.includes('educação física') || d.includes('educacao fisica')) {
    return { border: 'border-l-teal-500', bg: 'bg-teal-50 dark:bg-teal-950/60', text: 'text-teal-700 dark:text-teal-300', dot: 'bg-teal-400', gradient: 'from-teal-400 to-teal-600', icon: 'directions_run', btn_bg: 'bg-teal-600 hover:bg-teal-700', border_light: 'border-teal-200 dark:border-teal-800' };
  }
  // Default
  return { border: 'border-l-indigo-600', bg: 'bg-indigo-50 dark:bg-indigo-950/60', text: 'text-indigo-700 dark:text-indigo-300', dot: 'bg-indigo-400', gradient: 'from-indigo-400 to-indigo-600', icon: 'school', btn_bg: 'bg-indigo-600 hover:bg-indigo-700', border_light: 'border-indigo-200 dark:border-indigo-800' };
};

// ============================================================================
// MOTOR DE SIMILARIDADE SEMÂNTICA & GRAFO DE CONCEITOS PEDAGÓGICOS (BNCC / IA)
// ============================================================================

const PEDAGOGICAL_CONCEPT_GRAPH = {
  "sustentabilidade": ["meio ambiente", "reciclagem", "ecologia", "biodiversidade", "recursos naturais", "poluicao", "desenvolvimento sustentavel", "clima", "consumo consciente", "pegada de carbono", "preservacao", "energia limpa", "ecossistema", "bioma", "lixo", "aquecimento"],
  "fake news": ["desinformacao", "noticias falsas", "checagem de fatos", "midias digitais", "fontes confiaveis", "pensamento critico", "discurso de odio", "veracidade", "critica textual", "leitura critica", "jornalismo", "propaganda", "redes sociais"],
  "pensamento computacional": ["algoritmo", "programacao", "decomposicao", "reconhecimento de padroes", "abstracao", "automacao", "logica", "computacao", "fluxograma", "codigo", "robotica", "resolucao de problemas", "dados", "computador"],
  "educacao financeira": ["dinheiro", "orcamento", "poupanca", "consumo", "juros", "porcentagem", "planejamento financeiro", "economia", "investimento", "despesas", "educacao para o consumo", "lucro", "preco", "matematica financeira", "inflacao"],
  "fracoes": ["fracao", "numeros racionais", "partes do todo", "equivalencia", "simplificacao", "denominador", "numerador", "razao", "proporcao", "divisao", "porcentagem", "decimal", "fracionaria", "particao"],
  "inteligencia artificial": ["ia", "aprendizado de maquina", "machine learning", "algoritmos", "automacao", "dados", "redes neurais", "etica digital", "processamento de dados", "transformacao digital", "modelos", "reconhecimento", "deep learning"],
  "mudancas climaticas": ["aquecimento global", "efeito estufa", "emissoes de carbono", "clima", "temperatura global", "desmatamento", "fenomenos meteorologicos", "sustentabilidade", "acordo de paris", "energia renovavel", "camada de ozonio"],
  "argumentacao": ["debate", "tese", "ponto de vista", "contra-argumento", "retorica", "discurso", "opiniao", "persuasao", "artigo de opiniao", "fundamentacao", "dialogo", "etica", "posicionamento", "conclusao"],
  "geometria": ["formas geometricas", "angulos", "poligonos", "area", "perimetro", "volume", "tridimensional", "plano cartesiano", "espacial", "simetria", "congruencia", "triangulos", "circunferencia", "solidos", "figuras planas"],
  "genetica": ["dna", "rna", "hereditariedade", "genes", "evolucao", "celula", "mutacao", "selecao natural", "biologia molecular", "cromossomos", "biotecnologia", "organismos", "reproducao", "caracteristicas"],
  "democracia": ["cidadania", "direitos humanos", "constituicao", "voto", "sociedade", "participacao social", "leis", "igualdade", "pluralismo", "politica", "estado de direito", "etica", "democratica"],
  "inclusao": ["acessibilidade", "diversidade", "empatia", "direitos humanos", "diferencas", "respeito", "equidade", "necessidades especiais", "integracao", "convivencia", "pluralidade"],
  "probabilidade": ["estatistica", "amostragem", "chances", "eventos aleatorios", "frequencia", "graficos e tabelas", "media", "mediana", "analise de dados", "incerteza", "combinatoria", "probabilistico"],
  "poesia": ["rimas", "metrica", "versos", "estrofes", "figuras de linguagem", "sonoridade", "expressao poetica", "literatura", "musicalidade", "leitura expressiva", "estrofe", "poema", "rimar"]
};

// Chips Rápidos de Sugestões Pedagógicas
const QUICK_PEDAGOGICAL_SUGGESTIONS = [
  { id: 'sustentabilidade', label: 'Sustentabilidade', query: 'Sustentabilidade', icon: 'eco' },
  { id: 'fake_news', label: 'Fake News & Mídia', query: 'Fake News', icon: 'fact_check' },
  { id: 'pensamento_computacional', label: 'Pensamento Computacional', query: 'Pensamento Computacional', icon: 'terminal' },
  { id: 'educacao_financeira', label: 'Educação Financeira', query: 'Educação Financeira', icon: 'payments' },
  { id: 'fracoes', label: 'Frações & Proporções', query: 'Frações', icon: 'pie_chart' },
  { id: 'ia', label: 'Inteligência Artificial', query: 'Inteligência Artificial', icon: 'smart_toy' },
  { id: 'mudancas_climaticas', label: 'Mudanças Climáticas', query: 'Mudanças Climáticas', icon: 'thermostat' },
  { id: 'argumentacao', label: 'Argumentação & Debate', query: 'Argumentação', icon: 'forum' },
  { id: 'geometria', label: 'Geometria Espacial', query: 'Geometria', icon: 'shapes' },
  { id: 'genetica', label: 'Genética & Evolução', query: 'Genética', icon: 'biotech' }
];

const STOPWORDS_PT_SET = new Set([
  'de', 'a', 'o', 'que', 'e', 'do', 'da', 'em', 'um', 'para', 'com', 'nao', 'uma', 'os', 'no',
  'se', 'na', 'por', 'mais', 'as', 'dos', 'como', 'mas', 'ao', 'ele', 'das', 'seu', 'sua', 'ou',
  'quando', 'muito', 'nos', 'ja', 'eu', 'tambem', 'so', 'pelo', 'pela', 'ate', 'isso', 'ela',
  'entre', 'depois', 'sem', 'mesmo', 'aos', 'seus', 'quem', 'nas', 'me', 'esse', 'eles', 'voce',
  'essa', 'num', 'nem', 'suas', 'meu', 'minha', 'tem', 'numa', 'pelos', 'elas', 'qual',
  'lhe', 'deles', 'essas', 'esses', 'pelas', 'este', 'dele', 'tu', 'te', 'voces', 'vos', 'lhes',
  'meus', 'minhas', 'teu', 'tua', 'teus', 'tuas', 'nosso', 'nossa', 'nossos', 'nossas', 'dela',
  'delas', 'esta', 'estes', 'estas', 'aquele', 'aquela', 'aqueles', 'aquelas', 'isto', 'aquilo'
]);

function normalizeSemanticText(text) {
  if (!text) return '';
  return text
    .toString()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Correspondência Fuzzy de Códigos BNCC
 * Trata códigos abreviados/errados do usuário (ex: "EM13C010" -> "EM13CO10")
 */
function fuzzyMatchCodigo(query, code) {
  if (!query || !code) return false;
  const q = normalizeSemanticText(query);
  const c = normalizeSemanticText(code);
  if (!q || !c) return false;

  // 1. Match exato
  if (q === c) return true;

  // 2. Substring (código completo na query ou vice-versa)
  if (c.includes(q) || q.includes(c)) return true;

  // 3. Match por prefixo longo (4+ chars) — ex: "em13c" em "em13co10"
  if (q.length >= 4 && c.startsWith(q)) return true;

  // 4. Variações comuns de caracteres (o/0, i/1/l)
  function charVariations(s) {
    const vars = new Set([s]);
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      if (ch === 'o') {
        vars.add(s.slice(0, i) + '0' + s.slice(i + 1));
      } else if (ch === '0') {
        vars.add(s.slice(0, i) + 'o' + s.slice(i + 1));
      }
    }
    return Array.from(vars);
  }

  for (const qv of charVariations(q)) {
    if (c.includes(qv) || qv.includes(c)) return true;
  }

  // 5. Match por números extraídos — ex: "010" de "em13c010" vs "10" de "em13co10"
  const qNums = q.replace(/[a-z]/g, '');
  const cNums = c.replace(/[a-z]/g, '');
  if (qNums && cNums && qNums === cNums) {
    const qPrefix = q.replace(/[0-9]/g, '');
    const cPrefix = c.replace(/[0-9]/g, '');
    if (cPrefix.startsWith(qPrefix) || qPrefix.startsWith(cPrefix)) return true;
  }

  // 6. Match por comparação character-a-character (tolerância a差差)
  const lenDiff = Math.abs(q.length - c.length);
  if (lenDiff <= 3 && q.length >= 4) {
    const minLen = Math.min(q.length, c.length);
    if (minLen >= 4) {
      const prefixLen = Math.min(3, minLen);
      let prefixOk = true;
      for (let i = 0; i < prefixLen; i++) {
        if (q[i] !== c[i]) { prefixOk = false; break; }
      }
      if (prefixOk) {
        let mismatches = lenDiff;
        const maxCheck = Math.max(q.length, c.length);
        for (let i = prefixLen; i < maxCheck; i++) {
          if (q[i % q.length] !== c[i % c.length]) {
            mismatches++;
            if (mismatches > 2) break;
          }
        }
        if (mismatches <= 2) return true;
      }
    }
  }

  return false;
}

/**
 * Motor de Similaridade Semântica e Pontuação (0% a 99%)
 */
function calculateSemanticSimilarity(rawQuery, skill) {
  if (!rawQuery || !skill) return { score: 0, percent: 0, isMatch: false };
  const query = normalizeSemanticText(rawQuery);
  if (!query) return { score: 0, percent: 0, isMatch: false };

  const codigo = normalizeSemanticText(skill.codigo || '');
  // Match direto de código com fuzzy matching (ex: EF06MA01, EM13C010->EM13CO10)
  if (codigo && fuzzyMatchCodigo(query, skill.codigo || '')) {
    return { score: 0.99, percent: 99, isMatch: true };
  }

  const queryTerms = query.split(' ').filter(t => t.length > 1 && !STOPWORDS_PT_SET.has(t));
  if (queryTerms.length === 0) {
    const isCodePartial = codigo.includes(query);
    return { score: isCodePartial ? 0.95 : 0, percent: isCodePartial ? 95 : 0, isMatch: isCodePartial };
  }

  // Expansão Semântica por Grafo Conceitual
  const expandedConcepts = new Set(queryTerms);
  for (const [concept, syns] of Object.entries(PEDAGOGICAL_CONCEPT_GRAPH)) {
    const normConcept = normalizeSemanticText(concept);
    const conceptTerms = normConcept.split(' ');
    const isConceptMatch = conceptTerms.some(t => queryTerms.includes(t)) || query.includes(normConcept);
    if (isConceptMatch) {
      syns.forEach(s => {
        const normSyn = normalizeSemanticText(s);
        normSyn.split(' ').forEach(st => {
          if (st.length > 2 && !STOPWORDS_PT_SET.has(st)) expandedConcepts.add(st);
        });
      });
    }
  }

  const habText = normalizeSemanticText(skill.habilidade || '');
  const objText = normalizeSemanticText(skill.objeto_conhecimento || '');
  const undText = normalizeSemanticText(skill.unidade_tematica || '');
  const cmpText = normalizeSemanticText(skill.componente || '');
  const eixText = normalizeSemanticText(skill.eixo || '');
  const camText = normalizeSemanticText(skill.campo_experiencia || '');

  const fullText = `${codigo} ${habText} ${objText} ${undText} ${cmpText} ${eixText} ${camText}`;

  // 1. Contagem de matches diretos da consulta
  let rawHits = 0;
  let exactPhraseBonus = 0;
  if (query.length > 3 && fullText.includes(query)) {
    exactPhraseBonus = 0.25;
  }

  for (const term of queryTerms) {
    if (fullText.includes(term)) {
      rawHits++;
    }
  }
  const rawRatio = rawHits / queryTerms.length;

  // Se nenhum termo da query bateu e não houve frase exata
  if (rawHits === 0 && exactPhraseBonus === 0) {
    let expHits = 0;
    const expList = Array.from(expandedConcepts);
    for (const exp of expList) {
      if (fullText.includes(exp)) expHits++;
    }
    if (expHits === 0) {
      return { score: 0, percent: 0, isMatch: false };
    }
    const expRatio = expHits / Math.max(expList.length, 1);
    const softScore = Math.min(0.85, 0.65 + expRatio * 0.25);
    return { score: softScore, percent: Math.round(softScore * 100), isMatch: true };
  }

  // 2. Bônus por campos de alta relevância pedagógica
  let fieldBonus = 0;
  if (queryTerms.some(t => habText.includes(t))) fieldBonus += 0.15;
  if (queryTerms.some(t => objText.includes(t))) fieldBonus += 0.12;
  if (queryTerms.some(t => undText.includes(t))) fieldBonus += 0.08;
  if (queryTerms.some(t => cmpText.includes(t))) fieldBonus += 0.05;

  // 3. Bônus por termos semânticos expandidos
  let expHits = 0;
  const expList = Array.from(expandedConcepts);
  for (const exp of expList) {
    if (fullText.includes(exp)) expHits++;
  }
  const expRatio = expHits / Math.max(expList.length, 1);

  const rawScore = (rawRatio * 0.50) + exactPhraseBonus + fieldBonus + (expRatio * 0.15);
  let finalPercent = Math.round(Math.min(0.98, Math.max(0.68, 0.68 + (rawScore * 0.30))) * 100);
  if (rawRatio === 1.0 && (exactPhraseBonus > 0 || fieldBonus > 0.20)) {
    finalPercent = Math.min(99, Math.max(92, finalPercent + 4));
  }

  return {
    score: finalPercent / 100,
    percent: finalPercent,
    isMatch: true
  };
}

// Componente Principal
function App() {
  // Views: 'dashboard' | 'landing' | 'explorer' | 'novo_plano' | 'lesson_plan' | 'saved_plans'
  const [currentView, setCurrentView] = useState('landing');
  
  // PWA & Conectividade Offline/Online
  const [isOnline, setIsOnline] = useState(() => typeof navigator !== 'undefined' ? navigator.onLine : true);
  const [canInstallPWA, setCanInstallPWA] = useState(false);
  const [isPWAInstalled, setIsPWAInstalled] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  });

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      showNotification('Conexão restabelecida! Você está online. 🌐');
    };
    const handleOffline = () => {
      setIsOnline(false);
      showNotification('Você está offline. Modo PWA ativo com banco local BNCC! ⚡');
    };
    const handlePwaInstallable = () => {
      setCanInstallPWA(true);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('pwa-installable', handlePwaInstallable);

    if (window.deferredPWAInstallPrompt) {
      setCanInstallPWA(true);
    }

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('pwa-installable', handlePwaInstallable);
    };
  }, []);

  const handleTriggerPWAInstall = async () => {
    if (window.deferredPWAInstallPrompt) {
      window.deferredPWAInstallPrompt.prompt();
      const choice = await window.deferredPWAInstallPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        showNotification('Obrigado por instalar o EduPlan AI! 📲✨');
        setCanInstallPWA(false);
      }
      window.deferredPWAInstallPrompt = null;
    } else {
      showNotification('Para instalar no iOS/Safari: toque em Compartilhar e selecione "Adicionar à Tela de Início" 📲');
    }
  };
  
  // Theme State
  const [isDarkMode, setIsDarkMode] = useState(() => localStorage.getItem('eduplan_theme') === 'dark');

  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('eduplan_theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('eduplan_theme', 'light');
    }
  }, [isDarkMode]);

  // Planos Salvos com Armazenamento Híbrido IndexedDB (EduPlanDB) + LocalStorage Fallback
  const [savedPlans, setSavedPlans] = useState(() => {
    try {
      const stored = localStorage.getItem('eduplan_saved_plans_v2');
      if (!stored) return INITIAL_RECENT_PLANS;
      const parsed = JSON.parse(stored);
      if (!Array.isArray(parsed)) return INITIAL_RECENT_PLANS;
      const existingIds = new Set(parsed.map(p => p.id));
      const missingDefaults = INITIAL_RECENT_PLANS.filter(p => !existingIds.has(p.id));
      if (missingDefaults.length > 0) {
        const merged = [...missingDefaults, ...parsed];
        try {
          localStorage.setItem('eduplan_saved_plans_v2', JSON.stringify(merged));
        } catch (e) {}
        return merged;
      }
      return parsed;
    } catch {
      return INITIAL_RECENT_PLANS;
    }
  });

  // Inicialização assíncrona do IndexedDB para Planos
  useEffect(() => {
    let isMounted = true;
    (async () => {
      try {
        const dbPlans = await EduPlanDB.getAll('plans');
        if (!isMounted) return;
        if (dbPlans && Array.isArray(dbPlans) && dbPlans.length > 0) {
          const dbIds = new Set(dbPlans.map(p => p.id));
          const missingDefaults = INITIAL_RECENT_PLANS.filter(p => !dbIds.has(p.id));
          const finalPlans = [...missingDefaults, ...dbPlans];
          setSavedPlans(finalPlans);
          EduPlanDB.putBulk('plans', finalPlans);
        } else {
          // Primeira carga: migra do estado inicial/localStorage para o IndexedDB
          EduPlanDB.putBulk('plans', savedPlans);
        }
      } catch (err) {
        console.warn('[EduPlanDB] Erro ao sincronizar planos com IndexedDB:', err);
      }
    })();
    return () => { isMounted = false; };
  }, []);

  // Persistência contínua no IndexedDB e LocalStorage
  useEffect(() => {
    try {
      EduPlanDB.putBulk('plans', savedPlans);
      localStorage.setItem('eduplan_saved_plans_v2', JSON.stringify(savedPlans));
    } catch (e) {}
  }, [savedPlans]);

  // Estados de Busca e Filtro para a Lista de Planos
  const [savedPlansSearch, setSavedPlansSearch] = useState('');
  const [savedPlansFilterDisc, setSavedPlansFilterDisc] = useState('todas');
  const [savedPlansFilterClass, setSavedPlansFilterClass] = useState('todas');

  // Estados para o Menu de 3 Pontinhos (Ações: Editar, Compartilhar, Deletar)
  const [activeDropdownPlanId, setActiveDropdownPlanId] = useState(null);
  const [editingPlanModal, setEditingPlanModal] = useState(null);
  const [sharePlanModal, setSharePlanModal] = useState(null);
  const [deleteConfirmPlan, setDeleteConfirmPlan] = useState(null);

  // Estados do Modal de Backup & Restauração (.json)
  const [isBackupModalOpen, setIsBackupModalOpen] = useState(false);
  const [backupDragActive, setBackupDragActive] = useState(false);
  const [backupImportFile, setBackupImportFile] = useState(null);
  const [backupPreviewData, setBackupPreviewData] = useState(null);
  const [backupImportMode, setBackupImportMode] = useState('merge'); // 'merge' | 'replace'
  const [isProcessingBackup, setIsProcessingBackup] = useState(false);
  const [backupError, setBackupError] = useState(null);

  // === Editor Profissional de Plano de Aula ===
  const [editPlanData, setEditPlanData] = useState(null);
  const [editFieldModal, setEditFieldModal] = useState(null); // { fieldKey, fieldLabel, fieldValue, fieldType, activityIndex? }
  const [aiRefineModal, setAiRefineModal] = useState(false);
  const [aiRefineInstruction, setAiRefineInstruction] = useState('');
  const [isAiRefining, setIsAiRefining] = useState(false);

  // === Configurações de Conexão com IA ===
  const [aiSettings, setAiSettings] = useState(() => {
    try {
      const stored = localStorage.getItem('eduplan_ai_settings');
      return stored ? JSON.parse(stored) : { provider: 'auto', geminiKey: '', groqKey: '', ollamaUrl: 'http://localhost:11434' };
    } catch (e) {
      return { provider: 'auto', geminiKey: '', groqKey: '', ollamaUrl: 'http://localhost:11434' };
    }
  });
  const [isAiSettingsModalOpen, setIsAiSettingsModalOpen] = useState(false);

  // Fechar dropdown ao clicar fora
  useEffect(() => {
    const handleGlobalClick = () => setActiveDropdownPlanId(null);
    if (activeDropdownPlanId) {
      window.addEventListener('click', handleGlobalClick);
      return () => window.removeEventListener('click', handleGlobalClick);
    }
  }, [activeDropdownPlanId]);

  const [activePlanView, setActivePlanView] = useState(() => {
    try {
      const stored = localStorage.getItem('eduplan_saved_plans_v2');
      const list = stored ? JSON.parse(stored) : INITIAL_RECENT_PLANS;
      return list[0] || INITIAL_RECENT_PLANS[0];
    } catch {
      return INITIAL_RECENT_PLANS[0];
    }
  });

  // Estado de Customização de Rubricas Analíticas (Dimensões, Níveis e Edição)
  const [customRubrics, setCustomRubrics] = useState(() => {
    try {
      const stored = localStorage.getItem('eduplan_custom_rubrics_v1');
      return stored ? JSON.parse(stored) : {};
    } catch {
      return {};
    }
  });

  // Estado da tela Rubrica (expand/collapse dims, FAB)
  const [rubricaExpandedDims, setRubricaExpandedDims] = useState({});
  const [rubricaFabOpen, setRubricaFabOpen] = useState(false);

  // Debounce para persistência no localStorage (evita escritas excessivas)
  const rubricaDebounceRef = React.useRef(null);
  const saveCustomRubricForPlanDebounced = (planId, rubricData) => {
    if (rubricaDebounceRef.current) clearTimeout(rubricaDebounceRef.current);
    rubricaDebounceRef.current = setTimeout(() => {
      setCustomRubrics(prev => {
        const updated = { ...prev, [planId]: rubricData };
        try {
          localStorage.setItem('eduplan_custom_rubrics_v1', JSON.stringify(updated));
        } catch (e) {
          console.warn('Erro ao salvar rubrica customizada:', e);
        }
        return updated;
      });
    }, 400);
  };

  // Resetar dimensões expandidas ao trocar de plano
  React.useEffect(() => {
    setRubricaExpandedDims({});
    setRubricaFabOpen(false);
  }, [activePlanView?.id]);

  const saveCustomRubricForPlan = (planId, rubricData) => {
    setCustomRubrics(prev => {
      const updated = { ...prev, [planId]: rubricData };
      try {
        localStorage.setItem('eduplan_custom_rubrics_v1', JSON.stringify(updated));
      } catch (e) {
        console.warn('Erro ao salvar rubrica customizada:', e);
      }
      return updated;
    });
  };

  // Cesta de Habilidades (Basket)
  const [basket, setBasket] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('eduplan_basket_v1') || '["EF07CI07", "EF07CI08"]');
    } catch {
      return ['EF07CI07', 'EF07CI08'];
    }
  });

  useEffect(() => {
    localStorage.setItem('eduplan_basket_v1', JSON.stringify(basket));
  }, [basket]);

  // Estado do Formulário Novo Plano
  const [novoPlanoForm, setNovoPlanoForm] = useState({
    class_id: '',
    class_name: '',
    serie: '9º Ano - Ensino Fundamental',
    disciplina: 'História',
    tema: 'A Transição para a República no Brasil e seus Conflitos',
    duracao: '100',
    recursos: 'Charges de época, fontes primárias e textos constitucionais',
    metodologia: 'investigativa',
    habilidadeBusca: ''
  });

  const [isDurationDropdownOpen, setIsDurationDropdownOpen] = useState(false);
  const durationDropdownRef = useRef(null);
  const [isMethodologyDropdownOpen, setIsMethodologyDropdownOpen] = useState(false);
  const methodologyDropdownRef = useRef(null);

  useEffect(() => {
    function handleClickOutside(event) {
      if (durationDropdownRef.current && !durationDropdownRef.current.contains(event.target)) {
        setIsDurationDropdownOpen(false);
      }
      if (methodologyDropdownRef.current && !methodologyDropdownRef.current.contains(event.target)) {
        setIsMethodologyDropdownOpen(false);
      }
    }
    if (isDurationDropdownOpen || isMethodologyDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isDurationDropdownOpen, isMethodologyDropdownOpen]);

  // Novos Estados: Fluxo em 2 Etapas (Objetivos de Aprendizagem + Turma)
  const [sugestedObjectives, setSugestedObjectives] = useState('');
  const [isGeneratingObjectives, setIsGeneratingObjectives] = useState(false);
  const [objectivesApproved, setObjectivesApproved] = useState(false);
  const [turmaDescricao, setTurmaDescricao] = useState('');
  const [objectivesFeedback, setObjectivesFeedback] = useState(null);

  // Estado do Criador de Materiais Didáticos (Exercícios, Resumos, Slides, Roteiros)
  const [materialForm, setMaterialForm] = useState({
    material_type: 'exercises',
    theme: '',
    education_level: 'ef2',
    bncc_code: '',
    objectives: '',
    tone: 'ludico'
  });

  
  // ============================================================
  // ESTADOS DO SEGUNDO CÉREBRO & MEMÓRIA DE TURMAS
  // ============================================================
  const [classesList, setClassesList] = useState(() => {
    try {
      const stored = localStorage.getItem('eduplan_classes_v1');
      return stored ? JSON.parse(stored) : INITIAL_CLASSES;
    } catch {
      return INITIAL_CLASSES;
    }
  });

  const [journalEntries, setJournalEntries] = useState(() => {
    try {
      const stored = localStorage.getItem('eduplan_journal_entries');
      return stored ? JSON.parse(stored) : INITIAL_JOURNAL_ENTRIES;
    } catch {
      return INITIAL_JOURNAL_ENTRIES;
    }
  });

  const [secondBrainTab, setSecondBrainTab] = useState('turmas'); // 'turmas' | 'diario' | 'cobertura'
  const [isNewClassModalOpen, setIsNewClassModalOpen] = useState(false);
  const [isNewJournalModalOpen, setIsNewJournalModalOpen] = useState(false);
  const [selectedGraphClass, setSelectedGraphClass] = useState(null);
  const [activeGraphNode, setActiveGraphNode] = useState(null);
  const [graphFilterType, setGraphFilterType] = useState('all'); // 'all' | 'bncc' | 'dua' | 'methodology'
  const [graphZoom, setGraphZoom] = useState(1.0);
  const [graphNodePositions, setGraphNodePositions] = useState({});
  const [graphDraggingNodeId, setGraphDraggingNodeId] = useState(null);
  const [graphPanOffset, setGraphPanOffset] = useState({ x: 0, y: 0 });
  const [isPanningGraph, setIsPanningGraph] = useState(false);
  const [panStartCoords, setPanStartCoords] = useState({ x: 0, y: 0 });
  const [graphMouseParallax, setGraphMouseParallax] = useState({ x: 0, y: 0 });
  const [selectedClassForJournal, setSelectedClassForJournal] = useState(null);

  // Notas e Subnotas Personalizadas no Grafo da Turma
  const [customGraphNotes, setCustomGraphNotes] = useState(() => {
    try {
      const stored = localStorage.getItem('eduplan_graph_notes_v2');
      return stored ? JSON.parse(stored) : [
        {
          id: 'note-sample-1',
          classId: 'turma-7c',
          type: 'note',
          parentId: 'bncc-EF07CI08',
          titleLines: ['Excelente assimilação', 'com maquetes'],
          title: 'Excelente assimilação com maquetes',
          subtitle: 'Nota de Campo',
          desc: 'Os alunos criaram esquemas ilustrativos sobre impactos ambientais com facilidade e engajamento acima da média.',
          x: 100,
          y: 160,
          radius: 26,
          color: '#f8fafc',
          icon: 'sticky_note_2',
          badge: 'Nota de Campo'
        },
        {
          id: 'note-sample-2',
          classId: 'turma-7c',
          type: 'subnote',
          parentId: 'mth-maker',
          titleLines: ['Insight IA', 'Potencial Maker'],
          title: 'Insight IA: Potencial Maker',
          subtitle: 'Subnota / Insight IA',
          desc: 'Turma responde 40% melhor quando as aulas teóricas de ciências são combinadas com prototipagem rápida e tarefas manuais.',
          x: 770,
          y: 130,
          radius: 26,
          color: '#f472b6',
          icon: 'psychology',
          badge: 'Subnota / Insight IA'
        }
      ];
    } catch {
      return [];
    }
  });

  const [isAddNoteModalOpen, setIsAddNoteModalOpen] = useState(false);
  const [newNoteForm, setNewNoteForm] = useState({
    type: 'note',
    title: '',
    desc: '',
    parentId: 'root'
  });

  useEffect(() => {
    try {
      localStorage.setItem('eduplan_graph_notes_v2', JSON.stringify(customGraphNotes));
    } catch (e) {
      console.warn('Erro ao salvar notas do grafo:', e);
    }
  }, [customGraphNotes]);

  const [newClassForm, setNewClassForm] = useState({
    name: '',
    subject: 'Geografia',
    grade: '8º Ano - Ensino Fundamental',
    shift: 'Matutino',
    students_count: 30,
    aee_notes: '',
    pedagogical_style: ''
  });

  const [newJournalForm, setNewJournalForm] = useState({
    class_id: '',
    theme: '',
    what_worked: '',
    what_to_improve: '',
    rating: 5,
    bncc_codes: ''
  });

  // Inicialização assíncrona do IndexedDB para Segundo Cérebro
  useEffect(() => {
    let isMounted = true;
    (async () => {
      try {
        const dbClasses = await EduPlanDB.getAll('classes');
        if (!isMounted) return;
        if (dbClasses && Array.isArray(dbClasses) && dbClasses.length > 0) {
          setClassesList(dbClasses);
        } else {
          EduPlanDB.putBulk('classes', classesList);
        }

        const dbJournals = await EduPlanDB.getAll('journal_entries');
        if (!isMounted) return;
        if (dbJournals && Array.isArray(dbJournals) && dbJournals.length > 0) {
          setJournalEntries(dbJournals);
        } else {
          EduPlanDB.putBulk('journal_entries', journalEntries);
        }
      } catch (err) {
        console.warn('[EduPlanDB] Erro ao carregar Segundo Cérebro do IndexedDB:', err);
      }
    })();
    return () => { isMounted = false; };
  }, []);

  // Persistência contínua
  useEffect(() => {
    try {
      EduPlanDB.putBulk('classes', classesList);
      localStorage.setItem('eduplan_classes_v1', JSON.stringify(classesList));
    } catch (e) {}
  }, [classesList]);

  useEffect(() => {
    try {
      EduPlanDB.putBulk('journal_entries', journalEntries);
      localStorage.setItem('eduplan_journal_entries', JSON.stringify(journalEntries));
    } catch (e) {}
  }, [journalEntries]);

  const [savedMaterials, setSavedMaterials] = useState(() => {
    try {
      const stored = localStorage.getItem('eduplan_saved_materials_v1');
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });

  // Inicialização assíncrona do IndexedDB para Materiais
  useEffect(() => {
    let isMounted = true;
    (async () => {
      try {
        const dbMaterials = await EduPlanDB.getAll('materials');
        if (!isMounted) return;
        if (dbMaterials && Array.isArray(dbMaterials) && dbMaterials.length > 0) {
          setSavedMaterials(dbMaterials);
        } else if (savedMaterials && savedMaterials.length > 0) {
          EduPlanDB.putBulk('materials', savedMaterials);
        }
      } catch (err) {
        console.warn('[EduPlanDB] Erro ao carregar materiais do IndexedDB:', err);
      }
    })();
    return () => { isMounted = false; };
  }, []);

  // Persistência de Materiais no IndexedDB e LocalStorage
  useEffect(() => {
    try {
      EduPlanDB.putBulk('materials', savedMaterials);
      localStorage.setItem('eduplan_saved_materials_v1', JSON.stringify(savedMaterials));
    } catch (e) {}
  }, [savedMaterials]);

  const [activeMaterial, setActiveMaterial] = useState(null);
  const [isGeneratingMaterial, setIsGeneratingMaterial] = useState(false);

  // Upload RAG Context State (OpenDataLoader & Extração Estruturada)
  const [ragDocId, setRagDocId] = useState(null);
  const [ragDocName, setRagDocName] = useState('');
  const [ragDocText, setRagDocText] = useState(null);
  const [ragDocPages, setRagDocPages] = useState(null);
  const [ragDocTables, setRagDocTables] = useState(0);
  const [isUploadingRag, setIsUploadingRag] = useState(false);
  const [isRagPreviewOpen, setIsRagPreviewOpen] = useState(false);

  // Geração com IA
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatingStep, setGeneratingStep] = useState('');
  const [toastMessage, setToastMessage] = useState('');

  // Estados do Motor de IA Multi-Provedor Universal
  
  
  
  
  
  const [aiActiveEngineName, setAiActiveEngineName] = useState('Gemini 3.5 & Groq Llama');
  
  
  
  const [chromeAiStatus, setChromeAiStatus] = useState({ available: 'checking', status: 'checking', supported: false, message: 'Detectando Gemini Nano no Chrome...' });

  // Sincronizar capacidades do Chrome Built-in AI (Prompt API / Gemini Nano)
  const refreshChromeAiStatus = async () => {
    try {
      const caps = await checkChromeAICapabilities();
      setChromeAiStatus(caps);
      return caps;
    } catch (err) {
      const res = { available: 'no', status: 'error', supported: false, message: err.message };
      setChromeAiStatus(res);
      return res;
    }
  };

  // Teste interativo do Gemini Nano diretamente no navegador
  const runChromeAiTest = async () => {
    setIsTestingAi(true);
    setAiTestResult(null);
    try {
      const result = await testChromeAIConnection();
      setAiTestResult(result);
      if (result.success) {
        setChromeAiStatus(prev => ({ ...prev, available: 'readily', status: 'readily', supported: true }));
        showNotification(`✓ ${result.message} (${result.latency_ms}ms)`);
      } else {
        showNotification(`⚠️ ${result.message}`);
      }
      return result;
    } catch (err) {
      const fail = { success: false, message: `Falha no teste: ${err.message}`, latency_ms: 0 };
      setAiTestResult(fail);
      showNotification('⚠️ Erro ao executar teste do Gemini Nano.');
      return fail;
    } finally {
      setIsTestingAi(false);
    }
  };

  // Executa verificação inicial do Chrome AI na inicialização
  useEffect(() => {
    refreshChromeAiStatus();
  }, []);

  // Estados da Central de Ajuda & Suporte (NATE da 2ª DIREC)
  const [helpSearchQuery, setHelpSearchQuery] = useState('');
  const [helpActiveTab, setHelpActiveTab] = useState('all');
  const [openFaqIndex, setOpenFaqIndex] = useState(0);
  const [contactForm, setContactForm] = useState({ nome: '', escola: '', email: '', mensagem: '' });
  const [isContactSent, setIsContactSent] = useState(false);

  // Teste de Conexão com o Motor de IA Selecionado
  
  
  // Explorador Curricular State
  const [skills, setSkills] = useState([]);
  const [loadingSkills, setLoadingSkills] = useState(false);
  const [totalSkills, setTotalSkills] = useState(1739);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(167);
  const [statsData, setStatsData] = useState(null);
  const [filterOptions, setFilterOptions] = useState({ etapas: [], componentes: [], anos_grupos: [] });
  const [semanticLatencyMs, setSemanticLatencyMs] = useState(null);
  const [activeQuickChip, setActiveQuickChip] = useState('');
  const [isSemanticActive, setIsSemanticActive] = useState(true);

  const [filters, setFilters] = useState({
    q: '',
    etapa: '',
    componente: '',
    ano: '',
    apenas_bncc: false,
    apenas_foco: false,
    apenas_computacao: false,
    apenas_rn_comp: false
  });

  const [activeSkillModal, setActiveSkillModal] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const showNotification = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), 4000);
  };

  const [allLocalSkills, setAllLocalSkills] = useState([]);

  // Carregar Catálogo Completo de Habilidades (BNCC + Computação + 49 Diretrizes RN Inéditas)
  useEffect(() => {
    fetch('./static/bncc_all_skills.json?v=3.33')
      .then(res => {
        if (!res.ok) throw new Error('Not static');
        return res.json();
      })
      .then(data => {
        if (Array.isArray(data) && data.length > 0) {
          window._bncc_skills_cache = data;
          setAllLocalSkills(data);
          
          // Extrair opções dinâmicas de filtros diretamente dos 3005 registros
          const etapasSet = new Set();
          const compSet = new Set();
          const anosSet = new Set();
          let compCount = 0;
          let rnCount = 0;
          let focoCount = 0;

          data.forEach(item => {
            if (item.etapa) etapasSet.add(item.etapa);
            if (item.componente) compSet.add(item.componente);
            if (item.ano_faixa) anosSet.add(item.ano_faixa);
            if (Array.isArray(item.anos)) item.anos.forEach(a => anosSet.add(a));
            if (item.em_foco) focoCount++;
            if (item.componente === 'Computação' || (item.codigo && item.codigo.includes('CO')) || (item.codigo && item.codigo.startsWith('RN-COMP'))) compCount++;
            if (item.tag === 'Diretrizes do RN' || (item.codigo && item.codigo.startsWith('RN-COMP'))) rnCount++;
          });

          const extraHighSchool = ["Física", "Química", "Biologia", "Sociologia", "Filosofia", "Língua Espanhola"];
          extraHighSchool.forEach(c => compSet.add(c));

          setFilterOptions({
            etapas: Array.from(etapasSet),
            componentes: Array.from(compSet).sort(),
            anos_grupos: [
              {
                grupo: "Educação Infantil",
                opcoes: [
                  { valor: "Bebês (0 a 1a6m)", label: "Bebês (0 a 1 ano e 6 meses)" },
                  { valor: "Crianças bem pequenas", label: "Crianças bem pequenas (1a7m a 3a11m)" },
                  { valor: "Crianças pequenas", label: "Crianças pequenas (4a a 5a11m)" }
                ]
              },
              {
                grupo: "Ensino Fundamental - Anos Iniciais",
                opcoes: [
                  { valor: "1º Ano", label: "1º Ano" },
                  { valor: "2º Ano", label: "2º Ano" },
                  { valor: "3º Ano", label: "3º Ano" },
                  { valor: "4º Ano", label: "4º Ano" },
                  { valor: "5º Ano", label: "5º Ano" }
                ]
              },
              {
                grupo: "Ensino Fundamental - Anos Finais",
                opcoes: [
                  { valor: "6º Ano", label: "6º Ano" },
                  { valor: "7º Ano", label: "7º Ano" },
                  { valor: "8º Ano", label: "8º Ano" },
                  { valor: "9º Ano", label: "9º Ano" }
                ]
              },
              {
                grupo: "Ensino Médio",
                opcoes: [
                  { valor: "1ª Série - Ensino Médio", label: "1ª Série" },
                  { valor: "2ª Série - Ensino Médio", label: "2ª Série" },
                  { valor: "3ª Série - Ensino Médio", label: "3ª Série" }
                ]
              }
            ]
          });

          setStatsData({
            total_habilidades: data.length,
            por_etapa: {
              'Ensino Fundamental': data.filter(s => s.etapa === 'Ensino Fundamental').length,
              'Ensino Médio': data.filter(s => s.etapa === 'Ensino Médio').length,
              'Educação Infantil': data.filter(s => s.etapa === 'Educação Infantil').length,
            },
            computacao: compCount,
            diretrizes_rn: rnCount,
            em_foco: focoCount
          });
        }
      })
      .catch(() => {
        // Fallback via API caso o arquivo estático falhe
        fetch('/api/stats').then(r => r.json()).then(d => setStatsData(d)).catch(() => {});
        fetch('/api/filters').then(r => r.json()).then(d => setFilterOptions(d)).catch(() => {});
      });
  }, []);

  // Carregar e Filtrar Habilidades no Explorer (Instantâneo com Motor Semântico IA ou via API)
  const fetchSkills = useCallback(async () => {
    setLoadingSkills(true);
    const startTime = (typeof performance !== 'undefined') ? performance.now() : Date.now();

    // 1. Executa Busca Semântica e Filtragem em Memória ultra-rápida (<10ms)
    if (allLocalSkills && allLocalSkills.length > 0) {
      const norm = (s) => (s || '').toString().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
      let res = allLocalSkills;

      // Filtro Etapa
      if (filters.etapa) {
        res = res.filter(item => item.etapa === filters.etapa);
      }

      // Filtro Componente
      if (filters.componente) {
        res = res.filter(item => {
          if (item.componente === filters.componente) return true;
          
          if (item.etapa === 'Ensino Médio') {
             const c = filters.componente;
             if ((c === 'Física' || c === 'Química' || c === 'Biologia' || c === 'Ciências da Natureza' || c === 'Ciências') && item.area === 'Ciências da Natureza e suas Tecnologias') return true;
             if ((c === 'História' || c === 'Geografia' || c === 'Sociologia' || c === 'Filosofia') && item.area === 'Ciências Humanas e Sociais Aplicadas') return true;
             if ((c === 'Língua Portuguesa' || c === 'Arte' || c === 'Educação Física' || c === 'Língua Inglesa' || c === 'Língua Espanhola') && item.area === 'Linguagens e suas Tecnologias') return true;
             if (c === 'Matemática' && item.area === 'Matemática e suas Tecnologias') return true;
          }
          return false;
        });
      }

      // Filtro Ano (preserva skills de Computação quando filtro CO está ativo)
      if (filters.ano) {
        res = res.filter(item => {
          const cod = item.codigo || '';
          const isComputacao = cod.includes('CO') || item.componente === 'Computação' || item.tag === 'BNCC Computação';
          if (isComputacao && filters.apenas_computacao) return true;

          const a = item.ano_ou_faixa || '';
          const etapa = item.etapa || '';
          const sel = filters.ano;
          
          if (sel.includes("Bebês")) return a.includes("Bebês");
          if (sel.includes("Crianças bem pequenas")) return a.includes("Crianças bem pequenas");
          if (sel.includes("Crianças pequenas")) return a.includes("Crianças pequenas") && !a.includes("bem pequenas");
          
          if (sel.includes("1º Ano")) return ['01', '12', '15', '1-3', '1-5 (Anos Iniciais)', '1-5'].some(x => a.includes(x));
          if (sel.includes("2º Ano")) return ['02', '12', '15', '1-3', '1-5 (Anos Iniciais)', '1-5'].some(x => a.includes(x));
          if (sel.includes("3º Ano")) return ['03', '35', '15', '1-3', '1-5 (Anos Iniciais)', '1-5'].some(x => a.includes(x));
          if (sel.includes("4º Ano")) return ['04', '35', '15', '1-5 (Anos Iniciais)', '1-5'].some(x => a.includes(x));
          if (sel.includes("5º Ano")) return ['05', '35', '15', '1-5 (Anos Iniciais)', '1-5'].some(x => a.includes(x));
          if (sel.includes("6º Ano")) return ['06', '67', '69', '6-9 (Anos Finais)', '6-9'].some(x => a.includes(x));
          if (sel.includes("7º Ano")) return ['07', '67', '69', '6-9 (Anos Finais)', '6-9'].some(x => a.includes(x));
          if (sel.includes("8º Ano")) return ['08', '89', '69', '6-9 (Anos Finais)', '6-9'].some(x => a.includes(x));
          if (sel.includes("9º Ano")) return ['09', '89', '69', '6-9 (Anos Finais)', '6-9'].some(x => a.includes(x));
          
          if (sel.includes("Ensino Médio")) return etapa === "Ensino Médio";
          
          return false;
        });
      }

      // Filtro BNCC Geral (Tradicional)
      if (filters.apenas_bncc) {
        res = res.filter(item => {
          const cod = item.codigo || '';
          const isDiretrizRN = item.tag === 'Diretrizes do RN' || cod.startsWith('RN-COMP') || cod.endsWith('RN');
          const isComp = !isDiretrizRN && (item.componente === 'Computação' || cod.includes('CO'));
          return !isDiretrizRN && !isComp;
        });
      }

      // Filtro Mapa de Foco (Reúna) — apenas BNCC, exclui Diretrizes RN
      if (filters.apenas_foco) {
        res = res.filter(item => {
          if (item.em_foco !== true) return false;
          const cod = item.codigo || '';
          const isDiretrizRN = item.tag === 'Diretrizes do RN' || cod.endsWith('RN') || cod.startsWith('RN-');
          return !isDiretrizRN;
        });
      }

      // Filtro BNCC Computação (110 habilidades do complemento, exclui apenas códigos exclusivos do RN)
      if (filters.apenas_computacao) {
        res = res.filter(item => {
          const cod = item.codigo || '';
          const isRNExclusivo = cod.endsWith('RN') || cod.startsWith('RN-');
          return !isRNExclusivo && (cod.includes('CO') || item.componente === 'Computação' || item.tag === 'BNCC Computação');
        });
      }

      // Filtro Diretrizes do RN (Matriz Curricular Completa de 49 Diretrizes RN)
      if (filters.apenas_rn_comp) {
        res = res.filter(item => {
          const cod = item.codigo || '';
          return item.diretriz_rn === true || item.tag === 'Diretrizes do RN' || cod.endsWith('RN') || cod.startsWith('RN-COMP');
        });
      }

      // 2. Aplicação da Busca Semântica IA com Ranking de Relevância
      const queryTrim = (filters.q || '').trim();
      if (queryTrim) {
        const scoredItems = [];
        for (const item of res) {
          const semRes = calculateSemanticSimilarity(queryTrim, item);
          if (semRes.isMatch) {
            scoredItems.push({
              ...item,
              semantic_score: semRes.score,
              semanticMatch: semRes.percent
            });
          }
        }

        // Se o motor semântico encontrou resultados relevantes, usa eles
        if (scoredItems.length > 0) {
          // Ordenar pelo maior match semântico (descendente)
          scoredItems.sort((a, b) => {
            if (b.semantic_score !== a.semantic_score) {
              return b.semantic_score - a.semantic_score;
            }
            return (a.codigo || '').localeCompare(b.codigo || '');
          });
          res = scoredItems;
        } else {
           // Fallback para busca textual simples
           const queryNorm = norm(queryTrim);
           res = res
             .filter(item => {
               return fuzzyMatchCodigo(queryTrim, item.codigo || '') ||
                      norm(item.habilidade).includes(queryNorm) ||
                      norm(item.componente).includes(queryNorm) ||
                      norm(item.unidade_tematica).includes(queryNorm) ||
                      norm(item.objeto_conhecimento).includes(queryNorm) ||
                      norm(item.eixo).includes(queryNorm) ||
                      norm(item.campo_experiencia).includes(queryNorm);
             })
            .map(item => ({
              ...item,
              semantic_score: 0.65,
              semanticMatch: 65
            }));
        }

        const endTime = (typeof performance !== 'undefined') ? performance.now() : Date.now();
        const latency = Math.max(1, Math.round(endTime - startTime));
        setSemanticLatencyMs(latency);
      } else {
        setSemanticLatencyMs(null);
        res = res.map(item => ({ ...item, semanticMatch: 0, semantic_score: 0 }));
      }

      const total = res.length;
      const pageSize = 18;
      const totalP = Math.max(1, Math.ceil(total / pageSize));
      const page = Math.min(Math.max(1, currentPage), totalP);
      const start = (page - 1) * pageSize;
      const pagedItems = res.slice(start, start + pageSize);

      setSkills(pagedItems);
      setTotalSkills(total);
      setTotalPages(totalP);
      setLoadingSkills(false);
      return;
    }

    // 2. Fallback via API com suporte a /api/semantic-search e /api/skills
    try {
      const params = new URLSearchParams({
        q: filters.q,
        etapa: filters.etapa,
        componente: filters.componente,
        ano: filters.ano,
        apenas_foco: filters.apenas_foco,
        apenas_computacao: filters.apenas_computacao,
        apenas_rn_comp: filters.apenas_rn_comp,
        page: currentPage,
        page_size: 18
      });

      const endpoint = filters.q ? `/api/semantic-search?${params.toString()}` : `/api/skills?${params.toString()}`;
      let res = await fetch(endpoint);
      if (!res.ok && filters.q) {
        res = await fetch(`/api/skills?${params.toString()}`);
      }

      if (res.ok) {
        const data = await res.json();
        const rawItems = data.items || data.results || null;
        if (rawItems) {
          const normalized = rawItems.map(item => ({
            ...item,
            semanticMatch: (typeof item.semanticMatch === 'number')
              ? item.semanticMatch
              : Math.round((typeof item.semantic_score === 'number' ? item.semantic_score : 0) * 100)
          }));
          setSkills(normalized);
          setTotalSkills(data.total ?? data.total_results ?? normalized.length);
          setTotalPages(data.total_pages ?? 1);
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      const endTime = (typeof performance !== 'undefined') ? performance.now() : Date.now();
      if (filters.q) {
        setSemanticLatencyMs(Math.max(1, Math.round(endTime - startTime)));
      }
      setLoadingSkills(false);
    }
  }, [filters, currentPage, allLocalSkills]);

  useEffect(() => {
    fetchSkills();
  }, [fetchSkills]);

  // Alternar Habilidade na Cesta
  const toggleBasket = (codigo) => {
    setBasket(prev => {
      const exists = prev.includes(codigo);
      const updated = exists ? prev.filter(c => c !== codigo) : [...prev, codigo];
      showNotification(exists ? `Habilidade ${codigo} removida do plano.` : `Habilidade ${codigo} adicionada ao plano!`);
      return updated;
    });
  };

  // Upload de Documento Contextual (RAG Estruturado / OpenDataLoader)
  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploadingRag(true);
    showNotification(`Processando e extraindo ${file.name}...`);
    try {
      const formData = new FormData();
      formData.append('file', file);

      const res = await fetch('/api/ai/upload-context', {
        method: 'POST',
        body: formData
      });
      const data = await res.json();
      if (data.doc_id || data.text || data.markdown) {
        setRagDocId(data.doc_id || ('doc_' + Date.now()));
        setRagDocName(data.filename || file.name);
        const extracted = data.markdown || data.text || '';
        setRagDocText(extracted);

        // Contagem de páginas e tabelas detectadas
        const pagesCount = Number(data.pages || data.page_count || data.num_pages || data.total_pages || 1);
        let tablesCount = 0;
        if (typeof data.tables_count === 'number') {
          tablesCount = data.tables_count;
        } else if (Array.isArray(data.tables)) {
          tablesCount = data.tables.length;
        } else {
          const tableMatches = extracted.match(/\|[^\n]+\|\r?\n\|[-:\s|]+\|/g);
          tablesCount = tableMatches ? tableMatches.length : 0;
        }

        setRagDocPages(pagesCount);
        setRagDocTables(tablesCount);

        const tablesMsg = tablesCount > 0 ? ` • ${tablesCount} tabela${tablesCount > 1 ? 's' : ''}` : '';
        showNotification(`📄 ${data.filename || file.name} (${pagesCount} pág${pagesCount > 1 ? 's' : ''}${tablesMsg}) integrado ao RAG!`);
      } else {
        showNotification('Não foi possível extrair o texto do arquivo.');
      }
    } catch (err) {
      console.error(err);
      showNotification('Erro ao processar arquivo.');
    } finally {
      setIsUploadingRag(false);
      if (e.target) e.target.value = '';
    }
  };

  const handleRemoveRagDoc = () => {
    setRagDocId(null);
    setRagDocName('');
    setRagDocText(null);
    setRagDocPages(null);
    setRagDocTables(0);
    setIsRagPreviewOpen(false);
    showNotification('Documento complementar desanexado.');
  };

  // 1. Etapa de Geração de Objetivos de Aprendizagem com IA (Google Gemini Cloud)
  const handleGenerateObjectives = async () => {
    if (basket.length === 0) {
      showNotification('Selecione ao menos uma habilidade da BNCC antes de gerar os objetivos!');
      return;
    }

    setIsGeneratingObjectives(true);

    try {
      const resp = await fetch('/api/ai/generate-objectives', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          skill_codes: basket,
          theme: novoPlanoForm.tema,
          target_grade: novoPlanoForm.serie,
          subject: novoPlanoForm.disciplina,
          document_id: ragDocId || null,
          document_text: ragDocText || null,
          filename: ragDocName || null,
          provider: aiSettings.provider || 'auto',
          gemini_key: aiSettings.geminiKey || null,
          groq_key: aiSettings.groqKey || null
        })
      });

      if (resp.ok) {
        const data = await resp.json();
        const objs = data.objectives || [];
        if (objs.length > 0) {
          setSugestedObjectives(objs.join('\n'));
          setObjectivesApproved(true);
          showNotification('Objetivos pedagógicos gerados com IA com sucesso! ✨');
        } else {
          throw new Error('Nenhum objetivo retornado.');
        }
      } else {
        throw new Error('Falha no endpoint de objetivos');
      }
    } catch (e) {
      console.warn('Fallback para geração contextual de objetivos:', e);
      const fallbackObjs = [
        `- Compreender as características e conceitos centrais de ${novoPlanoForm.tema || 'conteúdo curricular'}, articulando os conhecimentos prévios.`,
        `- Analisar criticamente as causas, impactos e aplicações práticas através das habilidades da BNCC.`,
        `- Elaborar sínteses colaborativas demonstrando domínio conceitual e argumentativo.`
      ];
      setSugestedObjectives(fallbackObjs.join('\n'));
      setObjectivesApproved(true);
      showNotification('Objetivos sugeridos gerados com sucesso!');
    } finally {
      setIsGeneratingObjectives(false);
    }
  };

  // 2. Submissão Final do Plano de Aula Completo com IA (Google Gemini Cloud)
  const handleGeneratePlan = async (e) => {
    if (e) e.preventDefault();

    if (basket.length === 0) {
      showNotification('Selecione ao menos uma habilidade da BNCC antes de gerar!');
      return;
    }

    if (!novoPlanoForm.serie || novoPlanoForm.serie.trim() === '') {
      showNotification('Preencha todos os campos obrigatórios.');
      return;
    }

    setIsGenerating(true);
    setGeneratingStep('Sintetizando plano pedagógico com Inteligência Artificial...');

    let planData = null;
    let usedEngine = 'Google Gemini Cloud';

    try {
      const response = await fetch('/api/ai/generate-lesson-plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          skill_codes: basket,
          target_grade: novoPlanoForm.serie,
          duration: `${novoPlanoForm.duracao} minutos`,
          methodology: novoPlanoForm.metodologia,
          custom_instructions: `Tema: ${novoPlanoForm.tema}. Recursos: ${novoPlanoForm.recursos}`,
          classroom_description: turmaDescricao,
          curated_objectives: sugestedObjectives,
          document_id: ragDocId || null,
          document_text: ragDocText || null,
          filename: ragDocName || null,
          provider: aiSettings.provider || 'auto',
          ai_provider: aiSettings.provider || 'auto',
          gemini_key: aiSettings.geminiKey || null,
          groq_key: aiSettings.groqKey || null,
          ollama_url: aiSettings.ollamaUrl || null
        })
      });

      if (response.ok) {
        const data = await response.json();
        planData = data.plan || {};
        if (data.ai_engine) {
          usedEngine = data.ai_engine.includes('gemini')
            ? 'Google Gemini Cloud'
            : (data.ai_engine.includes('groq') ? 'Groq Cloud' : (data.ai_engine.includes('ollama') ? 'Ollama Local' : 'Motor Especialista BNCC'));
        }
      } else {
        throw new Error("Erro na resposta do servidor.");
      }
    } catch (serverErr) {
      console.warn('Erro na geração pelo servidor, ativando plano pedagógico local:', serverErr);
      planData = {};
    }

    try {
      const currentMethodInfo = getMethodologyInfo(novoPlanoForm.metodologia);
      const methodLabel = `${currentMethodInfo.nome} (${currentMethodInfo.exemplos})`;
      
      const newPlanObj = {
        id: `plan-${Date.now()}`,
        class_id: novoPlanoForm.class_id || null,
        class_name: novoPlanoForm.class_name || null,
        turmaDescricao: turmaDescricao || '',
        serie_componente: planData.serie_componente || `${novoPlanoForm.serie}: ${novoPlanoForm.disciplina}`,
        tema: planData.title || planData.tema || novoPlanoForm.tema || 'Plano de Aula Personalizado',
        disciplina: novoPlanoForm.disciplina || 'História',
        serie: novoPlanoForm.serie || '9º Ano - Ensino Fundamental',
        duracao: `${novoPlanoForm.duracao || 100} min`,
        metodologia: methodLabel,
        data: 'Hoje',
        badge_cor: 'border-l-primary',
        ai_engine: usedEngine,
        visao_geral: planData.visao_geral || 'Esta aula orienta os alunos na investigação crítica e reflexão temática com fontes primárias e secundárias.',
        materiais_necessarios: planData.materiais_necessarios || [
          'Cópias de charges da época retratando o contexto histórico.',
          'Fragmentos de textos e fontes documentais.',
          'Cartões de estudo de caso e papel pardo com marcadores.'
        ],
        preparacao_necessaria: planData.preparacao_necessaria || [
          'Organizar a sala em grupos de quatro a cinco alunos para promover a colaboração.',
          'Selecionar e imprimir os documentos de fontes primárias.',
          'Preparar um quadro comparativo coletivo para a síntese.'
        ],
        equivocos_comuns: planData.equivocos_comuns || [
          {
            equivoco: 'Compreensão superficial do contexto.',
            onde_abordar: 'Atividade 1',
            estrategias: 'Mediação com perguntas reflexivas baseadas em evidências.'
          }
        ],
        atividades: planData.atividades || [
          {
            titulo: 'Atividade 1: Investigação e Análise',
            visao_geral: 'Compreensão das fontes primárias e secundárias.',
            descricao: 'Apresentação das fontes disparadoras e debate mediado.',
            equivoco_comum: 'Compreensão simplista da transição.',
            diferenciacao: 'Fornecer glossários com termos da época.'
          }
        ],
        avaliacao: planData.avaliacao || {
          tarefa: 'Os alunos devem responder em 5 a 8 linhas sobre as transformações estudadas.',
          resposta_exemplar: 'O aluno deve argumentar demonstrando domínio conceitual e citando mecanismos institucionais e conflitos.'
        },
        habilidades: basket.map(code => {
          const found = allLocalSkills.find(s => s.codigo === code) || skills.find(s => s.codigo === code);
          return {
            codigo: code,
            descricao: found?.habilidade || found?.descricao || `Desenvolver competências curriculares essenciais associadas ao código ${code}.`
          };
        })
      };

      setSavedPlans(prev => [newPlanObj, ...prev]);
      setActivePlanView(newPlanObj);
      setCurrentView('lesson_plan');
      showNotification(`Plano gerado com sucesso via ${usedEngine}! 🎉`);
    } catch (err) {
      console.error(err);
      showNotification('Erro ao gerar plano. Tente novamente.', 'error');
    } finally {
      setIsGenerating(false);
    }
  };

  // Gerar Material Didático com IA (Exercícios, Resumos, Slides, Roteiros)
  const handleGenerateMaterial = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!materialForm.theme.trim()) {
      showNotification('Por favor, informe o tema da aula.');
      return;
    }
    setIsGeneratingMaterial(true);
    showNotification('A IA está estruturando o seu material didático...');
    try {
      const response = await fetch('/api/ai/generate-material', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(materialForm)
      });
      if (!response.ok) throw new Error('Erro na geração');
      const data = await response.json();
      if (data.material) {
        setActiveMaterial(data.material);
        setSavedMaterials(prev => [data.material, ...prev]);
        setCurrentView('view_material');
        showNotification('Material didático A4 gerado com sucesso!');
      }
    } catch (err) {
      console.error(err);
      showNotification('Criando modelo pedagógico do material...');
      // Fallback local se a API demorar
      const fallbackMaterial = {
        id: `mat-${Date.now()}`,
        type: materialForm.material_type || 'exercises',
        type_label: materialForm.material_type === 'exercises' ? 'Lista de Exercícios' : materialForm.material_type === 'summary' ? 'Resumo de Conteúdo' : materialForm.material_type === 'presentation' ? 'Estrutura de Apresentação' : 'Roteiro de Aula',
        title: `${materialForm.theme || 'Material Didático'} - ${materialForm.education_level || 'Ensino Fundamental'}`,
        theme: materialForm.theme || 'Tema Curricular',
        level: materialForm.education_level === 'ef1' ? 'Ensino Fundamental I' : materialForm.education_level === 'em' ? 'Ensino Médio' : 'Ensino Fundamental II',
        bncc_code: materialForm.bncc_code || 'BNCC Curricular',
        tone: materialForm.tone || 'Lúdico e Engajador',
        created_at: new Date().toLocaleDateString('pt-BR'),
        objectives: materialForm.objectives || 'Desenvolver a compreensão e raciocínio crítico sobre o tema abordado.',
        instructions: 'Leia com atenção cada uma das atividades antes de responder.'
      };
      setActiveMaterial(fallbackMaterial);
      setCurrentView('view_material');
    } finally {
      setIsGeneratingMaterial(false);
    }
  };

  // Exportar Plano de Aula para PDF em Formato A4 Profissional
  const exportPlanToA4PDF = (planToExport) => {
    const plan = planToExport || activePlanView;
    if (planToExport && planToExport.id !== activePlanView?.id) {
      setActivePlanView(planToExport);
      setCurrentView('lesson_plan');
    }
    showNotification('Gerando arquivo PDF A4 profissional com alta resolução...');
    setTimeout(() => {
      const element = document.getElementById('a4-plan-sheet');
      if (!element) {
        window.print();
        return;
      }
      if (window.html2pdf) {
        const opt = {
          margin: [8, 8, 8, 8],
          filename: `plano_aula_${(plan?.tema || 'bncc').replace(/[/\\?%*:|"<>]/g, '_').toLowerCase()}.pdf`,
          image: { type: 'jpeg', quality: 0.98 },
          html2canvas: { 
            scale: 2.5, 
            useCORS: true, 
            letterRendering: true, 
            scrollY: 0,
            onclone: (clonedDoc) => {
              const el = clonedDoc.getElementById('a4-plan-sheet');
              if (el) {
                el.style.border = 'none';
                el.style.borderRadius = '0px';
                el.style.boxShadow = 'none';
                el.style.outline = 'none';
              }
            }
          },
          jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
          pagebreak: { mode: ['avoid-all', 'css', 'legacy'] }
        };
        window.html2pdf().set(opt).from(element).save().then(() => {
          showNotification('Download do PDF do Plano concluído com sucesso!');
        }).catch((err) => {
          console.error('Erro no html2pdf, abrindo impressão nativa:', err);
          window.print();
        });
      } else {
        window.print();
      }
    }, 200);
  };

  // Exportar Plano de Aula para Microsoft Word (.docx / .doc) com integração Backend OpenXML + Fallback
  const exportPlanToDocx = async (planToExport) => {
    const rawPlan = planToExport || activePlanView;
    const pool = (allLocalSkills && allLocalSkills.length > 0) ? allLocalSkills : (window._bncc_skills_cache || []);
    const plan = normalizePlanData(rawPlan, pool);

    const filenameTema = (plan.tema || 'plano_aula')
      .replace(/[/\\?%*:|"<> ]+/g, '_')
      .toLowerCase()
      .trim() || 'plano_aula';

    showNotification('Gerando arquivo Word (.docx) oficial...');

    // ── 1. TENTATIVA PRINCIPAL: Backend API Oficial (/api/export/docx) ──
    try {
      const response = await fetch('/api/export/docx', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(plan),
      });

      if (!response.ok) {
        throw new Error(`Servidor de exportação retornou status ${response.status}`);
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `plano_aula_${filenameTema}.docx`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);

      showNotification('Download do documento Word (.docx) concluído com sucesso! 📄');
      return;
    } catch (apiErr) {
      console.warn('Backend /api/export/docx offline ou falhou. Ativando fallback resiliente (.doc)...', apiErr);
      showNotification('Gerando arquivo Word (.doc) alternativo...');
    }

    // ── 2. FALLBACK RESILIENTE: Geração Client-Side (.doc formato Word) ──
    try {
      const escapeHtml = (str) => {
        if (!str) return '';
        return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
      };

      const formatText = (text) => {
        if (!text) return '';
        return escapeHtml(text).replace(/\n\n+/g, '</p><p style="margin: 0 0 6pt 0; text-align: justify; line-height: 1.45;">').replace(/\n/g, '<br/>');
      };

      const tema = escapeHtml(plan.tema || 'Plano de Aula');
      const serieComponente = escapeHtml(plan.serie_componente || `${plan.serie}: ${plan.disciplina}`);
      const duracao = escapeHtml(plan.duracao || '2 aulas (100 min)');
      const metodologia = escapeHtml(plan.metodologia || 'Metodologias Ativas');
      const aiEngine = escapeHtml(plan.ai_engine || 'EduPlan AI');
      const visaoGeral = formatText(plan.visao_geral);

      const habilidades = Array.isArray(plan.habilidades) ? plan.habilidades : [];
      const materiais = Array.isArray(plan.materiais_necessarios) ? plan.materiais_necessarios : [];
      const preparacao = Array.isArray(plan.preparacao_necessaria) ? plan.preparacao_necessaria : [];
      const equivocos = Array.isArray(plan.equivocos_comuns) ? plan.equivocos_comuns : [];
      const atividades = Array.isArray(plan.atividades) ? plan.atividades : [];
      const avaliacao = plan.avaliacao || {};

      const htmlContent = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head>
  <meta charset="utf-8">
  <title>${tema}</title>
  <!--[if gte mso 9]>
  <xml>
    <w:WordDocument>
      <w:View>Print</w:View>
      <w:Zoom>100</w:Zoom>
      <w:DoNotOptimizeForBrowser/>
    </w:WordDocument>
  </xml>
  <![endif]-->
  <style>
    @page Section1 { size: 595.3pt 841.9pt; margin: 56.7pt 56.7pt 56.7pt 56.7pt; }
    div.Section1 { page: Section1; }
    body { font-family: 'Calibri', 'Aptos', Arial, sans-serif; font-size: 11pt; line-height: 1.4; color: #0f172a; margin: 0; padding: 0; }
    p { margin: 0 0 6pt 0; line-height: 1.45; }
    h1 { font-size: 18pt; font-weight: bold; color: #0f172a; margin: 0 0 6pt 0; }
    h2 { font-size: 11.5pt; font-weight: bold; color: #1e1b4b; text-transform: uppercase; border-bottom: 1.5pt solid #cbd5e1; padding-bottom: 3pt; margin-top: 13pt; margin-bottom: 7pt; }
    h3 { font-size: 11pt; font-weight: bold; color: #1e1b4b; margin: 0 0 4pt 0; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 7pt; }
    .avoid-break { page-break-inside: avoid; }
  </style>
</head>
<body>
  <div class="Section1">
    <table style="width: 100%; border-bottom: 2.5pt solid #1e1b4b; padding-bottom: 8pt; margin-bottom: 12pt;">
      <tr>
        <td><span style="font-size: 9.5pt; font-weight: bold; color: #312e81; text-transform: uppercase;">${serieComponente}</span></td>
        <td style="text-align: right;"><span style="background-color: #eef2ff; border: 1pt solid #c7d2fe; border-radius: 10pt; padding: 2pt 8pt; font-size: 8.5pt; font-weight: bold; color: #3730a3;">★ Alinhado à BNCC &amp; Diretrizes do RN</span></td>
      </tr>
      <tr><td colspan="2" style="padding-top: 6pt;"><h1>${tema}</h1></td></tr>
      <tr>
        <td colspan="2">
          <table style="background-color: #f8fafc; border: 1pt solid #e2e8f0; border-radius: 6pt; padding: 6pt 10pt; margin-top: 4pt;">
            <tr>
              <td style="font-size: 9.5pt;"><strong>Duração:</strong> ${duracao}</td>
              <td style="font-size: 9.5pt;"><strong>Metodologia:</strong> ${metodologia}</td>
              <td style="font-size: 9.5pt; text-align: right;"><strong>Motor IA:</strong> <span style="font-family: Consolas, monospace; color: #64748b;">${aiEngine}</span></td>
            </tr>
          </table>
        </td>
      </tr>
    </table>

    <div class="avoid-break">
      <h2>1. Visão Geral da Aula</h2>
      <p style="text-align: justify;">${visaoGeral}</p>
    </div>

    <div class="avoid-break">
      <h2>2. Habilidades da BNCC &amp; Diretrizes do RN</h2>
      ${habilidades.map(h => `
        <table style="background-color: #f8fafc; border: 1pt solid #cbd5e1; border-radius: 6pt; margin-bottom: 6pt;">
          <tr>
            <td style="width: 85pt; background-color: #1e1b4b; color: #ffffff; font-weight: bold; font-family: Consolas, monospace; font-size: 9.5pt; text-align: center; padding: 6pt 4pt; vertical-align: middle;">
              ${escapeHtml(h.codigo || 'BNCC')}
            </td>
            <td style="padding: 6pt 10pt; font-size: 10pt; color: #1e293b; text-align: justify; vertical-align: middle;">
              ${escapeHtml(h.descricao)}
            </td>
          </tr>
        </table>
      `).join('')}
    </div>

    <div class="avoid-break">
      <table style="width: 100%;">
        <tr>
          <td style="width: 48%; vertical-align: top; padding-right: 2%;">
            <h2>3. Materiais Necessários</h2>
            <table style="background-color: #f8fafc; border: 1pt solid #e2e8f0; border-radius: 6pt; padding: 6pt 8pt;">
              <tr><td><ul style="margin: 0; padding-left: 14pt; font-size: 9.5pt;">${materiais.map(m => `<li>${escapeHtml(m)}</li>`).join('')}</ul></td></tr>
            </table>
          </td>
          <td style="width: 48%; vertical-align: top; padding-left: 2%;">
            <h2>4. Preparação Prévia</h2>
            <table style="background-color: #f8fafc; border: 1pt solid #e2e8f0; border-radius: 6pt; padding: 6pt 8pt;">
              <tr><td><ul style="margin: 0; padding-left: 14pt; font-size: 9.5pt;">${preparacao.map(p => `<li>${escapeHtml(p)}</li>`).join('')}</ul></td></tr>
            </table>
          </td>
        </tr>
      </table>
    </div>

    <div class="avoid-break">
      <h2>5. Equívocos Comuns &amp; Estratégias Pedagógicas</h2>
      ${equivocos.map(eq => `
        <table style="background-color: #fffdf5; border-left: 3pt solid #d97706; border: 1pt solid #fef3c7; border-left-width: 3pt; border-radius: 4pt; margin-bottom: 6pt; padding: 6pt 8pt;">
          <tr>
            <td>
              <p style="margin: 0 0 2pt 0; font-size: 9.5pt; font-weight: bold; color: #92400e;">
                ⚠ ${escapeHtml(eq.equivoco || eq)} ${eq.onde_abordar ? `<span style="font-weight: normal; color: #b45309;">(Onde abordar: ${escapeHtml(eq.onde_abordar)})</span>` : ''}
              </p>
              ${eq.estrategias ? `<p style="margin: 0; font-size: 9pt; color: #78350f; text-align: justify;"><strong>Estratégia:</strong> ${escapeHtml(eq.estrategias)}</p>` : ''}
            </td>
          </tr>
        </table>
      `).join('')}
    </div>

    <div>
      <h2>6. Sequência Didática (Atividades)</h2>
      ${atividades.map((atv, idx) => `
        <div class="avoid-break" style="margin-bottom: 8pt;">
          <table style="border: 1pt solid #cbd5e1; border-top: 2.5pt solid #312e81; border-radius: 6pt; padding: 8pt 10pt; margin-bottom: 4pt;">
            <tr>
              <td>
                <h3 style="margin-bottom: 4pt;">${escapeHtml(atv.titulo || `Atividade ${idx + 1}`)}</h3>
                ${atv.visao_geral ? `<p style="font-size: 9.5pt; color: #334155; margin-bottom: 4pt;"><strong>Visão Geral:</strong> ${escapeHtml(atv.visao_geral)}</p>` : ''}
                ${atv.descricao ? `<p style="font-size: 9.5pt; color: #1e293b; text-align: justify; margin-bottom: 4pt;"><strong>Desenvolvimento:</strong> ${formatText(atv.descricao)}</p>` : ''}
                ${atv.equivoco_comum ? `<div style="background-color: #fffdf0; border-left: 2.5pt solid #f59e0b; padding: 4pt 6pt; font-size: 9pt; color: #78350f; margin-bottom: 4pt;"><strong>Intervenção:</strong> ${escapeHtml(atv.equivoco_comum)}</div>` : ''}
                ${atv.diferenciacao ? `<div style="background-color: #f0fdf4; border-left: 2.5pt solid #10b981; padding: 4pt 6pt; font-size: 9pt; color: #065f46;"><strong>Diferenciação (Apoio &amp; Extensão):</strong> ${escapeHtml(atv.diferenciacao)}</div>` : ''}
              </td>
            </tr>
          </table>
        </div>
      `).join('')}
    </div>

    <div class="avoid-break">
      <h2>7. Avaliação da Aprendizagem &amp; Ticket de Saída</h2>
      <table style="background-color: #f5f3ff; border: 1.5pt solid #c4b5fd; border-radius: 6pt; padding: 8pt 10pt;">
        <tr>
          <td>
            <p style="font-size: 10pt; font-weight: bold; color: #4c1d95; margin-bottom: 2pt;">Tarefa / Ticket de Saída:</p>
            <div style="background-color: #ffffff; border: 1pt solid #ddd6fe; border-radius: 4pt; padding: 5pt 8pt; font-size: 9.5pt; text-align: justify; margin-bottom: 6pt;">
              ${formatText(avaliacao.ticket_saida || avaliacao.tarefa || 'Síntese reflexiva dos conceitos trabalhados.')}
            </div>
            <p style="font-size: 10pt; font-weight: bold; color: #4c1d95; margin-bottom: 2pt;">Resposta Exemplar Esperada:</p>
            <div style="background-color: #ffffff; border: 1pt solid #ddd6fe; border-radius: 4pt; padding: 5pt 8pt; font-size: 9.5pt; text-align: justify;">
              ${formatText(avaliacao.resposta_exemplar || 'Demonstração de pensamento crítico e domínio dos objetivos da aula.')}
            </div>
          </td>
        </tr>
      </table>
    </div>

    <div class="avoid-break" style="margin-top: 20pt; padding-top: 10pt; border-top: 1.5pt solid #94a3b8;">
      <table style="width: 100%;">
        <tr>
          <td style="width: 45%; text-align: center;">
            <div style="border-bottom: 1pt solid #475569; width: 85%; margin: 24pt auto 4pt auto;"></div>
            <strong style="font-size: 9.5pt;">Assinatura do(a) Professor(a)</strong><br/>
            <span style="font-size: 8.5pt; color: #64748b;">Docente Responsável</span>
          </td>
          <td style="width: 10%;"></td>
          <td style="width: 45%; text-align: center;">
            <div style="border-bottom: 1pt solid #475569; width: 85%; margin: 24pt auto 4pt auto;"></div>
            <strong style="font-size: 9.5pt;">Coordenação Pedagógica</strong><br/>
            <span style="font-size: 8.5pt; color: #64748b;">Validação Curricular</span>
          </td>
        </tr>
      </table>
    </div>
  </div>
</body>
</html>`;

      const filename = `plano_aula_${filenameTema}.doc`;
      const blob = new Blob(['\ufeff' + htmlContent], { type: 'application/msword;charset=utf-8' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
      showNotification('Download do documento Word (.doc) concluído com sucesso! 📄');
    } catch (err) {
      console.error('Erro no fallback DOC:', err);
      showNotification('⚠️ Falha ao exportar documento Word.');
    }
  };

  // ── EXPORTAR FICHA DE ATIVIDADES DO ALUNO (.DOCX) ──
  const exportStudentWorksheetDocx = async (planToExport) => {
    const rawPlan = planToExport || activePlanView;
    const pool = (allLocalSkills && allLocalSkills.length > 0) ? allLocalSkills : (window._bncc_skills_cache || []);
    const plan = normalizePlanData(rawPlan, pool);

    const filenameTema = (plan.tema || 'ficha_aluno')
      .replace(/[/\\?%*:|"<> ]+/g, '_')
      .toLowerCase()
      .trim() || 'ficha_aluno';

    showNotification('Gerando Ficha de Atividades do Aluno (.docx)... 📝');

    try {
      const response = await fetch('/api/export/docx/student-worksheet', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(plan),
      });

      if (!response.ok) {
        throw new Error(`Servidor retornou status ${response.status}`);
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `ficha_aluno_${filenameTema}.docx`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);

      showNotification('Download da Ficha do Aluno (.docx) concluído! 📝✨');
    } catch (err) {
      console.warn('Erro ao exportar Ficha do Aluno:', err);
      showNotification('⚠️ Não foi possível gerar a Ficha do Aluno pelo servidor.');
    }
  };

  // ── EXPORTAR ROTEIRO DO PROFESSOR COM GABARITO (.DOCX) ──
  const exportTeacherGuideDocx = async (planToExport) => {
    const rawPlan = planToExport || activePlanView;
    const pool = (allLocalSkills && allLocalSkills.length > 0) ? allLocalSkills : (window._bncc_skills_cache || []);
    const plan = normalizePlanData(rawPlan, pool);

    const filenameTema = (plan.tema || 'roteiro_professor')
      .replace(/[/\\?%*:|"<> ]+/g, '_')
      .toLowerCase()
      .trim() || 'roteiro_professor';

    showNotification('Gerando Roteiro do Professor com Gabarito (.docx)... 📋');

    try {
      const response = await fetch('/api/export/docx/teacher-guide', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan: plan, rubric: plan.rubrica_analitica || plan.estagio_2_evidencias?.rubrica_analitica }),
      });

      if (!response.ok) {
        throw new Error(`Servidor retornou status ${response.status}`);
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `roteiro_professor_${filenameTema}.docx`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);

      showNotification('Download do Roteiro do Professor (.docx) concluído! 📋✨');
    } catch (err) {
      console.warn('Erro ao exportar Roteiro do Professor:', err);
      showNotification('⚠️ Não foi possível gerar o Roteiro do Professor pelo servidor.');
    }
  };

  // ── EXPORTAR RUBRICA ANALÍTICA (.XLSX) PROFISSIONAL ──
  const exportRubricToXLSX = (plan, rubricState) => {
    try {
      showNotification('Gerando planilha Excel (.xlsx) da Rubrica Analítica...');
      const themeTitle = plan?.tema || plan?.title || 'Rubrica Analitica';
      const skillCode = plan?.habilidades?.[0]?.codigo || plan?.habilidades_bncc?.[0] || plan?.habilidade || 'BNCC';
      const skillDesc = plan?.habilidades?.[0]?.descricao || plan?.descricao_habilidade || '';
      const disciplina = plan?.disciplina || 'Componente Curricular';
      const serie = plan?.serie || 'Etapa de Ensino';
      const cleanName = (themeTitle || 'rubrica').replace(/[/\\?%*:|"<>]/g, '_').substring(0, 40);

      const levels = rubricState?.levels || [
        { id: 'em_desenvolvimento', nivel: 'Nível 1', label: 'Em Desenvolvimento' },
        { id: 'basico', nivel: 'Nível 2', label: 'Básico' },
        { id: 'proficiente', nivel: 'Nível 3', label: 'Proficiente' },
        { id: 'avancado', nivel: 'Nível 4', label: 'Avançado' }
      ];

      const dimensions = rubricState?.dimensions || [];

      // Monta matriz de dados tabular para a planilha
      const wsData = [
        ['EDUPLAN AI — PLATAFORMA DE GESTÃO PEDAGÓGICA'],
        ['RUBRICA ANALÍTICA DE AVALIAÇÃO FORMATIVA'],
        [''],
        ['Plano de Aula:', themeTitle],
        ['Componente Curricular:', disciplina],
        ['Ano / Etapa:', serie],
        ['Código BNCC:', skillCode],
        ['Descrição da Habilidade:', skillDesc],
        ['Data de Exportação:', new Date().toLocaleDateString('pt-BR') + ' ' + new Date().toLocaleTimeString('pt-BR')],
        [''],
        // Cabeçalho da Matriz
        ['Dimensão Avaliada', 'Peso (%)', ...levels.map(l => `${l.nivel}: ${l.label}`)]
      ];

      // Linhas da Matriz
      dimensions.forEach(dim => {
        const row = [
          dim.dimensao || 'Nova Dimensão',
          dim.peso !== undefined && dim.peso !== null && dim.peso !== '' ? Number(dim.peso) : 0,
          ...levels.map(l => dim[l.id] || '')
        ];
        wsData.push(row);
      });

      // Seção de Critérios de Sucesso
      if (rubricState?.criterios && rubricState.criterios.length > 0) {
        wsData.push(['']);
        wsData.push(['CRITÉRIOS DE SUCESSO ESPERADOS:']);
        rubricState.criterios.forEach((c, idx) => {
          wsData.push([`Critério ${idx + 1}`, c]);
        });
      }

      // Seção de Dica / Instrumento
      if (rubricState?.instrumento) {
        wsData.push(['']);
        wsData.push(['INSTRUMENTO AVALIATIVO / OBSERVAÇÕES:']);
        wsData.push(['Tipo:', rubricState.instrumento.tipo || 'Geral']);
        wsData.push(['Tarefa:', rubricState.instrumento.tarefa || '']);
      }

      // Verificação de suporte do SheetJS (XLSX)
      if (window.XLSX && window.XLSX.utils) {
        const wb = window.XLSX.utils.book_new();
        const ws = window.XLSX.utils.aoa_to_sheet(wsData);

        // Ajuste de largura das colunas
        const colWidths = [
          { wch: 32 }, // Dimensao
          { wch: 12 }, // Peso
          ...levels.map(() => ({ wch: 45 })) // Cada nível
        ];
        ws['!cols'] = colWidths;

        window.XLSX.utils.book_append_sheet(wb, ws, 'Rubrica Analítica');
        window.XLSX.writeFile(wb, `rubrica_analitica_${cleanName}.xlsx`);
        showNotification('Planilha Excel (.xlsx) baixada com sucesso! 📊✨');
        return;
      }

      // Fallback CSV / Excel nativo caso CDN demore a carregar
      const csvContent = wsData.map(row => 
        row.map(cell => `"${String(cell || '').replace(/"/g, '""')}"`).join(';')
      ).join('\r\n');

      const blob = new Blob(['\ufeff' + csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `rubrica_analitica_${cleanName}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showNotification('Planilha exportada com sucesso (formato tabular compatível com Excel)! 📊');
    } catch (err) {
      console.error('Erro na exportação XLSX:', err);
      showNotification('⚠️ Erro ao exportar planilha Excel.');
    }
  };

  // ── EXPORTAR RUBRICA PARA PDF PROFSSIONAL ──
  const exportRubricToPDF = (plan, rubricState) => {
    try {
      showNotification('Gerando PDF profissional da Rubrica Analítica...');

      const { levels, dimensions, criterios } = rubricState;
      const themeTitle = plan?.tema || plan?.title || 'Rubrica Analítica';
      const skillCode = plan?.habilidades?.[0]?.codigo || plan?.habilidades_bncc?.[0] || plan?.habilidade || '—';
      const skillDesc = plan?.habilidades?.[0]?.descricao || plan?.descricao_habilidade || '';
      const disciplina = plan?.disciplina || 'Componente Curricular';
      const serie = plan?.serie || 'Etapa de Ensino';
      const totalPeso = dimensions.reduce((s, d) => s + (d.peso || 0), 0);

      // Cores para cada nível (hex para PDF)
      const levelColors = ['#ef4444', '#f59e0b', '#22c55e', '#3b82f6', '#a855f7', '#06b6d4'];
      const levelBgColors = ['#fef2f2', '#fffbeb', '#f0fdf4', '#eff6ff', '#faf5ff', '#ecfeff'];

      // Mapeamento de cores por colorKey (hex)
      const dimColorHex = {
        indigo: '#4f46e5', emerald: '#059669', amber: '#d97706',
        purple: '#9333ea', cyan: '#0891b2', rose: '#e11d48'
      };
      const dimColorHexLight = {
        indigo: '#eef2ff', emerald: '#ecfdf5', amber: '#fffbeb',
        purple: '#faf5ff', cyan: '#ecfeff', rose: '#fff1f2'
      };

      const cleanName = (themeTitle || 'rubrica').replace(/[/\\?%*:|"<>]/g, '_').substring(0, 40);

      // Margens ABNT: Esquerda 30mm, Direita 20mm, Superior 30mm, Inferior 20mm
      const MARGIN_TOP = 30;
      const MARGIN_LEFT = 30;
      const MARGIN_BOTTOM = 20;
      const MARGIN_RIGHT = 20;

      // Construir HTML do PDF (A4 Paisagem - Normas ABNT)
      let html = `
        <div id="rubrica-pdf-content" style="font-family: 'Inter', 'Segoe UI', Arial, sans-serif; color: #1e293b; width: 1123px; padding: 0; background: white;">
          <!-- CABEÇALHO -->
          <div style="background: linear-gradient(135deg, #1e1b4b 0%, #312e81 50%, #3730a3 100%); color: white; padding: 24px ${MARGIN_LEFT + 10}px 20px; margin-bottom: 0;">
            <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 12px;">
              <div>
                <div style="font-size: 10px; text-transform: uppercase; letter-spacing: 2px; opacity: 0.7; margin-bottom: 6px;">EduPlan AI — Avaliação Formativa</div>
                <div style="font-size: 22px; font-weight: 800; letter-spacing: -0.5px; margin-bottom: 4px;">Rubrica Analítica de Aprendizagem</div>
                <div style="font-size: 12px; opacity: 0.85;">${disciplina} • ${serie}</div>
              </div>
              <div style="text-align: right; font-size: 10px; opacity: 0.7;">
                <div>Data: ${new Date().toLocaleDateString('pt-BR')}</div>
                <div>${dimensions.length} Dimensões • ${levels.length} Níveis</div>
              </div>
            </div>
            <div style="background: rgba(255,255,255,0.1); border: 1px solid rgba(255,255,255,0.2); border-radius: 8px; padding: 10px 14px; display: flex; gap: 12px; align-items: center;">
              <span style="background: #f59e0b; color: #1e1b4b; font-size: 10px; font-weight: 800; padding: 3px 8px; border-radius: 4px;">${skillCode}</span>
              <span style="font-size: 11px; opacity: 0.9; line-height: 1.4;">${skillDesc}</span>
            </div>
          </div>

          <!-- LEGENDA -->
          <div style="background: #f8fafc; padding: 12px ${MARGIN_LEFT + 10}px; border-bottom: 1px solid #e2e8f0;">
            <div style="font-size: 9px; font-weight: 700; text-transform: uppercase; letter-spacing: 1.5px; color: #64748b; margin-bottom: 6px;">Legenda de Proficiência</div>
            <div style="display: flex; gap: 8px; flex-wrap: wrap;">
              ${levels.map((lvl, i) => `
                <div style="display: flex; align-items: center; gap: 6px; background: ${levelBgColors[i] || '#f8fafc'}; border: 1px solid ${levelColors[i]}30; border-radius: 6px; padding: 4px 10px;">
                  <div style="width: 8px; height: 8px; border-radius: 50%; background: ${levelColors[i]};"></div>
                  <span style="font-size: 10px; font-weight: 700; color: ${levelColors[i]};">${lvl.nivel || 'Nível ' + (i+1)}</span>
                  <span style="font-size: 10px; color: #64748b;">${lvl.label}</span>
                </div>
              `).join('')}
            </div>
          </div>

          <!-- MATRIZ -->
          <div style="padding: 16px ${MARGIN_LEFT + 10}px;">
            <table style="width: 100%; border-collapse: collapse; font-size: 11px; border: 1px solid #e2e8f0; border-radius: 8px; overflow: hidden;">
              <thead>
                <tr>
                  <th style="background: #1e293b; color: white; padding: 10px 14px; text-align: left; font-weight: 700; font-size: 10px; text-transform: uppercase; letter-spacing: 0.5px; width: 160px;">Dimensão</th>
                  <th style="background: #1e293b; color: white; padding: 10px 10px; text-align: center; font-weight: 700; font-size: 10px; width: 55px;">Peso</th>
                  ${levels.map((lvl, i) => `
                    <th style="background: ${levelColors[i]}; color: white; padding: 10px 12px; text-align: center; font-weight: 700; font-size: 9px; text-transform: uppercase; letter-spacing: 0.5px;">
                      ${lvl.nivel || 'Nível ' + (i+1)}<br><span style="font-weight: 400; font-size: 8px; opacity: 0.9;">${lvl.label}</span>
                    </th>
                  `).join('')}
                </tr>
              </thead>
              <tbody>
                ${dimensions.map((dim, dIdx) => {
                  const dk = dim.colorKey || 'indigo';
                  const bgColor = dIdx % 2 === 0 ? '#ffffff' : '#f8fafc';
                  const accentColor = dimColorHex[dk] || '#4f46e5';
                  const accentLight = dimColorHexLight[dk] || '#eef2ff';
                  return `
                    <tr>
                      <td style="padding: 12px 14px; border-bottom: 1px solid #e2e8f0; background: ${accentLight}; border-left: 3px solid ${accentColor};">
                        <div style="font-weight: 700; font-size: 12px; color: #1e293b; margin-bottom: 2px;">${dim.dimensao}</div>
                      </td>
                      <td style="padding: 12px 10px; border-bottom: 1px solid #e2e8f0; text-align: center; background: ${bgColor};">
                        <span style="background: ${accentColor}; color: white; font-size: 10px; font-weight: 700; padding: 2px 10px; border-radius: 10px;">${dim.peso || 0}%</span>
                      </td>
                      ${levels.map((lvl, i) => `
                        <td style="padding: 10px 12px; border-bottom: 1px solid #e2e8f0; border-left: 1px solid #f1f5f9; background: ${levelBgColors[i]}40; vertical-align: top;">
                          <div style="font-size: 10px; line-height: 1.5; color: #334155;">${dim[lvl.id] || '—'}</div>
                        </td>
                      `).join('')}
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>

          <!-- CRITÉRIOS DE SUCESSO -->
          ${criterios && criterios.length > 0 ? `
          <div style="padding: 0 ${MARGIN_LEFT + 10}px 16px;">
            <div style="background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 8px; padding: 14px 18px;">
              <div style="font-size: 11px; font-weight: 700; color: #166534; margin-bottom: 8px; display: flex; align-items: center; gap: 6px;">
                <span style="color: #22c55e;">✓</span> Critérios de Sucesso
              </div>
              <div style="font-size: 9px; color: #64748b; margin-bottom: 6px;">Ao final da sequência didática, espera-se que o estudante:</div>
              <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 4px 16px;">
                ${criterios.map(c => `
                  <div style="display: flex; align-items: flex-start; gap: 6px; margin-bottom: 4px;">
                    <span style="color: #22c55e; font-size: 10px; margin-top: 1px;">●</span>
                    <span style="font-size: 9px; color: #334155; line-height: 1.4;">${c}</span>
                  </div>
                `).join('')}
              </div>
            </div>
          </div>
          ` : ''}

          <!-- RODAPÉ -->
          <div style="background: #f8fafc; padding: 12px ${MARGIN_LEFT + 10}px; border-top: 1px solid #e2e8f0; display: flex; justify-content: space-between; align-items: center;">
            <div style="font-size: 9px; color: #94a3b8;">
              Gerado por <strong style="color: #4f46e5;">EduPlan AI</strong> — Plataforma Pedagógica BNCC
            </div>
            <div style="font-size: 9px; color: #94a3b8;">
              Total de pesos: <strong style="color: ${totalPeso === 100 ? '#22c55e' : '#f59e0b'};">${totalPeso}%</strong> • ${new Date().toLocaleDateString('pt-BR')}
            </div>
          </div>
        </div>
      `;

      // Criar elemento temporário
      const container = document.createElement('div');
      container.innerHTML = html;
      container.style.position = 'fixed';
      container.style.left = '-9999px';
      container.style.top = '0';
      document.body.appendChild(container);

      const element = container.querySelector('#rubrica-pdf-content');

      setTimeout(() => {
        if (window.html2pdf) {
          const opt = {
            margin: [MARGIN_TOP, MARGIN_LEFT, MARGIN_BOTTOM, MARGIN_RIGHT],
            filename: `rubrica_analitica_${cleanName}.pdf`,
            image: { type: 'jpeg', quality: 0.98 },
            html2canvas: {
              scale: 2.5,
              useCORS: true,
              letterRendering: true,
              scrollY: 0
            },
            jsPDF: { unit: 'mm', format: 'a4', orientation: 'landscape' },
            pagebreak: { mode: ['avoid-all', 'css', 'legacy'] }
          };
          window.html2pdf().set(opt).from(element).save().then(() => {
            document.body.removeChild(container);
            showNotification('PDF profissional da rubrica baixado com sucesso!');
          }).catch((err) => {
            console.error('Erro no html2pdf:', err);
            document.body.removeChild(container);
            window.print();
          });
        } else {
          document.body.removeChild(container);
          window.print();
        }
      }, 300);
    } catch (err) {
      console.error('Erro na exportação PDF:', err);
      showNotification('⚠️ Erro ao gerar PDF da rubrica.');
    }
  };

    // ── EXPORTAR BACKUP COMPLETO (.JSON) ──
  const handleExportBackupJSON = () => {
    try {
      let plansToExport = savedPlans;
      if (!plansToExport || plansToExport.length === 0) {
        try {
          const stored = localStorage.getItem('eduplan_saved_plans_v2');
          if (stored) plansToExport = JSON.parse(stored);
        } catch (e) {}
      }

      if (!plansToExport || plansToExport.length === 0) {
        showNotification('⚠️ Não há planos salvos para exportar.');
        return;
      }

      const now = new Date();
      const backupData = {
        app: "EduPlan AI",
        version: "3.35",
        export_date: now.toISOString(),
        total_plans: plansToExport.length,
        plans: plansToExport
      };

      const jsonString = JSON.stringify(backupData, null, 2);
      const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const dateStr = now.toISOString().split('T')[0];
      const fileName = `eduplan_backup_planos_${dateStr}.json`;

      const downloadAnchor = document.createElement('a');
      downloadAnchor.href = url;
      downloadAnchor.setAttribute('download', fileName);
      document.body.appendChild(downloadAnchor);
      downloadAnchor.click();
      document.body.removeChild(downloadAnchor);
      URL.revokeObjectURL(url);

      showNotification(`Backup exportado com sucesso! (${plansToExport.length} planos) 📥`);
    } catch (err) {
      console.error('Erro ao exportar backup:', err);
      showNotification('⚠️ Erro ao gerar backup JSON.');
    }
  };

  // ── IMPORTAR / RESTAURAR BACKUP (.JSON) ──
  const handleImportBackupJSON = async (fileContent, mode = 'merge') => {
    setIsProcessingBackup(true);
    setBackupError(null);

    try {
      let parsedData = typeof fileContent === 'string' ? JSON.parse(fileContent) : fileContent;

      if (parsedData === null || parsedData === undefined || (typeof parsedData !== 'object')) {
        throw new Error('O arquivo não contém um objeto JSON válido.');
      }

      if (Array.isArray(parsedData)) {
        // Array direto de planos é aceito
      } else if (!parsedData.plans && !parsedData.planos && !parsedData.savedPlans) {
        throw new Error('O arquivo não contém uma lista de planos de aula reconhecível.');
      }

      let incomingPlans = [];
      if (Array.isArray(parsedData)) {
        incomingPlans = parsedData;
      } else if (parsedData && Array.isArray(parsedData.plans)) {
        incomingPlans = parsedData.plans;
      } else if (parsedData && Array.isArray(parsedData.planos)) {
        incomingPlans = parsedData.planos;
      } else if (parsedData && Array.isArray(parsedData.savedPlans)) {
        incomingPlans = parsedData.savedPlans;
      } else {
        throw new Error('O arquivo não contém uma lista de planos de aula reconhecível.');
      }

      if (incomingPlans.length === 0) {
        throw new Error('Nenhum plano de aula encontrado no arquivo.');
      }

      const validPlans = incomingPlans
        .filter(p => p && typeof p === 'object')
        .map((p, idx) => ({
          ...p,
          id: p.id || `imported-plan-${Date.now()}-${idx}-${Math.random().toString(36).substr(2, 6)}`,
          tema: p.tema || 'Plano Sem Título',
          disciplina: p.disciplina || 'Geral',
          serie: p.serie || 'Ensino Fundamental',
          duracao: p.duracao || '50 min',
          badge_cor: p.badge_cor || 'border-l-primary',
          habilidades: Array.isArray(p.habilidades) ? p.habilidades : [],
          objetivos: Array.isArray(p.objetivos) ? p.objetivos : []
        }));

      let finalPlans = [];
      let addedCount = 0;
      let updatedCount = 0;

      if (mode === 'replace') {
        finalPlans = validPlans;
        addedCount = validPlans.length;
      } else {
        const existingMap = new Map(savedPlans.map(p => [p.id, p]));
        const newPlansToPrepend = [];

        validPlans.forEach(plan => {
          if (existingMap.has(plan.id)) {
            existingMap.set(plan.id, { ...existingMap.get(plan.id), ...plan });
            updatedCount++;
          } else {
            newPlansToPrepend.push(plan);
            addedCount++;
          }
        });

        finalPlans = [...newPlansToPrepend, ...Array.from(existingMap.values())];
      }

      try {
        localStorage.setItem('eduplan_saved_plans_v2', JSON.stringify(finalPlans));
      } catch (e) {}

      setSavedPlans(finalPlans);
      if (finalPlans.length > 0) {
        setActivePlanView(finalPlans[0]);
      }

      const msg = mode === 'replace'
        ? `Acervo restaurado com sucesso! (${finalPlans.length} planos) 🚀`
        : `Importação concluída: ${addedCount} novos planos adicionados${updatedCount > 0 ? `, ${updatedCount} atualizados` : ''}! 🎉`;

      showNotification(msg);
      setIsBackupModalOpen(false);
      setBackupImportFile(null);
      setBackupPreviewData(null);
    } catch (err) {
      console.error('Erro na importação de backup:', err);
      setBackupError(err.message || 'Erro ao processar backup.');
      showNotification(`⚠️ Falha na importação: ${err.message}`);
    } finally {
      setIsProcessingBackup(false);
    }
  };

  // Leitura do arquivo para pré-visualização de backup
  const handleFileSelection = (file) => {
    setBackupError(null);
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const content = e.target.result;
        const parsed = JSON.parse(content);
        const plansList = Array.isArray(parsed) ? parsed : (parsed.plans || parsed.planos || parsed.savedPlans || []);
        
        setBackupImportFile(file);
        setBackupPreviewData({
          app: parsed.app || 'EduPlan AI',
          version: parsed.version || '3.35',
          export_date: parsed.export_date ? new Date(parsed.export_date).toLocaleString('pt-BR') : 'Não informada',
          total_plans: plansList.length,
          rawContent: content,
          samplePlans: plansList.slice(0, 3)
        });
      } catch (err) {
        setBackupError('O arquivo selecionado não contém um JSON válido.');
        setBackupPreviewData(null);
        setBackupImportFile(null);
      }
    };
    reader.readAsText(file);
  };
  const exportMaterialToA4PDF = () => {
    const element = document.getElementById('a4-material-sheet');
    if (!element) return;
    if (window.html2pdf) {
      showNotification('Renderizando PDF A4 profissional...');
      const opt = {
        margin: [10, 10, 10, 10],
        filename: `${(activeMaterial?.title || 'material-didatico').replace(/[/\\?%*:|"<>]/g, '_')}.pdf`,
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true, letterRendering: true },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
        pagebreak: { mode: ['avoid-all', 'css', 'legacy'] }
      };
      window.html2pdf().set(opt).from(element).save().then(() => {
        showNotification('Download do PDF A4 concluído com sucesso!');
      });
    } else {
      window.print();
    }
  };

  // Abrir Modal de Habilidade
  const openSkillDetail = (codigo) => {
    if (!codigo) return;
    const local = allLocalSkills.find(s => s.codigo === codigo) || skills.find(s => s.codigo === codigo);
    if (local) {
      setActiveSkillModal(local);
      setIsModalOpen(true);
    }
    fetch(`/api/skill/${encodeURIComponent(codigo)}`)
      .then(res => {
        if (!res.ok) throw new Error('Not found');
        return res.json();
      })
      .then(data => {
        if (data && data.codigo && data.habilidade) {
          setActiveSkillModal(prev => ({
            ...prev,
            ...data,
            mapa_foco: (data.mapa_foco && data.mapa_foco.objetivos_aprendizagem) ? data.mapa_foco : (prev?.mapa_foco || local?.mapa_foco)
          }));
          setIsModalOpen(true);
        }
      })
      .catch(() => {});
  };

  // Visualizar plano específico
  const viewPlanDetail = (plan) => {
    setActivePlanView(plan);
    setCurrentView('lesson_plan');
  };

  // Abrir tela de edição do plano (carrega os dados no formulário do Gerador Inteligente)
  const handleOpenEditPlan = (planToEdit) => {
    const plan = planToEdit || activePlanView;
    if (!plan) return;
    const norm = normalizePlanData(plan, allLocalSkills);
    setEditPlanData(JSON.parse(JSON.stringify(norm)));
    setActiveDropdownPlanId(null);
    setEditingPlanModal(null);
    setCurrentView('edit_plan');
  };

  // Atualizar campo individual no editor
  const handleEditPlanFieldChange = (fieldKey, newValue, activityIndex = null, subField = null) => {
    setEditPlanData(prev => {
      if (!prev) return prev;
      const updated = { ...prev };
      if (activityIndex !== null && subField) {
        // Campo dentro de uma atividade
        const atividades = [...(updated.atividades || [])];
        if (atividades[activityIndex]) {
          atividades[activityIndex] = { ...atividades[activityIndex], [subField]: newValue };
        }
        updated.atividades = atividades;
      } else if (fieldKey === 'avaliacao.tarefa') {
        updated.avaliacao = { ...updated.avaliacao, tarefa: newValue };
      } else if (fieldKey === 'avaliacao.resposta_exemplar') {
        updated.avaliacao = { ...updated.avaliacao, resposta_exemplar: newValue };
      } else if (fieldKey === 'materiais_necessarios' || fieldKey === 'preparacao_necessaria') {
        updated[fieldKey] = newValue; // newValue é array
      } else if (fieldKey.startsWith('equivocos_comuns')) {
        // fieldKey formato: 'equivocos_comuns.0.equivoco'
        const parts = fieldKey.split('.');
        const idx = parseInt(parts[1]);
        const field = parts[2];
        const eqs = [...(updated.equivocos_comuns || [])];
        if (eqs[idx]) {
          eqs[idx] = { ...eqs[idx], [field]: newValue };
        }
        updated.equivocos_comuns = eqs;
      } else {
        updated[fieldKey] = newValue;
      }
      return updated;
    });
  };

  // Abrir modal de edição expandida para um campo
  const handleOpenFieldModal = (fieldKey, label, value, type = 'textarea', activityIndex = null, subField = null) => {
    setEditFieldModal({ fieldKey, fieldLabel: label, fieldValue: value, fieldType: type, activityIndex, subField });
    setAiRefineModal(false);
    setAiRefineInstruction('');
  };

  // Salvar alteração do modal de campo
  const handleSaveFieldModal = () => {
    if (!editFieldModal) return;
    const { fieldKey, fieldValue, activityIndex, subField } = editFieldModal;
    handleEditPlanFieldChange(fieldKey, fieldValue, activityIndex, subField);
    setEditFieldModal(null);
    setAiRefineModal(false);
    setAiRefineInstruction('');
  };

  // Chamar IA para refinar um campo específico
  const handleAiRefineField = async (instructionOverride = null) => {
    const instructionToUse = (typeof instructionOverride === 'string' ? instructionOverride : aiRefineInstruction || '').trim();
    if (!editFieldModal || !instructionToUse) return;
    setIsAiRefining(true);
    try {
      const res = await fetch('/api/ai/refine-field', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          field_key: editFieldModal.fieldKey,
          current_value: editFieldModal.fieldValue,
          instruction: instructionToUse,
          provider: aiSettings.provider || 'auto',
          gemini_key: aiSettings.geminiKey || null,
          groq_key: aiSettings.groqKey || null,
          plan_context: {
            tema: editPlanData?.tema || '',
            disciplina: editPlanData?.disciplina || '',
            serie: editPlanData?.serie || '',
            metodologia: editPlanData?.metodologia || ''
          }
        })
      });
      const data = await res.json();
      if (data.status === 'success' && data.refined_value) {
        setEditFieldModal(prev => ({ ...prev, fieldValue: data.refined_value }));
        showNotification('Campo refinado com IA com sucesso! ✨');
      } else {
        showNotification('Não foi possível refinar. Tente novamente.');
      }
    } catch (err) {
      console.error('Erro ao refinar campo:', err);
      showNotification('Erro de conexão com o motor de IA.');
    } finally {
      setIsAiRefining(false);
      setAiRefineModal(false);
      setAiRefineInstruction('');
    }
  };

  // Salvar todas as edições do plano completo
  const handleSaveFullEdit = () => {
    if (!editPlanData) return;
    const planId = editPlanData.id;
    setSavedPlans(prev => prev.map(p => p.id === planId ? { ...p, ...editPlanData } : p));
    if (activePlanView?.id === planId) {
      setActivePlanView(editPlanData);
    }
    setCurrentView('lesson_plan');
    setEditPlanData(null);
    showNotification('Plano de aula atualizado com sucesso! ✅');
  };

  return (
    <div className="flex min-h-screen bg-background text-on-surface w-full max-w-full min-w-0 overflow-x-hidden">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-primary text-on-primary px-5 py-3 rounded-xl shadow-2xl flex items-center space-x-3 animate-fade-in">
          <span className="material-symbols-outlined text-[20px]">check_circle</span>
          <span className="text-sm font-medium">{toastMessage}</span>
        </div>
      )}

      {/* ============================================================ */}
      {/* SIDEBAR NAVIGATION (Redesign Ultra Moderno - Linear / Apple UI) */}
      {/* ============================================================ */}
      {currentView !== 'landing' && (
        <aside className="fixed left-0 top-0 h-full w-64 hidden md:flex flex-col justify-between p-4 z-40 bg-white/90 dark:bg-[#0b0f19]/90 backdrop-blur-2xl border-r border-slate-200/80 dark:border-slate-800/80 shadow-[1px_0_15px_rgba(0,0,0,0.02)] dark:shadow-[1px_0_25px_rgba(0,0,0,0.35)] transition-all duration-300 select-none">
          <div className="flex flex-col h-full justify-between">
            {/* Topo da Sidebar: Identidade visual, Status BNCC & Menu */}
            <div className="flex flex-col gap-4">
              {/* Header com Logo da Marca */}
              <div className="px-1 pt-1">
                <EduPlanLogo 
                  size="md" 
                  subtitle="Área do Professor" 
                  onClick={() => setCurrentView('explorer')} 
                />
              </div>

              {/* Card de Status Curricular BNCC Oficial */}
              <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50/90 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800/70 shadow-xs">
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-2 w-2 rounded-full bg-emerald-500"></span>
                  <span className="text-[11px] font-semibold tracking-tight text-slate-700 dark:text-slate-300">
                    BNCC & RN Ativas
                  </span>
                </div>
                <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-emerald-100/80 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border border-emerald-200/60 dark:border-emerald-800/50">
                  1.739 HAB
                </span>
              </div>

              {/* Rótulo de Seção & Navegação Principal */}
              <div>
                <p className="px-3 mb-2 text-[10px] font-bold tracking-wider text-slate-400 dark:text-slate-500 uppercase">
                  Menu Principal
                </p>

                <nav className="flex flex-col gap-1.5">
                  {/* 1. Explorador Curricular Inteligente */}
                  <button 
                    onClick={() => setCurrentView('explorer')}
                    className={`group relative flex items-center justify-between w-full px-3.5 py-2.5 rounded-xl font-label-md transition-all duration-200 ease-out cursor-pointer ${
                      currentView === 'explorer' 
                        ? 'text-primary dark:text-indigo-300 font-bold bg-indigo-50/90 dark:bg-indigo-950/60 shadow-xs border border-indigo-100 dark:border-indigo-800/50' 
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100/80 dark:hover:bg-slate-800/50 hover:text-slate-900 dark:hover:text-slate-100'
                    }`}
                  >
                    {/* Indicador de Seleção Ativa Lateral Suave */}
                    {currentView === 'explorer' && (
                      <span className="absolute left-0 top-2 bottom-2 w-1 bg-primary dark:bg-indigo-400 rounded-r-full shadow-xs" />
                    )}

                    <div className="flex items-center gap-3">
                      <span 
                        className={`material-symbols-outlined text-[20px] transition-transform duration-200 ease-out group-hover:scale-110 ${
                          currentView === 'explorer' ? 'text-primary dark:text-indigo-400' : 'text-slate-400 dark:text-slate-500 group-hover:text-slate-700 dark:group-hover:text-slate-300'
                        }`}
                        style={{ fontVariationSettings: currentView === 'explorer' ? "'FILL' 1, 'wght' 500" : "'FILL' 0, 'wght' 400" }}
                      >
                        travel_explore
                      </span>
                      <span className="text-left text-xs font-semibold leading-tight">
                        Explorador Curricular
                      </span>
                    </div>

                    {currentView === 'explorer' && (
                      <span className="material-symbols-outlined text-[15px] text-primary/80 dark:text-indigo-400/90 animate-pulse">
                        auto_awesome
                      </span>
                    )}
                  </button>

                  {/* 1.5. Segundo Cérebro / Caderno Pedagógico */}
                  <button 
                    onClick={() => setCurrentView('second_brain')}
                    className={`group relative flex items-center justify-between w-full px-3.5 py-2.5 rounded-xl font-label-md transition-all duration-200 ease-out cursor-pointer ${
                      currentView === 'second_brain' 
                        ? 'text-primary dark:text-indigo-300 font-bold bg-indigo-50/90 dark:bg-indigo-950/60 shadow-xs border border-indigo-100 dark:border-indigo-800/50' 
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100/80 dark:hover:bg-slate-800/50 hover:text-slate-900 dark:hover:text-slate-100'
                    }`}
                  >
                    {currentView === 'second_brain' && (
                      <span className="absolute left-0 top-2 bottom-2 w-1 bg-primary dark:bg-indigo-400 rounded-r-full shadow-xs" />
                    )}

                    <div className="flex items-center gap-3">
                      <span 
                        className={`material-symbols-outlined text-[20px] transition-transform duration-200 ease-out group-hover:scale-110 ${
                          currentView === 'second_brain' ? 'text-primary dark:text-indigo-400' : 'text-slate-400 dark:text-slate-500 group-hover:text-slate-700 dark:group-hover:text-slate-300'
                        }`}
                        style={{ fontVariationSettings: currentView === 'second_brain' ? "'FILL' 1, 'wght' 500" : "'FILL' 0, 'wght' 400" }}
                      >
                        psychology_alt
                      </span>
                      <span className="text-left text-xs font-semibold leading-tight">
                        Caderno Pedagógico
                      </span>
                    </div>

                    <span className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded-md font-bold bg-indigo-100 dark:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200/60 dark:border-indigo-700/60">
                      CÉREBRO
                    </span>
                  </button>

                  {/* 2. Meus Planos de Aula */}
                  <button 
                    onClick={() => setCurrentView('saved_plans')}
                    className={`group relative flex items-center justify-between w-full px-3.5 py-2.5 rounded-xl font-label-md transition-all duration-200 ease-out cursor-pointer ${
                      currentView === 'saved_plans' 
                        ? 'text-primary dark:text-indigo-300 font-bold bg-indigo-50/90 dark:bg-indigo-950/60 shadow-xs border border-indigo-100 dark:border-indigo-800/50' 
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100/80 dark:hover:bg-slate-800/50 hover:text-slate-900 dark:hover:text-slate-100'
                    }`}
                  >
                    {/* Indicador de Seleção Ativa Lateral Suave */}
                    {currentView === 'saved_plans' && (
                      <span className="absolute left-0 top-2 bottom-2 w-1 bg-primary dark:bg-indigo-400 rounded-r-full shadow-xs" />
                    )}

                    <div className="flex items-center gap-3">
                      <span 
                        className={`material-symbols-outlined text-[20px] transition-transform duration-200 ease-out group-hover:scale-110 ${
                          currentView === 'saved_plans' ? 'text-primary dark:text-indigo-400' : 'text-slate-400 dark:text-slate-500 group-hover:text-slate-700 dark:group-hover:text-slate-300'
                        }`}
                        style={{ fontVariationSettings: currentView === 'saved_plans' ? "'FILL' 1, 'wght' 500" : "'FILL' 0, 'wght' 400" }}
                      >
                        description
                      </span>
                      <span className="text-left text-xs font-semibold leading-tight">
                        Meus Planos de Aula
                      </span>
                    </div>

                    {/* Contador Pill de Planos Salvos */}
                    <span className={`text-[11px] px-2 py-0.5 rounded-full font-bold transition-all duration-200 ease-out ${
                      currentView === 'saved_plans'
                        ? 'bg-primary text-white dark:bg-indigo-500/30 dark:text-indigo-200 shadow-xs'
                        : 'bg-slate-100 dark:bg-slate-800/90 text-slate-500 dark:text-slate-400 group-hover:bg-indigo-50 dark:group-hover:bg-indigo-950/60 group-hover:text-primary dark:group-hover:text-indigo-300'
                    }`}>
                      {savedPlans.length}
                    </span>
                  </button>

                  {/* X. Rubricas Analíticas */}
                  <button 
                    onClick={() => setCurrentView('rubrica')}
                    className={`group relative flex items-center justify-between w-full px-3.5 py-2.5 rounded-xl font-label-md transition-all duration-200 ease-out cursor-pointer ${
                      currentView === 'rubrica' 
                        ? 'text-sky-700 dark:text-sky-300 font-bold bg-sky-50/90 dark:bg-sky-950/60 shadow-xs border border-sky-100 dark:border-sky-800/50' 
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100/80 dark:hover:bg-slate-800/50 hover:text-slate-900 dark:hover:text-slate-100'
                    }`}
                  >
                    {currentView === 'rubrica' && (
                      <span className="absolute left-0 top-2 bottom-2 w-1 bg-sky-500 rounded-r-full shadow-xs" />
                    )}

                    <div className="flex items-center gap-3">
                      <span 
                        className={`material-symbols-outlined text-[20px] transition-transform duration-200 ease-out group-hover:scale-110 ${
                          currentView === 'rubrica' ? 'text-sky-600 dark:text-sky-400' : 'text-slate-400 dark:text-slate-500 group-hover:text-slate-700 dark:group-hover:text-slate-300'
                        }`}
                        style={{ fontVariationSettings: currentView === 'rubrica' ? "'FILL' 1, 'wght' 500" : "'FILL' 0, 'wght' 400" }}
                      >
                        table_chart
                      </span>
                      <span className="text-left text-xs font-semibold leading-tight">
                        Rubricas Analíticas
                      </span>
                    </div>
                  </button>

                  {/* 3. Central de Ajuda & Suporte (NATE 2ª DIREC) */}
                  <button 
                    onClick={() => setCurrentView('help')}
                    className={`group relative flex items-center justify-between w-full px-3.5 py-2.5 rounded-xl font-label-md transition-all duration-200 ease-out cursor-pointer ${
                      currentView === 'help' 
                        ? 'text-primary dark:text-indigo-300 font-bold bg-indigo-50/90 dark:bg-indigo-950/60 shadow-xs border border-indigo-100 dark:border-indigo-800/50' 
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100/80 dark:hover:bg-slate-800/50 hover:text-slate-900 dark:hover:text-slate-100'
                    }`}
                  >
                    {/* Indicador de Seleção Ativa */}
                    {currentView === 'help' && (
                      <span className="absolute left-0 top-2 bottom-2 w-1 bg-primary dark:bg-indigo-400 rounded-r-full shadow-xs" />
                    )}

                    <div className="flex items-center gap-3">
                      <span 
                        className={`material-symbols-outlined text-[20px] transition-transform duration-200 ease-out group-hover:scale-110 ${
                          currentView === 'help' ? 'text-primary dark:text-indigo-400' : 'text-slate-400 dark:text-slate-500 group-hover:text-slate-700 dark:group-hover:text-slate-300'
                        }`}
                        style={{ fontVariationSettings: currentView === 'help' ? "'FILL' 1, 'wght' 500" : "'FILL' 0, 'wght' 400" }}
                      >
                        help_center
                      </span>
                      <span className="text-left text-xs font-semibold leading-tight">
                        Ajuda &amp; Suporte
                      </span>
                    </div>

                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-indigo-100/80 dark:bg-indigo-950/80 text-indigo-700 dark:text-indigo-300 border border-indigo-200/50 dark:border-indigo-800/50">
                      NATE
                    </span>
                  </button>

                  {/* 4. Conexão & Configuração de IA */}
                  <button 
                    onClick={() => setIsAiSettingsModalOpen(true)}
                    className="group relative flex items-center justify-between w-full px-3.5 py-2.5 rounded-xl font-label-md transition-all duration-200 ease-out cursor-pointer text-slate-600 dark:text-slate-400 hover:bg-slate-100/80 dark:hover:bg-slate-800/50 hover:text-slate-900 dark:hover:text-slate-100"
                  >
                    <div className="flex items-center gap-3">
                      <span className="material-symbols-outlined text-[20px] text-violet-500">
                        psychology
                      </span>
                      <span className="text-left text-xs font-semibold leading-tight">
                        Configurar IA
                      </span>
                    </div>
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-violet-100/80 dark:bg-violet-950/80 text-violet-700 dark:text-violet-300 border border-violet-200/50 dark:border-violet-800/50 font-mono">
                      {aiSettings.provider === 'groq' ? 'GROQ' : (aiSettings.provider === 'ollama' ? 'OLLAMA' : 'GEMINI')}
                    </span>
                  </button>

                </nav>
              </div>
            </div>

            {/* Base da Sidebar: CTA Luminoso, Telemetria IA & Rodapé */}
            <div className="flex flex-col gap-3">
              {/* Botão de Criação Rápida com IA (Linear SaaS Button com Efeito Shimmer) */}
              <button 
                onClick={() => setCurrentView('novo_plano')}
                className="group relative w-full overflow-hidden rounded-xl bg-gradient-to-r from-primary via-indigo-600 to-violet-600 hover:from-indigo-600 hover:to-primary text-white py-3 px-4 shadow-[0_4px_14px_rgba(53,37,205,0.25)] hover:shadow-[0_8px_22px_rgba(53,37,205,0.38)] hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.99] transition-all duration-200 ease-out flex items-center justify-center gap-2 font-semibold text-xs md:text-sm cursor-pointer"
              >
                {/* Feixe de Luz Shimmer */}
                <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-1000 ease-in-out pointer-events-none" />
                
                <span className="material-symbols-outlined text-[18px] transition-transform duration-300 ease-out group-hover:rotate-12">
                  auto_fix_high
                </span>
                <span className="tracking-tight font-bold">Criar Plano com IA</span>
                <span className="material-symbols-outlined text-[15px] opacity-80 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all duration-200 ease-out">
                  arrow_forward
                </span>
              </button>

              {/* Controles de Configuração e Rodapé */}
              <div className="flex flex-col gap-1 border-t border-slate-200/80 dark:border-slate-800/80 pt-2.5">
                {/* Alternador de Tema (Light / Dark) */}
                <ThemeToggle 
                  isDarkMode={isDarkMode} 
                  onToggle={() => setIsDarkMode(prev => !prev)} 
                />

                

                {/* Crédito Institucional NATE da 2ª DIREC */}
                <div className="pt-2">
                  <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-indigo-50/90 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-bold border border-indigo-200/70 dark:border-indigo-800/60 shadow-xs text-[10px]">
                    <span className="material-symbols-outlined text-[14px] text-indigo-600 dark:text-indigo-400 shrink-0">verified</span>
                    <span className="truncate">Produzido pelo NATE da 2ª DIREC</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </aside>
      )}

      {/* ============================================================ */}
      {/* CORPO PRINCIPAL (MAIN CANVAS) */}
      {/* ============================================================ */}
      <div className={`flex-1 flex flex-col min-h-screen w-full min-w-0 max-w-full overflow-x-hidden ${currentView !== 'landing' ? 'md:ml-64 pb-36 md:pb-8' : ''}`}>

        {/* ── TOP BAR MOBILE PWA NATIVA (Aparece apenas em dispositivos móveis) ── */}
        {currentView !== 'landing' && (
          <header className="md:hidden sticky top-0 z-40 px-3.5 py-2.5 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between shadow-xs">
            <div className="flex items-center gap-2 cursor-pointer" onClick={() => setCurrentView('landing')}>
              <img 
                src="/icons/icon-192.png" 
                alt="EduPlan AI" 
                className="w-8 h-8 rounded-lg shadow-xs object-cover" 
              />
              <span className="font-['Plus_Jakarta_Sans',sans-serif] font-extrabold text-sm text-slate-900 dark:text-white">
                EduPlan <span className="text-primary dark:text-indigo-400 font-mono text-[10px] px-1 py-0.2 bg-indigo-50 dark:bg-indigo-950/60 rounded">PWA</span>
              </span>
            </div>

            <div className="flex items-center gap-2">
              {/* Status de Conectividade */}
              <div className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                isOnline 
                  ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800' 
                  : 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800'
              }`}>
                <span className={`w-1.5 h-1.5 rounded-full ${isOnline ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'}`}></span>
                <span>{isOnline ? 'Online' : 'Offline'}</span>
              </div>

              {/* Botão de Instalação PWA (se disponível) */}
              {canInstallPWA && (
                <button
                  onClick={handleTriggerPWAInstall}
                  className="px-2.5 py-1 rounded-lg bg-gradient-to-r from-primary to-indigo-600 text-white text-[11px] font-bold flex items-center gap-1 shadow-xs active:scale-95 transition"
                >
                  <span className="material-symbols-outlined text-[13px]">install_mobile</span>
                  <span>Instalar</span>
                </button>
              )}

              {/* Theme Toggle Compacto */}
              <ThemeToggle 
                isDarkMode={isDarkMode} 
                onToggle={() => setIsDarkMode(prev => !prev)} 
                showLabel={false}
              />
            </div>
          </header>
        )}

        {/* ------------------------------------------------------------ */}
        {/* TELA 1: LANDING PAGE (Design Moderno Stitch com Microanimações) */}
        {/* ------------------------------------------------------------ */}
        {currentView === 'landing' && (
          <div key="landing-view" className="w-full flex flex-col min-h-screen overflow-x-hidden bg-[#f8faff] dark:bg-[#070b14] text-slate-900 dark:text-slate-100">
            
            {/* HERO CONTAINER COM GRADIENTE VIBRANTE (Stitch Luminous Gradient Box) */}
            <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 pt-4 sm:pt-6 pb-8">
              <div className="relative rounded-[32px] overflow-hidden bg-gradient-to-br from-[#1e085a] via-[#3b1291] to-[#0284c7] border border-white/20 shadow-2xl text-white p-6 sm:p-10 lg:p-14">
                
                {/* Background Glows & Mesh Details com Animação Fluida de Orbs */}
                <div className="absolute -top-24 -left-24 w-96 h-96 bg-purple-500/30 rounded-full blur-3xl pointer-events-none animate-orb-1"></div>
                <div className="absolute -bottom-24 -right-24 w-96 h-96 bg-sky-400/25 rounded-full blur-3xl pointer-events-none animate-orb-2"></div>

                {/* Navbar Interna do Hero Stitch */}
                <header className="relative z-20 flex items-center justify-between border-b border-white/15 pb-6 mb-10">
                  {/* Logo no Banner */}
                  <div className="flex items-center gap-3 cursor-pointer group" onClick={() => setCurrentView('landing')}>
                    <img 
                      src="/icons/icon-192.png" 
                      alt="EduPlan AI" 
                      className="w-10 h-10 rounded-xl shadow-md border border-white/30 object-cover transition-transform duration-300 group-hover:scale-105" 
                    />
                    <span className="font-['Plus_Jakarta_Sans',sans-serif] font-extrabold text-xl tracking-tight text-white">
                      EduPlan <span className="text-sky-300 font-mono text-sm px-1.5 py-0.5 bg-white/20 rounded ml-1 group-hover:bg-sky-400/30 transition-colors">AI</span>
                    </span>
                  </div>

                  {/* Nav Links */}
                  <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-white/80">
                    <button onClick={() => setCurrentView('explorer')} className="hover:text-white transition-all hover:translate-y-[-1px]">Explorador Curricular</button>
                    <button onClick={() => setCurrentView('saved_plans')} className="hover:text-white transition-all hover:translate-y-[-1px]">Meus Planos de Aula</button>
                    <a href="#sobre" className="hover:text-white transition-all hover:translate-y-[-1px]">Sobre</a>
                  </nav>

                  {/* Header Actions */}
                  <div className="flex items-center gap-3">
                    <div 
                      className="px-3.5 py-2 rounded-xl text-xs font-semibold text-white bg-white/10 border border-white/20 backdrop-blur-md flex items-center gap-2 shadow-xs cursor-default"
                    >
                      <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                      <span className="material-symbols-outlined text-[16px]">psychology</span>
                      <span className="hidden sm:inline">IA: Gemini &amp; Groq</span>
                    </div>
                    <button 
                      onClick={() => setCurrentView('explorer')}
                      className="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold text-white bg-white/15 hover:bg-white/25 border border-white/25 backdrop-blur-md transition-all duration-200 hover:scale-[1.02] active:scale-95"
                    >
                      Área do Professor
                    </button>
                  </div>
                </header>

                {/* Hero Body Grid */}
                <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
                  {/* Left Column: Copy & Actions */}
                  <div className="lg:col-span-6 flex flex-col gap-6 text-left">
                    {/* Badge com Pulso de Luz e Varredura */}
                    <div className="inline-flex items-center gap-2 px-3.5 py-1.5 bg-white/15 backdrop-blur-md border border-white/25 rounded-full text-xs font-semibold text-sky-200 self-start shadow-xs animate-pulse-glow transition-transform hover:scale-105 cursor-default">
                      <span className="material-symbols-outlined text-[16px] animate-sparkle-loop text-sky-300">auto_fix_high</span>
                      <span>Inteligência Pedagógica & BNCC</span>
                    </div>

                    <h1 className="text-3xl sm:text-4xl lg:text-[46px] font-extrabold tracking-tight leading-[1.15] font-['Plus_Jakarta_Sans',sans-serif] text-white">
                      Planos de Aula <br />
                      <span className="text-transparent bg-clip-text bg-gradient-to-r from-white via-sky-100 to-sky-300 animate-gradient-text">
                        Inteligentes em Minutos
                      </span>
                    </h1>

                    <p className="text-base sm:text-lg text-white/85 leading-relaxed font-normal max-w-lg">
                      Uma experiência inovadora e de alta precisão curricular: gere planos de aula, roteiros e materiais didáticos alinhados à BNCC e Diretrizes do RN em segundos.
                    </p>

                    {/* Botões com Micro-interações Fluidas */}
                    <div className="flex flex-wrap items-center gap-4 pt-2">
                      <button 
                        onClick={() => setCurrentView('explorer')}
                        className="bg-white/15 hover:bg-white/25 text-white border border-white/30 backdrop-blur-md font-semibold text-sm sm:text-base px-6 py-3.5 rounded-xl hover:-translate-y-0.5 hover:scale-[1.02] active:scale-95 transition-all duration-200 shadow-sm"
                      >
                        Explorar Habilidades
                      </button>
                    </div>
                  </div>

                  {/* Right Column: 3D Multi-device Mockup Display com Flutuação */}
                  <div className="lg:col-span-6 relative flex items-center justify-center">
                    <div className="animate-float-slow relative w-full max-w-[540px] rounded-2xl overflow-hidden shadow-2xl border border-white/30 bg-slate-900/60 backdrop-blur-md transition-transform duration-500 hover:scale-[1.02]">
                      {/* Top Bar of Browser Mockup */}
                      <div className="bg-slate-800/90 px-4 py-2.5 border-b border-white/10 flex items-center justify-between">
                        <div className="flex items-center gap-1.5">
                          <div className="w-2.5 h-2.5 rounded-full bg-red-400"></div>
                          <div className="w-2.5 h-2.5 rounded-full bg-amber-400"></div>
                          <div className="w-2.5 h-2.5 rounded-full bg-emerald-400"></div>
                        </div>
                        <span className="text-[11px] font-mono text-slate-300">eduplan-ai.app/dashboard</span>
                        <div className="w-8"></div>
                      </div>

                      {/* Mockup Preview Image */}
                      <img 
                        src="https://lh3.googleusercontent.com/aida-public/AB6AXuDvph4TTbcIiA3AOEyAr2MaI-Ele6_on179gS7tyvmlOVB60InIl87X3oq8mH029Z13SukBkM0Zo82xtbyRWkNdVVQlfkvK--HkEI0g3vpNa1a_EDQE7eCbsWoLT6PZoNo9EKFB9nAMxTePUAOYUmtGjfFoaN0axzxzZSVGxD_Bn2oBr4qOqC6kDf2cZKHFPe4Ipf64GGFSNNKxjqhput1P8nlE5IU0Tqzjm_X9_7aHc5mEKWd7HywJ"
                        alt="Painel EduPlan AI"
                        className="w-full h-auto object-cover"
                      />

                      {/* Floating Badge Ciano com Animação Offset */}
                      <div className="animate-float-delayed absolute bottom-4 left-4 bg-white/95 dark:bg-slate-900/95 text-slate-900 dark:text-white p-3 rounded-xl border border-slate-200/80 dark:border-slate-700 shadow-2xl flex items-center gap-2.5 hover:scale-105 transition-transform cursor-pointer">
                        <div className="w-8 h-8 rounded-lg bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                          <span className="material-symbols-outlined text-[18px]">verified</span>
                        </div>
                        <div>
                          <p className="text-xs font-bold leading-tight">Plano Alinhado à BNCC</p>
                          <p className="text-[10px] text-slate-500 font-mono">EM13LGG101 • EF07CI07</p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

              </div>
            </div>

            {/* 3 FLOATING GLASSMORPHIC CARDS COM HOVER LIFT & ÍCONES ANIMADOS */}
            <section className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 -mt-2 mb-12">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                
                {/* Card 1: Roxo / Lilás */}
                <div 
                  onClick={() => setCurrentView('novo_plano')}
                  className="hover-card-stitch group bg-white dark:bg-slate-900/90 rounded-2xl p-6 border border-slate-200/80 dark:border-slate-800 shadow-md flex flex-col gap-4 cursor-pointer"
                >
                  <div className="w-12 h-12 rounded-2xl bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 flex items-center justify-center shadow-xs transition-all duration-300 group-hover:scale-110 group-hover:rotate-6 group-hover:bg-indigo-600 group-hover:text-white">
                    <span className="material-symbols-outlined text-[26px]">school</span>
                  </div>
                  <div>
                    <h3 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-lg text-slate-900 dark:text-white mb-2 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                      Planos de Aula BNCC
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                      Geração automatizada de planos completos com metodologia ativa, habilidades prioritárias e critérios avaliativos.
                    </p>
                  </div>
                </div>

                {/* Card 2: Ciano / Esmeralda */}
                <div 
                  onClick={() => setCurrentView('novo_plano')}
                  className="hover-card-stitch group bg-white dark:bg-slate-900/90 rounded-2xl p-6 border border-slate-200/80 dark:border-slate-800 shadow-md flex flex-col gap-4 cursor-pointer"
                >
                  <div className="w-12 h-12 rounded-2xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shadow-xs transition-all duration-300 group-hover:scale-110 group-hover:rotate-6 group-hover:bg-emerald-600 group-hover:text-white">
                    <span className="material-symbols-outlined text-[26px]">psychology</span>
                  </div>
                  <div>
                    <h3 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-lg text-slate-900 dark:text-white mb-2 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                      IA Pedagógica & RAG
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                      Faça upload de materiais em PDF para enriquecer o contexto e personalizar dinâmicas práticas sob medida.
                    </p>
                  </div>
                </div>

                {/* Card 3: Rosa / Pink */}
                <div 
                  onClick={() => setCurrentView('saved_plans')}
                  className="hover-card-stitch group bg-white dark:bg-slate-900/90 rounded-2xl p-6 border border-slate-200/80 dark:border-slate-800 shadow-md flex flex-col gap-4 cursor-pointer"
                >
                  <div className="w-12 h-12 rounded-2xl bg-pink-100 dark:bg-pink-950/60 text-pink-700 dark:text-pink-300 flex items-center justify-center shadow-xs transition-all duration-300 group-hover:scale-110 group-hover:rotate-6 group-hover:bg-pink-600 group-hover:text-white">
                    <span className="material-symbols-outlined text-[26px]">print</span>
                  </div>
                  <div>
                    <h3 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-lg text-slate-900 dark:text-white mb-2 group-hover:text-pink-600 dark:group-hover:text-pink-400 transition-colors">
                      Folha A4 Oficial &amp; Backup JSON
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                      Visualize e imprima seus planos em folha A4 oficial para coordenação, baixe em PDF e faça backup seguro em formato JSON.
                    </p>
                  </div>
                </div>

              </div>
            </section>

            {/* SEÇÃO DE STATS & IMPACTO COM MICRO-HOVER */}
            <section className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-10 border-t border-slate-200 dark:border-slate-800">
              <div className="text-center mb-8">
                <h2 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-2xl text-slate-900 dark:text-white mb-2">
                  Estatísticas da Plataforma
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  Apoiando educadores em todo o Brasil na transformação pedagógica.
                </p>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
                <div className="hover-card-stitch group bg-white dark:bg-slate-900/60 p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs cursor-default">
                  <span className="font-['Plus_Jakarta_Sans',sans-serif] font-extrabold text-3xl text-indigo-600 dark:text-indigo-400 block mb-1 transition-transform duration-300 group-hover:scale-110">10k+</span>
                  <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Professores Ativos</span>
                </div>
                <div className="hover-card-stitch group bg-white dark:bg-slate-900/60 p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs cursor-default">
                  <span className="font-['Plus_Jakarta_Sans',sans-serif] font-extrabold text-3xl text-indigo-600 dark:text-indigo-400 block mb-1 transition-transform duration-300 group-hover:scale-110">50k+</span>
                  <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Planos Gerados</span>
                </div>
                <div className="hover-card-stitch group bg-white dark:bg-slate-900/60 p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs cursor-default">
                  <span className="font-['Plus_Jakarta_Sans',sans-serif] font-extrabold text-3xl text-indigo-600 dark:text-indigo-400 block mb-1 transition-transform duration-300 group-hover:scale-110">100%</span>
                  <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Alinhamento BNCC</span>
                </div>
                <div className="hover-card-stitch group bg-white dark:bg-slate-900/60 p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs cursor-default">
                  <span className="font-['Plus_Jakarta_Sans',sans-serif] font-extrabold text-3xl text-indigo-600 dark:text-indigo-400 block mb-1 transition-transform duration-300 group-hover:scale-110">4.9/5</span>
                  <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Avaliação Média</span>
                </div>
              </div>
            </section>

            {/* ================================================================ */}
            {/* SEÇÃO SOBRE — Elegante, Contextualizada e Bem Construída          */}
            {/* ================================================================ */}
            <section id="sobre" className="w-full bg-slate-50 dark:bg-slate-900/50 border-t border-slate-200 dark:border-slate-800">

              {/* PARTE A — Split Hero: Missão + Pilares */}
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-14 lg:gap-20 items-center">

                  {/* Coluna Esquerda: Badge + Título + Parágrafo + CTA sutil */}
                  <div className="flex flex-col gap-6">
                    <div className="inline-flex items-center gap-2 px-3.5 py-1.5 bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 rounded-full text-xs font-bold uppercase tracking-widest self-start border border-indigo-200 dark:border-indigo-800">
                      <span className="material-symbols-outlined text-[15px]">info</span>
                      Sobre o EduPlan AI
                    </div>

                    <h2 className="font-['Plus_Jakarta_Sans',sans-serif] font-extrabold text-3xl sm:text-4xl lg:text-[42px] leading-[1.15] tracking-tight text-slate-900 dark:text-white">
                      Construído para{' '}
                      <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-600 via-violet-600 to-sky-500">
                        Educadores.
                      </span>{' '}
                      Alimentado por IA.
                    </h2>

                    <p className="text-base sm:text-lg text-slate-600 dark:text-slate-400 leading-relaxed max-w-lg">
                      O <strong className="text-slate-900 dark:text-white">EduPlan AI</strong> é uma plataforma de inteligência artificial educacional criada especificamente para professores brasileiros. Integramos a <strong className="text-indigo-600">BNCC</strong>, o <strong className="text-indigo-600">Complemento de Computação (CNE/CP nº 2/2022)</strong> e as <strong className="text-indigo-600">Diretrizes Curriculares do RN</strong> com IA generativa de última geração.
                    </p>

                    <p className="text-sm text-slate-500 dark:text-slate-500 leading-relaxed max-w-lg">
                      Nossa missão é democratizar o acesso a planos de aula de alta qualidade, bem estruturados e curriculares — poupando tempo dos educadores e potencializando o aprendizado dos estudantes em todo o Brasil.
                    </p>

                    <div className="flex items-center gap-3 pt-2">
                      <button
                        onClick={() => setCurrentView('dashboard')}
                        className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold shadow-md hover:shadow-indigo-500/30 hover:-translate-y-0.5 transition-all duration-200"
                      >
                        <span className="material-symbols-outlined text-[18px]">school</span>
                        Área do Professor
                      </button>
                      <button
                        onClick={() => setCurrentView('explorer')}
                        className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-sm font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 hover:-translate-y-0.5 transition-all duration-200"
                      >
                        <span className="material-symbols-outlined text-[18px]">explore</span>
                        Explorar BNCC
                      </button>
                    </div>
                  </div>

                  {/* Coluna Direita: 3 Cards de Pilares */}
                  <div className="flex flex-col gap-4">

                    {/* Pilar 1 */}
                    <div className="hover-card-stitch group flex items-start gap-4 bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-md hover:border-indigo-300 dark:hover:border-indigo-700 transition-all duration-200">
                      <div className="w-12 h-12 flex-shrink-0 rounded-xl bg-indigo-100 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-400 flex items-center justify-center transition-all duration-300 group-hover:scale-110 group-hover:rotate-3 group-hover:bg-indigo-600 group-hover:text-white">
                        <span className="material-symbols-outlined text-[24px]">school</span>
                      </div>
                      <div>
                        <h3 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-base text-slate-900 dark:text-white mb-1 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">Alinhamento Curricular Rigoroso</h3>
                        <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">100% baseado na BNCC, nas Diretrizes do RN e no Complemento de Computação. Cada plano gerado cita as habilidades e objetos de conhecimento exatos.</p>
                      </div>
                    </div>

                    {/* Pilar 2 */}
                    <div className="hover-card-stitch group flex items-start gap-4 bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-md hover:border-violet-300 dark:hover:border-violet-700 transition-all duration-200">
                      <div className="w-12 h-12 flex-shrink-0 rounded-xl bg-violet-100 dark:bg-violet-950/70 text-violet-600 dark:text-violet-400 flex items-center justify-center transition-all duration-300 group-hover:scale-110 group-hover:rotate-3 group-hover:bg-violet-600 group-hover:text-white">
                        <span className="material-symbols-outlined text-[24px]">psychology</span>
                      </div>
                      <div>
                        <h3 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-base text-slate-900 dark:text-white mb-1 group-hover:text-violet-600 dark:group-hover:text-violet-400 transition-colors">Inteligência Pedagógica Avançada</h3>
                        <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">IA generativa potencializada por Google Gemini e contextualizada para o ensino brasileiro — da Educação Infantil ao Ensino Médio.</p>
                      </div>
                    </div>

                    {/* Pilar 3 */}
                    <div className="hover-card-stitch group flex items-start gap-4 bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-md hover:border-emerald-300 dark:hover:border-emerald-700 transition-all duration-200">
                      <div className="w-12 h-12 flex-shrink-0 rounded-xl bg-emerald-100 dark:bg-emerald-950/70 text-emerald-600 dark:text-emerald-400 flex items-center justify-center transition-all duration-300 group-hover:scale-110 group-hover:rotate-3 group-hover:bg-emerald-600 group-hover:text-white">
                        <span className="material-symbols-outlined text-[24px]">diversity_3</span>
                      </div>
                      <div>
                        <h3 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-base text-slate-900 dark:text-white mb-1 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">Impacto Social & Inclusão Digital</h3>
                        <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">Democratizamos o acesso à educação de qualidade, oferecendo ferramentas de planejamento pedagógico profissional a todos os educadores brasileiros.</p>
                      </div>
                    </div>

                  </div>
                </div>
              </div>

              {/* Divisor com gradiente */}
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="h-px w-full bg-gradient-to-r from-transparent via-slate-300 dark:via-slate-700 to-transparent" />
              </div>

              {/* PARTE B — Tech Stack: 3 cards de tecnologia */}
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
                <div className="text-center mb-12">
                  <div className="inline-flex items-center gap-2 px-3.5 py-1.5 bg-sky-100 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 rounded-full text-xs font-bold uppercase tracking-widest mb-4 border border-sky-200 dark:border-sky-800">
                    <span className="material-symbols-outlined text-[15px]">developer_mode</span>
                    Tecnologia
                  </div>
                  <h2 className="font-['Plus_Jakarta_Sans',sans-serif] font-extrabold text-2xl sm:text-3xl text-slate-900 dark:text-white mb-3">
                    Tecnologia que Transforma a Educação
                  </h2>
                  <p className="text-slate-500 dark:text-slate-400 max-w-xl mx-auto text-sm sm:text-base">
                    Combinamos as melhores ferramentas de inteligência artificial com uma base curricular robusta e atualizada.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">

                  {/* Tech Card 1 — Gemini AI */}
                  <div className="hover-card-stitch group relative bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm hover:shadow-xl transition-all duration-300">
                    <div className="absolute inset-0 bg-gradient-to-br from-indigo-50/80 via-transparent to-transparent dark:from-indigo-950/30 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none" />
                    <div className="relative p-7 flex flex-col gap-4">
                      <div className="w-14 h-14 rounded-2xl bg-indigo-100 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-400 flex items-center justify-center transition-all duration-300 group-hover:scale-110 group-hover:bg-indigo-600 group-hover:text-white shadow-xs">
                        <span className="material-symbols-outlined text-[28px]">smart_toy</span>
                      </div>
                      <div>
                        <div className="flex items-center gap-2 mb-2">
                          <h3 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-lg text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">Google Gemini AI</h3>
                          <span className="px-2 py-0.5 bg-indigo-100 dark:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300 text-[10px] font-bold rounded-full uppercase">Core</span>
                        </div>
                        <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">Motor de IA generativa de última geração, especializado na criação de conteúdo pedagógico contextualizado, sequências didáticas e avaliações formativas.</p>
                      </div>
                    </div>
                  </div>

                  {/* Tech Card 2 — Base BNCC */}
                  <div className="hover-card-stitch group relative bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm hover:shadow-xl transition-all duration-300">
                    <div className="absolute inset-0 bg-gradient-to-br from-emerald-50/80 via-transparent to-transparent dark:from-emerald-950/30 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none" />
                    <div className="relative p-7 flex flex-col gap-4">
                      <div className="w-14 h-14 rounded-2xl bg-emerald-100 dark:bg-emerald-950/70 text-emerald-600 dark:text-emerald-400 flex items-center justify-center transition-all duration-300 group-hover:scale-110 group-hover:bg-emerald-600 group-hover:text-white shadow-xs">
                        <span className="material-symbols-outlined text-[28px]">database</span>
                      </div>
                      <div>
                        <div className="flex items-center gap-2 mb-2">
                          <h3 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-lg text-slate-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">Base BNCC Completa</h3>
                          <span className="px-2 py-0.5 bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold rounded-full uppercase">1.739</span>
                        </div>
                        <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">1.739 habilidades catalogadas da Educação Infantil ao Ensino Médio, incluindo o Complemento de Computação (CNE/CP 2022) e Diretrizes exclusivas do RN (SEEC/RN).</p>
                      </div>
                    </div>
                  </div>

                  {/* Tech Card 3 — RAG */}
                  <div className="hover-card-stitch group relative bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm hover:shadow-xl transition-all duration-300">
                    <div className="absolute inset-0 bg-gradient-to-br from-amber-50/80 via-transparent to-transparent dark:from-amber-950/30 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none" />
                    <div className="relative p-7 flex flex-col gap-4">
                      <div className="w-14 h-14 rounded-2xl bg-amber-100 dark:bg-amber-950/70 text-amber-600 dark:text-amber-400 flex items-center justify-center transition-all duration-300 group-hover:scale-110 group-hover:bg-amber-600 group-hover:text-white shadow-xs">
                        <span className="material-symbols-outlined text-[28px]">upload_file</span>
                      </div>
                      <div>
                        <div className="flex items-center gap-2 mb-2">
                          <h3 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-lg text-slate-900 dark:text-white group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors">RAG Pedagógico</h3>
                          <span className="px-2 py-0.5 bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-300 text-[10px] font-bold rounded-full uppercase">Beta</span>
                        </div>
                        <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">Faça upload dos seus materiais didáticos em PDF e a IA os utiliza como contexto para personalizar e enriquecer cada plano de aula gerado.</p>
                      </div>
                    </div>
                  </div>

                </div>
              </div>

              {/* PARTE C — CTA Banner com gradiente roxo elegante */}
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-20">
                <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#1e085a] via-[#3b1291] to-[#0284c7] p-10 md:p-14 text-white shadow-2xl">
                  {/* Orbs decorativos de fundo */}
                  <div className="absolute -top-20 -right-20 w-72 h-72 bg-white/5 rounded-full blur-3xl pointer-events-none" />
                  <div className="absolute -bottom-16 -left-16 w-56 h-56 bg-sky-400/10 rounded-full blur-3xl pointer-events-none" />

                  <div className="relative z-10 flex flex-col lg:flex-row items-center justify-between gap-8">
                    {/* Textos */}
                    <div className="text-center lg:text-left max-w-xl">
                      <div className="inline-flex items-center gap-2 px-3 py-1 bg-white/15 backdrop-blur-md rounded-full text-xs font-bold text-sky-200 mb-4 border border-white/20">
                        <span className="material-symbols-outlined text-[14px]">rocket_launch</span>
                        Transforme sua prática docente
                      </div>
                      <h2 className="font-['Plus_Jakarta_Sans',sans-serif] font-extrabold text-2xl sm:text-3xl lg:text-4xl tracking-tight mb-3">
                        Pronto para elevar sua{' '}
                        <span className="text-sky-300">pedagogia ao próximo nível?</span>
                      </h2>
                      <p className="text-white/75 text-base leading-relaxed">
                        Junte-se a milhares de educadores brasileiros que já usam o EduPlan AI para criar planos de aula incríveis em minutos.
                      </p>
                    </div>

                    {/* Ações */}
                    <div className="flex flex-col sm:flex-row items-center gap-3 flex-shrink-0">
                      <button
                        onClick={() => setCurrentView('dashboard')}
                        className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl bg-white text-indigo-950 font-bold text-sm hover:bg-slate-100 shadow-lg hover:shadow-white/20 hover:-translate-y-0.5 active:scale-95 transition-all duration-200"
                      >
                        <span className="material-symbols-outlined text-[18px]">school</span>
                        Acessar Área do Professor
                      </button>
                      <button
                        onClick={() => setCurrentView('explorer')}
                        className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/30 backdrop-blur-md font-semibold text-sm hover:-translate-y-0.5 active:scale-95 transition-all duration-200"
                      >
                        <span className="material-symbols-outlined text-[18px]">explore</span>
                        Explorar Habilidades
                      </button>
                    </div>
                  </div>
                </div>
              </div>

            </section>

            {/* FOOTER */}
            <footer className="mt-auto border-t border-slate-200 dark:border-slate-800 py-8 bg-white dark:bg-slate-950">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
                <div className="flex flex-wrap items-center gap-2.5">
                  <EduPlanLogo size="sm" onClick={() => setCurrentView('landing')} />
                  <span>• © 2026 EduPlan AI</span>
                  <span className="hidden sm:inline text-slate-300 dark:text-slate-700">|</span>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-bold border border-indigo-200/70 dark:border-indigo-800/60 shadow-xs">
                    <span className="material-symbols-outlined text-[15px] text-indigo-600 dark:text-indigo-400">verified</span>
                    Produzido pelo NATE da 2ª DIREC
                  </span>
                </div>
                <div className="flex items-center gap-6">
                  <span className="text-slate-400 dark:text-slate-500">SEEC / RN • Diretrizes de Computação &amp; BNCC</span>
                </div>
              </div>
            </footer>
          </div>
        )}

                {/* ------------------------------------------------------------ */}
        {/* TELA 2: DASHBOARD (Área do Professor - Mobile PWA Style)   */}
        {/* ------------------------------------------------------------ */}
        {currentView === 'dashboard' && (
          <div key="dashboard-view" className="flex-1 flex flex-col w-full bg-slate-50 text-slate-900 pb-20">
            
            {/* Top Navigation (Mobile PWA Style) - Only visible on small screens since sidebar covers desktop */}
            <header className="glass-header sticky top-0 z-50 px-4 py-3 flex justify-between items-center w-full md:hidden" style={{background: 'rgba(255, 255, 255, 0.85)', backdropFilter: 'blur(12px)', borderBottom: '1px solid rgba(228, 228, 231, 0.5)'}}>
              <div className="flex items-center gap-2">
                <div className="bg-[#3525cd] text-white p-1.5 rounded-xl">
                  <span className="material-symbols-outlined" style={{fontVariationSettings: "'FILL' 1"}}>menu_book</span>
                </div>
                <div className="flex flex-col leading-tight">
                  <span className="font-['Plus_Jakarta_Sans',sans-serif] font-black text-[#3525cd] text-lg tracking-tight">EduPlan AI</span>
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider bg-slate-200 px-1.5 py-0.5 rounded w-max">PWA</span>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <button className="p-2 rounded-full hover:bg-slate-200 transition-colors text-slate-600">
                  <span className="material-symbols-outlined">light_mode</span>
                </button>
                <button className="bg-gradient-to-r from-[#3525cd] to-indigo-700 text-white text-sm font-bold py-1.5 px-3.5 rounded-full shadow-sm transition-all active:scale-95 flex items-center gap-1">
                  <span className="material-symbols-outlined text-[18px]">download</span>
                  <span className="hidden sm:inline">Instalar</span>
                </button>
              </div>
            </header>

            {/* Main Canvas */}
            <main className="px-4 py-6 max-w-5xl mx-auto space-y-6 w-full">
              {/* Install PWA Banner */}
              <section className="bg-gradient-to-br from-indigo-50 to-indigo-100 border border-indigo-200 rounded-3xl p-5 flex flex-col sm:flex-row gap-4 items-center sm:items-start justify-between shadow-sm relative overflow-hidden">
                <div className="absolute -right-10 -top-10 w-32 h-32 bg-indigo-200 rounded-full mix-blend-multiply blur-2xl opacity-50"></div>
                <div className="flex items-start gap-4 z-10">
                  <div className="bg-white p-2.5 rounded-2xl shadow-sm text-[#3525cd] flex-shrink-0">
                    <span className="material-symbols-outlined text-3xl">add_to_home_screen</span>
                  </div>
                  <div>
                    <h2 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-indigo-900 text-base mb-1">Instale o EduPlan AI</h2>
                    <p className="text-sm text-indigo-800 leading-relaxed">Adicione à sua tela inicial para acesso instantâneo e <strong>offline</strong> a 1.717 habilidades BNCC!</p>
                  </div>
                </div>
                <button className="w-full sm:w-auto flex-shrink-0 bg-[#3525cd] hover:bg-indigo-700 text-white font-bold text-sm py-2.5 px-5 rounded-full shadow-md transition-transform active:scale-95 z-10 whitespace-nowrap">
                  Instalar Agora
                </button>
              </section>

              {/* Quick Action Grid (Bento Style) */}
              <section>
                <h3 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-slate-800 text-lg mb-3 px-1">Ações Rápidas</h3>
                <div className="grid grid-cols-2 gap-3">
                  {/* Action 1 */}
                  <button onClick={() => setCurrentView('explorer')} className="bg-white rounded-3xl p-4 flex flex-col items-center justify-center gap-3 shadow-sm border border-slate-100 hover:shadow-md transition-all active:scale-95 aspect-square relative overflow-hidden group">
                    <div className="w-12 h-12 rounded-2xl bg-cyan-100 text-cyan-600 flex items-center justify-center group-hover:scale-110 transition-transform">
                      <span className="material-symbols-outlined text-2xl" style={{fontVariationSettings: "'FILL' 1"}}>explore</span>
                    </div>
                    <span className="font-bold text-slate-800 text-sm text-center">Explorar BNCC</span>
                  </button>
                  {/* Action 2 (Featured) */}
                  <button onClick={() => setCurrentView('novo_plano')} className="bg-[#3525cd] text-white rounded-3xl p-4 flex flex-col items-center justify-center gap-3 shadow-md shadow-indigo-200 hover:shadow-lg transition-all active:scale-95 aspect-square relative overflow-hidden group">
                    <div className="absolute inset-0 bg-gradient-to-br from-white/10 to-transparent"></div>
                    <div className="absolute top-2 right-2 bg-white/20 backdrop-blur-sm px-2 py-0.5 rounded-full text-[9px] font-bold tracking-wide">BACKWARD DESIGN</div>
                    <div className="w-12 h-12 rounded-2xl bg-white/20 text-white flex items-center justify-center group-hover:scale-110 transition-transform z-10 mt-2">
                      <span className="material-symbols-outlined text-2xl">auto_awesome</span>
                    </div>
                    <span className="font-bold text-white text-sm text-center z-10">Novo Plano IA</span>
                  </button>
                  {/* Action 3 */}
                  <button onClick={() => setCurrentView('saved_plans')} className="bg-white rounded-3xl p-4 flex flex-col items-center justify-center gap-3 shadow-sm border border-slate-100 hover:shadow-md transition-all active:scale-95 aspect-[4/3] sm:aspect-square">
                    <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center">
                      <span className="material-symbols-outlined text-2xl" style={{fontVariationSettings: "'FILL' 1"}}>folder</span>
                    </div>
                    <span className="font-bold text-slate-800 text-sm text-center">Meus Planos</span>
                  </button>
                  {/* Action 4 */}
                  <button onClick={() => setCurrentView('second_brain')} className="bg-white rounded-3xl p-4 flex flex-col items-center justify-center gap-3 shadow-sm border border-slate-100 hover:shadow-md transition-all active:scale-95 aspect-[4/3] sm:aspect-square">
                    <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center">
                      <span className="material-symbols-outlined text-2xl" style={{fontVariationSettings: "'FILL' 1"}}>group</span>
                    </div>
                    <span className="font-bold text-slate-800 text-sm text-center">Caderno &amp; Turmas</span>
                  </button>
                </div>
              </section>

              {/* Recent Plans (Swipeable) */}
              <section>
                <div className="flex justify-between items-center mb-3 px-1">
                  <h3 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-slate-800 text-lg">Planos Recentes</h3>
                  <button onClick={() => setCurrentView('saved_plans')} className="text-[#3525cd] text-sm font-semibold hover:underline">Ver todos</button>
                </div>
                {/* Horizontal scroll container */}
                <div className="flex overflow-x-auto gap-4 pb-4 no-scrollbar -mx-4 px-4 snap-x snap-mandatory" style={{scrollbarWidth: 'none', msOverflowStyle: 'none'}}>
                  
                  {savedPlans && savedPlans.length > 0 ? savedPlans.slice(0, 3).map((plan, idx) => (
                    <div key={idx} className="snap-center shrink-0 w-[85vw] sm:w-[400px] bg-white rounded-3xl shadow-sm border border-slate-100 p-5 flex flex-col">
                      <div className="flex justify-between items-start mb-4">
                        <div>
                          <div className="flex items-center gap-2 mb-1">
                            <span className="bg-slate-100 text-slate-600 text-xs font-semibold px-2 py-0.5 rounded-lg">{plan.serie || 'Anos Finais'}</span>
                            <span className="text-slate-300">•</span>
                            <span className="bg-indigo-50 text-indigo-700 text-xs font-semibold px-2 py-0.5 rounded-lg">{plan.disciplina || 'Componente'}</span>
                          </div>
                          <h4 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-slate-900 text-base leading-tight mt-2">{plan.tema || 'Plano de Aula'}</h4>
                        </div>
                        <button className="text-slate-400 hover:text-[#3525cd] p-1">
                          <span className="material-symbols-outlined">more_vert</span>
                        </button>
                      </div>
                      <div className="flex items-center gap-4 text-xs font-medium text-slate-500 mb-5">
                        <div className="flex items-center gap-1">
                          <span className="material-symbols-outlined text-[16px]">schedule</span>
                          {plan.duracao || '100 min'}
                        </div>
                        <div className="flex items-center gap-1">
                          <span className="material-symbols-outlined text-[16px]">check_circle</span>
                          {plan.habilidades && plan.habilidades.length > 0 ? plan.habilidades[0].split(':')[0] : 'BNCC'}
                        </div>
                      </div>
                      <div className="mt-auto grid grid-cols-2 gap-2">
                        <button onClick={() => viewPlanDetail(plan)} className="col-span-2 flex items-center justify-center gap-2 bg-indigo-50 text-indigo-700 border border-indigo-200 py-2.5 px-3 rounded-xl font-bold text-xs hover:bg-indigo-100 transition-colors active:scale-95">
                          <span className="material-symbols-outlined text-[18px]">visibility</span>
                          Ver Plano Completo
                        </button>
                      </div>
                    </div>
                  )) : (
                    <div className="snap-center shrink-0 w-[85vw] sm:w-[400px] bg-white rounded-3xl shadow-sm border border-slate-100 p-5 flex flex-col justify-center items-center opacity-75">
                      <span className="material-symbols-outlined text-4xl text-slate-300 mb-2">folder_off</span>
                      <p className="text-slate-500 text-sm font-semibold">Nenhum plano salvo ainda.</p>
                      <button onClick={() => setCurrentView('novo_plano')} className="mt-2 text-[#3525cd] text-sm font-bold">Criar um plano agora</button>
                    </div>
                  )}

                </div>
              </section>
            </main>
          </div>
        )}

        {/* ------------------------------------------------------------ */}
        {/* TELA 3: NOVO PLANO (Formulário Inteligente Estilo Stitch) */}
        {/* ------------------------------------------------------------ */}
        {currentView === 'novo_plano' && (
          <div key="novo-plano-view" className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-8 w-full space-y-8">
            
            {/* Header Banner com Gradiente Stitch (Fixo no Topo) */}
            <div className="sticky top-0 z-40 -mt-6 md:-mt-8 pt-6 md:pt-8 pb-4 bg-slate-50/95 dark:bg-slate-950/95 backdrop-blur-xl -mx-4 sm:-mx-6 lg:-mx-8 px-4 sm:px-6 lg:px-8">
              <div className="relative rounded-[24px] overflow-hidden bg-gradient-to-r from-[#1e085a] via-[#3b1291] to-[#0284c7] p-6 md:p-8 text-white shadow-xl border border-white/20">
                <div className="inline-flex items-center gap-2 px-3 py-1 bg-white/15 backdrop-blur-md rounded-full text-xs font-semibold text-sky-200 mb-3 border border-white/20">
                  <span className="material-symbols-outlined text-[16px]">auto_fix_high</span>
                  <span>IA Pedagógica Especializada</span>
                </div>
                <h2 className="font-['Plus_Jakarta_Sans',sans-serif] font-extrabold text-2xl md:text-3xl tracking-tight text-white mb-2">
                  Gerador de Plano de Aula Inteligente
                </h2>
                <p className="text-white/80 text-sm md:text-base leading-relaxed max-w-2xl">
                  Preencha os dados essenciais da aula. Nossa IA integrará automaticamente as habilidades e metodologias ativas alinhadas à BNCC e Diretrizes do RN.
                </p>
              </div>
            </div>

            <form onSubmit={handleGeneratePlan} className="space-y-6">
              {/* Card 1: Contexto da Aula */}
              <div className="bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-6 shadow-xs space-y-6">
                <div className="flex items-center gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
                  <div className="w-10 h-10 rounded-xl bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-300 flex items-center justify-center">
                    <span className="material-symbols-outlined text-[20px]">school</span>
                  </div>
                  <div>
                    <h3 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-lg text-slate-900 dark:text-white">
                      1. Contexto Escolar
                    </h3>
                    <p className="text-xs text-slate-500">Defina o ano e componente curricular.</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {/* Seletor Unificado de Turma do Caderno Pedagógico */}
                  <div className="md:col-span-2 p-4 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/40 border border-indigo-200/80 dark:border-indigo-800/60 space-y-2 shadow-xs">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-bold text-indigo-950 dark:text-indigo-200 uppercase tracking-wider flex items-center gap-1.5">
                        <span className="material-symbols-outlined text-[16px] text-indigo-600 dark:text-indigo-400">psychology</span>
                        <span>Vincular à Turma do Caderno Pedagógico (Sincronização Oficial)</span>
                      </label>
                      {novoPlanoForm.class_id && (
                        <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                          <span>Turma Vinculada</span>
                        </span>
                      )}
                    </div>
                    
                    <select
                      value={novoPlanoForm.class_id || ''}
                      onChange={e => {
                        const cid = e.target.value;
                        if (!cid) {
                          setNovoPlanoForm(prev => ({ ...prev, class_id: '', class_name: '' }));
                        } else {
                          const targetClass = classesList.find(c => c.id === cid);
                          if (targetClass) {
                            setNovoPlanoForm(prev => ({
                              ...prev,
                              class_id: targetClass.id,
                              class_name: targetClass.name,
                              serie: targetClass.grade || prev.serie,
                              disciplina: targetClass.subject || prev.disciplina
                            }));
                            setTurmaDescricao(`Turma: ${targetClass.name} (${targetClass.students_count || 25} alunos, turno ${targetClass.shift || 'Matutino'}). Requisitos DUA: ${targetClass.aee_notes || ''} | Estilo Didático: ${targetClass.pedagogical_style || ''}`);
                            if (targetClass.taught_skills && targetClass.taught_skills.length > 0) {
                              setBasket(targetClass.taught_skills);
                            }
                            showNotification(`Turma "${targetClass.name}" selecionada e sincronizada! ✨`);
                          }
                        }
                      }}
                      className="w-full bg-white dark:bg-slate-900 border border-indigo-300 dark:border-indigo-700/80 rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-600 outline-none cursor-pointer transition shadow-2xs"
                    >
                      <option value="">-- Nenhuma Turma Específica (Plano Geral) --</option>
                      {classesList.map(cls => (
                        <option key={cls.id} value={cls.id}>
                          🏫 {cls.name} • {cls.subject} ({cls.grade}) - {cls.students_count || 25} alunos
                        </option>
                      ))}
                    </select>

                    <p className="text-[11px] text-indigo-800/80 dark:text-indigo-300/80">
                      💡 Ao selecionar uma turma cadastrada, a série, disciplina, perfil de inclusão DUA e habilidades são preenchidos automaticamente.
                    </p>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2 block">
                      Etapa / Ano Escolar
                    </label>
                    <select 
                      value={novoPlanoForm.serie}
                      onChange={e => setNovoPlanoForm({ ...novoPlanoForm, serie: e.target.value })}
                      className="w-full bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-600 outline-none transition-all"
                    >
                      <optgroup label="Educação Infantil">
                        <option value="Bebês (0 a 1 ano e 6 meses)">Bebês (0 a 1 ano e 6 meses)</option>
                        <option value="Crianças bem pequenas (1 a 3 anos)">Crianças bem pequenas (1 a 3 anos)</option>
                        <option value="Crianças pequenas (4 a 5 anos)">Crianças pequenas (4 a 5 anos)</option>
                      </optgroup>
                      <optgroup label="Ensino Fundamental - Anos Iniciais">
                        <option value="1º Ano - Ensino Fundamental">1º Ano - Ensino Fundamental</option>
                        <option value="2º Ano - Ensino Fundamental">2º Ano - Ensino Fundamental</option>
                        <option value="3º Ano - Ensino Fundamental">3º Ano - Ensino Fundamental</option>
                        <option value="4º Ano - Ensino Fundamental">4º Ano - Ensino Fundamental</option>
                        <option value="5º Ano - Ensino Fundamental">5º Ano - Ensino Fundamental</option>
                      </optgroup>
                      <optgroup label="Ensino Fundamental - Anos Finais">
                        <option value="6º Ano - Ensino Fundamental">6º Ano - Ensino Fundamental</option>
                        <option value="7º Ano - Ensino Fundamental">7º Ano - Ensino Fundamental</option>
                        <option value="8º Ano - Ensino Fundamental">8º Ano - Ensino Fundamental</option>
                        <option value="9º Ano - Ensino Fundamental">9º Ano - Ensino Fundamental</option>
                      </optgroup>
                      <optgroup label="Ensino Médio">
                        <option value="1ª Série - Ensino Médio">1ª Série - Ensino Médio</option>
                        <option value="2ª Série - Ensino Médio">2ª Série - Ensino Médio</option>
                        <option value="3ª Série - Ensino Médio">3ª Série - Ensino Médio</option>
                      </optgroup>
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2 block">
                      Componente Curricular
                    </label>
                    <select 
                      value={novoPlanoForm.disciplina}
                      onChange={e => setNovoPlanoForm({ ...novoPlanoForm, disciplina: e.target.value })}
                      className="w-full bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-600 outline-none transition-all"
                    >
                      <option value="Arte">Arte</option>
                      <option value="Biologia">Biologia</option>
                      <option value="Ciências da Natureza">Ciências da Natureza</option>
                      <option value="Computação">Computação</option>
                      <option value="Educação Física">Educação Física</option>
                      <option value="Ensino Religioso">Ensino Religioso</option>
                      <option value="Filosofia">Filosofia</option>
                      <option value="Física">Física</option>
                      <option value="Geografia">Geografia</option>
                      <option value="História">História</option>
                      <option value="Língua Espanhola">Língua Espanhola</option>
                      <option value="Língua Inglesa">Língua Inglesa</option>
                      <option value="Língua Portuguesa">Língua Portuguesa</option>
                      <option value="Matemática">Matemática</option>
                      <option value="Química">Química</option>
                      <option value="Sociologia">Sociologia</option>
                    </select>
                  </div>

                  <div className="md:col-span-2">
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2 block">
                      Tema da Aula
                    </label>
                    <input 
                      type="text"
                      value={novoPlanoForm.tema}
                      onChange={e => setNovoPlanoForm({ ...novoPlanoForm, tema: e.target.value })}
                      className="w-full bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-600 outline-none transition-all"
                      placeholder="Ex: Introdução a Algoritmos e Resolução de Problemas"
                      required
                    />
                  </div>
                </div>
              </div>

              {/* Card 2: Habilidades BNCC */}
              <div className="bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-6 shadow-xs space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-300 flex items-center justify-center">
                      <span className="material-symbols-outlined text-[20px]">account_tree</span>
                    </div>
                    <div>
                      <h3 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-lg text-slate-900 dark:text-white">
                        2. Habilidades da BNCC & RN
                      </h3>
                      <p className="text-xs text-slate-500">Códigos selecionados para ancorar este plano.</p>
                    </div>
                  </div>

                  <button 
                    type="button"
                    onClick={() => setCurrentView('explorer')}
                    className="text-xs font-bold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60 px-3.5 py-2 rounded-xl hover:bg-indigo-100 transition-colors flex items-center gap-1.5"
                  >
                    <span className="material-symbols-outlined text-[16px]">travel_explore</span>
                    <span>Abrir Catálogo</span>
                  </button>
                </div>

                <div>
                  {basket.length === 0 ? (
                    <div className="p-6 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-center">
                      <p className="text-slate-500 text-xs sm:text-sm mb-3">Nenhuma habilidade adicionada à cesta ainda.</p>
                      <button 
                        type="button"
                        onClick={() => setCurrentView('explorer')}
                        className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-xl text-xs font-bold shadow-sm transition-all"
                      >
                        Explorar Habilidades BNCC
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {basket.map(code => (
                        <span 
                          key={code}
                          className="inline-flex items-center gap-1.5 bg-indigo-50 dark:bg-indigo-950/80 text-indigo-700 dark:text-indigo-300 font-mono text-xs font-bold px-3 py-1.5 rounded-lg border border-indigo-200 dark:border-indigo-800 shadow-xs"
                        >
                          <span>{code}</span>
                          <button 
                            type="button" 
                            onClick={() => toggleBasket(code)}
                            className="hover:text-red-500 transition-colors"
                          >
                            <span className="material-symbols-outlined text-[15px]">close</span>
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Card 3: Metodologia e RAG */}
              <div className="bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-6 shadow-xs space-y-6">
                <div className="flex items-center gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
                  <div className="w-10 h-10 rounded-xl bg-pink-100 dark:bg-pink-950/60 text-pink-600 dark:text-pink-300 flex items-center justify-center">
                    <span className="material-symbols-outlined text-[20px]">psychology</span>
                  </div>
                  <div>
                    <h3 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-lg text-slate-900 dark:text-white">
                      3. Estratégia Pedagógica & RAG
                    </h3>
                    <p className="text-xs text-slate-500">Metodologias e upload de documentos para contexto.</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {/* Dropdown 1: Duração Prevista (Presets & Carga Horária) */}
                  <div className="relative" ref={durationDropdownRef}>
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2 flex items-center justify-between">
                      <span className="flex items-center gap-1.5">
                        <span className="material-symbols-outlined text-[15px] text-amber-500">schedule</span>
                        Duração Prevista
                      </span>
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 border border-amber-200/60 dark:border-amber-800/60">
                        {novoPlanoForm.duracao || 50} min
                      </span>
                    </label>

                    {/* Botão Trigger Customizado */}
                    {(() => {
                      const currentDur = getDurationInfo(novoPlanoForm.duracao);
                      return (
                        <button
                          type="button"
                          onClick={() => {
                            setIsDurationDropdownOpen(!isDurationDropdownOpen);
                            setIsMethodologyDropdownOpen(false);
                          }}
                          className={`w-full text-left bg-slate-50 dark:bg-slate-800/90 border ${
                            isDurationDropdownOpen 
                              ? 'border-indigo-500 ring-2 ring-indigo-500/20 dark:ring-indigo-500/30' 
                              : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
                          } rounded-xl px-3.5 py-2.5 transition-all flex items-center justify-between gap-2 shadow-xs group cursor-pointer h-[60px]`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="text-lg shrink-0 select-none">{currentDur.emoji}</span>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="font-bold text-sm text-slate-900 dark:text-white truncate">
                                  {currentDur.sublabel || `${currentDur.minutos} minutos`}
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                {currentDur.descricao || `${currentDur.minutos} min`}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0 text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-300 transition-colors">
                            <span className={`material-symbols-outlined text-[20px] transition-transform duration-200 ${isDurationDropdownOpen ? 'rotate-180 text-indigo-600 dark:text-indigo-400' : ''}`}>
                              expand_more
                            </span>
                          </div>
                        </button>
                      );
                    })()}

                    {/* Menu Suspenso de Duração com Presets e Input Personalizado */}
                    {isDurationDropdownOpen && (
                      <div className="absolute z-50 left-0 right-0 top-full mt-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150 p-2 max-h-[380px] overflow-y-auto">
                        <div className="px-3 py-2 border-b border-slate-100 dark:border-slate-800/80 mb-1.5 flex items-center justify-between">
                          <span className="text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                            Carga Horária
                          </span>
                          <span className="text-[11px] text-amber-600 dark:text-amber-400 font-semibold">
                            Presets Sugeridos
                          </span>
                        </div>
                        
                        <div className="space-y-1">
                          {DURATION_PRESETS.map((preset) => {
                            const isSelected = parseInt(novoPlanoForm.duracao, 10) === preset.minutos;
                            return (
                              <button
                                key={preset.minutos}
                                type="button"
                                onClick={() => {
                                  setNovoPlanoForm({ ...novoPlanoForm, duracao: preset.minutos });
                                  setIsDurationDropdownOpen(false);
                                }}
                                className={`w-full text-left px-3 py-2.5 rounded-xl transition-all flex items-start gap-3 cursor-pointer ${
                                  isSelected
                                    ? 'bg-amber-50/90 dark:bg-amber-950/60 border border-amber-200/80 dark:border-amber-800/80 shadow-xs'
                                    : 'hover:bg-slate-50 dark:hover:bg-slate-800/60 border border-transparent'
                                }`}
                              >
                                <span className="text-xl shrink-0 mt-0.5 select-none">{preset.emoji}</span>
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className={`text-sm font-bold ${
                                      isSelected 
                                        ? 'text-amber-950 dark:text-amber-200' 
                                        : 'text-slate-900 dark:text-white'
                                    }`}>
                                      {preset.aulas} ({preset.tipo})
                                    </span>
                                    {isSelected && (
                                      <span className="material-symbols-outlined text-amber-600 dark:text-amber-400 text-[18px] shrink-0">
                                        check_circle
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                                    {preset.descricao}
                                  </p>
                                </div>
                              </button>
                            );
                          })}
                        </div>

                        {/* Opção de Tempo Manual / Customizado */}
                        <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800/80 px-2">
                          <label className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1.5 block">
                            Outra duração (digite em minutos):
                          </label>
                          <div className="flex items-center gap-2">
                            <input
                              type="number"
                              min="10"
                              max="600"
                              step="5"
                              value={novoPlanoForm.duracao}
                              onChange={(e) => setNovoPlanoForm({ ...novoPlanoForm, duracao: e.target.value })}
                              placeholder="Ex: 80"
                              className="flex-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-900 dark:text-white outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
                              onClick={(e) => e.stopPropagation()}
                            />
                            <button
                              type="button"
                              onClick={() => setIsDurationDropdownOpen(false)}
                              className="px-3 py-1.5 bg-slate-200 dark:bg-slate-700 hover:bg-indigo-600 hover:text-white dark:hover:bg-indigo-600 text-slate-700 dark:text-slate-200 rounded-lg text-xs font-semibold transition-all cursor-pointer"
                            >
                              OK
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Dropdown 2: Abordagem Metodológica (8 Macroabordagens) */}
                  <div className="relative" ref={methodologyDropdownRef}>
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2 flex items-center justify-between">
                      <span className="flex items-center gap-1.5">
                        <span className="material-symbols-outlined text-[15px] text-indigo-500">psychology</span>
                        Abordagem Metodológica
                      </span>
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 border border-indigo-200/60 dark:border-indigo-800/60">
                        8 Macroabordagens
                      </span>
                    </label>

                    {/* Botão Trigger Customizado */}
                    {(() => {
                      const currentMethod = getMethodologyInfo(novoPlanoForm.metodologia);
                      return (
                        <button
                          type="button"
                          onClick={() => {
                            setIsMethodologyDropdownOpen(!isMethodologyDropdownOpen);
                            setIsDurationDropdownOpen(false);
                          }}
                          className={`w-full text-left bg-slate-50 dark:bg-slate-800/90 border ${
                            isMethodologyDropdownOpen 
                              ? 'border-indigo-500 ring-2 ring-indigo-500/20 dark:ring-indigo-500/30' 
                              : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
                          } rounded-xl px-3.5 py-2.5 transition-all flex items-center justify-between gap-2 shadow-xs group cursor-pointer h-[60px]`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="text-lg shrink-0 select-none">{currentMethod.emoji}</span>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="font-bold text-sm text-slate-900 dark:text-white truncate">
                                  {currentMethod.nome}
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                {currentMethod.exemplos}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0 text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-300 transition-colors">
                            <span className={`material-symbols-outlined text-[20px] transition-transform duration-200 ${isMethodologyDropdownOpen ? 'rotate-180 text-indigo-600 dark:text-indigo-400' : ''}`}>
                              expand_more
                            </span>
                          </div>
                        </button>
                      );
                    })()}

                    {/* Menu Suspenso / Dropdown Rico com as 8 Macroabordagens e Exemplos */}
                    {isMethodologyDropdownOpen && (
                      <div className="absolute z-50 left-0 right-0 top-full mt-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150 p-2 max-h-[380px] overflow-y-auto">
                        <div className="px-3 py-2 border-b border-slate-100 dark:border-slate-800/80 mb-1 flex items-center justify-between">
                          <span className="text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                            Macroabordagem Didática
                          </span>
                          <span className="text-[11px] text-indigo-600 dark:text-indigo-400 font-semibold">
                            BNCC &amp; Inovação
                          </span>
                        </div>
                        <div className="space-y-1">
                          {MACRO_ABORDAGENS.map((method) => {
                            const isSelected = novoPlanoForm.metodologia === method.id || 
                              (novoPlanoForm.metodologia === 'metodologias_ativas' && method.id === 'ativa') ||
                              (novoPlanoForm.metodologia === 'gamificada_maker' && method.id === 'maker') ||
                              (novoPlanoForm.metodologia === 'expositiva_dialogada' && method.id === 'problematizadora');
                            return (
                              <button
                                key={method.id}
                                type="button"
                                onClick={() => {
                                  setNovoPlanoForm({ ...novoPlanoForm, metodologia: method.id });
                                  setIsMethodologyDropdownOpen(false);
                                }}
                                className={`w-full text-left px-3 py-2.5 rounded-xl transition-all flex items-start gap-3 cursor-pointer ${
                                  isSelected
                                    ? 'bg-indigo-50/90 dark:bg-indigo-950/60 border border-indigo-200/80 dark:border-indigo-800/80 shadow-xs'
                                    : 'hover:bg-slate-50 dark:hover:bg-slate-800/60 border border-transparent'
                                }`}
                              >
                                <span className="text-xl shrink-0 mt-0.5 select-none">{method.emoji}</span>
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className={`text-sm font-bold ${
                                      isSelected 
                                        ? 'text-indigo-950 dark:text-indigo-200' 
                                        : 'text-slate-900 dark:text-white'
                                    }`}>
                                      {method.nome}
                                    </span>
                                    {isSelected && (
                                      <span className="material-symbols-outlined text-indigo-600 dark:text-indigo-400 text-[18px] shrink-0">
                                        check_circle
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                                    <span className="font-semibold text-slate-600 dark:text-slate-300">Exemplos: </span>
                                    {method.exemplos}
                                  </p>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Dropzone / Upload de PDF RAG Enriquecido (OpenDataLoader) */}
                  <div className="md:col-span-2 p-5 bg-gradient-to-r from-slate-50 to-indigo-50/30 dark:from-slate-800/40 dark:to-indigo-950/20 rounded-2xl border border-slate-200/90 dark:border-slate-700 space-y-3">
                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                      <div className="flex items-start sm:items-center gap-3">
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-xs ${
                          ragDocName 
                            ? 'bg-indigo-600 text-white dark:bg-indigo-500' 
                            : 'bg-indigo-600/10 text-indigo-600 dark:text-indigo-400'
                        }`}>
                          <span className="material-symbols-outlined text-[22px]">
                            {ragDocName ? 'description' : 'upload_file'}
                          </span>
                        </div>
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <h4 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-sm text-slate-900 dark:text-white">
                              Material Complementar (RAG)
                            </h4>
                            {ragDocName && (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                                Extração RAG Ativa
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {ragDocName 
                              ? 'O conteúdo estruturado será utilizado como referência pedagógica contextual.' 
                              : 'Anexe um PDF ou documento para a IA estruturar o conteúdo e enriquecer a aula.'}
                          </p>
                        </div>
                      </div>

                      {/* Botões de Ação */}
                      <div className="flex items-center gap-2 shrink-0 self-end sm:self-center flex-wrap">
                        {ragDocName && ragDocText && (
                          <button
                            type="button"
                            onClick={() => setIsRagPreviewOpen(true)}
                            className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs px-3.5 py-2.5 rounded-xl cursor-pointer transition-all shadow-xs flex items-center gap-1.5"
                            title="Visualizar prévia do texto e tabelas extraídas"
                          >
                            <span className="material-symbols-outlined text-[16px]">visibility</span>
                            <span>Visualizar Prévia</span>
                          </button>
                        )}

                        <label className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-indigo-600 dark:text-indigo-400 hover:bg-slate-50 dark:hover:bg-slate-750 font-bold text-xs px-3.5 py-2.5 rounded-xl cursor-pointer transition-all shadow-xs flex items-center gap-2 shrink-0">
                          <span className="material-symbols-outlined text-[16px]">
                            {ragDocName ? 'swap_horiz' : 'attach_file'}
                          </span>
                          <span>{isUploadingRag ? 'Extraindo...' : ragDocName ? 'Substituir PDF' : 'Anexar PDF / Texto'}</span>
                          <input type="file" onChange={handleFileUpload} accept=".pdf,.txt,.docx" className="hidden" />
                        </label>

                        {ragDocName && (
                          <button
                            type="button"
                            onClick={handleRemoveRagDoc}
                            className="p-2.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-xl transition cursor-pointer"
                            title="Remover documento contextual"
                          >
                            <span className="material-symbols-outlined text-[18px]">delete</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Badge Enriquecido da Extração Estruturada */}
                    {ragDocName && (
                      <div className="pt-2 border-t border-slate-200/60 dark:border-slate-700/60 flex items-center gap-2 flex-wrap">
                        <div className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white/90 dark:bg-slate-800/90 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-200 border border-indigo-200/70 dark:border-indigo-800/60 shadow-2xs">
                          <span>📄 {ragDocName} • {ragDocPages || 1} {ragDocPages === 1 ? 'página' : 'páginas'} • Markdown Estruturado (RAG IA)</span>
                        </div>

                        {ragDocTables > 0 && (
                          <div className="inline-flex items-center gap-1 px-2.5 py-1 bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 rounded-xl text-xs font-bold border border-amber-200 dark:border-amber-800">
                            <span className="material-symbols-outlined text-[14px]">table_chart</span>
                            <span>{ragDocTables} {ragDocTables === 1 ? 'tabela encontrada' : 'tabelas encontradas'}</span>
                          </div>
                        )}

                        {ragDocText && (
                          <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                            ({ragDocText.length} caracteres indexados)
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* ============================================================ */}
              {/* FLUXO EM 2 ETAPAS: OBJETIVOS DE APRENDIZAGEM & DESCRIÇÃO DA TURMA */}
              {/* ============================================================ */}
              {!objectivesApproved ? (
                /* ETAPA 1: Botão Pílula Azul Arredondada */
                <div className="pt-6 flex flex-col items-center justify-center gap-3">
                  <button 
                    type="button"
                    onClick={handleGenerateObjectives}
                    disabled={isGeneratingObjectives || basket.length === 0}
                    className="bg-[#1a73e8] hover:bg-[#1557b0] text-white font-medium text-sm sm:text-base px-8 py-3.5 rounded-full flex items-center justify-center gap-2.5 shadow-md hover:shadow-lg transition-all disabled:opacity-50 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[20px]">auto_fix_high</span>
                    <span>{isGeneratingObjectives ? 'Gerando objetivos de aprendizagem com IA...' : 'Gerar objetivos de aprendizagem'}</span>
                  </button>
                  {basket.length === 0 && (
                    <p className="text-xs text-amber-600 dark:text-amber-400 font-medium">
                      ⚠️ Selecione pelo menos uma habilidade da BNCC acima para gerar os objetivos.
                    </p>
                  )}
                </div>
              ) : (
                /* ETAPA 2: Caixa de Objetivos Sugeridos + Descrição da Turma + Botão Final */
                <div className="bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-xs space-y-6 animate-fade-in">
                  
                  {/* Caixa 1: Objetivos Sugeridos com Borda Azul e Feedback */}
                  <div>
                    <label className="text-sm font-bold text-slate-800 dark:text-slate-200 mb-2 block">
                      Objetivos de aprendizagem sugeridos*
                    </label>
                    <div className="rounded-xl border-2 border-blue-600 dark:border-blue-500 bg-white dark:bg-slate-900 p-3.5 shadow-xs">
                      <textarea 
                        value={sugestedObjectives}
                        onChange={e => setSugestedObjectives(e.target.value)}
                        rows={4}
                        className="w-full bg-transparent border-0 text-slate-800 dark:text-slate-100 text-sm leading-relaxed focus:ring-0 focus:outline-none resize-y"
                        placeholder="Objetivos de aprendizagem gerados pela IA..."
                        required
                      />
                    </div>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mt-2.5">
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Sempre revise e edite os objetivos de aprendizado para que sejam específicos e relevantes para sua turma
                      </p>
                      <div className="flex items-center gap-2 shrink-0">
                        <button 
                          type="button"
                          onClick={() => setObjectivesFeedback('like')}
                          className={`p-1.5 rounded-lg border transition-colors ${objectivesFeedback === 'like' ? 'border-blue-500 bg-blue-50 text-blue-600 dark:bg-blue-950/50' : 'border-transparent text-slate-400 hover:text-slate-600'}`}
                          title="Gostei dos objetivos"
                        >
                          <span className="material-symbols-outlined text-[18px]">thumb_up</span>
                        </button>
                        <button 
                          type="button"
                          onClick={() => setObjectivesFeedback('dislike')}
                          className={`p-1.5 rounded-lg border transition-colors ${objectivesFeedback === 'dislike' ? 'border-red-500 bg-red-50 text-red-600 dark:bg-red-950/50' : 'border-transparent text-slate-400 hover:text-slate-600'}`}
                          title="Não gostei dos objetivos"
                        >
                          <span className="material-symbols-outlined text-[18px]">thumb_down</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  <hr className="border-slate-200 dark:border-slate-800 my-4" />

                  {/* Caixa 2: Descreva sua turma (opcional) */}
                  <div>
                    <label className="text-sm font-bold text-slate-800 dark:text-slate-200 mb-2 block">
                      Descreva sua turma (opcional)
                    </label>
                    <div className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-3.5">
                      <textarea 
                        value={turmaDescricao}
                        onChange={e => setTurmaDescricao(e.target.value)}
                        rows={3}
                        className="w-full bg-transparent border-0 text-slate-800 dark:text-slate-100 text-sm leading-relaxed focus:ring-0 focus:outline-none resize-y placeholder:text-slate-400"
                        placeholder="Por exemplo, tamanho, recursos disponíveis, necessidades de aprendizado, interesses"
                      />
                    </div>
                  </div>

                  {/* Botão Final: Gerar Plano de Aula com IA */}
                  <div className="pt-4 flex justify-end">
                    <button 
                      type="submit"
                      disabled={isGenerating || basket.length === 0}
                      className="bg-gradient-to-r from-primary to-indigo-600 hover:from-indigo-600 hover:to-primary text-white font-['Plus_Jakarta_Sans',sans-serif] font-bold text-base px-8 py-4 rounded-xl flex items-center justify-center gap-2.5 shadow-lg shadow-indigo-600/20 hover:shadow-indigo-600/30 hover:-translate-y-0.5 transition-all disabled:opacity-50 cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[20px]">auto_fix_high</span>
                      <span>{isGenerating ? generatingStep : 'Gerar Plano de Aula com IA'}</span>
                    </button>
                  </div>
                </div>
              )}
            </form>
          </div>
        )}

        {/* ------------------------------------------------------------ */}
        {/* TELA: EDITOR PROFISSIONAL DO PLANO DE AULA */}
        {/* ------------------------------------------------------------ */}
        {currentView === 'edit_plan' && editPlanData && (
          <div key="edit-plan-view" className="w-full flex flex-col min-h-screen bg-slate-50 dark:bg-slate-950">
            {/* Sticky Header */}
            <header className="sticky top-0 z-30 px-4 sm:px-8 py-3 pt-safe bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 flex justify-between items-center shadow-xs">
              <div className="flex items-center gap-3">
                <button
                  onClick={() => { setEditPlanData(null); setCurrentView('lesson_plan'); }}
                  className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                >
                  <span className="material-symbols-outlined text-slate-500">arrow_back</span>
                </button>
                <div>
                  <h1 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-lg text-slate-900 dark:text-white flex items-center gap-2">
                    <span className="material-symbols-outlined text-indigo-600">edit_note</span>
                    Editor do Plano de Aula
                  </h1>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Edite cada campo diretamente ou use IA para refinar
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => { setEditPlanData(null); setCurrentView('lesson_plan'); }}
                  className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleSaveFullEdit}
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition shadow-sm flex items-center gap-1.5 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[16px]">save</span>
                  Salvar Alterações
                </button>
              </div>
            </header>

            {/* Content */}
            <div className="flex-1 px-4 sm:px-8 py-6 flex justify-center">
              <div className="max-w-[900px] w-full space-y-5">

                {/* === Seção: Cabeçalho === */}
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs">
                  <h2 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-sm text-indigo-600 dark:text-indigo-400 mb-4 flex items-center gap-2">
                    <span className="material-symbols-outlined text-[18px]">info</span>
                    Informações Gerais
                  </h2>
                  {/* Tema */}
                  <div className="mb-4">
                    <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1.5">Tema / Título da Aula</label>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={editPlanData.tema || ''}
                        onChange={(e) => handleEditPlanFieldChange('tema', e.target.value)}
                        className="flex-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                      <button
                        onClick={() => handleOpenFieldModal('tema', 'Tema / Título da Aula', editPlanData.tema, 'input')}
                        className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 hover:text-indigo-600 hover:border-indigo-300 transition flex items-center gap-1 cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[14px]">edit</span>
                        Editar
                      </button>
                    </div>
                  </div>
                  {/* Grid 2x2 */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {[{key:'disciplina',label:'Disciplina / Componente'},{key:'serie',label:'Ano / Série'},{key:'duracao',label:'Duração'},{key:'metodologia',label:'Metodologia'}].map(f => (
                      <div key={f.key}>
                        <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1.5">{f.label}</label>
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={editPlanData[f.key] || ''}
                            onChange={(e) => handleEditPlanFieldChange(f.key, e.target.value)}
                            className="flex-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                          />
                          <button
                            onClick={() => handleOpenFieldModal(f.key, f.label, editPlanData[f.key], 'input')}
                            className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:bg-indigo-50 hover:text-indigo-600 hover:border-indigo-300 transition cursor-pointer"
                            title="Editar"
                          >
                            <span className="material-symbols-outlined text-[14px]">edit</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* === Seção: Visão Geral === */}
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs">
                  <div className="flex items-center justify-between mb-3">
                    <h2 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-sm text-indigo-600 dark:text-indigo-400 flex items-center gap-2">
                      <span className="material-symbols-outlined text-[18px]">visibility</span>
                      Visão Geral da Aula
                    </h2>
                    <button
                      onClick={() => handleOpenFieldModal('visao_geral', 'Visão Geral da Aula', editPlanData.visao_geral, 'textarea')}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-indigo-50 hover:text-indigo-600 hover:border-indigo-300 transition flex items-center gap-1 cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[14px]">edit</span>
                      Editar
                    </button>
                  </div>
                  <textarea
                    rows={4}
                    value={editPlanData.visao_geral || ''}
                    onChange={(e) => handleEditPlanFieldChange('visao_geral', e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
                  />
                </div>

                {/* === Seção: Materiais Necessários === */}
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs">
                  <div className="flex items-center justify-between mb-3">
                    <h2 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-sm text-indigo-600 dark:text-indigo-400 flex items-center gap-2">
                      <span className="material-symbols-outlined text-[18px]">inventory_2</span>
                      Materiais Necessários
                    </h2>
                    <button
                      onClick={() => handleEditPlanFieldChange('materiais_necessarios', [...(editPlanData.materiais_necessarios || []), ''])}
                      className="px-3 py-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:bg-indigo-100 transition flex items-center gap-1 cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[14px]">add</span>
                      Adicionar
                    </button>
                  </div>
                  <div className="space-y-2">
                    {(editPlanData.materiais_necessarios || []).map((item, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <span className="text-xs text-slate-400 w-5 text-center">{idx + 1}.</span>
                        <input
                          type="text"
                          value={item}
                          onChange={(e) => {
                            const updated = [...editPlanData.materiais_necessarios];
                            updated[idx] = e.target.value;
                            handleEditPlanFieldChange('materiais_necessarios', updated);
                          }}
                          className="flex-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                        <button
                          onClick={() => {
                            const updated = editPlanData.materiais_necessarios.filter((_, i) => i !== idx);
                            handleEditPlanFieldChange('materiais_necessarios', updated);
                          }}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 transition cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[16px]">close</span>
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* === Seção: Preparação Necessária === */}
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs">
                  <div className="flex items-center justify-between mb-3">
                    <h2 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-sm text-indigo-600 dark:text-indigo-400 flex items-center gap-2">
                      <span className="material-symbols-outlined text-[18px]">checklist</span>
                      Preparação Necessária
                    </h2>
                    <button
                      onClick={() => handleEditPlanFieldChange('preparacao_necessaria', [...(editPlanData.preparacao_necessaria || []), ''])}
                      className="px-3 py-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:bg-indigo-100 transition flex items-center gap-1 cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[14px]">add</span>
                      Adicionar
                    </button>
                  </div>
                  <div className="space-y-2">
                    {(editPlanData.preparacao_necessaria || []).map((item, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <span className="text-xs text-slate-400 w-5 text-center">{idx + 1}.</span>
                        <input
                          type="text"
                          value={item}
                          onChange={(e) => {
                            const updated = [...editPlanData.preparacao_necessaria];
                            updated[idx] = e.target.value;
                            handleEditPlanFieldChange('preparacao_necessaria', updated);
                          }}
                          className="flex-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                        <button
                          onClick={() => {
                            const updated = editPlanData.preparacao_necessaria.filter((_, i) => i !== idx);
                            handleEditPlanFieldChange('preparacao_necessaria', updated);
                          }}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 transition cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[16px]">close</span>
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* === Seção: Equívocos Comuns === */}
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs">
                  <h2 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-sm text-amber-600 dark:text-amber-400 mb-4 flex items-center gap-2">
                    <span className="material-symbols-outlined text-[18px]">warning</span>
                    Equívocos Comuns
                  </h2>
                  <div className="space-y-3">
                    {(editPlanData.equivocos_comuns || []).map((eq, idx) => (
                      <div key={idx} className="bg-amber-50/50 dark:bg-amber-950/20 rounded-xl border border-amber-200/60 dark:border-amber-800/40 p-4 space-y-3">
                        <div>
                          <label className="block text-xs font-bold text-amber-700 dark:text-amber-400 mb-1">Equívoco</label>
                          <div className="flex items-start gap-2">
                            <textarea
                              rows={2}
                              value={eq.equivoco || ''}
                              onChange={(e) => handleEditPlanFieldChange(`equivocos_comuns.${idx}.equivoco`, e.target.value)}
                              className="flex-1 bg-white dark:bg-slate-800 border border-amber-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500 resize-none"
                            />
                            <button
                              onClick={() => handleOpenFieldModal(`equivocos_comuns.${idx}.equivoco`, `Equívoco #${idx + 1}`, eq.equivoco, 'textarea')}
                              className="p-2 rounded-lg border border-amber-200 dark:border-slate-700 text-amber-600 hover:bg-amber-100 transition cursor-pointer"
                            >
                              <span className="material-symbols-outlined text-[14px]">edit</span>
                            </button>
                          </div>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-bold text-amber-700 dark:text-amber-400 mb-1">Onde Abordar</label>
                            <input
                              type="text"
                              value={eq.onde_abordar || ''}
                              onChange={(e) => handleEditPlanFieldChange(`equivocos_comuns.${idx}.onde_abordar`, e.target.value)}
                              className="w-full bg-white dark:bg-slate-800 border border-amber-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-bold text-amber-700 dark:text-amber-400 mb-1">Estratégias</label>
                            <div className="flex items-center gap-2">
                              <input
                                type="text"
                                value={eq.estrategias || ''}
                                onChange={(e) => handleEditPlanFieldChange(`equivocos_comuns.${idx}.estrategias`, e.target.value)}
                                className="flex-1 bg-white dark:bg-slate-800 border border-amber-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                              />
                              <button
                                onClick={() => handleOpenFieldModal(`equivocos_comuns.${idx}.estrategias`, `Estratégias #${idx + 1}`, eq.estrategias, 'textarea')}
                                className="p-2 rounded-lg border border-amber-200 dark:border-slate-700 text-amber-600 hover:bg-amber-100 transition cursor-pointer"
                              >
                                <span className="material-symbols-outlined text-[14px]">edit</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* === Seção: Atividades === */}
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs">
                  <h2 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-sm text-indigo-600 dark:text-indigo-400 mb-4 flex items-center gap-2">
                    <span className="material-symbols-outlined text-[18px]">school</span>
                    Atividades ({(editPlanData.atividades || []).length})
                  </h2>
                  <div className="space-y-4">
                    {(editPlanData.atividades || []).map((atv, idx) => (
                      <div key={idx} className="border-l-4 border-indigo-500 bg-indigo-50/30 dark:bg-indigo-950/20 rounded-xl border border-indigo-200 dark:border-indigo-800 p-5 space-y-4">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider">Atividade {idx + 1}</span>
                        </div>
                        {/* Título */}
                        <div>
                          <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">Título</label>
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              value={atv.titulo || ''}
                              onChange={(e) => handleEditPlanFieldChange('atividades', e.target.value, idx, 'titulo')}
                              className="flex-1 bg-white dark:bg-slate-800 border border-indigo-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                            />
                            <button
                              onClick={() => handleOpenFieldModal('atividades', `Título - Atividade ${idx + 1}`, atv.titulo, 'input', idx, 'titulo')}
                              className="p-2 rounded-lg border border-indigo-200 dark:border-slate-700 text-indigo-500 hover:bg-indigo-100 transition cursor-pointer"
                            >
                              <span className="material-symbols-outlined text-[14px]">edit</span>
                            </button>
                          </div>
                        </div>
                        {/* Visão Geral da Atividade */}
                        <div>
                          <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">Visão Geral</label>
                          <div className="flex items-start gap-2">
                            <textarea
                              rows={2}
                              value={atv.visao_geral || ''}
                              onChange={(e) => handleEditPlanFieldChange('atividades', e.target.value, idx, 'visao_geral')}
                              className="flex-1 bg-white dark:bg-slate-800 border border-indigo-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
                            />
                            <button
                              onClick={() => handleOpenFieldModal('atividades', `Visão Geral - Atividade ${idx + 1}`, atv.visao_geral, 'textarea', idx, 'visao_geral')}
                              className="p-2 rounded-lg border border-indigo-200 dark:border-slate-700 text-indigo-500 hover:bg-indigo-100 transition cursor-pointer"
                            >
                              <span className="material-symbols-outlined text-[14px]">edit</span>
                            </button>
                          </div>
                        </div>
                        {/* Descrição */}
                        <div>
                          <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">Descrição Detalhada</label>
                          <div className="flex items-start gap-2">
                            <textarea
                              rows={4}
                              value={atv.descricao || ''}
                              onChange={(e) => handleEditPlanFieldChange('atividades', e.target.value, idx, 'descricao')}
                              className="flex-1 bg-white dark:bg-slate-800 border border-indigo-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
                            />
                            <button
                              onClick={() => handleOpenFieldModal('atividades', `Descrição - Atividade ${idx + 1}`, atv.descricao, 'textarea', idx, 'descricao')}
                              className="p-2 rounded-lg border border-indigo-200 dark:border-slate-700 text-indigo-500 hover:bg-indigo-100 transition cursor-pointer"
                            >
                              <span className="material-symbols-outlined text-[14px]">edit</span>
                            </button>
                          </div>
                        </div>
                        {/* Equívoco e Diferenciação */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">Equívoco Comum</label>
                            <div className="flex items-start gap-2">
                              <textarea
                                rows={2}
                                value={atv.equivoco_comum || ''}
                                onChange={(e) => handleEditPlanFieldChange('atividades', e.target.value, idx, 'equivoco_comum')}
                                className="flex-1 bg-white dark:bg-slate-800 border border-indigo-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
                              />
                              <button
                                onClick={() => handleOpenFieldModal('atividades', `Equívoco - Atividade ${idx + 1}`, atv.equivoco_comum, 'textarea', idx, 'equivoco_comum')}
                                className="p-2 rounded-lg border border-indigo-200 dark:border-slate-700 text-indigo-500 hover:bg-indigo-100 transition cursor-pointer"
                              >
                                <span className="material-symbols-outlined text-[14px]">edit</span>
                              </button>
                            </div>
                          </div>
                          <div>
                            <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">Diferenciação (DUA)</label>
                            <div className="flex items-start gap-2">
                              <textarea
                                rows={2}
                                value={atv.diferenciacao || ''}
                                onChange={(e) => handleEditPlanFieldChange('atividades', e.target.value, idx, 'diferenciacao')}
                                className="flex-1 bg-white dark:bg-slate-800 border border-indigo-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
                              />
                              <button
                                onClick={() => handleOpenFieldModal('atividades', `Diferenciação - Atividade ${idx + 1}`, atv.diferenciacao, 'textarea', idx, 'diferenciacao')}
                                className="p-2 rounded-lg border border-indigo-200 dark:border-slate-700 text-indigo-500 hover:bg-indigo-100 transition cursor-pointer"
                              >
                                <span className="material-symbols-outlined text-[14px]">edit</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* === Seção: Avaliação === */}
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs">
                  <h2 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-sm text-teal-600 dark:text-teal-400 mb-4 flex items-center gap-2">
                    <span className="material-symbols-outlined text-[18px]">assignment</span>
                    Avaliação / Ticket de Saída
                  </h2>
                  <div className="space-y-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1.5">Tarefa</label>
                      <div className="flex items-start gap-2">
                        <textarea
                          rows={3}
                          value={editPlanData.avaliacao?.tarefa || ''}
                          onChange={(e) => handleEditPlanFieldChange('avaliacao.tarefa', e.target.value)}
                          className="flex-1 bg-slate-50 dark:bg-slate-800 border border-teal-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500 resize-none"
                        />
                        <button
                          onClick={() => handleOpenFieldModal('avaliacao.tarefa', 'Tarefa de Avaliação', editPlanData.avaliacao?.tarefa, 'textarea')}
                          className="p-2 rounded-lg border border-teal-200 dark:border-slate-700 text-teal-600 hover:bg-teal-50 transition cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[14px]">edit</span>
                        </button>
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1.5">Resposta Exemplar</label>
                      <div className="flex items-start gap-2">
                        <textarea
                          rows={3}
                          value={editPlanData.avaliacao?.resposta_exemplar || ''}
                          onChange={(e) => handleEditPlanFieldChange('avaliacao.resposta_exemplar', e.target.value)}
                          className="flex-1 bg-slate-50 dark:bg-slate-800 border border-teal-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500 resize-none"
                        />
                        <button
                          onClick={() => handleOpenFieldModal('avaliacao.resposta_exemplar', 'Resposta Exemplar', editPlanData.avaliacao?.resposta_exemplar, 'textarea')}
                          className="p-2 rounded-lg border border-teal-200 dark:border-slate-700 text-teal-600 hover:bg-teal-50 transition cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[14px]">edit</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* === Seção: Habilidades BNCC (Read-only) === */}
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs">
                  <h2 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-sm text-purple-600 dark:text-purple-400 mb-3 flex items-center gap-2">
                    <span className="material-symbols-outlined text-[18px]">menu_book</span>
                    Habilidades BNCC
                  </h2>
                  <div className="flex flex-wrap gap-2">
                    {(editPlanData.habilidades || []).map((h, idx) => (
                      <div key={idx} className="inline-flex items-center gap-1.5 bg-purple-50 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-800 rounded-full px-3 py-1.5">
                        <span className="text-xs font-bold text-purple-700 dark:text-purple-300 font-mono">{h.codigo || h}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Botão Salvar no final */}
                <div className="flex justify-end gap-3 pb-8">
                  <button
                    onClick={() => { setEditPlanData(null); setCurrentView('lesson_plan'); }}
                    className="px-5 py-3 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 transition cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    onClick={handleSaveFullEdit}
                    className="px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold transition shadow-md flex items-center gap-2 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[18px]">save</span>
                    Salvar Alterações
                  </button>
                </div>

              </div>
            </div>
          </div>
        )}

        {/* ------------------------------------------------------------ */}
        {/* TELA 4: PLANO DE AULA (Visualização A4 Oficial com Hub Moderno de Ações) */}
        {/* ------------------------------------------------------------ */}
        {currentView === 'lesson_plan' && activePlanView && (
          <div key="lesson-plan-view" className="w-full min-w-0 max-w-full overflow-x-hidden flex flex-col min-h-screen bg-slate-100 dark:bg-slate-950 pb-40 md:pb-12">
            {/* Top Navigation & Action Hub */}
            <header className="sticky top-0 z-30 px-3 sm:px-6 lg:px-8 py-3 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 flex flex-col md:flex-row justify-between items-stretch md:items-center gap-3 shadow-xs w-full min-w-0">
              
              {/* Lado Esquerdo: Identificação & Navegação */}
              <div className="flex items-center gap-2.5 min-w-0">
                <button 
                  onClick={() => setCurrentView('saved_plans')}
                  className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-indigo-50 hover:text-indigo-600 dark:hover:bg-indigo-950 dark:hover:text-indigo-400 flex items-center justify-center transition cursor-pointer shrink-0"
                  title="Voltar para Meus Planos"
                >
                  <span className="material-symbols-outlined text-[18px]">arrow_back</span>
                </button>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <h1 className="font-['Plus_Jakarta_Sans',sans-serif] font-extrabold text-sm sm:text-base text-slate-900 dark:text-white leading-tight truncate">
                      {activePlanView.tema || 'Plano de Aula'}
                    </h1>
                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded-md text-[9px] font-bold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 shrink-0">
                      <span>BNCC</span>
                    </span>
                  </div>
                  <p className="text-[10px] sm:text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-1.5 truncate">
                    <span>{activePlanView.disciplina || 'Componente'}</span>
                    <span>•</span>
                    <span>{activePlanView.serie || 'Série'}</span>
                    <span>•</span>
                    <span>{activePlanView.duracao || '100 min'}</span>
                  </p>
                </div>
              </div>

              {/* Lado Direito: Toolbar Responsiva */}
              <div className="flex items-center gap-1.5 flex-wrap justify-between md:justify-end w-full md:w-auto shrink-0">
                
                {/* GRUPO 1: Materiais Práticos de Sala de Aula */}
                <div className="flex items-center gap-1">
                  {/* Botão Ficha do Aluno */}
                  <button 
                    onClick={() => exportStudentWorksheetDocx(activePlanView)}
                    className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] sm:text-xs font-bold transition flex items-center gap-1 cursor-pointer active:scale-95 shadow-2xs"
                    title="Baixar Caderno de Atividades para os Estudantes (.docx)"
                  >
                    <span className="material-symbols-outlined text-[15px]">assignment</span>
                    <span>Ficha Aluno</span>
                  </button>

                  {/* Botão Roteiro do Professor */}
                  <button 
                    onClick={() => exportTeacherGuideDocx(activePlanView)}
                    className="px-2.5 py-1.5 rounded-lg bg-indigo-700 hover:bg-indigo-600 text-white text-[10px] sm:text-xs font-bold transition flex items-center gap-1 cursor-pointer active:scale-95 shadow-2xs"
                    title="Baixar Roteiro Docente com Cronograma e Gabarito (.docx)"
                  >
                    <span className="material-symbols-outlined text-[15px]">menu_book</span>
                    <span>Roteiro Prof.</span>
                  </button>

                  {/* Botão Rubrica Analítica */}
                  <button 
                    onClick={() => setCurrentView('rubrica')}
                    className="px-2.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-[10px] sm:text-xs font-bold transition flex items-center gap-1 cursor-pointer active:scale-95 shadow-2xs"
                    title="Acessar e Personalizar a Rubrica Analítica deste plano"
                  >
                    <span className="material-symbols-outlined text-[15px]">table_chart</span>
                    <span>Rubrica</span>
                  </button>
                </div>

                {/* GRUPO 2: Exportação PDF & Word */}
                <div className="flex items-center gap-1">
                  <button 
                    onClick={exportPlanToA4PDF}
                    className="px-2 py-1.5 bg-slate-100 hover:bg-rose-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:text-rose-600 rounded-lg text-[10px] sm:text-xs font-bold transition flex items-center gap-1 cursor-pointer"
                    title="Baixar PDF A4"
                  >
                    <span className="material-symbols-outlined text-[15px] text-rose-600">picture_as_pdf</span>
                    <span>PDF</span>
                  </button>
                  <button 
                    onClick={() => exportPlanToDocx(activePlanView, allLocalSkills)}
                    className="px-2 py-1.5 bg-slate-100 hover:bg-blue-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:text-blue-600 rounded-lg text-[10px] sm:text-xs font-bold transition flex items-center gap-1 cursor-pointer"
                    title="Baixar DOCX"
                  >
                    <span className="material-symbols-outlined text-[15px] text-blue-600">description</span>
                    <span>Word</span>
                  </button>
                  <button 
                    onClick={() => handleOpenEditPlan(activePlanView)}
                    className="px-2 py-1.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-[10px] sm:text-xs font-semibold text-slate-700 dark:text-slate-200 transition flex items-center gap-1 cursor-pointer"
                    title="Editar Plano"
                  >
                    <span className="material-symbols-outlined text-[15px]">edit</span>
                  </button>
                </div>

              </div>
            </header>

            {/* A4 Document Container */}
            <div className="p-2 sm:p-6 lg:p-8 flex-1 flex justify-center bg-slate-200/60 dark:bg-slate-950/80 w-full min-w-0 max-w-full overflow-x-hidden">
              <div className="max-w-[820px] w-full shadow-lg sm:shadow-2xl rounded-xl sm:rounded-2xl overflow-hidden border border-slate-200/80 bg-white min-w-0">
                {(() => {
                  const plan = normalizePlanData(activePlanView, allLocalSkills);
                  return (
                    <article 
                      id="a4-plan-sheet"
                      className="a4-page bg-white text-slate-900 w-full p-4 sm:p-8 md:p-12 relative border-0 rounded-none shadow-none text-left min-w-0 max-w-full overflow-visible "
                      style={{ backgroundColor: '#ffffff', color: '#0f172a', fontFamily: "'Plus Jakarta Sans', sans-serif", border: 'none', borderRadius: '0', boxShadow: 'none' }}
                    >
                      {/* ── CABEÇALHO OFICIAL DO PLANO ── */}
                      <div className="border-b-2 border-indigo-950 pb-4 mb-5">
                        <div className="flex items-center justify-between gap-3 mb-2">
                          <span className="text-xs sm:text-sm font-black text-indigo-900 uppercase tracking-wide truncate">
                            {plan.serie_componente || `${plan.serie}: ${plan.disciplina}`}
                          </span>
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-indigo-50 border border-indigo-200 rounded-full text-indigo-800 text-[10px] font-bold shrink-0">
                            <span className="material-symbols-outlined text-[12px] text-indigo-600">verified</span>
                            <span>BNCC &amp; Diretrizes</span>
                          </span>
                        </div>

                        <h1 className="text-xl sm:text-2xl md:text-3xl font-extrabold text-slate-900 tracking-tight leading-tight">
                          {plan.tema}
                        </h1>

                        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 mt-2.5">
                          <span className="flex items-center gap-1">
                            <span className="material-symbols-outlined text-[14px]">timer</span>
                            {plan.duracao}
                          </span>
                          <span>•</span>
                          <span className="flex items-center gap-1">
                            <span className="material-symbols-outlined text-[14px]">psychology</span>
                            {plan.metodologia}
                          </span>
                          <span>•</span>
                          <span className="text-slate-400 font-mono text-[11px]">Motor: {plan.ai_engine}</span>
                        </div>
                      </div>

                      {/* ── VISÃO GERAL DA AULA ── */}
                      <section className="mb-6 page-break-inside-avoid">
                        <h2 className="text-base font-bold text-slate-900 mb-2 border-b border-slate-200 pb-1 flex items-center gap-2">
                          <span className="material-symbols-outlined text-indigo-600 text-[18px]">visibility</span>
                          <span>Visão Geral da Aula</span>
                        </h2>
                        <p className="text-xs sm:text-sm text-slate-800 leading-relaxed text-justify">
                          {plan.visao_geral}
                        </p>
                      </section>

                      {/* ── HABILIDADES DA BNCC & RN SELECIONADAS ── */}
                      <section className="mb-6 page-break-inside-avoid">
                        <h2 className="text-base font-bold text-slate-900 mb-2.5 border-b border-slate-200 pb-1 flex items-center gap-2">
                          <span className="material-symbols-outlined text-indigo-600 text-[18px]">account_tree</span>
                          <span>Habilidades da BNCC & Diretrizes do RN</span>
                        </h2>
                        <div className="space-y-2.5">
                          {(plan.habilidades || []).map((hab, i) => (
                            <div key={i} className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/90 flex flex-col sm:flex-row sm:items-start gap-2.5">
                              <span className="inline-block bg-indigo-950 text-white font-mono font-bold text-xs px-2.5 py-1 rounded-md shrink-0 self-start">
                                {hab.codigo}
                              </span>
                              <p className="text-xs sm:text-sm text-slate-800 leading-relaxed text-justify flex-1">
                                {hab.descricao}
                              </p>
                            </div>
                          ))}
                        </div>
                      </section>

                      {/* ── MATERIAIS NECESSÁRIOS ── */}
                      <section className="mb-6 page-break-inside-avoid">
                        <h2 className="text-base font-bold text-slate-900 mb-2 border-b border-slate-200 pb-1 flex items-center gap-2">
                          <span className="material-symbols-outlined text-indigo-600 text-[18px]">inventory_2</span>
                          <span>Materiais Necessários</span>
                        </h2>
                        <ul className="space-y-1.5 text-xs sm:text-sm text-slate-800">
                          {(plan.materiais_necessarios || []).map((mat, i) => (
                            <li key={i} className="flex items-start gap-2">
                              <span className="text-indigo-600 font-bold">•</span>
                              <span className="leading-relaxed">{mat}</span>
                            </li>
                          ))}
                        </ul>
                      </section>

                      {/* ── PREPARAÇÃO NECESSÁRIA ── */}
                      <section className="mb-6 page-break-inside-avoid">
                        <h2 className="text-base font-bold text-slate-900 mb-2 border-b border-slate-200 pb-1 flex items-center gap-2">
                          <span className="material-symbols-outlined text-indigo-600 text-[18px]">checklist</span>
                          <span>Preparação Necessária</span>
                        </h2>
                        <ul className="space-y-1.5 text-xs sm:text-sm text-slate-800">
                          {(plan.preparacao_necessaria || []).map((prep, i) => (
                            <li key={i} className="flex items-start gap-2">
                              <span className="text-indigo-600 font-bold">•</span>
                              <span className="leading-relaxed">{prep}</span>
                            </li>
                          ))}
                        </ul>
                      </section>

                      {/* ── EQUÍVOCOS COMUNS ── */}
                      <section className="mb-6 page-break-inside-avoid">
                        <h2 className="text-base font-bold text-slate-900 mb-2 border-b border-slate-200 pb-1 flex items-center gap-2">
                          <span className="material-symbols-outlined text-amber-600 text-[18px]">warning</span>
                          <span>Equívocos Comuns</span>
                        </h2>
                        <div className="space-y-2.5">
                          {(plan.equivocos_comuns || []).map((eq, i) => (
                            <div key={i} className="p-3 bg-amber-50/70 rounded-xl border border-amber-200/80 text-xs sm:text-sm text-slate-800 leading-relaxed">
                              <p className="font-semibold text-amber-950 mb-1">
                                • {typeof eq === 'string' ? eq : eq.equivoco}
                                {eq.onde_abordar && (
                                  <span className="text-slate-600 font-normal"> Este equívoco deve ser abordado na {eq.onde_abordar}.</span>
                                )}
                              </p>
                              {eq.estrategias && (
                                <p className="text-slate-700">
                                  <strong className="text-amber-900">Estratégias:</strong> {eq.estrategias}
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      </section>

                      {/* ── ATIVIDADES SEQUENCIAIS DETALHADAS ── */}
                      <section className="mb-6 space-y-5">
                        {(plan.atividades || []).map((ativ, i) => (
                          <div key={i} className="p-5 bg-slate-50 rounded-2xl border border-slate-200/90 page-break-inside-avoid space-y-3">
                            <h3 className="text-base font-extrabold text-indigo-950 border-b border-slate-200 pb-1.5 flex items-center gap-2">
                              <span className="w-6 h-6 rounded-full bg-indigo-600 text-white flex items-center justify-center text-xs font-bold shrink-0">
                                {i + 1}
                              </span>
                              <span>{ativ.titulo}</span>
                            </h3>

                            {ativ.visao_geral && (
                              <p className="text-xs sm:text-sm text-slate-800 leading-relaxed">
                                <strong className="text-slate-900">Visão Geral da Atividade:</strong> {ativ.visao_geral}
                              </p>
                            )}

                            {ativ.descricao && (
                              <div className="text-xs sm:text-sm text-slate-800 leading-relaxed whitespace-pre-line">
                                <strong className="text-slate-900 block mb-1">Descrição:</strong>
                                <p className="text-slate-700 text-justify">{ativ.descricao}</p>
                              </div>
                            )}

                            {ativ.equivoco_comum && (
                              <div className="p-3 bg-amber-50/90 rounded-xl border border-amber-200 text-xs text-slate-800">
                                <strong className="text-amber-950">Equívoco Comum:</strong> {ativ.equivoco_comum}
                              </div>
                            )}

                            {ativ.diferenciacao && (
                              <div className="p-3 bg-emerald-50/90 rounded-xl border border-emerald-200 text-xs text-slate-800">
                                <strong className="text-emerald-950">Diferenciação:</strong> {ativ.diferenciacao}
                              </div>
                            )}
                          </div>
                        ))}
                      </section>

                      {/* ── AVALIAÇÃO / TICKET DE SAÍDA ── */}
                      <section className="mb-6 p-5 bg-indigo-50/60 rounded-2xl border border-indigo-200/90 page-break-inside-avoid space-y-3">
                        <h2 className="text-base font-bold text-indigo-950 border-b border-indigo-200 pb-1.5 flex items-center gap-2">
                          <span className="material-symbols-outlined text-indigo-700 text-[18px]">quiz</span>
                          <span>Avaliação / Ticket de Saída</span>
                        </h2>

                        <div>
                          <p className="text-xs sm:text-sm text-slate-900 font-semibold mb-1">
                            Tarefa:
                          </p>
                          <p className="text-xs sm:text-sm text-slate-800 leading-relaxed bg-white p-3 rounded-xl border border-indigo-100">
                            {plan.avaliacao?.tarefa || 'Os alunos devem escrever uma breve síntese demonstrando a compreensão dos conceitos fundamentais.'}
                          </p>
                        </div>

                        <div>
                          <p className="text-xs sm:text-sm text-indigo-950 font-semibold mb-1">
                            Resposta Exemplar:
                          </p>
                          <p className="text-xs sm:text-sm text-slate-800 leading-relaxed bg-white p-3 rounded-xl border border-indigo-100 text-justify">
                            {plan.avaliacao?.resposta_exemplar || 'O aluno deve argumentar demonstrando domínio conceitual e relacionando causas e consequências com fundamentação crítica.'}
                          </p>
                        </div>
                      </section>

                      {/* ── ASSINATURAS & VALIDAÇÃO INSTITUCIONAL ── */}
                      <div className="mt-8 pt-6 border-t-2 border-slate-300 page-break-inside-avoid">
                        <div className="grid grid-cols-2 gap-8 text-center text-xs">
                          <div>
                            <div className="border-b border-slate-400 pb-1 mb-1"></div>
                            <span className="font-bold text-slate-700 block">Assinatura do(a) Professor(a)</span>
                            <span className="text-[10px] text-slate-400">Docente Responsável</span>
                          </div>
                          <div>
                            <div className="border-b border-slate-400 pb-1 mb-1"></div>
                            <span className="font-bold text-slate-700 block">Coordenação Pedagógica</span>
                            <span className="text-[10px] text-slate-400">Visto / Homologação</span>
                          </div>
                        </div>
                      </div>

                      {/* ── RODAPÉ INSTITUCIONAL ── */}
                      <div className="mt-6 pt-3 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between text-[9px] text-slate-400 gap-1">
                        <span>EduPlan AI • Plataforma Nacional de Planejamento Curricular Integrado à BNCC</span>
                        <span>Documento Pedagógico Válido para Registro de Classe</span>
                      </div>
                    </article>
                  );
              })()}
              </div>
            </div>
          </div>
        )}

        
        {/* ------------------------------------------------------------ */}
        {/* TELA: CADERNO PEDAGÓGICO & MEMÓRIA DE TURMAS (SEGUNDO CÉREBRO) */}
        {/* ------------------------------------------------------------ */}
        {currentView === 'second_brain' && (
          <div key="second-brain-view" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-8 w-full space-y-8 animate-fade-in">
            
            {/* Header Banner Stitch Azul Gradiente Luminous */}
            <div className="relative rounded-[28px] overflow-hidden bg-gradient-to-r from-[#1e085a] via-[#3b1291] to-[#0284c7] p-6 md:p-8 text-white shadow-2xl border border-white/10">
              <div className="absolute inset-0 pointer-events-none overflow-hidden">
                <div className="absolute -top-16 -right-16 w-64 h-64 bg-white/5 rounded-full blur-2xl"></div>
                <div className="absolute -bottom-12 -left-12 w-48 h-48 bg-sky-400/10 rounded-full blur-2xl"></div>
              </div>

              <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div className="max-w-2xl">
                  <div className="inline-flex items-center gap-2 px-3 py-1 bg-white/15 backdrop-blur-md rounded-full text-xs font-semibold text-sky-200 mb-3 border border-white/20">
                    <span className="material-symbols-outlined text-[14px]">psychology_alt</span>
                    <span>Segundo Cérebro &amp; Memória Cognitiva Docente</span>
                  </div>
                  <h2 className="font-['Plus_Jakarta_Sans',sans-serif] font-extrabold text-2xl md:text-3xl tracking-tight text-white mb-2">
                    Caderno Pedagógico &amp; Memória de Turmas
                  </h2>
                  <p className="text-white/80 text-sm md:text-base leading-relaxed">
                    Centralize o perfil de cada turma, registre diários de bordo pós-aula e acompanhe a cobertura curricular da BNCC sem amnésia pedagógica.
                  </p>
                </div>

                <div className="flex flex-row items-center gap-2.5 sm:gap-3 flex-nowrap shrink-0">
                  <button
                    onClick={() => setIsNewClassModalOpen(true)}
                    className="bg-white/15 hover:bg-white/25 text-white font-bold text-xs sm:text-sm px-3.5 sm:px-4 py-2.5 rounded-xl transition-all border border-white/20 backdrop-blur-md flex items-center gap-2 cursor-pointer hover:shadow-md whitespace-nowrap shrink-0"
                  >
                    <span className="material-symbols-outlined text-[18px]">groups</span>
                    <span>+ Nova Turma</span>
                  </button>

                  <button
                    onClick={() => setIsNewJournalModalOpen(true)}
                    className="bg-white hover:bg-slate-50 text-indigo-950 font-bold text-xs sm:text-sm px-4 sm:px-5 py-2.5 rounded-xl transition-all shadow-lg flex items-center gap-2 hover:-translate-y-0.5 hover:shadow-xl cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <span className="material-symbols-outlined text-[18px] text-indigo-700">edit_note</span>
                    <span>+ Diário de Bordo</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Navegação por Abas do Segundo Cérebro */}
            <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
              <button
                onClick={() => setSecondBrainTab('turmas')}
                className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center gap-2 cursor-pointer ${
                  secondBrainTab === 'turmas'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800'
                }`}
              >
                <span className="material-symbols-outlined text-[18px]">groups</span>
                <span>Minhas Turmas ({classesList.length})</span>
              </button>

              <button
                onClick={() => setSecondBrainTab('diario')}
                className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center gap-2 cursor-pointer ${
                  secondBrainTab === 'diario'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800'
                }`}
              >
                <span className="material-symbols-outlined text-[18px]">auto_stories</span>
                <span>Diário de Bordo &amp; Reflexões ({journalEntries.length})</span>
              </button>

              <button
                onClick={() => setSecondBrainTab('cobertura')}
                className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center gap-2 cursor-pointer ${
                  secondBrainTab === 'cobertura'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800'
                }`}
              >
                <span className="material-symbols-outlined text-[18px]">analytics</span>
                <span>Mapa de Cobertura BNCC</span>
              </button>
            </div>

            {/* ABA 1: MINHAS TURMAS */}
            {secondBrainTab === 'turmas' && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {classesList.map((cls) => (
                    <div
                      key={cls.id}
                      onClick={() => {
                        setSelectedGraphClass(cls);
                        setActiveGraphNode(null);
                        setGraphFilterType('all');
                      }}
                      className="bg-white dark:bg-slate-900/90 rounded-2xl border border-slate-200/80 dark:border-slate-800 hover:border-indigo-400/80 dark:hover:border-indigo-500/80 p-5 sm:p-6 shadow-xs hover:shadow-xl hover:-translate-y-1 transition-all duration-300 space-y-4 flex flex-col justify-between cursor-pointer group relative overflow-hidden"
                    >
                      {/* Top Glowing Gradient Line on Hover */}
                      <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-indigo-500 via-sky-400 to-indigo-600 opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>

                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2 mb-1">
                              <span className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider block">
                                {cls.subject} • {cls.shift}
                              </span>
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-[10px] font-bold border border-indigo-200/60 dark:border-indigo-800/40">
                                <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-pulse"></span>
                                <span>Grafo Ativo</span>
                              </span>
                            </div>
                            <h3 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-lg text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors flex items-center gap-1.5">
                              <span>{cls.name}</span>
                              <span className="material-symbols-outlined text-[18px] text-slate-400 group-hover:text-indigo-500 group-hover:translate-x-0.5 transition-all">arrow_forward</span>
                            </h3>
                            <p className="text-xs text-slate-500 dark:text-slate-400">{cls.grade}</p>
                          </div>
                          <span className="px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold shrink-0">
                            {cls.students_count} alunos
                          </span>
                        </div>

                        {cls.aee_notes && (
                          <div className="bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/60 dark:border-emerald-800/40 rounded-xl p-3 text-xs text-emerald-800 dark:text-emerald-300 space-y-1">
                            <div className="font-bold flex items-center gap-1.5">
                              <span className="material-symbols-outlined text-[14px]">accessibility_new</span>
                              <span>Inclusão &amp; DUA:</span>
                            </div>
                            <p className="leading-relaxed">{cls.aee_notes}</p>
                          </div>
                        )}

                        {cls.pedagogical_style && (
                          <div className="bg-slate-50 dark:bg-slate-800/60 rounded-xl p-3 text-xs text-slate-600 dark:text-slate-300 space-y-1">
                            <span className="font-bold block text-slate-700 dark:text-slate-200">Abordagem Didática:</span>
                            <p className="leading-relaxed">{cls.pedagogical_style}</p>
                          </div>
                        )}
                      </div>

                      <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2">
                        <span className="text-[11px] text-slate-400 flex items-center gap-1 min-w-0 truncate">
                          <span className="material-symbols-outlined text-[14px] text-indigo-500 shrink-0">hub</span>
                          <span className="truncate">{cls.taught_skills ? `${cls.taught_skills.length} habilidades conectadas` : 'Sem registros'}</span>
                        </span>
                        
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedGraphClass(cls);
                              setActiveGraphNode(null);
                              setGraphFilterType('all');
                            }}
                            className="h-8 px-3 rounded-xl bg-sky-50 dark:bg-sky-950/60 hover:bg-sky-100 dark:hover:bg-sky-900/80 text-sky-700 dark:text-sky-300 border border-sky-200/80 dark:border-sky-800/60 shadow-2xs hover:shadow-sm hover:scale-[1.02] active:scale-[0.98] transition-all duration-200 flex items-center justify-center gap-1.5 text-xs font-bold whitespace-nowrap cursor-pointer"
                            title="Ver Grafo Cognitivo e Conexões Curriculares"
                          >
                            <span className="material-symbols-outlined text-[15px] text-sky-600 dark:text-sky-400">hub</span>
                            <span>Grafo</span>
                          </button>

                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setNovoPlanoForm({
                                ...novoPlanoForm,
                                class_id: cls.id,
                                class_name: cls.name,
                                serie: cls.grade,
                                disciplina: cls.subject,
                                classroom_description: `Turma: ${cls.name} (${cls.students_count || 25} alunos, turno ${cls.shift || 'Matutino'}). Requisitos DUA e Perfil: ${cls.aee_notes || ''} | Estilo Didático: ${cls.pedagogical_style || ''}`
                              });
                              setCurrentView('novo_plano');
                            }}
                            className="h-8 px-3 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/80 text-indigo-700 dark:text-indigo-300 border border-indigo-200/80 dark:border-indigo-800/60 shadow-2xs hover:shadow-sm hover:scale-[1.02] active:scale-[0.98] transition-all duration-200 flex items-center justify-center gap-1.5 text-xs font-bold whitespace-nowrap cursor-pointer"
                            title="Criar Plano de Aula com IA para esta Turma"
                          >
                            <span className="material-symbols-outlined text-[15px] text-indigo-600 dark:text-indigo-400">auto_awesome</span>
                            <span>Planejar Aula</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ABA 2: DIÁRIO DE BORDO & REFLEXÕES PÓS-AULA */}
            {secondBrainTab === 'diario' && (
              <div className="space-y-6">
                <div className="space-y-4">
                  {journalEntries.map((j) => (
                    <div key={j.id} className="bg-white dark:bg-slate-900/90 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 sm:p-6 shadow-xs space-y-4">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                        <div>
                          <div className="inline-flex items-center gap-2 px-2.5 py-0.5 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 rounded-full text-xs font-bold mb-1">
                            <span>{j.class_name}</span>
                            <span>•</span>
                            <span>{j.date}</span>
                          </div>
                          <h3 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-lg text-slate-900 dark:text-white">
                            {j.theme}
                          </h3>
                        </div>

                        <div className="flex items-center gap-1 text-amber-500">
                          {Array.from({ length: j.rating || 5 }).map((_, i) => (
                            <span key={i} className="material-symbols-outlined text-[18px]" style={{ fontVariationSettings: "'FILL' 1" }}>star</span>
                          ))}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200/60 dark:border-emerald-800/40 rounded-xl p-4 text-xs space-y-1.5">
                          <div className="font-bold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5 text-sm">
                            <span className="material-symbols-outlined text-[16px]">thumb_up</span>
                            <span>O que funcionou muito bem:</span>
                          </div>
                          <p className="text-emerald-900 dark:text-emerald-200 leading-relaxed">{j.what_worked}</p>
                        </div>

                        <div className="bg-amber-50/60 dark:bg-amber-950/30 border border-amber-200/60 dark:border-amber-800/40 rounded-xl p-4 text-xs space-y-1.5">
                          <div className="font-bold text-amber-800 dark:text-amber-300 flex items-center gap-1.5 text-sm">
                            <span className="material-symbols-outlined text-[16px]">psychology</span>
                            <span>Oportunidades de melhoria para a próxima aula:</span>
                          </div>
                          <p className="text-amber-900 dark:text-amber-200 leading-relaxed">{j.what_to_improve}</p>
                        </div>
                      </div>

                      {j.bncc_codes && j.bncc_codes.length > 0 && (
                        <div className="flex items-center gap-2 pt-2">
                          <span className="text-xs font-semibold text-slate-500">Habilidades Mobilizadas:</span>
                          <div className="flex flex-wrap gap-1.5">
                            {j.bncc_codes.map((c, idx) => (
                              <span key={idx} className="px-2 py-0.5 bg-slate-100 dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 rounded text-xs font-mono font-bold">
                                {c}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ABA 3: MAPA DE COBERTURA CURRICULAR BNCC & ESTATÍSTICAS CURRICULARES */}
            {secondBrainTab === 'cobertura' && (
              <div className="space-y-6">

                {/* PAINEL DE KPIs ESTATÍSTICOS (PANDAS DATA ENGINE) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
                  
                  {/* KPI 1: MATRIZ CURRICULAR TOTAL */}
                  <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-indigo-200/80 dark:border-indigo-800/80 shadow-xs space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                        Matriz Total
                      </span>
                      <div className="w-7 h-7 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                        <span className="material-symbols-outlined text-[16px]">account_tree</span>
                      </div>
                    </div>
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-xl font-black text-slate-900 dark:text-white font-['Plus_Jakarta_Sans',sans-serif]">1.739</span>
                      <span className="text-[11px] font-semibold text-slate-500">habilidades</span>
                    </div>
                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[10px] text-slate-500">
                      <span>1.447 Fund.</span>
                      <span>•</span>
                      <span>192 Médio</span>
                      <span>•</span>
                      <span>100 Inf.</span>
                    </div>
                  </div>

                  {/* KPI 2: BNCC GERAL */}
                  <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-blue-200/80 dark:border-blue-800/80 shadow-xs space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                        BNCC Geral
                      </span>
                      <div className="w-7 h-7 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                        <span className="material-symbols-outlined text-[16px]">menu_book</span>
                      </div>
                    </div>
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-xl font-black text-slate-900 dark:text-white font-['Plus_Jakarta_Sans',sans-serif]">1.580</span>
                      <span className="text-[11px] font-semibold text-slate-500">habilidades</span>
                    </div>
                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-[10.5px] text-slate-500 flex items-center gap-1">
                      <span className="text-blue-500 font-bold">✓</span>
                      <span>Base Nacional Comum</span>
                    </div>
                  </div>

                  {/* KPI 3: BNCC COMPUTAÇÃO */}
                  <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-purple-200/80 dark:border-purple-800/80 shadow-xs space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-purple-600 dark:text-purple-400">
                        BNCC Computação
                      </span>
                      <div className="w-7 h-7 rounded-lg bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 flex items-center justify-center">
                        <span className="material-symbols-outlined text-[16px]">terminal</span>
                      </div>
                    </div>
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-xl font-black text-slate-900 dark:text-white font-['Plus_Jakarta_Sans',sans-serif]">110</span>
                      <span className="text-[11px] font-semibold text-slate-500">habilidades</span>
                    </div>
                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[10px] text-slate-500">
                      <span>43 Pens.</span>
                      <span>•</span>
                      <span>31 Cult.</span>
                      <span>•</span>
                      <span>27 Mundo</span>
                    </div>
                  </div>

                  {/* KPI 4: DIRETRIZES DO RN (SEEC/RN - CURRÍCULO POTIGUAR) */}
                  <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-amber-300/90 dark:border-amber-700/90 shadow-xs space-y-2 bg-gradient-to-b from-amber-50/30 to-transparent">
                    <div className="flex items-center justify-between">
                      <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-amber-700 dark:text-amber-300 flex items-center gap-1">
                        <span>🏛️</span>
                        <span>Diretrizes do RN</span>
                      </span>
                      <div className="w-7 h-7 rounded-lg bg-amber-100 dark:bg-amber-950/80 text-amber-700 dark:text-amber-300 flex items-center justify-center font-bold">
                        <span className="material-symbols-outlined text-[16px]">assured_workload</span>
                      </div>
                    </div>
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-xl font-black text-slate-900 dark:text-white font-['Plus_Jakarta_Sans',sans-serif]">49</span>
                      <span className="text-[11px] font-semibold text-slate-500">SEEC/RN</span>
                    </div>
                    <div className="pt-2 border-t border-amber-100 dark:border-amber-900/60 flex items-center justify-between text-[10px] text-amber-700 dark:text-amber-400 font-medium">
                      <span>49 Fund.</span>
                    </div>
                  </div>

                  {/* KPI 5: MAPA DE FOCO (INSTITUTO REÚNA) */}
                  <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-emerald-200/80 dark:border-emerald-800/80 shadow-xs space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                        <span>🎯</span>
                        <span>Mapa de Foco</span>
                      </span>
                      <div className="w-7 h-7 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                        <span className="material-symbols-outlined text-[16px]">crisis_alert</span>
                      </div>
                    </div>
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-xl font-black text-slate-900 dark:text-white font-['Plus_Jakarta_Sans',sans-serif]">396</span>
                      <span className="text-[11px] font-semibold text-slate-500">prioritárias</span>
                    </div>
                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-[10.5px] text-slate-500 flex items-center gap-1">
                      <span className="text-emerald-500 font-bold">✓</span>
                      <span>Instituto Reúna</span>
                    </div>
                  </div>

                </div>

                {/* PAINEL DE PROGRESSÃO CURRICULAR POR TURMA */}
                <div className="bg-white dark:bg-slate-900/90 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-6 shadow-xs space-y-6">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-100 dark:border-slate-800">
                    <div>
                      <h3 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-lg text-slate-900 dark:text-white flex items-center gap-2">
                        <span className="material-symbols-outlined text-indigo-600">monitoring</span>
                        <span>Painel de Progressão Curricular por Turma</span>
                      </h3>
                      <p className="text-xs text-slate-500">Cálculo proporcional exato com base nas habilidades oficiais da disciplina e ano letivo 2026.</p>
                    </div>
                    <span className="px-3 py-1 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-bold rounded-lg text-xs self-start sm:self-auto">
                      Ano Letivo 2026
                    </span>
                  </div>

                  <div className="space-y-6">
                    {(() => {
                      const getStatsByDimension = (cls) => {
                        const gradeStr = (cls.grade || cls.name || '').toLowerCase();
                        const subjectStr = (cls.subject || '').trim().toLowerCase();
                        const yearMatch = gradeStr.match(/([1-9])\s*º?/);
                        const yearDigit = yearMatch ? yearMatch[1] : '7';
                        const formattedCodePrefix = `0${yearDigit}`;

                        // Totais da Matriz
                        let totalBncc = 16;
                        let totalComp = 11;
                        let totalRn = 1;

                        if (subjectStr.includes('ciência')) {
                          totalBncc = yearDigit === '7' ? 16 : yearDigit === '8' ? 16 : yearDigit === '9' ? 17 : yearDigit === '6' ? 14 : 16;
                          totalRn = 0;
                        } else if (subjectStr.includes('geografia')) {
                          totalBncc = yearDigit === '8' ? 24 : yearDigit === '7' ? 12 : yearDigit === '9' ? 18 : yearDigit === '6' ? 13 : 24;
                          totalRn = yearDigit === '8' ? 1 : 0;
                        } else if (subjectStr.includes('história') || subjectStr.includes('historia')) {
                          totalBncc = yearDigit === '9' ? 36 : yearDigit === '8' ? 27 : yearDigit === '7' ? 17 : yearDigit === '6' ? 19 : 36;
                          totalRn = yearDigit === '8' ? 1 : 0;
                        } else if (subjectStr.includes('matemática') || subjectStr.includes('matematica')) {
                          totalBncc = yearDigit === '7' ? 37 : yearDigit === '8' ? 27 : yearDigit === '9' ? 23 : yearDigit === '6' ? 34 : 27;
                          totalRn = 0;
                        } else if (subjectStr.includes('portuguesa') || subjectStr.includes('português')) {
                          totalBncc = yearDigit === '7' ? 14 : yearDigit === '8' ? 53 : yearDigit === '9' ? 12 : yearDigit === '6' ? 106 : 16;
                          totalRn = 0;
                        }

                        // Computação por ano CNE 2022
                        totalComp = yearDigit === '6' ? 23 : yearDigit === '7' ? 12 : yearDigit === '8' ? 11 : yearDigit === '9' ? 11 : 10;

                        // Se a disciplina for sem Diretriz específica do RN, considera o total de diretrizes do segmento ou 1
                        if (totalRn === 0) totalRn = 1;

                        // Contagem das habilidades trabalhadas na turma
                        const taught = cls.taught_skills || [];
                        const taughtBncc = taught.filter(c => !c.startsWith('RN-') && !c.includes('CO') && !c.startsWith('RN-COMP')).length;
                        const taughtComp = taught.filter(c => c.includes('CO') || c.startsWith('RN-COMP')).length;
                        const taughtRn = taught.filter(c => c.startsWith('RN-')).length;

                        // Percentuais
                        const pctBncc = Math.min(100, (taughtBncc / totalBncc) * 100);
                        const pctComp = Math.min(100, (taughtComp / totalComp) * 100);
                        const pctRn = Math.min(100, (taughtRn / totalRn) * 100);

                        return {
                          totalBncc,
                          totalComp,
                          totalRn,
                          taughtBncc,
                          taughtComp,
                          taughtRn,
                          pctBncc,
                          pctComp,
                          pctRn
                        };
                      };

                      return classesList.map((cls) => {
                        const stats = getStatsByDimension(cls);

                        return (
                          <div key={cls.id} className="p-5 bg-slate-50 dark:bg-slate-800/50 rounded-2xl space-y-4 border border-slate-200/60 dark:border-slate-700/60 hover:border-indigo-200 dark:hover:border-indigo-800/60 transition shadow-2xs">
                            
                            {/* CABEÇALHO DO CARD DA TURMA */}
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200/50 dark:border-slate-700/50 pb-3">
                              <span className="font-extrabold text-base text-slate-900 dark:text-white flex items-center gap-2">
                                <span className="material-symbols-outlined text-[18px] text-indigo-500">school</span>
                                <span>{cls.name} ({cls.subject})</span>
                              </span>
                              <span className="text-xs font-bold text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-800 px-3 py-1 rounded-xl border border-slate-200 dark:border-slate-700">
                                {cls.taught_skills?.length || 0} habilidades trabalhadas no total
                              </span>
                            </div>

                            {/* AS 3 BARRAS DE CONTROLE DE PERCENTUAL CURRICULAR */}
                            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 pt-1">
                              
                              {/* 1. BARRA BNCC GERAL */}
                              <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900/80 border border-indigo-100 dark:border-indigo-900/60 space-y-2">
                                <div className="flex items-center justify-between text-xs">
                                  <span className="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                                    <span className="w-2 h-2 rounded-full bg-blue-600"></span>
                                    <span>1. BNCC Geral</span>
                                  </span>
                                  <span className="font-extrabold text-blue-600 dark:text-blue-400">
                                    {stats.pctBncc.toFixed(1)}%
                                  </span>
                                </div>
                                <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-2 overflow-hidden">
                                  <div 
                                    className="bg-blue-600 h-2 rounded-full transition-all duration-500" 
                                    style={{ width: `${Math.max(4, stats.pctBncc)}%` }}
                                  ></div>
                                </div>
                                <div className="flex items-center justify-between text-[11px] text-slate-500 font-medium">
                                  <span>{stats.taughtBncc} de {stats.totalBncc} registradas</span>
                                  <span>{Math.max(0, stats.totalBncc - stats.taughtBncc)} restantes</span>
                                </div>
                              </div>

                              {/* 2. BARRA BNCC COMPUTAÇÃO */}
                              <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900/80 border border-purple-100 dark:border-purple-900/60 space-y-2">
                                <div className="flex items-center justify-between text-xs">
                                  <span className="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                                    <span className="w-2 h-2 rounded-full bg-purple-600"></span>
                                    <span>2. BNCC Computação</span>
                                  </span>
                                  <span className="font-extrabold text-purple-600 dark:text-purple-400">
                                    {stats.pctComp.toFixed(1)}%
                                  </span>
                                </div>
                                <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-2 overflow-hidden">
                                  <div 
                                    className="bg-purple-600 h-2 rounded-full transition-all duration-500" 
                                    style={{ width: `${Math.max(4, stats.pctComp)}%` }}
                                  ></div>
                                </div>
                                <div className="flex items-center justify-between text-[11px] text-slate-500 font-medium">
                                  <span>{stats.taughtComp} de {stats.totalComp} registradas</span>
                                  <span>{Math.max(0, stats.totalComp - stats.taughtComp)} restantes</span>
                                </div>
                              </div>

                              {/* 3. BARRA DIRETRIZES DO RN */}
                              <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900/80 border border-amber-100 dark:border-amber-900/60 space-y-2">
                                <div className="flex items-center justify-between text-xs">
                                  <span className="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                                    <span className="w-2 h-2 rounded-full bg-amber-500"></span>
                                    <span>3. Diretrizes do RN</span>
                                  </span>
                                  <span className="font-extrabold text-amber-600 dark:text-amber-400">
                                    {stats.pctRn.toFixed(1)}%
                                  </span>
                                </div>
                                <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-2 overflow-hidden">
                                  <div 
                                    className="bg-amber-500 h-2 rounded-full transition-all duration-500" 
                                    style={{ width: `${Math.max(4, stats.pctRn)}%` }}
                                  ></div>
                                </div>
                                <div className="flex items-center justify-between text-[11px] text-slate-500 font-medium">
                                  <span>{stats.taughtRn} de {stats.totalRn} registradas</span>
                                  <span>{Math.max(0, stats.totalRn - stats.taughtRn)} restantes</span>
                                </div>
                              </div>

                            </div>

                            {/* LISTA DE BADGES DAS HABILIDADES TRABALHADAS */}
                            <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-200/40 dark:border-slate-700/40">
                              <span className="text-[11px] font-bold text-slate-400 mr-1">Habilidades Conectadas:</span>
                              {(cls.taught_skills || []).map((code) => {
                                const isRN = code.startsWith('RN-');
                                const isComp = code.includes('CO') || code.startsWith('RN-COMP');
                                
                                const badgeStyle = isRN
                                  ? 'bg-amber-50 dark:bg-amber-950/60 border-amber-300 dark:border-amber-800 text-amber-700 dark:text-amber-300'
                                  : isComp
                                  ? 'bg-purple-50 dark:bg-purple-950/60 border-purple-300 dark:border-purple-800 text-purple-700 dark:text-purple-300'
                                  : 'bg-blue-50 dark:bg-blue-950/60 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300';

                                return (
                                  <span key={code} className={`px-2.5 py-0.5 border rounded-lg text-[11px] font-mono font-bold flex items-center gap-1.5 ${badgeStyle}`}>
                                    {isRN && <span className="text-[10px]">🏛️ RN</span>}
                                    {isComp && <span className="text-[10px]">💻 COMP</span>}
                                    {!isRN && !isComp && <span className="text-[10px]">📘 BNCC</span>}
                                    <span>{code}</span>
                                  </span>
                                );
                              })}
                            </div>

                          </div>
                        );
                      });
                    })()}
                  </div>
                </div>
              </div>
            )}

            {/* ============================================================================ */}
            {/* MODAL IMERSIVO: REDE NEURAL BIOLÓGICA & CONEXÕES CURRICULARES DA TURMA */}
            {/* ============================================================================ */}
            {selectedGraphClass && (() => {
              const cls = selectedGraphClass;
              
              // ============================================================
              // 1. EXTRAÇÃO DE NÓS & ARESTAS FOCADOS NA TURMA COM TEXTOS COMPLETOS
              // ============================================================
              const nodes = [];
              const edges = [];

              // 1. Soma Cerebral Central da Turma
              nodes.push({
                id: 'root',
                type: 'root',
                gradeText: cls.grade ? cls.grade.split(' - ')[0] : '7º Ano',
                title: cls.name,
                subtitle: `${cls.subject || 'Ciências'} • ${cls.shift || 'Integral'}`,
                studentsText: `${cls.students_count || 25} Estudantes`,
                fullTitle: cls.name,
                desc: `Núcleo somático cerebral da turma com ${cls.students_count || 25} estudantes no ${cls.grade}. Central de sinapses curriculares, inteligência adaptativa DUA e memória pedagógica.`,
                icon: 'psychology',
                color: '#8b5cf6',
                bgGradient: 'from-indigo-600 via-purple-600 to-sky-500',
                badge: `${cls.students_count || 25} ALUNOS`,
                x: 450,
                y: 280,
                radius: 48,
                floatOffset: 0
              });

              // 2. Habilidades da BNCC com Rótulos Completos Multilinha
              const defaultSkills = (cls.taught_skills && cls.taught_skills.length > 0)
                ? cls.taught_skills
                : ['EF07CI08', 'EF07CI07'];

              // Nó Topo: Primeira Habilidade BNCC
              nodes.push({
                id: `bncc-${defaultSkills[0]}`,
                type: 'bncc',
                code: defaultSkills[0],
                titleLines: [
                  defaultSkills[0],
                  defaultSkills[0] === 'EF07CI08' ? 'Dinâmica dos Ecossistemas' : 'Habilidade Mobilizada'
                ],
                title: `${defaultSkills[0]} - Dinâmica dos Ecossistemas`,
                subtitle: 'Sinapse Curricular BNCC',
                desc: defaultSkills[0] === 'EF07CI08' 
                  ? 'Avaliar como os impactos provocados por catástrofes naturais ou ações humanas alteram a dinâmica de ecossistemas e a biodiversidade.'
                  : `Habilidade mobilizada e trabalhada no planejamento curricular da disciplina de ${cls.subject}.`,
                icon: 'biotech',
                color: '#38bdf8',
                badge: `BNCC (${cls.subject})`,
                x: 450,
                y: 130,
                radius: 34,
                floatOffset: 0.8
              });

              edges.push({
                id: 'edge-root-bncc1',
                source: 'root',
                target: `bncc-${defaultSkills[0]}`,
                color: '#38bdf8',
                gradientId: 'grad-root-bncc1',
                type: 'bncc',
                curvature: -15,
                pulseSpeed: 1.5
              });

              // Nó Esquerda: Segunda Habilidade BNCC
              const secondSkill = defaultSkills[1] || 'EF07CI07';
              nodes.push({
                id: `bncc-${secondSkill}`,
                type: 'bncc',
                code: secondSkill,
                titleLines: [
                  secondSkill,
                  secondSkill === 'EF07CI07' ? 'Ecossistemas Brasileiros' : 'Habilidade Estruturante'
                ],
                title: `${secondSkill} - Ecossistemas Brasileiros`,
                subtitle: 'Sinapse Curricular BNCC',
                desc: secondSkill === 'EF07CI07'
                  ? 'Caracterizar os principais ecossistemas brasileiros quanto à paisagem, à quantidade de água, ao tipo de solo e à temperatura.'
                  : `Habilidade estruturante de ${cls.subject} integrada com práticas investigativas.`,
                icon: 'biotech',
                color: '#38bdf8',
                badge: `BNCC (${cls.subject})`,
                x: 230,
                y: 280,
                radius: 34,
                floatOffset: 1.2
              });

              edges.push({
                id: 'edge-root-bncc2',
                source: 'root',
                target: `bncc-${secondSkill}`,
                color: '#38bdf8',
                gradientId: 'grad-root-bncc2',
                type: 'bncc',
                curvature: 20,
                pulseSpeed: 1.7
              });

              // 3. Nó Direita: Cultura Maker (Metodologia Ativa)
              nodes.push({
                id: 'mth-maker',
                type: 'methodology',
                titleLines: [
                  'Cultura Maker',
                  'Prática Tangível & Criação'
                ],
                title: 'Cultura Maker - Prática Tangível',
                subtitle: 'Sinapse Metodológica',
                desc: 'Construção tangível de artefatos, experimentação científica e formulação de hipóteses com materiais manipuláveis.',
                icon: 'bolt',
                color: '#fbbf24',
                badge: 'Metodologia Ativa',
                x: 670,
                y: 250,
                radius: 34,
                floatOffset: 1.0
              });

              edges.push({
                id: 'edge-root-maker',
                source: 'root',
                target: 'mth-maker',
                color: '#fbbf24',
                gradientId: 'grad-root-maker',
                type: 'methodology',
                curvature: -22,
                pulseSpeed: 1.6
              });

              // 4. Nó Inferior-Direita: Gamificação & Inclusão DUA
              nodes.push({
                id: 'dua-gamificacao',
                type: 'dua',
                titleLines: [
                  'Gamificação &',
                  'Inclusão DUA / AEE'
                ],
                title: 'Gamificação & Inclusão DUA',
                subtitle: 'Sinapse DUA / AEE',
                desc: 'Múltiplos meios de engajamento através de dinâmicas lúdicas, desafios em níveis e reforço cooperativo adaptativo.',
                icon: 'accessibility_new',
                color: '#34d399',
                badge: 'Inclusão DUA',
                x: 640,
                y: 430,
                radius: 34,
                floatOffset: 1.5
              });

              edges.push({
                id: 'edge-root-gamificacao',
                source: 'root',
                target: 'dua-gamificacao',
                color: '#34d399',
                gradientId: 'grad-root-dua',
                type: 'dua',
                curvature: 25,
                pulseSpeed: 1.8
              });

              // 5. Sinapse Cruzada Inter-Cluster (Maker ➔ DUA)
              edges.push({
                id: 'cross-maker-dua',
                source: 'mth-maker',
                target: 'dua-gamificacao',
                color: '#818cf8',
                gradientId: 'grad-cross',
                type: 'cross',
                curvature: 28,
                pulseSpeed: 2.2
              });

              // 6. Injeta Notas e Subnotas Personalizadas da Turma
              const classNotes = customGraphNotes.filter(n => n.classId === cls.id || (!n.classId && cls.id === 'turma-7c'));
              classNotes.forEach((note, idx) => {
                const noteColor = note.type === 'subnote' ? '#f472b6' : (note.type === 'concept' ? '#fbbf24' : '#f8fafc');
                const noteIcon = note.type === 'subnote' ? 'psychology' : (note.type === 'concept' ? 'tag' : 'sticky_note_2');
                const noteBadge = note.type === 'subnote' ? 'Subnota / Insight IA' : (note.type === 'concept' ? 'Conceito IA' : 'Nota de Campo');
                
                nodes.push({
                  id: note.id,
                  type: note.type || 'note',
                  titleLines: note.titleLines || [note.title],
                  title: note.title,
                  subtitle: note.subtitle || noteBadge,
                  desc: note.desc || 'Registro pedagógico adicionado ao grafo da turma.',
                  icon: note.icon || noteIcon,
                  color: note.color || noteColor,
                  badge: noteBadge,
                  x: note.x || (220 + (idx * 160) % 480),
                  y: note.y || (420 + (idx * 50) % 120),
                  radius: note.radius || 26,
                  floatOffset: 0.5 + idx * 0.4,
                  isCustomNote: true,
                  parentId: note.parentId || 'root'
                });

                edges.push({
                  id: `edge-${note.parentId || 'root'}-${note.id}`,
                  source: note.parentId || 'root',
                  target: note.id,
                  color: note.color || noteColor,
                  gradientId: `grad-note-${note.id}`,
                  type: note.type || 'note',
                  curvature: (idx % 2 === 0 ? 18 : -18),
                  pulseSpeed: 2.0
                });
              });

              // ------------------------------------------------------------
              // FILTRO DE NÓS
              // ------------------------------------------------------------
              const filteredNodes = nodes.filter(n => {
                if (n.type === 'root') return true;
                if (graphFilterType === 'all') return true;
                if (graphFilterType === 'notes') return n.type === 'note' || n.type === 'subnote' || n.type === 'concept';
                return n.type === graphFilterType;
              });

              const filteredEdges = edges.filter(e => {
                const sourceNode = nodes.find(n => n.id === e.source);
                const targetNode = nodes.find(n => n.id === e.target);
                if (!sourceNode || !targetNode) return false;
                if (graphFilterType === 'all') return true;
                if (graphFilterType === 'notes') {
                  return (sourceNode.type === 'note' || sourceNode.type === 'subnote' || sourceNode.type === 'concept' ||
                          targetNode.type === 'note' || targetNode.type === 'subnote' || targetNode.type === 'concept');
                }
                return (sourceNode.type === graphFilterType || targetNode.type === graphFilterType);
              });

              const activeNodeData = activeGraphNode || nodes[0];

              // Micropartículas cósmicas de fundo com 3 camadas
              const gliaParticles = [
                { x: 120, y: 90, r: 1.8, color: '#38bdf8', opacity: 0.35, depth: 1 },
                { x: 260, y: 70, r: 1.5, color: '#818cf8', opacity: 0.4, depth: 2 },
                { x: 740, y: 110, r: 2.2, color: '#fbbf24', opacity: 0.35, depth: 1.5 },
                { x: 810, y: 220, r: 1.4, color: '#34d399', opacity: 0.3, depth: 0.8 },
                { x: 790, y: 440, r: 1.8, color: '#c084fc', opacity: 0.35, depth: 2 },
                { x: 670, y: 500, r: 1.3, color: '#38bdf8', opacity: 0.3, depth: 1.2 },
                { x: 210, y: 480, r: 2.0, color: '#34d399', opacity: 0.4, depth: 1.8 },
                { x: 100, y: 350, r: 1.6, color: '#818cf8', opacity: 0.35, depth: 1 },
                { x: 380, y: 40, r: 2.4, color: '#a78bfa', opacity: 0.3, depth: 2.2 },
                { x: 520, y: 520, r: 1.7, color: '#38bdf8', opacity: 0.35, depth: 1.4 }
              ];

              return (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/92 backdrop-blur-2xl animate-fade-in select-none">
                  <div className="bg-[#050814] border border-indigo-900/60 rounded-[32px] max-w-6xl w-full h-[92vh] max-h-[880px] shadow-2xl flex flex-col overflow-hidden text-white relative">
                    
                    {/* ============================================================ */}
                    {/* TOP HEADER: TURMA & FILTROS POR PÍLULAS */}
                    {/* ============================================================ */}
                    <div className="bg-gradient-to-r from-[#14063c] via-[#220b57] to-[#044e8c] p-4 sm:p-5 px-6 border-b border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shrink-0 relative overflow-hidden">
                      <div className="absolute -top-14 -right-14 w-56 h-56 bg-sky-400/20 rounded-full blur-3xl pointer-events-none"></div>
                      <div className="absolute -bottom-10 -left-10 w-40 h-40 bg-purple-500/20 rounded-full blur-2xl pointer-events-none"></div>
                      
                      <div className="relative z-10 flex items-center gap-3">
                        <div className="w-12 h-12 rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 flex items-center justify-center text-white shadow-inner relative">
                          <span className="material-symbols-outlined text-[26px] text-indigo-300">psychology</span>
                        </div>
                        <div>
                          <div className="flex items-center gap-2 mb-0.5">
                            <span className="text-[10px] font-bold text-sky-300 uppercase tracking-wider">
                              REDE NEURAL DE APRENDIZAGEM •
                            </span>
                            <span className="px-2 py-0.5 rounded-full bg-white/10 text-white text-[10px] font-semibold border border-white/15">
                              {cls.subject} • {cls.shift}
                            </span>
                          </div>
                          <h2 className="font-['Plus_Jakarta_Sans',sans-serif] font-extrabold text-xl sm:text-2xl text-white tracking-tight">
                            {cls.name}
                          </h2>
                        </div>
                      </div>

                      {/* Filtros em Pílulas & Botão Fechar (Direita) */}
                      <div className="relative z-10 flex items-center gap-2 flex-wrap">
                        <div className="bg-slate-900/80 backdrop-blur-md p-1 rounded-2xl border border-white/15 flex items-center gap-1 shadow-inner">
                          <button
                            onClick={() => setGraphFilterType('all')}
                            className={`px-3 py-1 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                              graphFilterType === 'all' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-300 hover:text-white'
                            }`}
                          >
                            <span className="material-symbols-outlined text-[14px]">hub</span>
                            <span>Todos ({nodes.length})</span>
                          </button>
                          <button
                            onClick={() => setGraphFilterType('bncc')}
                            className={`px-2.5 py-1 rounded-xl text-xs font-bold transition flex items-center gap-1 cursor-pointer ${
                              graphFilterType === 'bncc' ? 'bg-sky-600 text-white shadow-md' : 'text-slate-300 hover:text-white'
                            }`}
                          >
                            <span className="w-2 h-2 rounded-full bg-sky-400"></span>
                            <span>BNCC (2)</span>
                          </button>
                          <button
                            onClick={() => setGraphFilterType('dua')}
                            className={`px-2.5 py-1 rounded-xl text-xs font-bold transition flex items-center gap-1 cursor-pointer ${
                              graphFilterType === 'dua' ? 'bg-emerald-600 text-white shadow-md' : 'text-slate-300 hover:text-white'
                            }`}
                          >
                            <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
                            <span>DUA (1)</span>
                          </button>
                          <button
                            onClick={() => setGraphFilterType('methodology')}
                            className={`px-2.5 py-1 rounded-xl text-xs font-bold transition flex items-center gap-1 cursor-pointer ${
                              graphFilterType === 'methodology' ? 'bg-amber-600 text-white shadow-md' : 'text-slate-300 hover:text-white'
                            }`}
                          >
                            <span className="w-2 h-2 rounded-full bg-amber-400"></span>
                            <span>Métodos (1)</span>
                          </button>
                          <button
                            onClick={() => setGraphFilterType('notes')}
                            className={`px-2.5 py-1 rounded-xl text-xs font-bold transition flex items-center gap-1 cursor-pointer ${
                              graphFilterType === 'notes' ? 'bg-purple-600 text-white shadow-md' : 'text-slate-300 hover:text-white'
                            }`}
                          >
                            <span className="w-2 h-2 rounded-full bg-pink-400"></span>
                            <span>Notas ({classNotes.length})</span>
                          </button>
                        </div>

                        {/* Botão Fechar Redondo */}
                        <button
                          onClick={() => {
                            setSelectedGraphClass(null);
                            setActiveGraphNode(null);
                          }}
                          className="w-9 h-9 rounded-2xl bg-sky-500/20 hover:bg-sky-500/40 text-sky-200 border border-sky-400/30 flex items-center justify-center transition cursor-pointer"
                          title="Fechar"
                        >
                          <span className="material-symbols-outlined text-[18px]">close</span>
                        </button>
                      </div>
                    </div>

                    {/* ============================================================ */}
                    {/* CORPO: CANVAS ESPACIAL COM FÍSICA & MOVIMENTAÇÃO + PAINEL LATERAL */}
                    {/* ============================================================ */}
                    <div className="flex-1 flex flex-col lg:flex-row overflow-hidden relative">
                      
                      {/* CANVAS DA REDE NEURAL (INTERATIVO COM MOUSE: DRAG NÓS + PAN + PARALLAX) */}
                      <div 
                        className={`flex-1 bg-[#050814] relative overflow-hidden flex items-center justify-center p-2 ${
                          graphDraggingNodeId ? 'cursor-grabbing' : (isPanningGraph ? 'cursor-grabbing' : 'cursor-crosshair')
                        }`}
                        onMouseDown={(e) => {
                          setIsPanningGraph(true);
                          setPanStartCoords({ x: e.clientX, y: e.clientY });
                        }}
                        onMouseMove={(e) => {
                          const rect = e.currentTarget.getBoundingClientRect();
                          
                          // 1. Drag do Nó Selecionado
                          if (graphDraggingNodeId) {
                            const svgElem = e.currentTarget.querySelector('svg');
                            if (svgElem) {
                              const svgRect = svgElem.getBoundingClientRect();
                              const rawX = ((e.clientX - svgRect.left) / svgRect.width) * 900;
                              const rawY = ((e.clientY - svgRect.top) / svgRect.height) * 560;
                              
                              const adjustedX = Math.round((rawX - 450 - graphPanOffset.x) / graphZoom + 450);
                              const adjustedY = Math.round((rawY - 280 - graphPanOffset.y) / graphZoom + 280);
                              
                              setGraphNodePositions(prev => ({
                                ...prev,
                                [graphDraggingNodeId]: { x: adjustedX, y: adjustedY }
                              }));
                            }
                            return;
                          }

                          // 2. Pan do Canvas
                          if (isPanningGraph) {
                            const dx = (e.clientX - panStartCoords.x);
                            const dy = (e.clientY - panStartCoords.y);
                            setGraphPanOffset(prev => ({ x: prev.x + dx, y: prev.y + dy }));
                            setPanStartCoords({ x: e.clientX, y: e.clientY });
                            return;
                          }

                          // 3. Parallax Suave com Amortecimento Cósmico
                          const centerX = rect.left + rect.width / 2;
                          const centerY = rect.top + rect.height / 2;
                          setGraphMouseParallax({
                            x: (e.clientX - centerX) * 0.035,
                            y: (e.clientY - centerY) * 0.035
                          });
                        }}
                        onMouseUp={() => {
                          setGraphDraggingNodeId(null);
                          setIsPanningGraph(false);
                        }}
                        onMouseLeave={() => {
                          setGraphDraggingNodeId(null);
                          setIsPanningGraph(false);
                          setGraphMouseParallax({ x: 0, y: 0 });
                        }}
                        onWheel={(e) => {
                          e.preventDefault();
                          const delta = e.deltaY < 0 ? 0.1 : -0.1;
                          setGraphZoom(prev => Math.min(Math.max(prev + delta, 0.4), 2.2));
                        }}
                      >
                        
                        {/* Brilhos Nebulares de Fundo com Parallax */}
                        <div 
                          className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[540px] h-[540px] bg-indigo-600/15 rounded-full blur-3xl pointer-events-none transition-transform duration-200"
                          style={{ transform: `translate(calc(-50% + ${graphMouseParallax.x * 1.5}px), calc(-50% + ${graphMouseParallax.y * 1.5}px))` }}
                        />
                        <div 
                          className="absolute top-1/4 left-1/3 w-72 h-72 bg-purple-600/10 rounded-full blur-3xl pointer-events-none transition-transform duration-300"
                          style={{ transform: `translate(${graphMouseParallax.x * 2.5}px, ${graphMouseParallax.y * 2.5}px)` }}
                        />

                        {/* SVG Canvas com Zoom, Pan e Parallax Interativo */}
                        <svg
                          viewBox="0 0 900 560"
                          className="w-full h-full max-h-[630px] select-none"
                          style={{ 
                            transform: `translate(${graphPanOffset.x + graphMouseParallax.x}px, ${graphPanOffset.y + graphMouseParallax.y}px) scale(${graphZoom})`, 
                            transition: isPanningGraph || graphDraggingNodeId ? 'none' : 'transform 0.2s cubic-bezier(0.25, 1, 0.5, 1)' 
                          }}
                        >
                          <defs>
                            {/* Grade de Pontos Estelares Modernos */}
                            <pattern id="modern-dot-grid" x="0" y="0" width="28" height="28" patternUnits="userSpaceOnUse">
                              <circle cx="14" cy="14" r="1.1" fill="#38bdf8" fillOpacity="0.16" />
                            </pattern>

                            {/* Filtro Glow de Alta Intensidade */}
                            <filter id="neural-glow" x="-50%" y="-50%" width="200%" height="200%">
                              <feGaussianBlur stdDeviation="5" result="blur" />
                              <feMerge>
                                <feMergeNode in="blur" />
                                <feMergeNode in="blur" />
                                <feMergeNode in="SourceGraphic" />
                              </feMerge>
                            </filter>

                            {/* Filtro Feixe Neon Intenso */}
                            <filter id="neon-beam-glow" x="-30%" y="-30%" width="160%" height="160%">
                              <feGaussianBlur stdDeviation="3.5" result="blur" />
                              <feMerge>
                                <feMergeNode in="blur" />
                                <feMergeNode in="SourceGraphic" />
                              </feMerge>
                            </filter>

                            <filter id="soft-glow" x="-20%" y="-20%" width="140%" height="140%">
                              <feGaussianBlur stdDeviation="2.5" result="blur" />
                              <feMerge>
                                <feMergeNode in="blur" />
                                <feMergeNode in="SourceGraphic" />
                              </feMerge>
                            </filter>

                            {/* Gradientes Lineares Dinâmicos dos Axônios */}
                            <linearGradient id="grad-root-bncc1" x1="0%" y1="100%" x2="0%" y2="0%">
                              <stop offset="0%" stopColor="#8b5cf6" stopOpacity="0.95" />
                              <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.95" />
                            </linearGradient>

                            <linearGradient id="grad-root-bncc2" x1="100%" y1="50%" x2="0%" y2="50%">
                              <stop offset="0%" stopColor="#8b5cf6" stopOpacity="0.95" />
                              <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.95" />
                            </linearGradient>

                            <linearGradient id="grad-root-maker" x1="0%" y1="50%" x2="100%" y2="50%">
                              <stop offset="0%" stopColor="#8b5cf6" stopOpacity="0.95" />
                              <stop offset="100%" stopColor="#fbbf24" stopOpacity="0.95" />
                            </linearGradient>

                            <linearGradient id="grad-root-dua" x1="0%" y1="0%" x2="100%" y2="100%">
                              <stop offset="0%" stopColor="#8b5cf6" stopOpacity="0.95" />
                              <stop offset="100%" stopColor="#34d399" stopOpacity="0.95" />
                            </linearGradient>

                            <linearGradient id="grad-cross" x1="50%" y1="0%" x2="50%" y2="100%">
                              <stop offset="0%" stopColor="#fbbf24" stopOpacity="0.85" />
                              <stop offset="100%" stopColor="#34d399" stopOpacity="0.95" />
                            </linearGradient>
                          </defs>

                          {/* Fundo com Grade Dotted de Alta Precisão */}
                          <rect width="100%" height="100%" fill="url(#modern-dot-grid)" className="pointer-events-none" />

                          {/* Anéis Orbitais Concêntricos de Radar Estelar */}
                          <g className="orbital-radars pointer-events-none opacity-20">
                            <circle cx="450" cy="280" r="110" fill="none" stroke="#818cf8" strokeWidth="1" strokeDasharray="3 6" />
                            <circle cx="450" cy="280" r="190" fill="none" stroke="#38bdf8" strokeWidth="1" strokeDasharray="4 8" />
                            <circle cx="450" cy="280" r="280" fill="none" stroke="#c084fc" strokeWidth="0.8" strokeDasharray="2 10" />
                          </g>

                          {/* 0. Micropartículas Cósmicas com Profundidade Parallax */}
                          <g className="glia-network opacity-45 pointer-events-none">
                            {gliaParticles.map((pt, i) => (
                              <circle
                                key={i}
                                cx={pt.x + (i % 2 === 0 ? graphMouseParallax.x * (pt.depth || 1) : -graphMouseParallax.x * (pt.depth || 1))}
                                cy={pt.y + (i % 2 === 0 ? graphMouseParallax.y * (pt.depth || 1) : -graphMouseParallax.y * (pt.depth || 1))}
                                r={pt.r}
                                fill={pt.color}
                                fillOpacity={pt.opacity}
                                className="animate-pulse"
                                style={{ animationDuration: `${2.5 + (i % 3)}s` }}
                              />
                            ))}
                          </g>

                          {/* 0.1 Ondas de Choque Sinápticas Expansivas que emanam do Núcleo */}
                          <g className="synaptic-shockwaves pointer-events-none">
                            <circle cx="450" cy="280" r="50" fill="none" stroke="#8b5cf6" strokeWidth="1.5">
                              <animate attributeName="r" values="50;180" dur="4s" repeatCount="indefinite" />
                              <animate attributeName="opacity" values="0.6;0" dur="4s" repeatCount="indefinite" />
                            </circle>
                            <circle cx="450" cy="280" r="50" fill="none" stroke="#38bdf8" strokeWidth="1">
                              <animate attributeName="r" values="50;220" dur="5s" begin="1.5s" repeatCount="indefinite" />
                              <animate attributeName="opacity" values="0.5;0" dur="5s" begin="1.5s" repeatCount="indefinite" />
                            </circle>
                          </g>

                          {/* 1. Sinapses Axônicas com Fótons Elétricos em Tempo Real */}
                          <g className="neural-axons">
                            {filteredEdges.map((edge, edgeIdx) => {
                              const sBase = nodes.find(n => n.id === edge.source);
                              const tBase = nodes.find(n => n.id === edge.target);
                              if (!sBase || !tBase) return null;

                              const s = graphNodePositions[sBase.id] || { x: sBase.x, y: sBase.y };
                              const t = graphNodePositions[tBase.id] || { x: tBase.x, y: tBase.y };

                              const isHighlighted = activeNodeData && (activeNodeData.id === tBase.id || activeNodeData.id === sBase.id);
                              
                              const dx = t.x - s.x;
                              const dy = t.y - s.y;
                              const len = Math.hypot(dx, dy) || 1;
                              const nx = -dy / len;
                              const ny = dx / len;
                              const curve = edge.curvature || 0;
                              const cx = (s.x + t.x) / 2 + nx * curve;
                              const cy = (s.y + t.y) / 2 + ny * curve;
                              
                              const pathD = curve !== 0 
                                ? `M ${s.x} ${s.y} Q ${cx} ${cy} ${t.x} ${t.y}`
                                : `M ${s.x} ${s.y} L ${t.x} ${t.y}`;

                              const pulseDuration = 1.4 + (edgeIdx % 3) * 0.3;
                              const strokeColor = edge.gradientId ? `url(#${edge.gradientId})` : edge.color;

                              return (
                                <g key={edge.id} className="axon-branch">
                                  {/* Halo do Axônio */}
                                  <path
                                    d={pathD}
                                    fill="none"
                                    stroke={strokeColor}
                                    strokeWidth="7"
                                    strokeOpacity="0.25"
                                    filter="url(#neon-beam-glow)"
                                  />
                                  {/* Linha Principal do Feixe */}
                                  <path
                                    d={pathD}
                                    fill="none"
                                    stroke={strokeColor}
                                    strokeOpacity={isHighlighted ? 0.95 : 0.8}
                                    strokeWidth={isHighlighted ? 3.5 : 2.2}
                                    strokeDasharray={edge.type === 'cross' ? '6 4' : undefined}
                                    filter={isHighlighted ? 'url(#neural-glow)' : undefined}
                                  />
                                  {/* Núcleo de Luz Brilhante */}
                                  <path
                                    d={pathD}
                                    fill="none"
                                    stroke="#ffffff"
                                    strokeWidth="0.8"
                                    strokeOpacity="0.85"
                                  />
                                  {/* Micro-Fóton Sináptico Elétrico 1 */}
                                  <circle r="3" fill="#ffffff" filter="url(#neural-glow)">
                                    <animateMotion
                                      path={pathD}
                                      dur={`${pulseDuration}s`}
                                      repeatCount="indefinite"
                                      rotate="auto"
                                    />
                                  </circle>
                                  <circle r="1.6" fill={edge.color}>
                                    <animateMotion
                                      path={pathD}
                                      dur={`${pulseDuration}s`}
                                      repeatCount="indefinite"
                                      rotate="auto"
                                    />
                                  </circle>
                                  {/* Micro-Fóton Sináptico Elétrico 2 (Seguidor com delay) */}
                                  <circle r="2" fill="#ffffff" opacity="0.8">
                                    <animateMotion
                                      path={pathD}
                                      dur={`${pulseDuration}s`}
                                      begin={`${pulseDuration * 0.45}s`}
                                      repeatCount="indefinite"
                                      rotate="auto"
                                    />
                                  </circle>
                                </g>
                              );
                            })}
                          </g>

                          {/* 2. Nós Satélites com Pílulas de Texto Multilinha Completas */}
                          <g className="dendrite-nodes">
                            {filteredNodes.filter(n => n.type !== 'root').map((n) => {
                              const isSelected = activeNodeData && activeNodeData.id === n.id;
                              const isDragging = graphDraggingNodeId === n.id;
                              const pos = graphNodePositions[n.id] || { x: n.x, y: n.y };
                              const lines = n.titleLines || [n.title];

                              return (
                                <g
                                  key={n.id}
                                  transform={`translate(${pos.x}, ${pos.y})`}
                                  onMouseDown={(e) => {
                                    e.stopPropagation();
                                    setGraphDraggingNodeId(n.id);
                                    setActiveGraphNode(n);
                                  }}
                                  className="cursor-grab active:cursor-grabbing group"
                                >
                                  {/* Halo de Respiração Bio-Luminescente */}
                                  <circle 
                                    r={n.radius + 14} 
                                    fill={n.color} 
                                    fillOpacity={isSelected ? 0.35 : 0.16}
                                    filter="url(#neon-beam-glow)"
                                  >
                                    <animate attributeName="r" values={`${n.radius + 10};${n.radius + 16};${n.radius + 10}`} dur="3s" repeatCount="indefinite" />
                                  </circle>

                                  {isSelected && (
                                    <circle
                                      r={n.radius + 7}
                                      fill="none"
                                      stroke={n.color}
                                      strokeWidth="1.8"
                                      strokeDasharray="4 4"
                                      className="animate-spin opacity-95"
                                      style={{ animationDuration: '6s' }}
                                    />
                                  )}

                                  {/* Membrana do Nó com Efeito Vidro */}
                                  <circle
                                    r={n.radius}
                                    fill="#0b1120"
                                    stroke={n.color}
                                    strokeWidth={isSelected || isDragging ? 3.5 : 2.4}
                                    filter={isSelected || isDragging ? 'url(#neural-glow)' : 'url(#soft-glow)'}
                                    className="transition-all duration-200 group-hover:scale-105"
                                  />

                                  {/* Ícone */}
                                  <text
                                    textAnchor="middle"
                                    dy="6"
                                    className="font-['Material_Symbols_Outlined'] text-[21px] select-none pointer-events-none"
                                    fill={n.color}
                                  >
                                    {n.icon}
                                  </text>

                                  {/* PÍLULA FLUTUANTE DE TEXTO COMPLETO MULTILINHA */}
                                  <g transform={`translate(0, ${n.radius + 10})`} className="pointer-events-none">
                                    {/* Card de Fundo Glassmorphism */}
                                    <rect
                                      x="-85"
                                      y="0"
                                      width="170"
                                      height={lines.length > 1 ? 40 : 28}
                                      rx="12"
                                      fill="rgba(15, 23, 42, 0.88)"
                                      stroke={n.color}
                                      strokeWidth={isSelected ? '1.6' : '0.9'}
                                      strokeOpacity={isSelected ? 0.95 : 0.45}
                                      className="backdrop-blur-md"
                                    />
                                    {/* Linha 1 do Texto */}
                                    <text
                                      x="0"
                                      y="15"
                                      textAnchor="middle"
                                      className={`text-[11.5px] font-['Plus_Jakarta_Sans',sans-serif] font-bold select-none ${
                                        isSelected ? 'fill-white font-extrabold' : 'fill-slate-100'
                                      }`}
                                    >
                                      {lines[0]}
                                    </text>
                                    {/* Linha 2 do Texto (Se existir) */}
                                    {lines[1] && (
                                      <text
                                        x="0"
                                        y="29"
                                        textAnchor="middle"
                                        className="text-[9.5px] font-sans font-medium select-none fill-slate-300"
                                      >
                                        {lines[1]}
                                      </text>
                                    )}
                                  </g>
                                </g>
                              );
                            })}
                          </g>

                          {/* 3. Soma Cerebral Central da Turma (Neurônio Mestre com Multilinhas) */}
                          {nodes[0] && (() => {
                            const posRoot = graphNodePositions[nodes[0].id] || { x: nodes[0].x, y: nodes[0].y };
                            const isDraggingRoot = graphDraggingNodeId === nodes[0].id;
                            const isSelected = activeNodeData && activeNodeData.id === nodes[0].id;

                            return (
                              <g
                                transform={`translate(${posRoot.x}, ${posRoot.y})`}
                                onMouseDown={(e) => {
                                  e.stopPropagation();
                                  setGraphDraggingNodeId(nodes[0].id);
                                  setActiveGraphNode(nodes[0]);
                                }}
                                className="cursor-grab active:cursor-grabbing group"
                              >
                                {/* Halos Concêntricos Bio-Pulsantes da Turma */}
                                <circle
                                  r={nodes[0].radius + 24}
                                  fill="#8b5cf6"
                                  fillOpacity="0.16"
                                  className="animate-pulse"
                                />
                                <circle
                                  r={nodes[0].radius + 14}
                                  fill="none"
                                  stroke="#a78bfa"
                                  strokeWidth="2"
                                  strokeDasharray="6 4"
                                  className="animate-spin opacity-90"
                                  style={{ animationDuration: '8s' }}
                                />

                                {/* Membrana Principal da Turma */}
                                <circle
                                  r={nodes[0].radius}
                                  fill="#170f38"
                                  stroke="#c4b5fd"
                                  strokeWidth="3.8"
                                  filter="url(#neural-glow)"
                                  className="transition-all duration-200 group-hover:scale-105"
                                />

                                {/* Ícone Cérebro */}
                                <text
                                  textAnchor="middle"
                                  dy="-10"
                                  className="font-['Material_Symbols_Outlined'] text-[24px] select-none pointer-events-none fill-sky-200"
                                >
                                  psychology
                                </text>

                                {/* Texto: Linha 1 (Grade/Série) */}
                                <text
                                  textAnchor="middle"
                                  dy="11"
                                  className="text-[11.5px] font-['Plus_Jakarta_Sans',sans-serif] font-extrabold select-none pointer-events-none fill-white tracking-tight"
                                >
                                  {nodes[0].gradeText}
                                </text>
                                
                                {/* Texto: Linha 2 (Disciplina) */}
                                <text
                                  textAnchor="middle"
                                  dy="24"
                                  className="text-[9.5px] font-bold select-none pointer-events-none fill-sky-300 uppercase tracking-wider"
                                >
                                  {nodes[0].subtitle.split(' • ')[0]}
                                </text>

                                {/* Pílula Inferior com Nome Completo da Turma e Matrículas */}
                                <g transform={`translate(0, ${nodes[0].radius + 10})`} className="pointer-events-none">
                                  <rect
                                    x="-95"
                                    y="0"
                                    width="190"
                                    height="38"
                                    rx="14"
                                    fill="rgba(15, 23, 42, 0.92)"
                                    stroke="#8b5cf6"
                                    strokeWidth="1.4"
                                    strokeOpacity="0.75"
                                    className="backdrop-blur-md"
                                  />
                                  <text
                                    x="0"
                                    y="15"
                                    textAnchor="middle"
                                    className="text-[11.5px] font-['Plus_Jakarta_Sans',sans-serif] font-bold fill-white"
                                  >
                                    {nodes[0].title}
                                  </text>
                                  <text
                                    x="0"
                                    y="29"
                                    textAnchor="middle"
                                    className="text-[9.5px] font-mono font-medium fill-purple-300"
                                  >
                                    {nodes[0].studentsText} • {cls.shift}
                                  </text>
                                </g>
                              </g>
                            );
                          })()}
                        </svg>

                        {/* CONTROLES DE ZOOM & VISUALIZAÇÃO (DOCK FLUTUANTE MODERNO) */}
                        <div className="absolute bottom-4 left-4 bg-slate-900/90 backdrop-blur-md p-1.5 rounded-2xl border border-slate-700/70 flex items-center gap-1 shadow-2xl z-20">
                          <button
                            onClick={() => setGraphZoom(prev => Math.min(prev + 0.15, 2.2))}
                            className="w-8 h-8 rounded-xl bg-slate-800/90 hover:bg-slate-700 text-slate-100 flex items-center justify-center text-sm font-bold cursor-pointer transition shadow-xs"
                            title="Aumentar Zoom"
                          >
                            <span className="material-symbols-outlined text-[16px]">add</span>
                          </button>
                          <button
                            onClick={() => {
                              setGraphZoom(1.0);
                              setGraphPanOffset({ x: 0, y: 0 });
                              setGraphNodePositions({});
                            }}
                            className="px-2.5 h-8 rounded-xl bg-slate-800/90 hover:bg-slate-700 text-slate-200 text-[11px] font-mono font-bold cursor-pointer transition flex items-center gap-1"
                            title="Resetar Posições & Zoom (100%)"
                          >
                            <span className="material-symbols-outlined text-[14px]">center_focus_strong</span>
                            <span>100%</span>
                          </button>
                          <button
                            onClick={() => setGraphZoom(prev => Math.max(prev - 0.15, 0.4))}
                            className="w-8 h-8 rounded-xl bg-slate-800/90 hover:bg-slate-700 text-slate-100 flex items-center justify-center text-sm font-bold cursor-pointer transition shadow-xs"
                            title="Diminuir Zoom"
                          >
                            <span className="material-symbols-outlined text-[16px]">remove</span>
                          </button>
                        </div>

                        {/* BADGE DE INTERATIVIDADE ULTRA-MODERNA */}
                        <div className="absolute top-4 left-4 bg-slate-900/80 backdrop-blur-md px-3.5 py-1.5 rounded-full border border-slate-700/60 shadow-lg text-[11px] text-slate-300 font-medium pointer-events-none z-10 flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span>
                          <span>Rede Sináptica Ativa • Arraste os nós livremente</span>
                        </div>

                        {/* BOTÃO FLUTUANTE MINIMALISTA (+) ADICIONAR NOTA / SUBNOTA */}
                        <button
                          onClick={() => {
                            setNewNoteForm({
                              type: 'note',
                              title: '',
                              desc: '',
                              parentId: activeNodeData ? activeNodeData.id : 'root'
                            });
                            setIsAddNoteModalOpen(true);
                          }}
                          className="absolute top-4 right-4 w-9 h-9 rounded-full bg-slate-900/85 hover:bg-slate-800 text-slate-200 hover:text-white shadow-xl border border-slate-700/70 hover:border-indigo-500/60 flex items-center justify-center cursor-pointer active:scale-90 transition-all duration-200 backdrop-blur-md z-20 group hover:shadow-indigo-500/20"
                          title="Adicionar Nota ou Subnota (+)"
                        >
                          <span className="material-symbols-outlined text-[20px] font-bold group-hover:rotate-90 transition-transform duration-300">add</span>
                        </button>
                      </div>

                      {/* ============================================================ */}
                      {/* PAINEL LATERAL DIREITO: DETALHE DO NÓ & LEGENDA DA TURMA */}
                      {/* ============================================================ */}
                      <div className="w-full lg:w-96 bg-slate-950/95 border-t lg:border-t-0 lg:border-l border-slate-800/80 p-5 sm:p-6 flex flex-col justify-between overflow-y-auto space-y-4 shrink-0 backdrop-blur-xl">
                        
                        <div className="space-y-4">
                          {/* Badge da Turma */}
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-indigo-950/70 text-indigo-300 border border-indigo-700/50">
                              <span className="material-symbols-outlined text-[15px]">psychology</span>
                              <span>{cls.students_count || 25} ALUNOS</span>
                            </span>
                            <span className="text-[10px] text-slate-400 font-mono flex items-center gap-1">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                              <span>Potencial Ativo</span>
                            </span>
                          </div>

                          {/* Título & Disciplina */}
                          <div>
                            <h3 className="font-['Plus_Jakarta_Sans',sans-serif] font-extrabold text-xl text-white">
                              {cls.name}
                            </h3>
                            <p className="text-xs text-slate-400 mt-0.5">{cls.subject} • {cls.shift}</p>
                          </div>

                          {/* Card Dinâmico do Nó Selecionado */}
                          <div className="bg-slate-900/90 rounded-2xl p-4 border border-indigo-800/40 space-y-2 shadow-lg">
                            <div className="flex items-center justify-between gap-2">
                              <span 
                                className="text-[10px] font-mono font-bold px-2.5 py-0.5 rounded-full uppercase"
                                style={{ backgroundColor: `${activeNodeData.color}25`, color: activeNodeData.color, border: `1px solid ${activeNodeData.color}50` }}
                              >
                                {activeNodeData.badge || activeNodeData.subtitle}
                              </span>
                              <div className="flex items-center gap-1">
                                {activeNodeData.isCustomNote && (
                                  <button
                                    onClick={() => {
                                      setCustomGraphNotes(prev => prev.filter(n => n.id !== activeNodeData.id));
                                      setActiveGraphNode(null);
                                      showNotification('Nota removida do grafo da turma! 🗑️');
                                    }}
                                    className="p-1 text-rose-400 hover:text-rose-300 hover:bg-rose-950/60 rounded-md transition text-xs flex items-center gap-1 cursor-pointer"
                                    title="Excluir esta Nota"
                                  >
                                    <span className="material-symbols-outlined text-[15px]">delete</span>
                                  </button>
                                )}
                                {activeGraphNode && (
                                  <button 
                                    onClick={() => setActiveGraphNode(null)} 
                                    className="text-slate-400 hover:text-white text-xs cursor-pointer p-1"
                                    title="Desmarcar"
                                  >
                                    ✕
                                  </button>
                                )}
                              </div>
                            </div>
                            <h4 className="font-bold text-sm text-white flex items-center gap-1.5">
                              {activeNodeData.title}
                            </h4>
                            <p className="text-xs text-slate-300 leading-relaxed">
                              {activeNodeData.desc}
                            </p>
                          </div>

                          {/* LEGENDA VISUAL EXPANDIDA COM NOTAS & SUBNOTAS */}
                          <div className="space-y-3 bg-slate-900/80 p-4 rounded-2xl border border-slate-800 shadow-xl">
                            <div className="flex items-center justify-between">
                              <span className="text-[11px] font-bold uppercase text-slate-300 tracking-wider flex items-center gap-1.5">
                                <span className="material-symbols-outlined text-[15px] text-indigo-400">category</span>
                                <span>LEGENDA DA REDE NEURAL</span>
                              </span>
                              
                              <button
                                onClick={() => {
                                  setNewNoteForm({
                                    type: 'note',
                                    title: '',
                                    desc: '',
                                    parentId: activeNodeData ? activeNodeData.id : 'root'
                                  });
                                  setIsAddNoteModalOpen(true);
                                }}
                                className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white flex items-center gap-1 cursor-pointer transition shadow-xs"
                                title="Adicionar Nova Nota"
                              >
                                <span className="material-symbols-outlined text-[13px]">add</span>
                                <span>+ Nota</span>
                              </button>
                            </div>
                            
                            <div className="grid grid-cols-1 gap-2.5 text-xs">
                              {/* 1. Núcleo da Turma */}
                              <div className="flex items-center gap-2.5">
                                <div className="w-4 h-4 rounded-full bg-purple-600 flex items-center justify-center shadow-[0_0_8px_#8b5cf6] border border-purple-300">
                                  <span className="text-[9px]">🧠</span>
                                </div>
                                <div className="flex flex-col">
                                  <span className="text-slate-200 font-semibold text-xs">Núcleo da Turma</span>
                                  <span className="text-[10px] text-slate-400">Soma cerebral com {cls.students_count || 25} alunos</span>
                                </div>
                              </div>

                              {/* 2. Sinapse BNCC */}
                              <div className="flex items-center gap-2.5">
                                <div className="w-4 h-4 rounded-full bg-sky-500 shadow-[0_0_8px_#38bdf8] border border-sky-300"></div>
                                <div className="flex flex-col">
                                  <span className="text-slate-200 font-semibold text-xs">Sinapse BNCC</span>
                                  <span className="text-[10px] text-slate-400">Habilidades e competências mobilizadas</span>
                                </div>
                              </div>

                              {/* 3. Metodologia Ativa */}
                              <div className="flex items-center gap-2.5">
                                <div className="w-4 h-4 rounded-full bg-amber-500 shadow-[0_0_8px_#fbbf24] border border-amber-300"></div>
                                <div className="flex flex-col">
                                  <span className="text-slate-200 font-semibold text-xs">Metodologia Ativa</span>
                                  <span className="text-[10px] text-slate-400">Práticas Maker, Projetos e Desafios</span>
                                </div>
                              </div>

                              {/* 4. Inclusão DUA / AEE */}
                              <div className="flex items-center gap-2.5">
                                <div className="w-4 h-4 rounded-full bg-emerald-500 shadow-[0_0_8px_#34d399] border border-emerald-300"></div>
                                <div className="flex flex-col">
                                  <span className="text-slate-200 font-semibold text-xs">Inclusão DUA / AEE</span>
                                  <span className="text-[10px] text-slate-400">Acessibilidade e engajamento adaptativo</span>
                                </div>
                              </div>

                              {/* 5. Nota de Campo Docente */}
                              <div className="flex items-center gap-2.5 pt-1 border-t border-slate-800/80">
                                <div className="w-4 h-4 rounded-full bg-slate-100 shadow-[0_0_8px_#f8fafc] border border-slate-400 flex items-center justify-center">
                                  <span className="text-[8px] text-slate-900 font-bold">📝</span>
                                </div>
                                <div className="flex flex-col">
                                  <div className="flex items-center gap-1.5">
                                    <span className="text-slate-200 font-semibold text-xs">Nota de Campo</span>
                                    <span className="text-[9px] px-1.5 py-0.2 rounded-full bg-slate-800 text-slate-300 font-mono">
                                      {classNotes.filter(n => n.type === 'note').length}
                                    </span>
                                  </div>
                                  <span className="text-[10px] text-slate-400">Observações e registros docentes</span>
                                </div>
                              </div>

                              {/* 6. Subnota / Insight IA */}
                              <div className="flex items-center gap-2.5">
                                <div className="w-4 h-4 rounded-full bg-pink-500 shadow-[0_0_8px_#f472b6] border border-pink-300 flex items-center justify-center">
                                  <span className="text-[8px] text-white font-bold">🌸</span>
                                </div>
                                <div className="flex flex-col">
                                  <div className="flex items-center gap-1.5">
                                    <span className="text-slate-200 font-semibold text-xs">Subnota / Insight IA</span>
                                    <span className="text-[9px] px-1.5 py-0.2 rounded-full bg-pink-950 text-pink-300 font-mono">
                                      {classNotes.filter(n => n.type === 'subnote').length}
                                    </span>
                                  </div>
                                  <span className="text-[10px] text-slate-400">Hipóteses e diagnósticos de aprendizagem</span>
                                </div>
                              </div>

                              {/* 7. Conceito / Tag (#) */}
                              <div className="flex items-center gap-2.5">
                                <div className="w-4 h-4 rounded-full bg-amber-400 shadow-[0_0_8px_#fbbf24] border border-amber-200 flex items-center justify-center">
                                  <span className="text-[8px] text-amber-950 font-bold">#</span>
                                </div>
                                <div className="flex flex-col">
                                  <div className="flex items-center gap-1.5">
                                    <span className="text-slate-200 font-semibold text-xs">Conceito / Tag</span>
                                    <span className="text-[9px] px-1.5 py-0.2 rounded-full bg-amber-950 text-amber-300 font-mono">
                                      {classNotes.filter(n => n.type === 'concept').length}
                                    </span>
                                  </div>
                                  <span className="text-[10px] text-slate-400">Evidências e tópicos de interesse</span>
                                </div>
                              </div>
                            </div>

                            <div className="pt-2.5 border-t border-slate-800 space-y-1.5 text-[11px] text-slate-400">
                              <div className="flex items-center gap-2">
                                <div className="w-6 h-1 rounded-full bg-sky-400 shadow-[0_0_6px_#38bdf8]"></div>
                                <span>Feixe Axônico Curricular Ativo</span>
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Botões de Ação na Base */}
                        <div className="pt-3 border-t border-slate-800/80 space-y-2">
                          <button
                            onClick={() => {
                              const skillFocus = activeNodeData.type === 'bncc' ? [activeNodeData.code] : (cls.taught_skills || []);
                              setNovoPlanoForm({
                                ...novoPlanoForm,
                                serie: cls.grade,
                                disciplina: cls.subject,
                                skill_codes: skillFocus,
                                classroom_description: `Turma: ${cls.name} (${cls.students_count} alunos, turno ${cls.shift}). Requisitos DUA: ${cls.aee_notes || ''} | Foco Sináptico: ${activeNodeData.title}`
                              });
                              setSelectedGraphClass(null);
                              setCurrentView('novo_plano');
                            }}
                            className="w-full py-3 px-4 bg-gradient-to-r from-indigo-600 via-purple-600 to-sky-600 hover:from-indigo-500 hover:to-sky-500 text-white rounded-2xl text-xs sm:text-sm font-bold transition shadow-xl flex items-center justify-center gap-2 cursor-pointer hover:shadow-indigo-500/30"
                          >
                            <span className="material-symbols-outlined text-[18px]">auto_awesome</span>
                            <span>Planejar Aula com este Foco</span>
                          </button>

                          <button
                            onClick={() => {
                              setSelectedClassForJournal(cls);
                              setNewJournalForm({
                                ...newJournalForm,
                                class_id: cls.id,
                                theme: `Aula sobre ${activeNodeData.title}`,
                                bncc_codes: activeNodeData.type === 'bncc' ? activeNodeData.code : (cls.taught_skills || []).join(', ')
                              });
                              setSelectedGraphClass(null);
                              setIsNewJournalModalOpen(true);
                            }}
                            className="w-full py-2.5 px-3 bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white rounded-2xl text-xs font-semibold transition border border-slate-800 flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-[15px]">edit_note</span>
                            <span>Registrar Diário de Bordo</span>
                          </button>
                        </div>

                      </div>
                    </div>

                    {/* ============================================================ */}
                    {/* MODAL: ADICIONAR NOTA / SUBNOTA NO GRAFO */}
                    {/* ============================================================ */}
                    {isAddNoteModalOpen && (
                      <div className="absolute inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md animate-fade-in">
                        <div className="bg-slate-900 border border-indigo-700/60 rounded-3xl max-w-lg w-full p-6 text-white shadow-2xl space-y-5">
                          
                          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                            <div className="flex items-center gap-2.5">
                              <div className="w-8 h-8 rounded-xl bg-indigo-600/30 border border-indigo-500/40 flex items-center justify-center text-indigo-400">
                                <span className="material-symbols-outlined text-[20px]">add_circle</span>
                              </div>
                              <div>
                                <h3 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-base text-white">
                                  Adicionar Nota / Insight ao Grafo
                                </h3>
                                <p className="text-[11px] text-slate-400">Turma: {cls.name}</p>
                              </div>
                            </div>
                            <button
                              onClick={() => setIsAddNoteModalOpen(false)}
                              className="text-slate-400 hover:text-white text-xs cursor-pointer p-1"
                            >
                              ✕
                            </button>
                          </div>

                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              if (!newNoteForm.title.trim()) return;

                              const typeColors = {
                                note: '#f8fafc',
                                subnote: '#f472b6',
                                concept: '#fbbf24'
                              };

                              const typeIcons = {
                                note: 'sticky_note_2',
                                subnote: 'psychology',
                                concept: 'tag'
                              };

                              const typeBadges = {
                                note: 'Nota de Campo',
                                subnote: 'Subnota / Insight IA',
                                concept: 'Conceito IA'
                              };

                              const newNote = {
                                id: `note-${Date.now()}`,
                                classId: cls.id,
                                type: newNoteForm.type,
                                parentId: newNoteForm.parentId || 'root',
                                titleLines: [
                                  newNoteForm.title.length > 20 ? newNoteForm.title.substring(0, 20) + '...' : newNoteForm.title,
                                  typeBadges[newNoteForm.type]
                                ],
                                title: newNoteForm.title,
                                subtitle: typeBadges[newNoteForm.type],
                                desc: newNoteForm.desc || 'Nota pedagógica registrada no mapa sináptico da turma.',
                                color: typeColors[newNoteForm.type],
                                icon: typeIcons[newNoteForm.type],
                                badge: typeBadges[newNoteForm.type],
                                x: 300 + (Math.random() * 200 - 100),
                                y: 360 + (Math.random() * 120 - 60),
                                radius: 26
                              };

                              setCustomGraphNotes(prev => [newNote, ...prev]);
                              setActiveGraphNode(newNote);
                              setIsAddNoteModalOpen(false);
                              showNotification('Nova nota conectada à Rede Neural com sucesso! ✨');
                            }}
                            className="space-y-4 text-xs"
                          >
                            {/* Seleção do Tipo de Registro */}
                            <div className="space-y-1.5">
                              <label className="font-bold text-slate-300">Tipo de Registro no Grafo *</label>
                              <div className="grid grid-cols-3 gap-2">
                                {[
                                  { id: 'note', label: 'Nota de Campo', icon: 'sticky_note_2', color: 'border-slate-300 text-slate-100 bg-slate-800' },
                                  { id: 'subnote', label: 'Subnota / IA', icon: 'psychology', color: 'border-pink-400 text-pink-300 bg-pink-950/40' },
                                  { id: 'concept', label: 'Conceito (#)', icon: 'tag', color: 'border-amber-400 text-amber-300 bg-amber-950/40' }
                                ].map(t => (
                                  <button
                                    key={t.id}
                                    type="button"
                                    onClick={() => setNewNoteForm(prev => ({ ...prev, type: t.id }))}
                                    className={`p-2.5 rounded-xl border text-center flex flex-col items-center gap-1 transition cursor-pointer ${
                                      newNoteForm.type === t.id
                                        ? `${t.color} ring-2 ring-indigo-500 shadow-md font-bold`
                                        : 'border-slate-700 text-slate-400 bg-slate-800/60 hover:bg-slate-800'
                                    }`}
                                  >
                                    <span className="material-symbols-outlined text-[18px]">{t.icon}</span>
                                    <span className="text-[11px]">{t.label}</span>
                                  </button>
                                ))}
                              </div>
                            </div>

                            {/* Título da Nota */}
                            <div className="space-y-1">
                              <label className="font-bold text-slate-300">Título / Frase Resumo *</label>
                              <input
                                type="text"
                                required
                                value={newNoteForm.title}
                                onChange={(e) => setNewNoteForm(prev => ({ ...prev, title: e.target.value }))}
                                placeholder="Ex: Excelente engajamento com simulação digital..."
                                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-white placeholder-slate-500 focus:ring-2 focus:ring-primary focus:outline-none"
                              />
                            </div>

                            {/* Vincular ao Nó (Sinapse) */}
                            <div className="space-y-1">
                              <label className="font-bold text-slate-300">Conectar / Vincular a *</label>
                              <select
                                value={newNoteForm.parentId}
                                onChange={(e) => setNewNoteForm(prev => ({ ...prev, parentId: e.target.value }))}
                                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-white focus:ring-2 focus:ring-primary focus:outline-none cursor-pointer"
                              >
                                <option value="root">🧠 Núcleo Central da Turma ({cls.name})</option>
                                <option value={`bncc-${defaultSkills[0]}`}>🔵 Habilidade BNCC {defaultSkills[0]}</option>
                                {secondSkill && <option value={`bncc-${secondSkill}`}>🔵 Habilidade BNCC {secondSkill}</option>}
                                <option value="mth-maker">🟡 Metodologia Ativa (Cultura Maker)</option>
                                <option value="dua-gamificacao">🟢 Inclusão DUA &amp; AEE (Gamificação)</option>
                              </select>
                            </div>

                            {/* Detalhamento Pedagógico */}
                            <div className="space-y-1">
                              <label className="font-bold text-slate-300">Observação Pedagógica / Detalhamento</label>
                              <textarea
                                rows={3}
                                value={newNoteForm.desc}
                                onChange={(e) => setNewNoteForm(prev => ({ ...prev, desc: e.target.value }))}
                                placeholder="Descreva os pontos de destaque observados durante as atividades pedagógicas..."
                                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-white placeholder-slate-500 focus:ring-2 focus:ring-primary focus:outline-none resize-none"
                              />
                            </div>

                            <div className="pt-2 flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => setIsAddNoteModalOpen(false)}
                                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold transition cursor-pointer"
                              >
                                Cancelar
                              </button>
                              <button
                                type="submit"
                                className="px-5 py-2 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-bold shadow-md shadow-purple-950/40 transition cursor-pointer flex items-center gap-1.5"
                              >
                                <span className="material-symbols-outlined text-[16px]">hub</span>
                                <span>Conectar ao Grafo</span>
                              </button>
                            </div>
                          </form>

                        </div>
                      </div>
                    )}

                  </div>
                </div>
              );
            })()}

            {/* MODAL: NOVA TURMA */}
            {isNewClassModalOpen && (
              <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
                <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-5">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                    <h3 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-lg text-slate-900 dark:text-white flex items-center gap-2">
                      <span className="material-symbols-outlined text-indigo-600">groups</span>
                      <span>Cadastrar Nova Turma</span>
                    </h3>
                    <button onClick={() => setIsNewClassModalOpen(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                      <span className="material-symbols-outlined">close</span>
                    </button>
                  </div>

                  <form onSubmit={(e) => {
                    e.preventDefault();
                    if (!newClassForm.name) return;
                    const createdClass = {
                      id: `class-${Date.now()}`,
                      ...newClassForm,
                      taught_skills: [],
                      created_at: new Date().toISOString().split('T')[0]
                    };
                    const updated = [createdClass, ...classesList];
                    setClassesList(updated);
                    setIsNewClassModalOpen(false);
                    setNewClassForm({
                      name: '',
                      subject: 'Geografia',
                      grade: '8º Ano - Ensino Fundamental',
                      shift: 'Matutino',
                      students_count: 30,
                      aee_notes: '',
                      pedagogical_style: ''
                    });
                  }} className="space-y-4">
                    <div>
                      <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">Nome / Identificação da Turma</label>
                      <input
                        type="text"
                        required
                        placeholder="Ex: 8º Ano B - Vespertino"
                        value={newClassForm.name}
                        onChange={e => setNewClassForm({ ...newClassForm, name: e.target.value })}
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-600"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">Componente Curricular</label>
                        <input
                          type="text"
                          required
                          value={newClassForm.subject}
                          onChange={e => setNewClassForm({ ...newClassForm, subject: e.target.value })}
                          className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-600"
                        />
                      </div>
                      <div>
                        <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">Nº de Alunos</label>
                        <input
                          type="number"
                          min="1"
                          max="100"
                          required
                          value={newClassForm.students_count || 30}
                          onChange={e => setNewClassForm({ ...newClassForm, students_count: parseInt(e.target.value, 10) || 1 })}
                          className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-600 font-semibold"
                        />
                      </div>
                      <div>
                        <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">Turno</label>
                        <select
                          value={newClassForm.shift}
                          onChange={e => setNewClassForm({ ...newClassForm, shift: e.target.value })}
                          className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-600"
                        >
                          <option value="Matutino">Matutino</option>
                          <option value="Vespertino">Vespertino</option>
                          <option value="Noturno">Noturno</option>
                          <option value="Integral">Integral</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">Observações DUA / AEE (Inclusão)</label>
                      <textarea
                        rows={2}
                        placeholder="Ex: 2 alunos com TEA, 1 com baixa visão..."
                        value={newClassForm.aee_notes}
                        onChange={e => setNewClassForm({ ...newClassForm, aee_notes: e.target.value })}
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2 text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-600"
                      />
                    </div>

                    <div className="flex items-center justify-end gap-3 pt-3">
                      <button
                        type="button"
                        onClick={() => setIsNewClassModalOpen(false)}
                        className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl"
                      >
                        Cancelar
                      </button>
                      <button
                        type="submit"
                        className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl text-xs shadow-xs"
                      >
                        Salvar Turma
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}

            {/* MODAL: NOVO DIÁRIO DE BORDO */}
            {isNewJournalModalOpen && (
              <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
                <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-5">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                    <h3 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-lg text-slate-900 dark:text-white flex items-center gap-2">
                      <span className="material-symbols-outlined text-indigo-600">auto_stories</span>
                      <span>Registrar Reflexão Pós-Aula</span>
                    </h3>
                    <button onClick={() => setIsNewJournalModalOpen(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                      <span className="material-symbols-outlined">close</span>
                    </button>
                  </div>

                  <form onSubmit={(e) => {
                    e.preventDefault();
                    if (!newJournalForm.theme) return;
                    const targetCls = classesList.find(c => c.id === newJournalForm.class_id) || classesList[0];
                    const codesArray = newJournalForm.bncc_codes.split(',').map(s => s.trim()).filter(Boolean);
                    const newEntry = {
                      id: `journal-${Date.now()}`,
                      class_id: targetCls ? targetCls.id : 'geral',
                      class_name: targetCls ? targetCls.name : 'Turma Geral',
                      theme: newJournalForm.theme,
                      date: new Date().toISOString().split('T')[0],
                      what_worked: newJournalForm.what_worked,
                      what_to_improve: newJournalForm.what_to_improve,
                      rating: Number(newJournalForm.rating) || 5,
                      bncc_codes: codesArray
                    };
                    setJournalEntries([newEntry, ...journalEntries]);

                    // Atualiza habilidades ministradas na turma
                    if (targetCls && codesArray.length > 0) {
                      const currentSet = new Set(targetCls.taught_skills || []);
                      codesArray.forEach(c => currentSet.add(c));
                      const updatedClasses = classesList.map(c => c.id === targetCls.id ? { ...c, taught_skills: Array.from(currentSet) } : c);
                      setClassesList(updatedClasses);
                    }

                    setIsNewJournalModalOpen(false);
                    setNewJournalForm({
                      class_id: '',
                      theme: '',
                      what_worked: '',
                      what_to_improve: '',
                      rating: 5,
                      bncc_codes: ''
                    });
                  }} className="space-y-4">
                    <div>
                      <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">Turma</label>
                      <select
                        value={newJournalForm.class_id}
                        onChange={e => {
                          const newCid = e.target.value;
                          setNewJournalForm({
                            ...newJournalForm,
                            class_id: newCid,
                            selected_plan_id: '',
                            theme: '',
                            bncc_codes: ''
                          });
                        }}
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-600"
                      >
                        {classesList.map(c => (
                          <option key={c.id} value={c.id}>{c.name} ({c.subject})</option>
                        ))}
                      </select>
                    </div>

                    {/* SELETOR SUSPENSO INTELIGENTE DE TEMA / PLANO DE AULA FILTRADO POR TURMA */}
                    {(() => {
                      const selectedCls = classesList.find(c => c.id === newJournalForm.class_id) || classesList[0];
                      const matchedPlans = savedPlans.filter(p => 
                        (p.class_id && p.class_id === selectedCls?.id) ||
                        (p.class_name && selectedCls && p.class_name.toLowerCase() === selectedCls.name.toLowerCase()) ||
                        (selectedCls && p.disciplina && p.disciplina.toLowerCase() === selectedCls.subject.toLowerCase()) ||
                        (p.turmaDescricao && selectedCls && p.turmaDescricao.includes(selectedCls.name))
                      );

                      return (
                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                              <span className="material-symbols-outlined text-[16px] text-indigo-600 dark:text-indigo-400">description</span>
                              <span>Tema / Objeto da Aula</span>
                            </label>
                            {matchedPlans.length > 0 && (
                              <span className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60 px-2 py-0.5 rounded-full border border-indigo-200/60 dark:border-indigo-800/60">
                                {matchedPlans.length} plano{matchedPlans.length > 1 ? 's' : ''} disponível{matchedPlans.length > 1 ? 'is' : ''}
                              </span>
                            )}
                          </div>

                          {/* Seletor Suspenso de Planos da Turma */}
                          <select
                            value={newJournalForm.selected_plan_id || (newJournalForm.theme ? 'manual' : '')}
                            onChange={e => {
                              const planId = e.target.value;
                              if (planId === 'manual') {
                                setNewJournalForm({
                                  ...newJournalForm,
                                  selected_plan_id: 'manual',
                                  theme: ''
                                });
                              } else if (planId) {
                                const foundPlan = savedPlans.find(p => p.id === planId);
                                if (foundPlan) {
                                  const skillsStr = (foundPlan.habilidades || [])
                                    .map(h => typeof h === 'string' ? h : h.codigo)
                                    .filter(Boolean)
                                    .join(', ');
                                  setNewJournalForm({
                                    ...newJournalForm,
                                    selected_plan_id: planId,
                                    theme: foundPlan.tema,
                                    bncc_codes: skillsStr || newJournalForm.bncc_codes
                                  });
                                }
                              } else {
                                setNewJournalForm({
                                  ...newJournalForm,
                                  selected_plan_id: '',
                                  theme: '',
                                  bncc_codes: ''
                                });
                              }
                            }}
                            className="w-full bg-slate-50 dark:bg-slate-800 border border-indigo-300 dark:border-indigo-700 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-600 shadow-2xs cursor-pointer"
                          >
                            <option value="">-- Selecione o Plano de Aula Ministrado --</option>
                            {matchedPlans.length > 0 && (
                              <optgroup label={`Planos de ${selectedCls?.name || 'Turma'}`}>
                                {matchedPlans.map(p => (
                                  <option key={p.id} value={p.id}>
                                    📄 {p.tema} ({p.disciplina} • {p.habilidades?.length || 0} hab.)
                                  </option>
                                ))}
                              </optgroup>
                            )}
                            <option value="manual">✏️ Digitar outro tema livremente...</option>
                          </select>

                          {/* Campo de texto livre (quando selecionado "manual" ou se o professor quiser digitar) */}
                          {(newJournalForm.selected_plan_id === 'manual' || matchedPlans.length === 0 || !newJournalForm.selected_plan_id) && (
                            <input
                              type="text"
                              required
                              placeholder="Digite o tema da aula (Ex: Geografia do RN: Matriz Eólica)"
                              value={newJournalForm.theme}
                              onChange={e => setNewJournalForm({ ...newJournalForm, theme: e.target.value })}
                              className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-600 transition"
                            />
                          )}
                        </div>
                      );
                    })()}

                    <div>
                      <label className="text-xs font-bold text-emerald-700 dark:text-emerald-300 block mb-1">O que funcionou muito bem?</label>
                      <textarea
                        rows={2}
                        required
                        placeholder="Ex: Os alunos se engajaram no debate em grupos..."
                        value={newJournalForm.what_worked}
                        onChange={e => setNewJournalForm({ ...newJournalForm, what_worked: e.target.value })}
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2 text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-600"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-bold text-amber-700 dark:text-amber-300 block mb-1">O que ajustar na próxima aula?</label>
                      <textarea
                        rows={2}
                        required
                        placeholder="Ex: Reduzir tempo da atividade 1 em 10 min..."
                        value={newJournalForm.what_to_improve}
                        onChange={e => setNewJournalForm({ ...newJournalForm, what_to_improve: e.target.value })}
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2 text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-600"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">Habilidades (Separadas por vírgula)</label>
                        <input
                          type="text"
                          placeholder="EF08GE20, RN-GEO-08"
                          value={newJournalForm.bncc_codes}
                          onChange={e => setNewJournalForm({ ...newJournalForm, bncc_codes: e.target.value })}
                          className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-600"
                        />
                      </div>
                      <div>
                        <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">Avaliação Geral (1 a 5)</label>
                        <select
                          value={newJournalForm.rating}
                          onChange={e => setNewJournalForm({ ...newJournalForm, rating: e.target.value })}
                          className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-600"
                        >
                          <option value="5">⭐⭐⭐⭐⭐ (Excelente)</option>
                          <option value="4">⭐⭐⭐⭐ (Muito Bom)</option>
                          <option value="3">⭐⭐⭐ (Regular)</option>
                          <option value="2">⭐⭐ (Desafiador)</option>
                          <option value="1">⭐ (Necessita Revisão)</option>
                        </select>
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-3 pt-3">
                      <button
                        type="button"
                        onClick={() => setIsNewJournalModalOpen(false)}
                        className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl"
                      >
                        Cancelar
                      </button>
                      <button
                        type="submit"
                        className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl text-xs shadow-xs"
                      >
                        Salvar Reflexão
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}

          </div>
        )}

                {/* ------------------------------------------------------------ */}
        {/* TELA DE RUBRICA ANALÍTICA (CUSTOMIZÁVEL COM EXPORTAÇÃO XLSX)  */}
        {/* ------------------------------------------------------------ */}
        {currentView === 'rubrica' && (() => {
          const rubricaPlan = activePlanView;
          const planId = rubricaPlan?.id || 'default-rubric-plan';
          const skillCode = rubricaPlan?.habilidades?.[0]?.codigo || rubricaPlan?.habilidades_bncc?.[0] || rubricaPlan?.habilidade || 'EF06MA01';
          const skillDesc = rubricaPlan?.habilidades?.[0]?.descricao || rubricaPlan?.descricao_habilidade || 'Demonstrar a compreensão do sistema de numeração decimal, incluindo a leitura, escrita e ordenação de números naturais de até seis ordens.';
          const planTitle = rubricaPlan?.tema || rubricaPlan?.title || 'Rubrica Analítica';
          const planDisciplina = rubricaPlan?.disciplina || 'Matemática';
          const planSerie = rubricaPlan?.serie || '6º Ano';

          // Usar estado global (não hooks dentro de IIFE)
          const expandedDims = rubricaExpandedDims;
          const setExpandedDims = setRubricaExpandedDims;
          const toggleDim = (id) => setRubricaExpandedDims(prev => ({...prev, [id]: !prev[id]}));
          const fabOpen = rubricaFabOpen;
          const setFabOpen = setRubricaFabOpen;

          // Níveis padrão (alinhados à Taxonomia de Bloom)
          const defaultLevels = [
            { id: 'em_desenvolvimento', nivel: 'Nível 1', label: 'Iniciante', color: 'text-red-600 dark:text-red-400', border: 'border-t-4 border-t-red-500', bg: 'bg-red-50/40 dark:bg-red-950/10', bloom: 'Lembrar', bloomIcon: '📌' },
            { id: 'basico', nivel: 'Nível 2', label: 'Intermédio', color: 'text-amber-600 dark:text-amber-400', border: 'border-t-4 border-t-amber-500', bg: 'bg-amber-50/40 dark:bg-amber-950/10', bloom: 'Compreender', bloomIcon: '📖' },
            { id: 'proficiente', nivel: 'Nível 3', label: 'Avançado', color: 'text-green-600 dark:text-green-400', border: 'border-t-4 border-t-green-500', bg: 'bg-green-50/40 dark:bg-green-950/10 font-medium', bloom: 'Aplicar e Analisar', bloomIcon: '🔧' },
            { id: 'avancado', nivel: 'Nível 4', label: 'Excelência', color: 'text-blue-600 dark:text-blue-400', border: 'border-t-4 border-t-blue-500', bg: 'bg-blue-50/40 dark:bg-blue-950/10', bloom: 'Avaliar e Criar', bloomIcon: '🎯' }
          ];

          // Dimensões padrão (com verbos de Bloom e cores específicas)
          const defaultDimensions = [
            {
              id: 'dim-1', dimensao: 'Compreensão Conceitual', peso: 30,
              icon: 'psychology',
              colorKey: 'indigo',
              em_desenvolvimento: 'Identifica e nomeia elementos básicos dos conceitos, mas não demonstra compreensão das relações entre eles.',
              basico: 'Explica os conceitos principais com suas próprias palavras e estabelece relações básicas entre elementos.',
              proficiente: 'Demonstra compreensão sólida, aplica conceitos com precisão em diferentes contextos e identifica relações de forma autônoma.',
              avancado: 'Extrapola o conhecimento base, formula análises inovadoras com argumentação fundamentada e propõe soluções criativas.'
            },
            {
              id: 'dim-2', dimensao: 'Aplicação Prática', peso: 40,
              icon: 'build',
              colorKey: 'emerald',
              em_desenvolvimento: 'Reconhece situações onde os conceitos se aplicam, mas necessita de orientação constante para executar tarefas práticas.',
              basico: 'Compreende o processo de aplicação, mas comete erros em contextos que exigem adaptação ou complexidade aumentada.',
              proficiente: 'Aplica os conceitos adequadamente em diferentes contextos de forma precisa, analisa resultados e identifica padrões.',
              avancado: 'Aplica conceitos em problemas complexos, avalia criticamente os resultados e propõe melhorias fundamentadas em situações reais.'
            },
            {
              id: 'dim-3', dimensao: 'Comunicação e Registro', peso: 30,
              icon: 'edit_note',
              colorKey: 'amber',
              em_desenvolvimento: 'Registra informações de forma desorganizada, com dificuldade de usar nomenclatura padrão, impossibilitando a leitura correta.',
              basico: 'O registro é legível e segue estrutura básica, mas apresenta falhas na nomenclatura técnica e na conexão entre ideias.',
              proficiente: 'Registra e comunica com clareza, utilizando a nomenclatura padrão adequadamente e organizando informações de forma lógica.',
              avancado: 'Justifica seus registros com vocabulário preciso e argumenta sobre as escolhas feitas, comunicando de forma convincente.'
            }
          ];

          // Mapa de cores para dimensões (light + dark mode)
          const dimColorMap = {
            indigo: {
              border: 'border-indigo-500',
              iconBg: 'bg-indigo-100 dark:bg-indigo-950/80',
              iconText: 'text-indigo-600 dark:text-indigo-400',
              hover: 'hover:bg-indigo-50/50 dark:hover:bg-indigo-950/20'
            },
            emerald: {
              border: 'border-emerald-500',
              iconBg: 'bg-emerald-100 dark:bg-emerald-950/80',
              iconText: 'text-emerald-600 dark:text-emerald-400',
              hover: 'hover:bg-emerald-50/50 dark:hover:bg-emerald-950/20'
            },
            amber: {
              border: 'border-amber-500',
              iconBg: 'bg-amber-100 dark:bg-amber-950/80',
              iconText: 'text-amber-600 dark:text-amber-400',
              hover: 'hover:bg-amber-50/50 dark:hover:bg-amber-950/20'
            },
            purple: {
              border: 'border-purple-500',
              iconBg: 'bg-purple-100 dark:bg-purple-950/80',
              iconText: 'text-purple-600 dark:text-purple-400',
              hover: 'hover:bg-purple-50/50 dark:hover:bg-purple-950/20'
            },
            cyan: {
              border: 'border-cyan-500',
              iconBg: 'bg-cyan-100 dark:bg-cyan-950/80',
              iconText: 'text-cyan-600 dark:text-cyan-400',
              hover: 'hover:bg-cyan-50/50 dark:hover:bg-cyan-950/20'
            },
            rose: {
              border: 'border-rose-500',
              iconBg: 'bg-rose-100 dark:bg-rose-950/80',
              iconText: 'text-rose-600 dark:text-rose-400',
              hover: 'hover:bg-rose-50/50 dark:hover:bg-rose-950/20'
            }
          };

          // Cores cíclicas para dimensões novas (sem colorKey definido)
          const cyclicColorKeys = ['purple', 'cyan', 'rose', 'indigo', 'emerald', 'amber'];

          // Inicialização / Recuperação da Rubrica Customizada
          const planCustom = customRubrics[planId];
          const activeLevels = planCustom?.levels || defaultLevels;

          // Mapeamento inteligente de ícones por nome da dimensão
          const getIconForDimension = (name, idx) => {
            const lower = (name || '').toLowerCase();
            if (lower.includes('compreens') || lower.includes('conceit') || lower.includes('cognit') || lower.includes('entendimento')) return 'psychology';
            if (lower.includes('aplica') || lower.includes('prátic') || lower.includes('pratica') || lower.includes('resolução') || lower.includes('problema')) return 'build';
            if (lower.includes('comunica') || lower.includes('registro') || lower.includes('expressão') || lower.includes('comunicação')) return 'edit_note';
            if (lower.includes('criativ') || lower.includes('criação') || lower.includes('inovação')) return 'lightbulb';
            if (lower.includes('colabor') || lower.includes('trabalho') || lower.includes('equipe') || lower.includes('cooperação')) return 'handshake';
            if (lower.includes('observ') || lower.includes('análise') || lower.includes('reflexão')) return 'visibility';
            if (lower.includes('pesquis') || lower.includes('investiga') || lower.includes('científ')) return 'science';
            if (lower.includes('tecno') || lower.includes('digital') || lower.includes('informática')) return 'api';
            if (lower.includes('matemát') || lower.includes('cálculo') || lower.includes('numérico')) return 'calculate';
            if (lower.includes('leitura') || lower.includes('texto') || lower.includes('liter')) return 'menu_book';
            if (lower.includes('síntese') || lower.includes('resumo') || lower.includes('organiz')) return 'summarize';
            if (lower.includes('sustent') || lower.includes('ambiental') || lower.includes('natureza')) return 'eco';
            if (lower.includes('ética') || lower.includes('cidadania') || lower.includes('social')) return 'gavel';
            // Fallback: ícone por posição
            const fallbackIcons = ['hub', 'architecture', 'draw', 'record_voice_over', 'school', 'emoji_objects', 'biotech', 'insights'];
            return fallbackIcons[idx % fallbackIcons.length] || 'category';
          };

          const activeDimensions = planCustom?.dimensions || (
            rubricaPlan?.estagio_2_evidencias?.rubrica_analitica?.dimensoes?.map((d, i) => ({
              id: `dim-${i+1}`,
              dimensao: d.dimensao || `Dimensão ${i+1}`,
              peso: d.peso || 25,
              icon: d.icon || getIconForDimension(d.dimensao, i),
              colorKey: d.colorKey || ['indigo', 'emerald', 'amber', 'purple', 'cyan', 'rose'][i] || 'indigo',
              em_desenvolvimento: d.em_desenvolvimento || '',
              basico: d.basico || '',
              proficiente: d.proficiente || '',
              avancado: d.avancado || ''
            })) || defaultDimensions
          );

          const activeCriterios = planCustom?.criterios || rubricaPlan?.estagio_2_evidencias?.criterios_sucesso || rubricaPlan?.avaliacao?.criterios || rubricaPlan?.objetivos || [
            'O estudante será capaz de identificar e nomear os elementos centrais da habilidade avaliada',
            'O estudante será capaz de aplicar os conceitos em diferentes contextos com precisão e autonomia',
            'O estudante será capaz de comunicar seus raciocínios com clareza usando terminologia adequada'
          ];

          // Peso total
          const totalPeso = activeDimensions.reduce((sum, d) => sum + (d.peso || 0), 0);

          // Handlers de Customização
          // Salvamento imediato (para add/remove de dimensões/níveis)
          const updateRubric = (newDims, newLvls, newCrit) => {
            const dataToSave = {
              levels: newLvls || activeLevels,
              dimensions: newDims || activeDimensions,
              criterios: newCrit || activeCriterios,
              updatedAt: new Date().toISOString()
            };
            saveCustomRubricForPlan(planId, dataToSave);
          };

          // Salvamento com debounce (para edição de texto em textareas)
          const updateRubricDebounced = (newDims, newLvls, newCrit) => {
            const dataToSave = {
              levels: newLvls || activeLevels,
              dimensions: newDims || activeDimensions,
              criterios: newCrit || activeCriterios,
              updatedAt: new Date().toISOString()
            };
            saveCustomRubricForPlanDebounced(planId, dataToSave);
          };

          const handleAddDimension = () => {
            const newIndex = activeDimensions.length + 1;
            // Pool ampliado de ícones contextualmente distintos
            const allIcons = [
              'psychology', 'build', 'edit_note', 'science', 'calculate', 'menu_book',
              'lightbulb', 'handshake', 'visibility', 'summarize', 'api', 'hub',
              'biotech', 'architecture', 'draw', 'record_voice_over', 'school', 'emoji_objects'
            ];
            // Filtrar ícones já usados para garantir unicidade
            const usedIcons = activeDimensions.map(d => d.icon).filter(Boolean);
            const availableIcons = allIcons.filter(ic => !usedIcons.includes(ic));
            // Se todos foram usados, usar o pool completo com ciclo
            const iconPool = availableIcons.length > 0 ? availableIcons : allIcons;
            const colorKeys = ['purple', 'cyan', 'rose', 'indigo', 'emerald', 'amber'];
            const newDim = {
              id: `dim-${Date.now()}`,
              dimensao: `Nova Dimensão ${newIndex}`,
              peso: 20,
              icon: iconPool[(newIndex - 1) % iconPool.length] || 'category',
              colorKey: colorKeys[(newIndex - 1) % colorKeys.length] || 'indigo'
            };
            activeLevels.forEach(lvl => { newDim[lvl.id] = 'Critério avaliativo a preencher...'; });
            updateRubric([...activeDimensions, newDim]);
            showNotification('Nova dimensão adicionada! Você pode editar os textos diretamente.');
          };

          const handleRemoveDimension = (dimId) => {
            if (activeDimensions.length <= 1) { showNotification('⚠️ A rubrica deve possuir pelo menos 1 dimensão.'); return; }
            updateRubric(activeDimensions.filter(d => d.id !== dimId));
            showNotification('Dimensão removida com sucesso!');
          };

          const handleAddLevel = () => {
            if (activeLevels.length >= 6) { showNotification('⚠️ Limite máximo de 6 níveis atingido.'); return; }
            const nextNum = activeLevels.length + 1;
            const levelId = `nivel_${nextNum}_${Date.now()}`;
            const colorSets = [
              { color: 'text-purple-600 dark:text-purple-400', border: 'border-t-4 border-t-purple-500', bg: 'bg-purple-50/40 dark:bg-purple-950/10' },
              { color: 'text-cyan-600 dark:text-cyan-400', border: 'border-t-4 border-t-cyan-500', bg: 'bg-cyan-50/40 dark:bg-cyan-950/10' }
            ];
            const chosen = colorSets[(nextNum - 5) % colorSets.length] || colorSets[0];
            const newLvl = { id: levelId, nivel: `Nível ${nextNum}`, label: `Destaque ${nextNum}`, ...chosen, bloom: 'Nível extra', bloomIcon: '⭐' };
            const nextLvls = [...activeLevels, newLvl];
            const nextDims = activeDimensions.map(d => ({ ...d, [levelId]: 'Critério correspondente ao novo nível...' }));
            updateRubric(nextDims, nextLvls);
            showNotification(`Nível ${nextNum} adicionado com sucesso!`);
          };

          const handleRemoveLevel = (lvlId) => {
            if (activeLevels.length <= 2) { showNotification('⚠️ A rubrica deve manter pelo menos 2 níveis de avaliação.'); return; }
            const nextLvls = activeLevels.filter(l => l.id !== lvlId);
            const nextDims = activeDimensions.map(d => { const copy = { ...d }; delete copy[lvlId]; return copy; });
            updateRubric(nextDims, nextLvls);
            showNotification('Nível removido com sucesso!');
          };

          const handleUpdateDimensionField = (dimId, field, val) => {
            updateRubricDebounced(activeDimensions.map(d => d.id === dimId ? { ...d, [field]: val } : d));
          };

          const handleUpdateLevelTitle = (lvlId, newLabel) => {
            updateRubricDebounced(null, activeLevels.map(l => l.id === lvlId ? { ...l, label: newLabel } : l));
          };

          const handleResetRubric = () => {
            if (confirm('Deseja restaurar as dimensões e níveis originais desta rubrica?')) {
              const updated = { ...customRubrics };
              delete updated[planId];
              setCustomRubrics(updated);
              localStorage.setItem('eduplan_custom_rubrics_v1', JSON.stringify(updated));
              showNotification('Rubrica restaurada para o padrão oficial!');
            }
          };

          // Cores dos níveis para a legenda (suporta até 6 níveis)
          const nivelColors = [
            { bg: 'bg-red-500/10', border: 'border-red-500/20', text: 'text-red-400', iconBg: 'bg-red-500/20' },
            { bg: 'bg-amber-500/10', border: 'border-amber-500/20', text: 'text-amber-400', iconBg: 'bg-amber-500/20' },
            { bg: 'bg-green-500/10', border: 'border-green-500/20', text: 'text-green-400', iconBg: 'bg-green-500/20' },
            { bg: 'bg-blue-500/10', border: 'border-blue-500/20', text: 'text-blue-400', iconBg: 'bg-blue-500/20' },
            { bg: 'bg-purple-500/10', border: 'border-purple-500/20', text: 'text-purple-400', iconBg: 'bg-purple-500/20' },
            { bg: 'bg-cyan-500/10', border: 'border-cyan-500/20', text: 'text-cyan-400', iconBg: 'bg-cyan-500/20' }
          ];

          // Ícones Material Symbols para níveis (looks_one, looks_two, etc.)
          const looksIcons = ['looks_one', 'looks_two', 'looks_3', 'looks_4', 'looks_5', 'looks_6'];

          return (
            <div key="rubrica-view" className="flex-1 flex flex-col w-full min-h-screen bg-slate-50 dark:bg-slate-950 pb-24 md:pb-20">

              {/* ── HERO HEADER ───────────────────────── */}
              <header className="bg-gradient-to-br from-indigo-950 via-indigo-900 to-indigo-800 text-white px-4 sm:px-6 lg:px-10 pt-6 pb-14 relative overflow-hidden shadow-xl">
                <div className="absolute inset-0 opacity-[0.07] pointer-events-none" style={{backgroundImage: 'radial-gradient(#ffffff 1.2px, transparent 1.2px)', backgroundSize: '20px 20px'}} />
                <div className="absolute top-8 left-8 w-64 h-64 bg-indigo-400 rounded-full blur-[100px] opacity-20 pointer-events-none" />
                <div className="absolute bottom-4 right-16 w-80 h-80 bg-purple-500 rounded-full blur-[120px] opacity-15 pointer-events-none" />
                <div className="relative z-10 max-w-7xl mx-auto flex flex-col gap-5">

                  {/* Breadcrumb */}
                  <nav className="flex items-center gap-2 text-xs flex-wrap">
                    <button onClick={() => setCurrentView('saved_plans')} className="text-indigo-300/70 hover:text-white font-medium transition flex items-center gap-1 cursor-pointer">
                      <span className="material-symbols-outlined text-[14px]">folder</span>
                      Meus Planos
                    </button>
                    <span className="material-symbols-outlined text-[10px] text-indigo-400/50">chevron_right</span>
                    <span className="text-indigo-300/60 font-medium truncate max-w-[180px]">{planTitle}</span>
                    <span className="material-symbols-outlined text-[10px] text-indigo-400/50">chevron_right</span>
                    <span className="inline-flex items-center gap-1.5 bg-indigo-500/25 text-indigo-200 text-[10px] font-semibold px-2.5 py-0.5 rounded-full border border-indigo-400/30 uppercase tracking-wider">
                      <span className="material-symbols-outlined text-[11px]">assessment</span>
                      Rubrica Analítica Personalizável
                    </span>
                  </nav>

                  {/* Título + Card BNCC lado a lado */}
                  <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6">
                    <div>
                      <div className="flex items-center gap-3 mb-3">
                        <div className="w-11 h-11 bg-indigo-500/20 border border-indigo-400/30 rounded-xl flex items-center justify-center">
                          <span className="material-symbols-outlined text-indigo-300 text-xl">rule</span>
                        </div>
                        <h1 className="text-2xl sm:text-3xl lg:text-4xl font-['Plus_Jakarta_Sans',sans-serif] font-extrabold tracking-tight text-white">
                          Rubrica Analítica de Aprendizagem
                        </h1>
                      </div>
                      <div className="flex flex-wrap items-center gap-2.5 text-xs text-indigo-200/70">
                        <span className="inline-flex items-center gap-1.5">
                          <span className="material-symbols-outlined text-[14px]">menu_book</span>
                          {planDisciplina}
                        </span>
                        <span className="w-1 h-1 rounded-full bg-indigo-400/40" />
                        <span className="inline-flex items-center gap-1.5">
                          <span className="material-symbols-outlined text-[14px]">school</span>
                          {planSerie}
                        </span>
                        <span className="w-1 h-1 rounded-full bg-indigo-400/40" />
                        <span className="inline-flex items-center gap-1.5">
                          <span className="material-symbols-outlined text-[14px]">dashboard</span>
                          {activeDimensions.length} Dimensões
                        </span>
                        <span className="w-1 h-1 rounded-full bg-indigo-400/40" />
                        <span className="inline-flex items-center gap-1.5">
                          <span className="material-symbols-outlined text-[14px]">signal_cellular_alt</span>
                          {activeLevels.length} Níveis
                        </span>
                      </div>
                    </div>

                    {/* Card BNCC */}
                    <div className="bg-white/5 backdrop-blur-sm border border-indigo-400/20 rounded-2xl p-4 max-w-lg">
                      <div className="flex items-start gap-3">
                        <span className="inline-flex items-center justify-center bg-amber-500/15 text-amber-400 text-[11px] font-bold px-2.5 py-1 rounded-lg border border-amber-500/20 whitespace-nowrap">
                          {skillCode}
                        </span>
                        <div>
                          <p className="text-[10px] text-indigo-300/50 font-semibold uppercase tracking-wider mb-1">Habilidade BNCC</p>
                          <p className="text-xs text-indigo-100/80 leading-relaxed">{skillDesc}</p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </header>

              {/* ── LEGENDA DE PROFICIÊNCIA ───────────── */}
              <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
                  <div className="flex items-center gap-2 mb-3">
                    <span className="material-symbols-outlined text-indigo-500 dark:text-indigo-400 text-lg">legend_toggle</span>
                    <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Legenda de Proficiência</span>
                  </div>
                  <div className="flex flex-wrap gap-2.5">
                    {activeLevels.map((lvl, i) => {
                      const nc = nivelColors[i % nivelColors.length];
                      return (
                        <div key={lvl.id} className={`relative group flex items-center gap-2.5 ${nc.bg} border ${nc.border} rounded-xl px-3.5 py-2 cursor-default transition hover:scale-[1.02]`}>
                          <div className={`w-7 h-7 rounded-lg ${nc.iconBg} flex items-center justify-center`}>
                            <span className={`material-symbols-outlined ${nc.text} text-sm`}>{looksIcons[i] || 'looks_one'}</span>
                          </div>
                          <div>
                            <span className={`text-xs font-bold ${nc.text}`}>{lvl.nivel}</span>
                            <span className="text-xs text-slate-500 dark:text-slate-400 ml-1">{lvl.label}</span>
                          </div>
                          <span className={`material-symbols-outlined ${nc.text} opacity-40 text-xs`}>
                            {i === 0 ? 'arrow_upward' : i === 3 ? 'star' : 'expand_less'}
                          </span>
                          {/* Tooltip */}
                          <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 bg-slate-800 dark:bg-slate-700 text-slate-200 text-[11px] rounded-lg px-3 py-2 whitespace-nowrap shadow-xl border border-slate-700 dark:border-slate-600 opacity-0 group-hover:opacity-100 pointer-events-none transition-all duration-200 z-[9999]">
                            {lvl.bloomIcon} Nível cognitivo: {lvl.bloom}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* ── CONTEÚDO PRINCIPAL ────────────────── */}
              <main className="flex-1 px-4 sm:px-6 lg:px-10 max-w-7xl mx-auto w-full py-8 space-y-5">

                {/* Toolbar de Customização */}
                <div className="flex items-center justify-between gap-4 flex-wrap">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-indigo-100 dark:bg-indigo-950/80 text-indigo-700 dark:text-indigo-300 flex items-center justify-center shadow-sm">
                      <span className="material-symbols-outlined text-[20px]">table_chart</span>
                    </div>
                    <div>
                      <h2 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-slate-900 dark:text-white text-base sm:text-lg">
                        Matriz de Avaliação Formativa
                      </h2>
                      <p className="text-slate-500 dark:text-slate-400 text-xs">
                        Clique para expandir cada dimensão. Edite os textos diretamente.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    {/* Indicador de soma de pesos com tooltip */}
                    <div className="relative group/peso">
                      <span className={`text-[11px] font-bold px-2.5 py-1 rounded-lg border cursor-help ${totalPeso === 100 ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800' : 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800'}`}>
                        Total: {totalPeso}%
                      </span>
                      {totalPeso !== 100 && (
                        <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 bg-slate-800 text-slate-200 text-[11px] rounded-lg px-3 py-2 whitespace-nowrap shadow-xl border border-slate-700 opacity-0 group-hover/peso:opacity-100 pointer-events-none transition z-[9999]">
                          Ajuste os pesos das dimensões para totalizar 100%
                        </div>
                      )}
                    </div>
                    <button onClick={handleAddDimension} className="px-3 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-900 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 font-bold text-xs transition flex items-center gap-1.5 cursor-pointer shadow-xs active:scale-95">
                      <span className="material-symbols-outlined text-[15px]">add_circle</span>
                      <span className="hidden sm:inline">+ Nova Dimensão</span>
                      <span className="sm:hidden">+ Dim</span>
                    </button>
                    <button onClick={handleAddLevel} className="px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 font-bold text-xs transition flex items-center gap-1.5 cursor-pointer shadow-xs active:scale-95">
                      <span className="material-symbols-outlined text-[15px]">view_column</span>
                      <span className="hidden sm:inline">+ Novo Nível</span>
                      <span className="sm:hidden">+ Nível</span>
                    </button>
                    {/* Separador */}
                    <div className="w-px h-6 bg-slate-200 dark:bg-slate-700 hidden sm:block" />
                    {/* Botões de Exportar */}
                    <button onClick={() => exportRubricToXLSX(rubricaPlan, { levels: activeLevels, dimensions: activeDimensions, criterios: activeCriterios, instrumento: rubricaPlan?.estagio_2_evidencias?.instrumento_avaliativo })} className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition flex items-center gap-1.5 cursor-pointer shadow-xs active:scale-95">
                      <span className="material-symbols-outlined text-[15px]">table_chart</span>
                      <span className="hidden sm:inline">XLSX</span>
                    </button>
                    <button onClick={() => exportRubricToPDF(rubricaPlan, { levels: activeLevels, dimensions: activeDimensions, criterios: activeCriterios })} className="px-3 py-1.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-xs transition flex items-center gap-1.5 cursor-pointer shadow-xs active:scale-95">
                      <span className="material-symbols-outlined text-[15px]">picture_as_pdf</span>
                      <span className="hidden sm:inline">PDF</span>
                    </button>
                    <button onClick={() => rubricaPlan && exportPlanToDocx && exportPlanToDocx(rubricaPlan)} className={`px-3 py-1.5 rounded-xl font-bold text-xs transition flex items-center gap-1.5 cursor-pointer shadow-xs active:scale-95 ${rubricaPlan ? 'bg-indigo-600 hover:bg-indigo-700 text-white' : 'bg-slate-200 dark:bg-slate-700 text-slate-400 cursor-not-allowed'}`} disabled={!rubricaPlan}>
                      <span className="material-symbols-outlined text-[15px]">description</span>
                      <span className="hidden sm:inline">DOCX</span>
                    </button>
                    {/* Botão Resetar (só aparece se houver customizações) */}
                    {planCustom && (
                      <button onClick={handleResetRubric} className="px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-red-50 dark:hover:bg-red-950/30 text-slate-500 hover:text-red-500 text-xs font-semibold transition flex items-center gap-1 cursor-pointer border border-transparent hover:border-red-200 dark:hover:border-red-900/40" title="Restaurar padrão">
                        <span className="material-symbols-outlined text-[15px]">restart_alt</span>
                        <span className="hidden md:inline">Resetar</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* ── DIMENSION CARDS ──────────────────── */}
                <div className="space-y-4">
                  {activeDimensions.map((row, rIdx) => {
                    const isExpanded = expandedDims[row.id] !== false; // default open
                    const dimIcon = row.icon || 'category';
                    // Determinar cores da dimensão
                    const colorKey = row.colorKey || cyclicColorKeys[rIdx % cyclicColorKeys.length];
                    const dc = dimColorMap[colorKey] || dimColorMap.indigo;
                    return (
                      <div key={row.id || rIdx} className="bg-white dark:bg-slate-900 rounded-2xl shadow-lg border border-slate-200 dark:border-slate-800 overflow-visible transition-all duration-300 hover:shadow-xl dark:hover:shadow-indigo-950/20">
                        {/* Card Header - Clickable */}
                        <div
                          className={`flex items-center gap-4 p-5 cursor-pointer select-none border-l-4 ${dc.border} ${dc.hover} transition-colors`}
                          onClick={() => toggleDim(row.id)}
                        >
                          <div className={`w-10 h-10 rounded-xl ${dc.iconBg} ${dc.iconText} flex items-center justify-center shrink-0`}>
                            <span className="material-symbols-outlined text-xl">{dimIcon}</span>
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-3 flex-wrap">
                              <h3 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-slate-900 dark:text-white text-sm sm:text-base">
                                {row.dimensao}
                              </h3>
                              <span className="inline-flex items-center gap-1 bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-[11px] font-bold px-2.5 py-0.5 rounded-lg border border-indigo-200 dark:border-indigo-800">
                                Peso: {row.peso || 0}%
                              </span>
                              {totalPeso === 100 && (
                                <span className="material-symbols-outlined text-emerald-500 text-sm">check_circle</span>
                              )}
                            </div>
                          </div>
                          <div className="relative shrink-0 hidden sm:block group/help">
                            <span className="material-symbols-outlined text-slate-400 text-lg cursor-help">help</span>
                            <div className="absolute bottom-full right-0 mb-2 bg-slate-800 text-slate-200 text-[11px] rounded-lg px-3 py-2 w-52 shadow-xl border border-slate-700 opacity-0 group-hover/help:opacity-100 pointer-events-none transition z-[9999]">
                              Avalia a dimensão: {row.dimensao} (peso {row.peso}%)
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            {activeDimensions.length > 1 && (
                              <button onClick={(e) => { e.stopPropagation(); handleRemoveDimension(row.id); }} className="text-slate-300 hover:text-red-500 dark:hover:text-red-400 transition p-1 rounded cursor-pointer" title="Remover dimensão">
                                <span className="material-symbols-outlined text-[16px]">delete</span>
                              </button>
                            )}
                            <span className={`material-symbols-outlined text-slate-400 text-xl transition-transform duration-300 ${isExpanded ? 'rotate-180' : ''}`}>expand_more</span>
                          </div>
                        </div>

                        {/* Card Body - Expandable */}
                        <div className={`expand-content ${isExpanded ? 'open' : ''}`}>
                          <div className="px-5 pb-5 pt-1">
                            {/* Grid de Níveis */}
                            <div className="rubrica-levels-grid">
                              {activeLevels.map((lvl, lIdx) => (
                                <div key={lvl.id} className={`level-block ${lvl.bg || 'bg-slate-50/20'} border-t-4 ${lvl.border?.replace('border-t-', 'border-t-') || 'border-t-indigo-500'} rounded-xl p-4 relative group/level`}>
                                  {/* Nível Header */}
                                  <div className="flex items-center justify-between mb-3">
                                    <div className="flex items-center gap-2">
                                      <div className={`w-6 h-6 rounded-md ${nivelColors[lIdx % nivelColors.length]?.iconBg || 'bg-slate-200'} flex items-center justify-center`}>
                                        <span className={`material-symbols-outlined ${nivelColors[lIdx % nivelColors.length]?.text || 'text-slate-600'} text-sm`}>{looksIcons[lIdx] || 'looks_one'}</span>
                                      </div>
                                      <input
                                        type="text"
                                        value={lvl.label}
                                        onChange={(e) => handleUpdateLevelTitle(lvl.id, e.target.value)}
                                        className={`text-xs font-bold ${lvl.color || 'text-indigo-600'} uppercase tracking-wider bg-transparent hover:bg-white/60 dark:hover:bg-slate-800/60 focus:bg-white dark:focus:bg-slate-800 border border-transparent focus:border-indigo-400 rounded px-1.5 py-0.5 transition cursor-text`}
                                        title="Clique para editar o título"
                                      />
                                    </div>
                                    {activeLevels.length > 2 && (
                                      <button onClick={() => handleRemoveLevel(lvl.id)} className="text-slate-300 hover:text-red-500 opacity-0 group-hover/level:opacity-100 transition p-0.5 rounded cursor-pointer" title={`Remover ${lvl.label}`}>
                                        <span className="material-symbols-outlined text-[14px]">close</span>
                                      </button>
                                    )}
                                  </div>
                                  {/* Texto editável */}
                                  <div className="bg-white/60 dark:bg-slate-800/60 rounded-lg p-3 min-h-[90px] border border-slate-200/60 dark:border-slate-700/40">
                                    <textarea
                                      value={row[lvl.id] || ''}
                                      onChange={(e) => handleUpdateDimensionField(row.id, lvl.id, e.target.value)}
                                      rows="3"
                                      className="w-full text-xs sm:text-sm text-slate-700 dark:text-slate-300 bg-transparent focus:outline-none resize-y leading-relaxed placeholder:text-slate-400 dark:placeholder:text-slate-500"
                                      placeholder="Descreva a evidência esperada para este nível..."
                                    />
                                  </div>
                                  {/* Bloom Badge */}
                                  <div className="flex items-center gap-1.5 mt-2.5 text-slate-400 dark:text-slate-500">
                                    <span className="text-xs">{lvl.bloomIcon || '📌'}</span>
                                    <span className="text-[10px] uppercase tracking-wider font-semibold">{lvl.bloom || 'Lembrar'}</span>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* ── CARDS INFERIORES ────────────────── */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 mt-6">

                  {/* Critérios de Sucesso (Accordion) */}
                  <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-lg border border-slate-200 dark:border-slate-800 overflow-hidden">
                    <div className="flex items-center gap-3 p-5 border-b border-slate-100 dark:border-slate-800">
                      <div className="w-10 h-10 rounded-xl bg-green-100 dark:bg-green-950/60 text-green-600 dark:text-green-400 flex items-center justify-center">
                        <span className="material-symbols-outlined text-xl">check_circle</span>
                      </div>
                      <div>
                        <h3 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-slate-900 dark:text-white text-sm sm:text-base">
                          Critérios de Sucesso
                        </h3>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">Clique para expandir cada critério</p>
                      </div>
                    </div>
                    <div className="p-3 space-y-1.5">
                      {activeCriterios.map((criterio, i) => (
                        <div key={i} className="rounded-xl border border-green-100 dark:border-green-900/40 overflow-hidden">
                          <button
                            onClick={() => {
                              const el = document.getElementById(`criterio-${i}`);
                              if (el) el.classList.toggle('hidden');
                              const chev = document.getElementById(`chev-criterio-${i}`);
                              if (chev) chev.classList.toggle('rotate-180');
                            }}
                            className="w-full flex items-center gap-3 p-3 bg-green-50/50 dark:bg-green-950/20 hover:bg-green-100/50 dark:hover:bg-green-950/30 transition-colors text-left cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-green-500 dark:text-green-400 text-lg">check_circle</span>
                            <span className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-snug flex-1 font-medium">{criterio}</span>
                            <span className="material-symbols-outlined text-slate-400 text-sm transition-transform" id={`chev-criterio-${i}`}>expand_more</span>
                          </button>
                          <div className="hidden px-4 pb-3 pt-1 text-[11px] text-slate-500 dark:text-slate-400 bg-green-50/30 dark:bg-green-950/10" id={`criterio-${i}`}>
                            <span className="font-semibold text-green-700 dark:text-green-300">Indicador observável:</span> Este critério deve ser avaliado durante a sequência didática, utilizando instrumentos de avaliação formativa.
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Instrumento Avaliativo */}
                  <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-lg border border-slate-200 dark:border-slate-800 overflow-hidden">
                    <div className="flex items-center gap-3 p-5 border-b border-slate-100 dark:border-slate-800">
                      <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                        <span className="material-symbols-outlined text-xl">lightbulb</span>
                      </div>
                      <div>
                        <h3 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-slate-900 dark:text-white text-sm sm:text-base">
                          Instrumento Avaliativo
                        </h3>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">Sugestões de atividades para avaliação</p>
                      </div>
                    </div>
                    <div className="p-4 space-y-3">
                      {rubricaPlan?.estagio_2_evidencias?.instrumento_avaliativo || rubricaPlan?.avaliacao?.tarefa ? (
                        <div className="bg-amber-50/50 dark:bg-amber-950/20 border border-amber-100 dark:border-amber-900/40 rounded-xl p-4">
                          <div className="flex items-center gap-2 mb-2">
                            <span className="material-symbols-outlined text-amber-500 text-base">quiz</span>
                            <span className="text-sm font-semibold text-amber-700 dark:text-amber-300">
                              {rubricaPlan?.estagio_2_evidencias?.instrumento_avaliativo?.tipo || 'Avaliação'}
                            </span>
                          </div>
                          <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                            {rubricaPlan?.estagio_2_evidencias?.instrumento_avaliativo?.tarefa || rubricaPlan?.avaliacao?.tarefa}
                          </p>
                        </div>
                      ) : (
                        <>
                          <div className="bg-amber-50/50 dark:bg-amber-950/20 border border-amber-100 dark:border-amber-900/40 rounded-xl p-4">
                            <div className="flex items-center gap-2 mb-2">
                              <span className="material-symbols-outlined text-amber-500 text-base">quiz</span>
                              <span className="text-sm font-semibold text-amber-700 dark:text-amber-300">Atividade Prática</span>
                            </div>
                            <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                              Proponha um problema contextualizado em que o aluno deve aplicar os conceitos avaliados, registrando cada passo do processo.
                            </p>
                          </div>
                          <div className="bg-amber-50/50 dark:bg-amber-950/20 border border-amber-100 dark:border-amber-900/40 rounded-xl p-4">
                            <div className="flex items-center gap-2 mb-2">
                              <span className="material-symbols-outlined text-amber-500 text-base">description</span>
                              <span className="text-sm font-semibold text-amber-700 dark:text-amber-300">Rubrica de Autoavaliação</span>
                            </div>
                            <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                              Forneça esta rubrica para que os alunos avaliem seu próprio nível, promovendo a metacognição e a autonomia.
                            </p>
                          </div>
                        </>
                      )}
                    </div>
                  </div>

                </div>

              </main>

              {/* ── BARRA INFERIOR (navegação) ───────── */}
              <div className="fixed bottom-0 left-0 md:left-64 md:w-[calc(100%-16rem)] right-0 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 shadow-[0_-2px_10px_-2px_rgba(0,0,0,0.06)] py-2.5 px-4 sm:px-6 z-40">
                <div className="max-w-7xl mx-auto flex items-center justify-between">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 hidden sm:flex items-center gap-1.5 font-medium">
                    <span className="material-symbols-outlined text-[14px] text-emerald-500">verified</span>
                    <span className="truncate">Plano: <strong>{planTitle}</strong></span>
                    <span className="text-slate-300 dark:text-slate-600 mx-1">•</span>
                    <span>{activeDimensions.length}D × {activeLevels.length}N</span>
                    <span className={`ml-2 px-1.5 py-0.5 rounded text-[10px] font-bold ${totalPeso === 100 ? 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300' : 'bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300'}`}>
                      {totalPeso}%
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button onClick={() => rubricaPlan ? setCurrentView('lesson_plan') : setCurrentView('saved_plans')} className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl font-bold text-xs border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-indigo-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition cursor-pointer">
                      <span className="material-symbols-outlined text-[15px]">arrow_back</span>
                      <span>{rubricaPlan ? 'Ver Plano' : 'Meus Planos'}</span>
                    </button>
                  </div>
                </div>
              </div>

            </div>
          );
        })()}


        {/* ------------------------------------------------------------ */}
        {/* TELA 5: EXPLORADOR BNCC, COMPUTAÇÃO & DIRETRIZES RN */}
        {/* ------------------------------------------------------------ */}
        {/* ------------------------------------------------------------ */}
        {/* TELA 2: EXPLORADOR CURRICULAR BNCC & DIRETRIZES RN (100% RESPONSIVO MOBILE) */}
        {/* ------------------------------------------------------------ */}
        {currentView === 'explorer' && (
          <div key="explorer-view" className="max-w-7xl mx-auto px-2.5 sm:px-6 lg:px-8 py-3 md:py-8 w-full min-w-0 max-w-full overflow-x-hidden space-y-4 sm:space-y-6 pb-40 md:pb-12">
            
            {/* Header Banner Stitch Gradiente (100% Responsivo) */}
            <div className="relative rounded-2xl sm:rounded-[28px] overflow-hidden bg-gradient-to-r from-[#1e085a] via-[#3b1291] to-[#0284c7] p-3.5 sm:p-6 md:p-8 text-white shadow-xl border border-white/10 w-full min-w-0">
              <div className="absolute inset-0 pointer-events-none overflow-hidden">
                <div className="absolute -top-16 -right-16 w-64 h-64 bg-white/5 rounded-full blur-2xl"></div>
                <div className="absolute -bottom-12 -left-12 w-48 h-48 bg-sky-400/10 rounded-full blur-2xl"></div>
              </div>

              <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-6 w-full min-w-0">
                <div className="max-w-2xl space-y-1.5 min-w-0">
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 bg-white/15 backdrop-blur-md rounded-full text-[11px] font-semibold text-sky-200 border border-white/20">
                    <span className="material-symbols-outlined text-[13px]">travel_explore</span>
                    <span>BNCC &amp; Diretrizes RN</span>
                  </div>
                  <h2 className="font-['Plus_Jakarta_Sans',sans-serif] font-extrabold text-lg sm:text-2xl md:text-3xl tracking-tight text-white truncate">
                    Explorador Curricular
                  </h2>
                  <p className="text-white/80 text-xs sm:text-sm leading-relaxed">
                    Consulte {allLocalSkills.length ? new Intl.NumberFormat('pt-BR').format(allLocalSkills.length) : '1.739'} habilidades com busca semântica e filtros pedagógicos.
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-3 shrink-0 w-full sm:w-auto">
                  <div className="inline-flex items-center justify-center gap-1.5 bg-white/15 text-white border border-white/20 backdrop-blur-md font-semibold text-xs px-3 py-2 rounded-xl shadow-xs">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                    <span>1.739 Habilidades Ativas</span>
                  </div>
                  <button
                    onClick={() => setCurrentView('novo_plano')}
                    className="bg-white hover:bg-slate-50 text-indigo-950 font-bold text-xs sm:text-sm px-4 py-2 rounded-xl transition-all shadow-md flex items-center justify-center gap-1.5 active:scale-95 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[16px] text-indigo-700">auto_fix_high</span>
                    <span>Criar Novo Plano</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Painel de Filtros e Busca Inteligente */}
            <div className="bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-3 sm:p-5 md:p-6 shadow-xs space-y-3.5 w-full min-w-0">
              
              {/* Barra de Busca Principal */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1">
                    <span className="material-symbols-outlined text-[15px] text-indigo-600 dark:text-indigo-400">search</span>
                    <span>Pesquisa Curricular</span>
                  </span>
                  {filters.q && (
                    <span className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400">
                      {totalSkills.toLocaleString('pt-BR')} resultado{totalSkills !== 1 ? 's' : ''} • ordenado por relevância
                    </span>
                  )}
                </div>

                <div className="relative w-full min-w-0">
                  <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-[18px] pointer-events-none">search</span>
                  <input 
                    type="text"
                    value={filters.q}
                    onChange={e => {
                      const val = e.target.value;
                      setFilters(prev => ({ ...prev, q: val }));
                      setActiveQuickChip('');
                      setCurrentPage(1);
                    }}
                    placeholder="Buscar por código (ex: EF01CI02) ou conceito..."
                    className="w-full bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl pl-9 pr-8 py-2 text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:bg-white dark:focus:bg-slate-800 focus:ring-2 focus:ring-indigo-500/20 outline-none transition"
                  />
                  {filters.q && (
                    <button
                      onClick={() => {
                        setFilters(prev => ({ ...prev, q: '' }));
                        setActiveQuickChip('');
                        setCurrentPage(1);
                      }}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1"
                    >
                      <span className="material-symbols-outlined text-[16px]">close</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Sugestões Rápidas em Duas Linhas (Sem Barra de Rolagem Horizontal) */}
              <div className="space-y-1.5 w-full">
                <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
                  Sugestões Rápidas:
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-1.5 w-full">
                  {QUICK_PEDAGOGICAL_SUGGESTIONS.map(chip => {
                    const isSelected = activeQuickChip === chip.id || (filters.q && filters.q.toLowerCase() === chip.query.toLowerCase());
                    return (
                      <button
                        key={chip.id}
                        type="button"
                        onClick={() => {
                          if (isSelected) {
                            setFilters(prev => ({ ...prev, q: '' }));
                            setActiveQuickChip('');
                          } else {
                            setFilters(prev => ({ ...prev, q: chip.query }));
                            setActiveQuickChip(chip.id);
                          }
                          setCurrentPage(1);
                        }}
                        className={`w-full px-2 py-1.5 rounded-lg text-[10px] sm:text-[11px] font-semibold flex items-center justify-center gap-1 border transition-all cursor-pointer text-center truncate ${
                          isSelected
                            ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                            : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 hover:text-indigo-600 dark:hover:text-indigo-300 hover:border-indigo-200'
                        }`}
                        title={chip.label}
                      >
                        <span className="material-symbols-outlined text-[13px] shrink-0">{chip.icon}</span>
                        <span className="truncate">{chip.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 3 Selects Responsivos em Grade */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 w-full min-w-0">
                <div>
                  <label className="text-[10px] font-bold text-slate-600 dark:text-slate-400 uppercase block mb-0.5">Ano / Faixa</label>
                  <select 
                    value={filters.ano}
                    onChange={e => { setFilters(prev => ({ ...prev, ano: e.target.value })); setCurrentPage(1); }}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 py-2 text-xs text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-600"
                  >
                    <option value="">Todos os Anos / Faixas</option>
                    {(filterOptions.anos_grupos || []).map(group => (
                      <optgroup key={group.grupo || group.label} label={group.grupo || group.label}>
                        {(group.opcoes || group.options || []).map(opt => (
                          <option key={opt.valor || opt.value} value={opt.valor || opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-[10px] font-bold text-slate-600 dark:text-slate-400 uppercase block mb-0.5">Componente</label>
                  <select 
                    value={filters.componente}
                    onChange={e => { setFilters(prev => ({ ...prev, componente: e.target.value })); setCurrentPage(1); }}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 py-2 text-xs text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-600"
                  >
                    <option value="">Todos os Componentes</option>
                    {(filterOptions.componentes || []).map(comp => (
                      <option key={comp} value={comp}>{comp}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-[10px] font-bold text-slate-600 dark:text-slate-400 uppercase block mb-0.5">Etapa de Ensino</label>
                  <select 
                    value={filters.etapa}
                    onChange={e => { setFilters(prev => ({ ...prev, etapa: e.target.value })); setCurrentPage(1); }}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 py-2 text-xs text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-600"
                  >
                    <option value="">Todas as Etapas</option>
                    {(filterOptions.etapas || []).map(et => (
                      <option key={et} value={et}>{et}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Botões de Filtros Rápidos (Grade 2x2 no Mobile) */}
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-1.5">
                  <button 
                    onClick={() => { setFilters(prev => ({ ...prev, apenas_bncc: !prev.apenas_bncc, apenas_computacao: false, apenas_rn_comp: false })); setCurrentPage(1); }}
                    className={`px-2.5 py-1.5 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1 border ${
                      filters.apenas_bncc 
                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs' 
                        : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[14px]">menu_book</span>
                    <span>BNCC</span>
                  </button>

                  <button 
                    onClick={() => { setFilters(prev => ({ ...prev, apenas_computacao: !prev.apenas_computacao, apenas_bncc: false, apenas_rn_comp: false })); setCurrentPage(1); }}
                    className={`px-2.5 py-1.5 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1 border ${
                      filters.apenas_computacao 
                        ? 'bg-sky-600 text-white border-sky-600 shadow-xs' 
                        : 'bg-sky-50 dark:bg-sky-950/40 text-sky-800 dark:text-sky-300 border-sky-200 dark:border-sky-800'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[14px]">memory</span>
                    <span>Computação</span>
                  </button>

                  <button 
                    onClick={() => { setFilters(prev => ({ ...prev, apenas_rn_comp: !prev.apenas_rn_comp, apenas_bncc: false, apenas_computacao: false })); setCurrentPage(1); }}
                    className={`px-2.5 py-1.5 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1 border ${
                      filters.apenas_rn_comp 
                        ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs' 
                        : 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-800 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[14px]">label</span>
                    <span>Diretrizes RN</span>
                  </button>

                  <button 
                    onClick={() => { setFilters(prev => ({ ...prev, apenas_foco: !prev.apenas_foco })); setCurrentPage(1); }}
                    className={`px-2.5 py-1.5 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1 border ${
                      filters.apenas_foco 
                        ? 'bg-amber-600 text-white border-amber-600 shadow-xs' 
                        : 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[14px]">target</span>
                    <span>Mapa de Foco</span>
                  </button>
                </div>

                {(filters.q || filters.etapa || filters.componente || filters.ano || filters.apenas_bncc || filters.apenas_foco || filters.apenas_computacao || filters.apenas_rn_comp) && (
                  <button 
                    onClick={() => {
                      setFilters({ q: '', etapa: '', componente: '', ano: '', apenas_bncc: false, apenas_foco: false, apenas_computacao: false, apenas_rn_comp: false });
                      setActiveQuickChip('');
                      setCurrentPage(1);
                    }}
                    className="w-full sm:w-auto mt-2 px-3 py-1 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 flex items-center justify-center gap-1"
                  >
                    <span className="material-symbols-outlined text-[14px]">filter_alt_off</span>
                    <span>Limpar Filtros</span>
                  </button>
                )}
              </div>
            </div>

            {/* Contador de Habilidades e Status */}
            <div className="flex items-center justify-between text-xs text-slate-500 font-semibold px-1">
              <div>
                <strong className="text-slate-900 dark:text-white font-bold">{totalSkills.toLocaleString('pt-BR')}</strong> habilidades
              </div>
              <div>
                Pág. <strong className="text-slate-900 dark:text-white font-bold">{currentPage}</strong> / <strong className="text-slate-900 dark:text-white font-bold">{totalPages}</strong>
              </div>
            </div>

            {/* Grid de Cards de Habilidades (100% Fluido e Responsivo) */}
            {loadingSkills ? (
              <div className="text-center py-16">
                <span className="material-symbols-outlined text-indigo-600 text-[36px] animate-spin">progress_activity</span>
                <p className="text-xs font-semibold text-slate-500 mt-2">Carregando catálogo pedagógico...</p>
              </div>
            ) : skills.length === 0 ? (
              <div className="p-8 text-center bg-white dark:bg-slate-900/60 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3 w-full">
                <span className="material-symbols-outlined text-slate-400 text-[40px]">search_off</span>
                <h3 className="font-bold text-slate-800 dark:text-slate-200 text-sm">Nenhuma habilidade encontrada</h3>
                <p className="text-slate-500 text-xs">Tente ajustar os filtros selecionados ou limpar a busca.</p>
                <button 
                  onClick={() => {
                    setFilters({ q: '', etapa: '', componente: '', ano: '', apenas_bncc: false, apenas_foco: false, apenas_computacao: false, apenas_rn_comp: false });
                    setActiveQuickChip('');
                    setCurrentPage(1);
                  }}
                  className="px-4 py-2 bg-indigo-600 text-white rounded-xl text-xs font-bold transition shadow-sm inline-flex items-center gap-1.5"
                >
                  <span className="material-symbols-outlined text-[15px]">refresh</span>
                  <span>Ver Todas as Habilidades</span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-5 w-full min-w-0">
                {skills.map((skill, idx) => {
                  const codigo = skill.codigo || '';
                  const inBasket = basket.includes(codigo);
                  const gradeLabel = formatGradeLabel(skill);
                  const isRnDirect = skill.diretriz_rn === true || skill.tag === 'Diretrizes do RN' || codigo.endsWith('RN') || codigo.startsWith('RN-COMP');
                  const isRnExclusive = codigo.endsWith('RN') || skill.origem_rn === 'Estadual (RN)';
                  const isComp = (codigo.includes('CO') || skill.componente === 'Computação' || skill.tag === 'BNCC Computação') && !isRnExclusive;
                  const semanticMatch = skill.semanticMatch || 0;
                  const hasActiveQuery = !!(filters.q && filters.q.trim());
                  const showSemanticBadge = hasActiveQuery && semanticMatch > 0;
                  const matchTypeLabels = {
                    exact_code: 'C\u00f3digo exato',
                    partial_code: 'Prefixo de c\u00f3digo',
                    code_prefix: 'Prefixo de c\u00f3digo',
                    exact_phrase: 'Frase exata',
                    hybrid: 'H\u00edbrida',
                    semantic: 'Similaridade sem\u00e2ntica',
                    semantic_similarity: 'Similaridade sem\u00e2ntica'
                  };
                  const matchTypeLabel = matchTypeLabels[skill.match_type] || (skill.match_type ? skill.match_type : 'Similaridade sem\u00e2ntica');
                  const semanticTooltip = showSemanticBadge
                    ? ('Relev\u00e2ncia sem\u00e2ntica: ' + semanticMatch + '% \u2022 ' + matchTypeLabel)
                    : '';
                  const semanticBadgeClass = semanticMatch >= 90
                    ? 'bg-indigo-600 text-white border-indigo-600'
                    : semanticMatch >= 75
                      ? 'bg-indigo-100 dark:bg-indigo-950/80 text-indigo-800 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700';

                  return (
                    <div 
                      key={codigo || 'unknown-' + idx}
                      className="bg-white dark:bg-slate-900/95 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-3 sm:p-4 md:p-5 shadow-xs hover:shadow-md transition-all flex flex-col justify-between w-full min-w-0 max-w-full overflow-visible "
                    >
                      <div className="space-y-2 min-w-0">
                        {/* Header do Card com Código e Badges */}
                        <div className="flex items-center justify-between gap-1.5 flex-nowrap w-full min-w-0">
                          <span className="bg-indigo-50 dark:bg-indigo-950/80 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 font-mono text-xs font-bold px-2 py-0.5 rounded-lg shrink-0">
                            {codigo}
                          </span>

                          <div className="flex items-center gap-1 flex-wrap justify-end shrink-0">
                            {showSemanticBadge && (
                              <span
                                title={semanticTooltip}
                                aria-label={semanticTooltip}
                                className={'text-[10px] font-extrabold px-1.5 py-0.5 rounded-md border shrink-0 inline-flex items-center gap-0.5 ' + semanticBadgeClass}
                              >
                                <span className="material-symbols-outlined text-[12px]">psychology</span>
                                <span>{semanticMatch}%</span>
                              </span>
                            )}
                            {skill.em_foco && (
                              <span className="bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 text-[10px] font-bold px-1.5 py-0.5 rounded-md border border-amber-200 shrink-0">
                                🎯 Foco
                              </span>
                            )}
                            {isRnExclusive ? (
                              <span className="bg-purple-100 dark:bg-purple-950/80 text-purple-800 dark:text-purple-300 text-[10px] font-bold px-1.5 py-0.5 rounded-md border border-purple-200 shrink-0">
                                Diretriz RN
                              </span>
                            ) : isComp ? (
                              <span className="bg-sky-100 dark:bg-sky-950/80 text-sky-800 dark:text-sky-300 text-[10px] font-bold px-1.5 py-0.5 rounded-md border border-sky-200 shrink-0">
                                Computação
                              </span>
                            ) : (
                              <span className="bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 text-[10px] font-bold px-1.5 py-0.5 rounded-md border border-emerald-200 shrink-0">
                                BNCC
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Disciplina & Série */}
                        <div className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 flex items-center gap-1 min-w-0">
                          <span className="truncate">{skill.componente || skill.area || (isRnDirect ? 'Computação' : 'Geral')}</span>
                          <span className="text-slate-300">•</span>
                          <span className="text-slate-500 shrink-0">{gradeLabel || (isRnDirect ? 'Diretrizes (RN)' : 'Geral')}</span>
                        </div>

                        {/* Enunciado Formatado */}
                        <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed line-clamp-4 text-justify break-words">
                          {cleanAndFormatSkillText(skill.habilidade).join('\n\n')}
                        </p>

                        {/* Unidade Temática */}
                        {skill.unidade_tematica && (
                          <div className="text-[10px] text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/50 p-1.5 rounded-lg border border-slate-200/60 dark:border-slate-700/60 truncate">
                            <span className="font-semibold text-slate-700 dark:text-slate-300">Unidade:</span> {skill.unidade_tematica}
                          </div>
                        )}
                      </div>

                      {/* Card Actions com Áreas de Toque Amplo */}
                      <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-1.5 mt-3 w-full min-w-0">
                        <button 
                          onClick={() => openSkillDetail(codigo)}
                          className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1 py-1 px-1 shrink-0 cursor-pointer"
                        >
                          <span>Ver Detalhes</span>
                          <span className="material-symbols-outlined text-[13px]">arrow_forward</span>
                        </button>

                        <button 
                          onClick={() => toggleBasket(codigo)}
                          className={`text-xs font-bold px-2.5 py-1.5 rounded-xl transition flex items-center gap-1 shrink-0 active:scale-95 cursor-pointer ${
                            inBasket 
                              ? 'bg-emerald-600 text-white shadow-xs' 
                              : 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-600 hover:text-white'
                          }`}
                        >
                          <span className="material-symbols-outlined text-[14px]">{inBasket ? 'check' : 'add'}</span>
                          <span>{inBasket ? 'Incluído' : '+ Incluir'}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Controles de Paginação */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between sm:justify-center gap-2 pt-3 pb-8 w-full min-w-0">
                <button 
                  disabled={currentPage === 1}
                  onClick={() => { setCurrentPage(prev => Math.max(prev - 1, 1)); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
                  className="px-3 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 disabled:opacity-40 hover:bg-slate-50 transition"
                >
                  ← Anterior
                </button>
                <span className="text-xs text-slate-500 font-semibold">
                  {currentPage} / {totalPages}
                </span>
                <button 
                  disabled={currentPage === totalPages}
                  onClick={() => { setCurrentPage(prev => Math.min(prev + 1, totalPages)); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
                  className="px-3 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 disabled:opacity-40 hover:bg-slate-50 transition"
                >
                  Próxima →
                </button>
              </div>
            )}

            {/* Barra Flutuante da Cesta de Habilidades (Mobile Quick Action) */}
            {basket.length > 0 && (
              <div className="md:hidden fixed bottom-20 left-3 right-3 z-40 bg-indigo-950 text-white p-3 rounded-2xl shadow-2xl border border-indigo-800/80 flex items-center justify-between gap-2 animate-slide-up">
                <div className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-indigo-600 flex items-center justify-center text-xs font-bold">
                    {basket.length}
                  </span>
                  <span className="text-xs font-bold">
                    {basket.length === 1 ? '1 Habilidade na Cesta' : `${basket.length} Habilidades na Cesta`}
                  </span>
                </div>
                <button
                  onClick={() => setCurrentView('novo_plano')}
                  className="px-3 py-1.5 bg-gradient-to-r from-emerald-500 to-teal-500 text-white rounded-xl text-xs font-extrabold flex items-center gap-1 shadow-sm active:scale-95"
                >
                  <span>Planejar</span>
                  <span className="material-symbols-outlined text-[14px]">arrow_forward</span>
                </button>
              </div>
            )}

          </div>
        )}

        {/* ------------------------------------------------------------ */}
        {/* TELA 6: MEUS PLANOS (Listagem Estilo Stitch) */}
        {/* ------------------------------------------------------------ */}
        {currentView === 'saved_plans' && (() => {
          const uniqueDisciplinas = [...new Set(savedPlans.map(p => p.disciplina).filter(Boolean))];
          const filteredSavedPlans = savedPlans.filter(plan => {
            const q = savedPlansSearch.toLowerCase().trim();
            const matchesSearch = !q ||
              (plan.tema || '').toLowerCase().includes(q) ||
              (plan.disciplina || '').toLowerCase().includes(q) ||
              (plan.serie || '').toLowerCase().includes(q) ||
              (plan.class_name || '').toLowerCase().includes(q) ||
              (plan.turmaDescricao || '').toLowerCase().includes(q) ||
              (plan.habilidades || []).some(h => (typeof h === 'string' ? h : h.codigo || h.descricao || '').toLowerCase().includes(q));
            
            const matchesDisc = savedPlansFilterDisc === 'todas' ||
              (plan.disciplina || '').toLowerCase() === savedPlansFilterDisc.toLowerCase();

            const matchedClass = classesList.find(c => c.id === savedPlansFilterClass);
            const matchesClass = savedPlansFilterClass === 'todas' ||
              plan.class_id === savedPlansFilterClass ||
              plan.class_name === (matchedClass ? matchedClass.name : savedPlansFilterClass) ||
              (matchedClass && (plan.turmaDescricao || '').includes(matchedClass.name));

            return matchesSearch && matchesDisc && matchesClass;
          });

          const isFiltering = savedPlansSearch.trim() !== '' || savedPlansFilterDisc !== 'todas' || savedPlansFilterClass !== 'todas';

          return (
            <div key="saved-plans-view" className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-4 md:py-8 w-full min-w-0 max-w-full overflow-x-hidden space-y-5 pb-40 md:pb-12">

              {/* ── HEADER RESPONSIVO ── */}
              <div className="w-full min-w-0">
                <header className="relative rounded-2xl sm:rounded-[28px] overflow-hidden bg-gradient-to-r from-[#1e085a] via-[#3b1291] to-[#0284c7] p-4 sm:p-6 md:p-8 text-white shadow-xl border border-white/10 w-full min-w-0">
                  {/* Decoração de fundo */}
                  <div className="absolute inset-0 pointer-events-none overflow-hidden">
                    <div className="absolute -top-16 -right-16 w-64 h-64 bg-white/5 rounded-full blur-2xl"></div>
                    <div className="absolute -bottom-12 -left-12 w-48 h-48 bg-sky-400/10 rounded-full blur-2xl"></div>
                  </div>
                  <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4 sm:gap-6 w-full min-w-0">
                    <div className="space-y-1.5 min-w-0">
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 bg-white/15 backdrop-blur-md rounded-full text-[11px] font-semibold text-sky-200 border border-white/20">
                        <span className="material-symbols-outlined text-[13px]">collections_bookmark</span>
                        <span>Acervo Pessoal</span>
                      </div>
                      <h2 className="font-['Plus_Jakarta_Sans',sans-serif] font-extrabold text-xl sm:text-2xl md:text-3xl tracking-tight text-white truncate">
                        Meus Planos de Aula
                      </h2>
                      <p className="text-white/70 text-xs sm:text-sm">
                        {savedPlans.length === 0 ? 'Nenhum plano criado ainda' : `${savedPlans.length} plano${savedPlans.length > 1 ? 's' : ''} catalogado${savedPlans.length > 1 ? 's' : ''}`}
                      </p>
                    </div>

                    {/* Botões de Ação no Header */}
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-3 shrink-0 w-full sm:w-auto">
                      <button
                        onClick={() => setIsBackupModalOpen(true)}
                        className="bg-white/15 hover:bg-white/25 text-white font-bold text-xs sm:text-sm px-3.5 py-2.5 rounded-xl transition border border-white/20 backdrop-blur-md flex items-center justify-center gap-2 cursor-pointer shadow-xs active:scale-95"
                        title="Exportar ou Importar Backup de Planos (.json)"
                      >
                        <span className="material-symbols-outlined text-[16px]">backup_table</span>
                        <span>Backup &amp; Restaurar</span>
                      </button>

                      <button
                        onClick={() => setCurrentView('novo_plano')}
                        className="bg-white hover:bg-slate-50 text-indigo-950 font-bold text-xs sm:text-sm px-4 py-2.5 rounded-xl transition shadow-md flex items-center justify-center gap-1.5 active:scale-95 cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[16px] text-indigo-700">add</span>
                        <span>Criar Novo Plano</span>
                      </button>
                    </div>
                  </div>
                </header>
              </div>

              {/* ── BARRA DE PESQUISA & FILTROS (Stitch Design System) ── */}
              {savedPlans.length > 0 && (
                <div className="bg-surface-container-lowest dark:bg-slate-900/90 rounded-2xl border border-outline-variant dark:border-slate-800 p-4 sm:p-6 shadow-xs space-y-4 w-full min-w-0">
                  
                  {/* Header dos Filtros */}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="material-symbols-outlined text-[18px] text-primary dark:text-indigo-400">filter_list</span>
                      <span className="font-label-md text-label-md text-on-surface dark:text-slate-200">Filtros</span>
                      {isFiltering && (
                        <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-primary text-on-primary text-[10px] font-bold">
                          {(savedPlansFilterDisc !== 'todas' ? 1 : 0) + (savedPlansFilterClass !== 'todas' ? 1 : 0) + (savedPlansSearch.trim() ? 1 : 0)}
                        </span>
                      )}
                    </div>
                    {isFiltering && (
                      <button
                        onClick={() => {
                          setSavedPlansSearch('');
                          setSavedPlansFilterDisc('todas');
                          setSavedPlansFilterClass('todas');
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-[11px] font-semibold text-error dark:text-rose-400 bg-error-container/30 dark:bg-rose-950/40 border border-error/20 dark:border-rose-800/40 hover:bg-error-container/50 transition-colors cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[14px]">filter_alt_off</span>
                        <span>Limpar Filtros</span>
                      </button>
                    )}
                  </div>

                  {/* Barra de Pesquisa */}
                  <div className="relative w-full min-w-0">
                    <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant dark:text-slate-400 text-[18px] pointer-events-none">
                      search
                    </span>
                    <input
                      type="text"
                      value={savedPlansSearch}
                      onChange={(e) => setSavedPlansSearch(e.target.value)}
                      placeholder="Buscar por tema, disciplina, série ou habilidade..."
                      className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-surface-container-low dark:bg-slate-800/60 border border-outline-variant dark:border-slate-700 font-body-sm text-body-sm text-on-surface dark:text-white placeholder:text-on-surface-variant/60 focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all"
                    />
                    {savedPlansSearch && (
                      <button
                        onClick={() => setSavedPlansSearch('')}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-on-surface p-0.5 rounded-md hover:bg-surface-container transition cursor-pointer"
                        title="Limpar busca"
                      >
                        <span className="material-symbols-outlined text-[16px]">close</span>
                      </button>
                    )}
                  </div>

                  {/* Filtro por Disciplina — Grid Responsivo de Chips Coloridos */}
                  <div className="space-y-2 w-full min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-[14px] text-on-surface-variant dark:text-slate-400">menu_book</span>
                      <span className="font-label-sm text-label-sm text-on-surface-variant dark:text-slate-400 uppercase tracking-wider">
                        Disciplina
                      </span>
                      <span className="text-[10px] font-medium text-outline dark:text-slate-500">
                        ({uniqueDisciplinas.length})
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5 w-full">
                      {/* Chip "Todas" */}
                      <button
                        onClick={() => setSavedPlansFilterDisc('todas')}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] sm:text-xs font-semibold transition-all duration-200 border cursor-pointer ${
                          savedPlansFilterDisc === 'todas'
                            ? 'bg-primary text-on-primary border-primary shadow-[0_2px_8px_rgba(53,37,205,0.25)]'
                            : 'bg-surface-container-low dark:bg-slate-800 text-on-surface-variant dark:text-slate-300 border-outline-variant dark:border-slate-700 hover:bg-surface-container dark:hover:bg-slate-700 hover:border-primary/40'
                        }`}
                      >
                        <span className="material-symbols-outlined text-[13px]">apps</span>
                        <span>Todas</span>
                        <span className={`inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full text-[9px] font-bold ${
                          savedPlansFilterDisc === 'todas'
                            ? 'bg-on-primary/20 text-on-primary'
                            : 'bg-outline-variant/60 dark:bg-slate-700 text-on-surface-variant dark:text-slate-400'
                        }`}>
                          {savedPlans.length}
                        </span>
                      </button>

                      {/* Chips por Disciplina */}
                      {uniqueDisciplinas.map(disc => {
                        const count = savedPlans.filter(p => p.disciplina === disc).length;
                        const colors = getSubjectColors(disc);
                        const isSelected = savedPlansFilterDisc.toLowerCase() === disc.toLowerCase();

                        return (
                          <button
                            key={disc}
                            onClick={() => setSavedPlansFilterDisc(isSelected ? 'todas' : disc)}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] sm:text-xs font-semibold transition-all duration-200 border cursor-pointer ${
                              isSelected
                                ? 'bg-on-surface dark:bg-white text-white dark:text-slate-900 border-on-surface dark:border-white shadow-md'
                                : `${colors.bg} ${colors.text} border-outline-variant/40 dark:border-slate-700 hover:shadow-sm hover:scale-[1.02]`
                            }`}
                          >
                            <span className={`material-symbols-outlined text-[13px] ${isSelected ? 'text-white dark:text-slate-900' : ''}`}>
                              {colors.icon || 'school'}
                            </span>
                            <span>{disc}</span>
                            <span className={`inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full text-[9px] font-bold ${
                              isSelected
                                ? 'bg-white/20 dark:bg-slate-900/20 text-white dark:text-slate-900'
                                : 'bg-white/70 dark:bg-slate-900/30 text-on-surface-variant dark:text-slate-400'
                            }`}>
                              {count}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Filtro por Turma — Chips com Ícone de Turma */}
                  {classesList.length > 0 && (
                    <div className="space-y-2 w-full min-w-0 pt-3 border-t border-outline-variant/60 dark:border-slate-800/80">
                      <div className="flex items-center gap-1.5">
                        <span className="material-symbols-outlined text-[14px] text-primary dark:text-indigo-400">groups</span>
                        <span className="font-label-sm text-label-sm text-on-surface-variant dark:text-slate-400 uppercase tracking-wider">
                          Turma
                        </span>
                        <span className="text-[10px] font-medium text-outline dark:text-slate-500">
                          ({classesList.length})
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5 w-full">
                        {/* Chip "Todas" */}
                        <button
                          onClick={() => setSavedPlansFilterClass('todas')}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] sm:text-xs font-semibold transition-all duration-200 border cursor-pointer ${
                            savedPlansFilterClass === 'todas'
                              ? 'bg-primary text-on-primary border-primary shadow-[0_2px_8px_rgba(53,37,205,0.25)]'
                              : 'bg-surface-container-low dark:bg-slate-800 text-on-surface-variant dark:text-slate-300 border-outline-variant dark:border-slate-700 hover:bg-surface-container dark:hover:bg-slate-700 hover:border-primary/40'
                          }`}
                        >
                          <span className="material-symbols-outlined text-[13px]">school</span>
                          <span>Todas</span>
                        </button>

                        {/* Chips por Turma */}
                        {classesList.map(cls => {
                          const isSelected = savedPlansFilterClass === cls.id || savedPlansFilterClass === cls.name;
                          const plansInClass = savedPlans.filter(p => p.class_id === cls.id || p.class_name === cls.name).length;
                          const shiftIcon = cls.shift === 'Matutino' ? 'wb_sunny' : cls.shift === 'Vespertino' ? 'wb_twilight' : cls.shift === 'Integral' ? 'schedule' : 'groups';

                          return (
                            <button
                              key={cls.id}
                              onClick={() => setSavedPlansFilterClass(isSelected ? 'todas' : cls.id)}
                              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] sm:text-xs font-semibold transition-all duration-200 border cursor-pointer ${
                                isSelected
                                  ? 'bg-primary-container text-on-primary-container border-primary shadow-[0_2px_8px_rgba(79,70,229,0.25)]'
                                  : 'bg-surface-container-low dark:bg-slate-800/60 text-on-surface dark:text-slate-300 border-outline-variant dark:border-slate-700 hover:bg-surface-container dark:hover:bg-slate-700 hover:border-primary/40'
                              }`}
                            >
                              <span className={`material-symbols-outlined text-[13px] ${isSelected ? 'text-primary' : 'text-on-surface-variant dark:text-slate-400'}`}>
                                {shiftIcon}
                              </span>
                              <span>{cls.name}</span>
                              {cls.students_count && (
                                <span className={`inline-flex items-center gap-0.5 text-[9px] font-medium ${
                                  isSelected ? 'text-primary/70' : 'text-outline dark:text-slate-500'
                                }`}>
                                  <span className="material-symbols-outlined text-[11px]">person</span>
                                  {cls.students_count}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Feedback de Resultados */}
                  {isFiltering && (
                    <div className="flex items-center justify-between pt-2 border-t border-outline-variant/60 dark:border-slate-800">
                      <span className="font-body-sm text-body-sm text-on-surface-variant dark:text-slate-400">
                        Exibindo <strong className="text-on-surface dark:text-white">{filteredSavedPlans.length}</strong> de <strong className="text-on-surface dark:text-white">{savedPlans.length}</strong> plano{savedPlans.length > 1 ? 's' : ''}
                      </span>
                    </div>
                  )}
                </div>
              )}

              {/* ── CONTEÚDO DA LISTA ── */}
              <div className="w-full min-w-0">
                {savedPlans.length === 0 ? (
                  /* Empty State Geral */
                  <div className="flex flex-col items-center justify-center py-20 px-4 text-center w-full min-w-0">
                    <div className="w-20 h-20 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 flex items-center justify-center mb-4 shadow-sm">
                      <span className="material-symbols-outlined text-[36px] text-indigo-500">description</span>
                    </div>
                    <h3 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-lg text-slate-800 dark:text-white mb-1">Nenhum plano ainda</h3>
                    <p className="text-slate-500 dark:text-slate-400 text-xs max-w-xs mb-6">Crie seu primeiro plano com a IA pedagógica integrada à BNCC.</p>
                    <button
                      onClick={() => setCurrentView('novo_plano')}
                      className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs px-5 py-2.5 rounded-xl shadow-md transition flex items-center gap-1.5 cursor-pointer active:scale-95"
                    >
                      <span className="material-symbols-outlined text-[16px]">auto_fix_high</span>
                      <span>Criar Primeiro Plano</span>
                    </button>
                  </div>
                ) : filteredSavedPlans.length === 0 ? (
                  /* Empty State de Busca/Filtro */
                  <div className="bg-white dark:bg-slate-900/90 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-8 text-center shadow-xs w-full min-w-0 space-y-3">
                    <span className="material-symbols-outlined text-[32px] text-slate-400">search_off</span>
                    <h3 className="font-bold text-sm text-slate-800 dark:text-white">Nenhum plano encontrado</h3>
                    <p className="text-slate-500 text-xs">Ajuste os filtros ou o termo de busca.</p>
                    <button
                      onClick={() => {
                        setSavedPlansSearch('');
                        setSavedPlansFilterDisc('todas');
                        setSavedPlansFilterClass('todas');
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-300 rounded-xl text-xs font-bold transition cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[14px]">restart_alt</span>
                      <span>Restaurar todos</span>
                    </button>
                  </div>
                ) : (
                  /* Lista Minimalista & Moderna 100% Responsiva */
                  <div className={`bg-white dark:bg-slate-900/90 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs divide-y divide-slate-100 dark:divide-slate-800/80 w-full min-w-0 max-w-full ${activeDropdownPlanId ? 'overflow-visible' : 'overflow-hidden'}`}>
                    {filteredSavedPlans.map((plan) => {
                      const colors = getSubjectColors(plan.disciplina);
                      const matchedClassName = plan.class_name || (plan.turmaDescricao && plan.turmaDescricao.startsWith('Turma: ') ? plan.turmaDescricao.split(' (')[0].replace('Turma: ', '') : null);

                      return (
                        <div
                          key={plan.id}
                          onClick={() => viewPlanDetail(plan)}
                          className={`group relative flex items-center justify-between gap-3 px-3.5 py-3 sm:px-5 sm:py-4 border-l-4 ${colors.border} hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-all cursor-pointer w-full min-w-0 max-w-full ${activeDropdownPlanId === plan.id ? 'z-40 overflow-visible' : 'z-10 overflow-hidden'}`}
                        >
                          {/* Lado Esquerdo: Ícone + Textos */}
                          <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0 flex-1 overflow-hidden">
                            {/* Ícone da disciplina */}
                            <div className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex-shrink-0 flex items-center justify-center ${colors.bg} ${colors.text} transition-transform group-hover:scale-105`}>
                              <span className="material-symbols-outlined text-[18px] sm:text-[19px]">{colors.icon || 'school'}</span>
                            </div>

                            {/* Detalhes do Plano */}
                            <div className="min-w-0 flex-1 overflow-hidden">
                              {/* Linha superior: Tag Disciplina + Badge Turma + Data */}
                              <div className="flex items-center gap-1.5 mb-0.5 flex-wrap min-w-0">
                                <span className={`text-[10px] sm:text-[11px] font-bold uppercase tracking-wider ${colors.text} truncate`}>
                                  {plan.disciplina || 'Geral'}
                                </span>

                                {matchedClassName && (
                                  <>
                                    <span className="text-slate-300 dark:text-slate-700">•</span>
                                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded-md bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300 font-bold text-[9px] border border-indigo-200/80 shrink-0">
                                      <span>{matchedClassName}</span>
                                    </span>
                                  </>
                                )}

                                <span className="text-slate-300 dark:text-slate-700">•</span>
                                <span className="text-[10px] text-slate-400 font-medium shrink-0">
                                  {plan.data || 'Hoje'}
                                </span>
                              </div>

                              {/* Título com destaque no hover */}
                              <h3 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-xs sm:text-sm text-slate-800 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors truncate max-w-full">
                                {plan.tema}
                              </h3>

                              {/* Linha de Metadados: Série e Duração */}
                              <div className="flex items-center gap-2 mt-0.5 text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 min-w-0 truncate">
                                <span>{plan.serie}</span>
                                <span className="text-slate-300">•</span>
                                <span>{plan.duracao}</span>
                                {plan.habilidades?.length > 0 && (
                                  <>
                                    <span className="text-slate-300">•</span>
                                    <span>{plan.habilidades.length} hab.</span>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* Lado Direito: Ações Rápidas */}
                          <div className="flex items-center gap-1 shrink-0">
                            {/* Botão Exportar PDF Rápido */}
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                exportPlanToA4PDF(plan);
                              }}
                              className="p-1.5 sm:p-2 rounded-lg sm:rounded-xl text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition cursor-pointer"
                              title="Baixar PDF (.pdf)"
                            >
                              <span className="material-symbols-outlined text-[17px]">picture_as_pdf</span>
                            </button>

                            {/* Menu 3 Pontinhos */}
                            <div className="relative">
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setActiveDropdownPlanId(activeDropdownPlanId === plan.id ? null : plan.id);
                                }}
                                className={`p-1.5 sm:p-2 rounded-lg sm:rounded-xl text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer flex items-center justify-center ${
                                  activeDropdownPlanId === plan.id ? 'bg-slate-100 dark:bg-slate-800 text-indigo-600 dark:text-indigo-400' : ''
                                }`}
                                title="Mais opções"
                              >
                                <span className="material-symbols-outlined text-[17px]">more_vert</span>
                              </button>

                              {/* Menu Dropdown */}
                              {activeDropdownPlanId === plan.id && (
                                <div 
                                  onClick={(e) => e.stopPropagation()}
                                  className="absolute right-0 top-full mt-1 w-48 bg-white dark:bg-slate-900 rounded-xl shadow-2xl border border-slate-200 dark:border-slate-800 py-1 z-50 animate-slide-up"
                                >
                                  <button
                                    onClick={() => {
                                      viewPlanDetail(plan);
                                      setActiveDropdownPlanId(null);
                                    }}
                                    className="w-full px-3.5 py-2 text-left text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 hover:text-indigo-600 flex items-center gap-2 transition cursor-pointer"
                                  >
                                    <span className="material-symbols-outlined text-[15px] text-indigo-500">visibility</span>
                                    <span>Visualizar Plano</span>
                                  </button>

                                  <button
                                    onClick={() => {
                                      setActivePlanView(plan);
                                      setCurrentView('rubrica');
                                      setActiveDropdownPlanId(null);
                                    }}
                                    className="w-full px-3.5 py-2 text-left text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 hover:text-emerald-600 flex items-center gap-2 transition cursor-pointer"
                                  >
                                    <span className="material-symbols-outlined text-[15px] text-emerald-500">table_chart</span>
                                    <span>Ver Rubrica Analítica</span>
                                  </button>

                                  <button
                                    onClick={() => handleOpenEditPlan(plan)}
                                    className="w-full px-3.5 py-2 text-left text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 hover:text-indigo-600 flex items-center gap-2 transition cursor-pointer"
                                  >
                                    <span className="material-symbols-outlined text-[15px] text-indigo-500">edit</span>
                                    <span>Editar Plano</span>
                                  </button>

                                  {/* Opção Compartilhar */}
                                  <button
                                    onClick={() => {
                                      setSharePlanModal(plan);
                                      setActiveDropdownPlanId(null);
                                    }}
                                    className="w-full px-4 py-2.5 text-left text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-sky-50 dark:hover:bg-sky-950/50 hover:text-sky-600 dark:hover:text-sky-300 flex items-center gap-2.5 transition cursor-pointer"
                                  >
                                    <span className="material-symbols-outlined text-[17px] text-sky-500">share</span>
                                    <span>Compartilhar</span>
                                  </button>

                                  <div className="h-px bg-slate-100 dark:bg-slate-800 my-1"></div>

                                  {/* Opção Deletar */}
                                  <button
                                    onClick={() => {
                                      setDeleteConfirmPlan(plan);
                                      setActiveDropdownPlanId(null);
                                    }}
                                    className="w-full px-4 py-2.5 text-left text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 flex items-center gap-2.5 transition cursor-pointer"
                                  >
                                    <span className="material-symbols-outlined text-[17px] text-rose-500">delete</span>
                                    <span>Deletar Plano</span>
                                  </button>
                                </div>
                              )}
                            </div>

                            {/* Seta indicativa de abertura no clique */}
                            <span className="material-symbols-outlined text-slate-300 dark:text-slate-600 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 group-hover:translate-x-1 transition-all text-[20px] ml-1">
                              chevron_right
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          );
        })()}


        {/* ------------------------------------------------------------ */}
        {/* TELA 7: CRIADOR DE MATERIAIS DIDÁTICOS (Estilo Stitch) */}
        {/* ------------------------------------------------------------ */}
        {currentView === 'create_material' && (
          <div key="create-material-view" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-8 w-full space-y-8 animate-fade-in">
            {/* Header Banner com Gradiente Stitch */}
            <div className="relative rounded-[24px] overflow-hidden bg-gradient-to-r from-[#1e085a] via-[#3b1291] to-[#0284c7] p-6 md:p-8 text-white shadow-xl border border-white/20">
              <div className="inline-flex items-center gap-2 px-3 py-1 bg-white/15 backdrop-blur-md rounded-full text-xs font-semibold text-sky-200 mb-3 border border-white/20">
                <span className="material-symbols-outlined text-[16px]">auto_awesome_motion</span>
                <span>Recursos Pedagógicos em Folha A4</span>
              </div>
              <h2 className="font-['Plus_Jakarta_Sans',sans-serif] font-extrabold text-2xl md:text-3xl tracking-tight text-white mb-2">
                Criador de Materiais Didáticos Inteligentes
              </h2>
              <p className="text-white/80 text-sm md:text-base leading-relaxed max-w-2xl">
                Gere listas de exercícios com gabarito comentado, resumos conceituais, roteiros de aula e apresentações diagramadas para impressão e download em PDF.
              </p>
            </div>

            <form onSubmit={handleGenerateMaterial} className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              {/* Coluna Esquerda: Formulário de Configuração */}
              <div className="lg:col-span-8 flex flex-col gap-6">
                
                {/* 1. Seleção do Tipo de Material (Grid Bento Stitch) */}
                <section className="bg-white dark:bg-slate-900/90 rounded-2xl p-6 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-4">
                  <div className="flex items-center gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
                    <div className="w-10 h-10 rounded-xl bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-300 flex items-center justify-center">
                      <span className="material-symbols-outlined text-[20px]">category</span>
                    </div>
                    <div>
                      <h3 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-lg text-slate-900 dark:text-white">
                        1. Formato do Material Didático
                      </h3>
                      <p className="text-xs text-slate-500">Selecione a estrutura desejada para a folha A4.</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* Opção 1: Lista de Exercícios */}
                    <label className="cursor-pointer relative group">
                      <input 
                        type="radio" 
                        name="material_type" 
                        value="exercises"
                        checked={materialForm.material_type === 'exercises'}
                        onChange={(e) => setMaterialForm({...materialForm, material_type: e.target.value})}
                        className="peer sr-only" 
                      />
                      <div className="h-full p-5 border-2 rounded-2xl border-slate-200/80 dark:border-slate-800 peer-checked:border-indigo-600 peer-checked:bg-indigo-50/50 dark:peer-checked:bg-indigo-950/40 peer-checked:shadow-sm hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-all flex flex-col gap-2.5">
                        <div className="w-10 h-10 rounded-xl bg-indigo-100 dark:bg-indigo-950/80 text-indigo-700 dark:text-indigo-300 flex items-center justify-center">
                          <span className="material-symbols-outlined text-[24px]">quiz</span>
                        </div>
                        <span className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-slate-900 dark:text-white text-base">Lista de Exercícios</span>
                        <span className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">Questões objetivas (múltipla escolha) com gabarito oficial e discursivas.</span>
                        <div className="absolute top-4 right-4 text-indigo-600 dark:text-indigo-400 opacity-0 peer-checked:opacity-100 transition-opacity">
                          <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>check_circle</span>
                        </div>
                      </div>
                    </label>

                    {/* Opção 2: Resumo de Conteúdo */}
                    <label className="cursor-pointer relative group">
                      <input 
                        type="radio" 
                        name="material_type" 
                        value="summary"
                        checked={materialForm.material_type === 'summary'}
                        onChange={(e) => setMaterialForm({...materialForm, material_type: e.target.value})}
                        className="peer sr-only" 
                      />
                      <div className="h-full p-5 border-2 rounded-2xl border-slate-200/80 dark:border-slate-800 peer-checked:border-emerald-600 peer-checked:bg-emerald-50/50 dark:peer-checked:bg-emerald-950/40 peer-checked:shadow-sm hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-all flex flex-col gap-2.5">
                        <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 flex items-center justify-center">
                          <span className="material-symbols-outlined text-[24px]">summarize</span>
                        </div>
                        <span className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-slate-900 dark:text-white text-base">Resumo de Conteúdo</span>
                        <span className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">Síntese teórica esquematizada, mapa conceitual e tópicos de fixação.</span>
                        <div className="absolute top-4 right-4 text-emerald-600 dark:text-emerald-400 opacity-0 peer-checked:opacity-100 transition-opacity">
                          <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>check_circle</span>
                        </div>
                      </div>
                    </label>

                    {/* Opção 3: Roteiro de Aula */}
                    <label className="cursor-pointer relative group">
                      <input 
                        type="radio" 
                        name="material_type" 
                        value="lesson_plan"
                        checked={materialForm.material_type === 'lesson_plan'}
                        onChange={(e) => setMaterialForm({...materialForm, material_type: e.target.value})}
                        className="peer sr-only" 
                      />
                      <div className="h-full p-5 border-2 rounded-2xl border-slate-200/80 dark:border-slate-800 peer-checked:border-sky-600 peer-checked:bg-sky-50/50 dark:peer-checked:bg-sky-950/40 peer-checked:shadow-sm hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-all flex flex-col gap-2.5">
                        <div className="w-10 h-10 rounded-xl bg-sky-100 dark:bg-sky-950/80 text-sky-700 dark:text-sky-300 flex items-center justify-center">
                          <span className="material-symbols-outlined text-[24px]">map</span>
                        </div>
                        <span className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-slate-900 dark:text-white text-base">Roteiro de Aula</span>
                        <span className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">Cronograma minuto a minuto, dinâmicas e roteiro de mediação docente.</span>
                        <div className="absolute top-4 right-4 text-sky-600 dark:text-sky-400 opacity-0 peer-checked:opacity-100 transition-opacity">
                          <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>check_circle</span>
                        </div>
                      </div>
                    </label>

                    {/* Opção 4: Apresentação de Slides */}
                    <label className="cursor-pointer relative group">
                      <input 
                        type="radio" 
                        name="material_type" 
                        value="presentation"
                        checked={materialForm.material_type === 'presentation'}
                        onChange={(e) => setMaterialForm({...materialForm, material_type: e.target.value})}
                        className="peer sr-only" 
                      />
                      <div className="h-full p-5 border-2 rounded-2xl border-slate-200/80 dark:border-slate-800 peer-checked:border-pink-600 peer-checked:bg-pink-50/50 dark:peer-checked:bg-pink-950/40 peer-checked:shadow-sm hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-all flex flex-col gap-2.5">
                        <div className="w-10 h-10 rounded-xl bg-pink-100 dark:bg-pink-950/80 text-pink-700 dark:text-pink-300 flex items-center justify-center">
                          <span className="material-symbols-outlined text-[24px]">slideshow</span>
                        </div>
                        <span className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-slate-900 dark:text-white text-base">Apresentação (Slides)</span>
                        <span className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">Estrutura de 6 lâminas com tópicos-chave e notas completas do orador.</span>
                        <div className="absolute top-4 right-4 text-pink-600 dark:text-pink-400 opacity-0 peer-checked:opacity-100 transition-opacity">
                          <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>check_circle</span>
                        </div>
                      </div>
                    </label>
                  </div>
                </section>

                {/* 2. Detalhes do Conteúdo */}
                <section className="bg-white dark:bg-slate-900/90 rounded-2xl p-6 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-5">
                  <div className="flex items-center gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
                    <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-300 flex items-center justify-center">
                      <span className="material-symbols-outlined text-[20px]">edit_note</span>
                    </div>
                    <div>
                      <h3 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-lg text-slate-900 dark:text-white">
                        2. Tema e Alinhamento Curricular
                      </h3>
                      <p className="text-xs text-slate-500">Defina o foco temático e código da BNCC.</p>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <div>
                      <label className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2 block" htmlFor="theme">
                        Tema da Aula / Assunto Principal *
                      </label>
                      <input 
                        type="text"
                        id="theme"
                        value={materialForm.theme}
                        onChange={(e) => setMaterialForm({...materialForm, theme: e.target.value})}
                        placeholder="Ex: Ecossistemas Brasileiros, Revolução Industrial, Lógica de Programação"
                        className="w-full bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-600 outline-none transition-all"
                        required
                      />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2 block" htmlFor="education_level">
                          Etapa Escolar
                        </label>
                        <select 
                          id="education_level"
                          value={materialForm.education_level}
                          onChange={(e) => setMaterialForm({...materialForm, education_level: e.target.value})}
                          className="w-full bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-600 outline-none transition-all"
                        >
                          <option value="ef1">Ensino Fundamental I (1º ao 5º ano)</option>
                          <option value="ef2">Ensino Fundamental II (6º ao 9º ano)</option>
                          <option value="em">Ensino Médio (1ª a 3ª série)</option>
                        </select>
                      </div>

                      <div>
                        <label className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2 block" htmlFor="bncc_code">
                          Código BNCC (Opcional)
                        </label>
                        <input 
                          type="text"
                          id="bncc_code"
                          value={materialForm.bncc_code}
                          onChange={(e) => setMaterialForm({...materialForm, bncc_code: e.target.value})}
                          placeholder="Ex: EF07CI07, EM13LGG101, RN-COMP-1020"
                          className="w-full bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-600 outline-none uppercase font-mono"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2 block" htmlFor="objectives">
                        Objetivos de Aprendizagem (Opcional)
                      </label>
                      <textarea 
                        id="objectives"
                        rows="3"
                        value={materialForm.objectives}
                        onChange={(e) => setMaterialForm({...materialForm, objectives: e.target.value})}
                        placeholder="Ex: O que os alunos devem ser capazes de analisar, identificar ou produzir ao final da atividade?"
                        className="w-full bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-600 outline-none resize-none transition-all"
                      />
                    </div>
                  </div>
                </section>
              </div>

              {/* Coluna Direita: Tom de Voz & Ação de Geração */}
              <div className="lg:col-span-4 flex flex-col gap-6">
                
                {/* Tom de Voz */}
                <section className="bg-white dark:bg-slate-900/90 rounded-2xl p-6 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-4">
                  <div className="flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                    <span className="material-symbols-outlined text-indigo-600 text-[22px]">record_voice_over</span>
                    <h3 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-base text-slate-900 dark:text-white">3. Tom de Voz</h3>
                  </div>

                  <div className="flex flex-col gap-2.5">
                    <label className="flex items-start gap-3 p-3 border rounded-xl border-slate-200 dark:border-slate-700 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors has-[:checked]:border-indigo-600 has-[:checked]:bg-indigo-50/60 dark:has-[:checked]:bg-indigo-950/40">
                      <input 
                        type="radio" 
                        name="tone" 
                        value="ludico"
                        checked={materialForm.tone === 'ludico'}
                        onChange={(e) => setMaterialForm({...materialForm, tone: e.target.value})}
                        className="text-indigo-600 focus:ring-indigo-600 w-4 h-4 mt-0.5" 
                      />
                      <div>
                        <span className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-xs text-slate-900 dark:text-white block">Lúdico & Engajador</span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">Linguagem dinâmica com exemplos do cotidiano estudantil.</span>
                      </div>
                    </label>

                    <label className="flex items-start gap-3 p-3 border rounded-xl border-slate-200 dark:border-slate-700 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors has-[:checked]:border-indigo-600 has-[:checked]:bg-indigo-50/60 dark:has-[:checked]:bg-indigo-950/40">
                      <input 
                        type="radio" 
                        name="tone" 
                        value="simplificado"
                        checked={materialForm.tone === 'simplificado'}
                        onChange={(e) => setMaterialForm({...materialForm, tone: e.target.value})}
                        className="text-indigo-600 focus:ring-indigo-600 w-4 h-4 mt-0.5" 
                      />
                      <div>
                        <span className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-xs text-slate-900 dark:text-white block">Simplificado & Direto</span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">Focado em revisões ágeis e fixação conceitual.</span>
                      </div>
                    </label>

                    <label className="flex items-start gap-3 p-3 border rounded-xl border-slate-200 dark:border-slate-700 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors has-[:checked]:border-indigo-600 has-[:checked]:bg-indigo-50/60 dark:has-[:checked]:bg-indigo-950/40">
                      <input 
                        type="radio" 
                        name="tone" 
                        value="academico"
                        checked={materialForm.tone === 'academico'}
                        onChange={(e) => setMaterialForm({...materialForm, tone: e.target.value})}
                        className="text-indigo-600 focus:ring-indigo-600 w-4 h-4 mt-0.5" 
                      />
                      <div>
                        <span className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-xs text-slate-900 dark:text-white block">Acadêmico & Formal</span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">Rigor técnico e vocabulário estruturado para Ensino Médio.</span>
                      </div>
                    </label>
                  </div>
                </section>

                {/* Card de Ação Flutuante */}
                <div className="sticky top-6 bg-white dark:bg-slate-900/95 p-6 rounded-2xl shadow-xl border border-slate-200/80 dark:border-slate-800 flex flex-col gap-4">
                  <div className="flex items-center gap-3 text-xs text-slate-600 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/50 p-3 rounded-xl border border-slate-200/60 dark:border-slate-700">
                    <span className="material-symbols-outlined text-red-600 text-[20px]">picture_as_pdf</span>
                    <span>O material será diagramado em <strong>Folha A4 oficial</strong> pronto para download.</span>
                  </div>

                  <button 
                    type="submit"
                    disabled={isGeneratingMaterial}
                    className="w-full bg-gradient-to-r from-primary to-indigo-600 hover:from-indigo-600 hover:to-primary text-white font-['Plus_Jakarta_Sans',sans-serif] font-bold text-sm py-3.5 px-6 rounded-xl flex items-center justify-center gap-2 shadow-lg shadow-indigo-600/20 hover:shadow-indigo-600/30 hover:-translate-y-0.5 transition-all disabled:opacity-50"
                  >
                    <span className="material-symbols-outlined text-[18px]">
                      {isGeneratingMaterial ? 'hourglass_top' : 'auto_fix_high'}
                    </span>
                    <span>{isGeneratingMaterial ? 'Gerando com IA...' : 'Gerar Material com IA'}</span>
                  </button>

                  <button 
                    type="button"
                    onClick={() => setCurrentView('dashboard')}
                    className="w-full bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 text-xs font-bold py-2.5 px-6 rounded-xl flex items-center justify-center hover:bg-slate-100 transition-colors"
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            </form>
          </div>
        )}

        {/* ------------------------------------------------------------ */}
        {/* TELA 8: VISUALIZADOR DE MATERIAL DIDÁTICO EM FORMATO A4 */}
        {/* ------------------------------------------------------------ */}
        {currentView === 'view_material' && activeMaterial && (
          <div key="view-material-view" className="p-4 md:p-8 max-w-5xl mx-auto w-full animate-fade-in">
            {/* Barra de Ferramentas / Ações (Ocultada na impressão) */}
            <div className="no-print mb-6 flex flex-wrap items-center justify-between gap-4 bg-surface p-4 rounded-2xl border border-outline-variant shadow-sm">
              <button 
                onClick={() => setCurrentView('create_material')}
                className="flex items-center gap-2 text-sm font-semibold text-primary hover:underline"
              >
                <span className="material-symbols-outlined text-[18px]">arrow_back</span>
                <span>Voltar ao Criador</span>
              </button>

              <div className="flex items-center gap-2.5">
                <button 
                  onClick={exportMaterialToA4PDF}
                  className="bg-primary hover:bg-primary-container text-white px-5 py-2.5 rounded-xl font-bold text-sm flex items-center gap-2 shadow-md hover:-translate-y-0.5 transition-all"
                >
                  <span className="material-symbols-outlined text-[18px]">download</span>
                  <span>Baixar em PDF (A4)</span>
                </button>

                <button 
                  onClick={() => window.print()}
                  className="bg-surface hover:bg-surface-container text-on-surface border border-outline-variant px-4 py-2.5 rounded-xl font-semibold text-sm flex items-center gap-2 transition-colors"
                >
                  <span className="material-symbols-outlined text-[18px]">print</span>
                  <span>Imprimir</span>
                </button>

                <button 
                  onClick={() => {
                    navigator.clipboard.writeText(document.getElementById('a4-material-sheet').innerText);
                    showNotification('Texto do material copiado com sucesso!');
                  }}
                  className="bg-surface hover:bg-surface-container text-on-surface border border-outline-variant px-4 py-2.5 rounded-xl font-semibold text-sm flex items-center gap-2 transition-colors"
                >
                  <span className="material-symbols-outlined text-[18px]">content_copy</span>
                  <span>Copiar Texto</span>
                </button>
              </div>
            </div>

            {/* FOLHA A4 EDITORIAL (Renderizada nas proporções exatas de folha sulfite A4) */}
            <div 
              id="a4-material-sheet"
              className="a4-page bg-white text-slate-900 mx-auto p-8 sm:p-14 shadow-2xl rounded-2xl border border-slate-200 w-full max-w-[210mm] min-h-[297mm] font-sans"
              style={{ backgroundColor: '#ffffff', color: '#0f172a' }}
            >
              {/* Cabeçalho Institucional Escolar */}
              <div className="border-b-2 border-slate-900 pb-4 mb-6">
                <div className="flex justify-between items-start mb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-indigo-700 text-white flex items-center justify-center font-bold text-xl shadow-sm">
                      E
                    </div>
                    <div>
                      <h2 className="font-extrabold text-base tracking-tight text-slate-900 uppercase">
                        EduPlan AI • Material Curricular
                      </h2>
                      <p className="text-xs text-slate-600 font-medium">
                        Alinhado à Base Nacional Comum Curricular (BNCC)
                      </p>
                    </div>
                  </div>
                  <div className="text-right text-xs text-slate-600">
                    <span className="inline-block px-2.5 py-1 bg-slate-100 font-bold rounded border border-slate-300 text-slate-800">
                      {activeMaterial.type_label || 'Material Didático'}
                    </span>
                    <p className="mt-1 font-mono text-[11px] text-slate-500">{activeMaterial.created_at}</p>
                  </div>
                </div>

                {/* Grid de Dados do Aluno / Turma */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs border-t border-dashed border-slate-300 pt-3 text-slate-700">
                  <div className="col-span-2 sm:col-span-2">
                    <span className="font-bold">Aluno(a):</span> ____________________________________
                  </div>
                  <div>
                    <span className="font-bold">Turma:</span> ________
                  </div>
                  <div>
                    <span className="font-bold">Data:</span> ___/___/___
                  </div>
                  <div className="col-span-2 sm:col-span-2">
                    <span className="font-bold">Professor(a):</span> _________________________________
                  </div>
                  <div className="col-span-2 sm:col-span-2">
                    <span className="font-bold">Código BNCC:</span> <span className="font-mono font-bold text-indigo-700">{activeMaterial.bncc_code || 'Geral'}</span>
                  </div>
                </div>
              </div>

              {/* Título Principal do Material */}
              <div className="text-center mb-6">
                <h1 className="text-2xl font-black text-slate-900 tracking-tight mb-1">
                  {activeMaterial.title || activeMaterial.theme}
                </h1>
                <p className="text-xs text-slate-600 font-medium">
                  {activeMaterial.level} • Tom de Voz: {activeMaterial.tone}
                </p>
              </div>

              {/* CONTEÚDO ESPECÍFICO POR TIPO DE MATERIAL */}
              
              {/* CASO 1: LISTA DE EXERCÍCIOS */}
              {activeMaterial.type === 'exercises' && (
                <div className="space-y-6 text-sm leading-relaxed">
                  {/* Instruções */}
                  <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 text-xs text-slate-700 font-medium italic">
                    📌 <strong>Instruções:</strong> {activeMaterial.instructions || 'Leia com atenção cada enunciado antes de responder.'}
                  </div>

                  {/* Questões */}
                  {activeMaterial.questions && activeMaterial.questions.map((q) => (
                    <div key={q.number} className="space-y-2.5 pb-4 border-b border-slate-100 last:border-none">
                      <div className="font-bold text-slate-900 text-justify">
                        <span className="text-indigo-700 font-extrabold mr-1">Questão {q.number}.</span>
                        {q.statement}
                      </div>

                      {/* Múltipla Escolha */}
                      {q.type === 'multiple_choice' && q.options && (
                        <div className="space-y-1.5 pl-3">
                          {q.options.map((opt) => (
                            <div key={opt.letter} className="flex items-start gap-2.5 text-slate-800">
                              <span className="font-bold font-mono text-xs w-6 h-6 rounded-full bg-slate-100 border border-slate-300 flex items-center justify-center shrink-0">
                                {opt.letter}
                              </span>
                              <span className="text-xs pt-0.5">{opt.text}</span>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Discursiva */}
                      {q.type === 'discursive' && (
                        <div className="pt-2 pl-2 space-y-3">
                          {Array.from({ length: q.lines_to_write || 5 }).map((_, lIdx) => (
                            <div key={lIdx} className="border-b border-slate-300 h-5"></div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}

                  {/* Gabarito Comentado (Caixa de Apoio ao Docente no Rodapé) */}
                  <div className="mt-8 p-4 bg-indigo-50/70 border border-indigo-200 rounded-xl text-xs space-y-2">
                    <h3 className="font-bold text-indigo-900 flex items-center gap-1.5 uppercase tracking-wide">
                      <span className="material-symbols-outlined text-[16px]">verified</span>
                      <span>Gabarito Oficial & Critérios de Avaliação</span>
                    </h3>
                    <div className="space-y-1.5 text-indigo-950">
                      {activeMaterial.questions && activeMaterial.questions.map((q) => (
                        <div key={q.number} className="text-justify">
                          <strong>Q{q.number}:</strong> {q.correct_answer ? `Opção (${q.correct_answer}) — ${q.explanation}` : q.expected_criteria}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* CASO 2: RESUMO DE CONTEÚDO */}
              {activeMaterial.type === 'summary' && (
                <div className="space-y-6 text-sm leading-relaxed">
                  {/* Visão Geral */}
                  <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                    <h3 className="font-bold text-slate-900 text-xs uppercase tracking-wider mb-1 text-indigo-700">
                      Visão Geral & Fundamentos
                    </h3>
                    <p className="text-xs text-slate-800 text-justify leading-relaxed">
                      {activeMaterial.overview}
                    </p>
                  </div>

                  {/* Conceitos Centrais */}
                  <div className="space-y-3">
                    <h3 className="font-extrabold text-slate-900 text-sm border-b border-slate-200 pb-1">
                      Pilares Conceituais
                    </h3>
                    {activeMaterial.core_concepts && activeMaterial.core_concepts.map((concept, idx) => (
                      <div key={idx} className="p-3.5 bg-slate-50/50 rounded-lg border-l-4 border-l-indigo-600">
                        <h4 className="font-bold text-slate-900 text-xs mb-1">{concept.topic}</h4>
                        <p className="text-xs text-slate-700 text-justify leading-relaxed">{concept.content}</p>
                      </div>
                    ))}
                  </div>

                  {/* Mapa Mental Textual */}
                  {activeMaterial.mind_map_structure && (
                    <div className="p-4 bg-slate-900 text-slate-100 rounded-xl font-mono text-xs space-y-1">
                      <div className="font-bold text-emerald-400 mb-2"># Esquema Visual / Mapa Conceitual</div>
                      {activeMaterial.mind_map_structure.map((item, idx) => (
                        <div key={idx} className="leading-relaxed">{item}</div>
                      ))}
                    </div>
                  )}

                  {/* Dicas Rápidas */}
                  {activeMaterial.quick_tips && (
                    <div className="p-4 bg-amber-50 rounded-xl border border-amber-200 text-xs space-y-2">
                      <div className="font-bold text-amber-900 uppercase">💡 Dicas de Fixação & Estudo Ativo</div>
                      <ul className="list-disc list-inside space-y-1 text-amber-950">
                        {activeMaterial.quick_tips.map((tip, idx) => (
                          <li key={idx}>{tip}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              {/* CASO 3: APRESENTAÇÃO DE SLIDES */}
              {activeMaterial.type === 'presentation' && (
                <div className="space-y-6 text-sm leading-relaxed">
                  <p className="text-xs text-slate-600 italic text-center">
                    Estrutura de apresentação com {activeMaterial.slides_count || 6} slides projetados para alto engajamento.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {activeMaterial.slides && activeMaterial.slides.map((slide) => (
                      <div key={slide.slide_number} className="p-4 bg-slate-50 rounded-xl border border-slate-300 flex flex-col justify-between">
                        <div>
                          <div className="flex justify-between items-center mb-2">
                            <span className="text-[11px] font-bold font-mono px-2 py-0.5 bg-indigo-700 text-white rounded">
                              SLIDE {slide.slide_number}
                            </span>
                            <span className="text-[11px] text-slate-500 font-medium">{slide.subtitle}</span>
                          </div>
                          <h4 className="font-bold text-slate-900 text-sm mb-2">{slide.title}</h4>
                          <ul className="list-disc list-inside text-xs text-slate-700 space-y-1 mb-3">
                            {slide.bullets && slide.bullets.map((b, bIdx) => (
                              <li key={bIdx}>{b}</li>
                            ))}
                          </ul>
                        </div>
                        <div className="pt-2 border-t border-slate-200 text-[11px] text-indigo-900 bg-indigo-50/80 p-2 rounded">
                          <strong>Orador:</strong> {slide.speaker_notes}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* CASO 4: ROTEIRO DE AULA */}
              {activeMaterial.type === 'lesson_plan' && (
                <div className="space-y-5 text-sm leading-relaxed">
                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 text-xs">
                    <span className="font-bold text-slate-900">Objetivo:</span> {activeMaterial.objectives}
                  </div>

                  <div className="space-y-3">
                    <h3 className="font-extrabold text-slate-900 text-sm border-b border-slate-200 pb-1">
                      Cronograma e Dinâmica da Aula
                    </h3>
                    {activeMaterial.timeline && activeMaterial.timeline.map((step, idx) => (
                      <div key={idx} className="p-3.5 bg-slate-50/60 rounded-xl border border-slate-200 space-y-2">
                        <div className="flex justify-between items-center">
                          <span className="font-bold text-xs text-indigo-700">{step.step}</span>
                          <span className="font-mono text-xs font-bold px-2 py-0.5 bg-slate-200 rounded">{step.time}</span>
                        </div>
                        <div className="text-xs text-slate-800">
                          <strong>Ação do Professor:</strong> {step.teacher_actions}
                        </div>
                        <div className="text-xs text-slate-600">
                          <strong>Atividade do Aluno:</strong> {step.student_actions}
                        </div>
                      </div>
                    ))}
                  </div>

                  {activeMaterial.assessment && (
                    <div className="p-3.5 bg-emerald-50 rounded-xl border border-emerald-200 text-xs text-emerald-950">
                      <strong>Avaliação Formativa:</strong> {activeMaterial.assessment}
                    </div>
                  )}
                </div>
              )}

              {/* Rodapé da Página A4 */}
              <div className="mt-12 pt-4 border-t border-slate-300 flex justify-between items-center text-[10px] text-slate-500">
                <span>EduPlan AI • Plataforma Pedagógica Alinhada à BNCC</span>
                <span>Página 1 de 1 • Formato A4 Oficial</span>
              </div>
            </div>
          </div>
        )}

        {/* ------------------------------------------------------------ */}
        {/* TELA 9: CENTRAL DE AJUDA & SUPORTE PEDAGÓGICO (NATE 2ª DIREC) */}
        {/* ------------------------------------------------------------ */}
        {currentView === 'help' && (
          <div key="help-view" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-8 w-full space-y-8 animate-fade-in">
            
            {/* HERO BANNER STITCH - GRADIENT LUMINOUS BOX */}
            <div className="relative rounded-[28px] overflow-hidden bg-gradient-to-br from-[#1e085a] via-[#3b1291] to-[#0284c7] p-6 sm:p-10 text-white shadow-2xl border border-white/20">
              {/* Luminous Blur Orbs */}
              <div className="absolute -top-20 -left-20 w-80 h-80 bg-purple-500/25 rounded-full blur-3xl pointer-events-none"></div>
              <div className="absolute -bottom-20 -right-20 w-80 h-80 bg-sky-400/25 rounded-full blur-3xl pointer-events-none"></div>

              <div className="relative z-10 space-y-6">
                {/* Breadcrumbs & Badge */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs text-sky-200">
                    <button 
                      onClick={() => setCurrentView('explorer')}
                      className="hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[16px]">home</span>
                      Início
                    </button>
                    <span>/</span>
                    <span className="font-semibold text-white">Ajuda &amp; Suporte</span>
                  </div>

                  <div className="inline-flex items-center gap-2 px-3 py-1 bg-white/15 backdrop-blur-md rounded-full text-xs font-bold text-sky-200 border border-white/20 shadow-xs">
                    <span className="material-symbols-outlined text-[15px] text-sky-300">verified</span>
                    <span>NATE da 2ª DIREC • SEEC/RN</span>
                  </div>
                </div>

                {/* Título e Subtítulo */}
                <div className="max-w-3xl space-y-2">
                  <h1 className="font-['Plus_Jakarta_Sans',sans-serif] font-extrabold text-2xl sm:text-3xl lg:text-4xl text-white tracking-tight leading-tight">
                    Central de Ajuda, Tutoriais &amp; Suporte Pedagógico
                  </h1>
                  <p className="text-sm sm:text-base text-sky-100/90 leading-relaxed">
                    Tudo o que você precisa para dominar o planejamento curricular com o <strong>EduPlan AI</strong>, alinhar suas aulas às 1.739 habilidades da BNCC e Computação do RN, enriquecer planos com anexo (RAG), aplicar refinamentos didáticos e contar com o apoio oficial do NATE da 2ª DIREC.
                  </p>
                </div>

                {/* Barra de Pesquisa Rápida da Central de Ajuda */}
                <div className="max-w-2xl relative">
                  <div className="relative flex items-center">
                    <span className="material-symbols-outlined absolute left-4 text-slate-400 text-[20px] pointer-events-none">
                      search
                    </span>
                    <input 
                      type="text" 
                      value={helpSearchQuery}
                      onChange={(e) => setHelpSearchQuery(e.target.value)}
                      placeholder="Pesquise por recursos ou dúvidas (ex: RAG, Mapa de Foco, Gemma 3, AEE, Impressão A4, Backup JSON)..."
                      className="w-full pl-11 pr-10 py-3.5 bg-white dark:bg-slate-900 text-slate-900 dark:text-white rounded-2xl text-xs sm:text-sm placeholder-slate-400 shadow-lg border border-white/30 focus:outline-none focus:ring-2 focus:ring-sky-400 transition"
                    />
                    {helpSearchQuery && (
                      <button 
                        onClick={() => setHelpSearchQuery('')}
                        className="absolute right-3 p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[18px]">close</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Atalhos de Ação Rápida */}
                <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                  <span className="text-sky-200 font-semibold mr-1">Atalhos:</span>
                  <button 
                    onClick={() => setCurrentView('novo_plano')}
                    className="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white backdrop-blur-md border border-white/20 font-medium transition cursor-pointer flex items-center gap-1.5"
                  >
                    <span className="material-symbols-outlined text-[15px]">auto_fix_high</span>
                    Criar Plano com IA
                  </button>
                  <button 
                    onClick={() => setCurrentView('explorer')}
                    className="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white backdrop-blur-md border border-white/20 font-medium transition cursor-pointer flex items-center gap-1.5"
                  >
                    <span className="material-symbols-outlined text-[15px]">travel_explore</span>
                    Explorar BNCC (1.739)
                  </button>
                  <button 
                    onClick={() => setIsBackupModalOpen(true)}
                    className="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white backdrop-blur-md border border-white/20 font-medium transition cursor-pointer flex items-center gap-1.5"
                  >
                    <span className="material-symbols-outlined text-[15px]">backup_table</span>
                    Backup &amp; Exportar
                  </button>
                </div>
              </div>
            </div>

            {/* GRID DE CARDS TUTORIAIS & GUIAS (STITCH CARDS) */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              
              {/* GUIA 1: CADERNO PEDAGÓGICO & SEGUNDO CÉREBRO DOCENTE */}
              <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-indigo-200/80 dark:border-indigo-800/80 shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col justify-between space-y-4 group">
                <div className="space-y-3">
                  <div className="w-12 h-12 rounded-2xl bg-indigo-100 dark:bg-indigo-950/80 text-indigo-600 dark:text-indigo-400 flex items-center justify-center font-bold">
                    <span className="material-symbols-outlined text-[26px]">psychology</span>
                  </div>
                  <div className="space-y-1">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                      Segundo Cérebro Pedagógico
                    </span>
                    <h3 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-base text-slate-900 dark:text-white">
                      1. Caderno Pedagógico &amp; Memória de Turmas
                    </h3>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    Gerencie a memória longitudinal das suas turmas com perfis personalizados, diretrizes de acessibilidade e Inclusão (DUA/AEE), mapa de cobertura curricular e histórico contínuo de aulas.
                  </p>
                  <ul className="text-xs text-slate-700 dark:text-slate-300 space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <li className="flex items-start gap-1.5">
                      <span className="text-emerald-500 font-bold">✓</span>
                      <span>Cadastro e personalização de turmas com série, turno e perfil pedagógico</span>
                    </li>
                    <li className="flex items-start gap-1.5">
                      <span className="text-emerald-500 font-bold">✓</span>
                      <span>Adaptações DUA &amp; AEE salvas para orientar a IA na criação de planos sob medida</span>
                    </li>
                    <li className="flex items-start gap-1.5">
                      <span className="text-emerald-500 font-bold">✓</span>
                      <span>Sincronização 100% oficial com o Seletor de Turmas no Gerador e Meus Planos</span>
                    </li>
                  </ul>
                </div>

                <button 
                  onClick={() => setCurrentView('second_brain')}
                  className="w-full py-2.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:hover:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 font-bold text-xs transition flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <span>Abrir Caderno Pedagógico</span>
                  <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
                </button>
              </div>

              {/* GUIA 2: REDE NEURAL SINÁPTICA DA TURMA */}
              <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col justify-between space-y-4 group">
                <div className="space-y-3">
                  <div className="w-12 h-12 rounded-2xl bg-purple-100 dark:bg-purple-950/80 text-purple-600 dark:text-purple-400 flex items-center justify-center font-bold">
                    <span className="material-symbols-outlined text-[26px]">hub</span>
                  </div>
                  <div className="space-y-1">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-purple-600 dark:text-purple-400">
                      Constelação de Conhecimento
                    </span>
                    <h3 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-base text-slate-900 dark:text-white">
                      2. Rede Neural Sináptica &amp; Notas de Campo
                    </h3>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    Visualize a evolução pedagógica da turma em um grafo espacial fluido com feixes luminosos, impulsos elétricos, arrasto livre e botão minimalista <strong>+</strong> para adicionar notas de campo, insights e conceitos.
                  </p>
                  <ul className="text-xs text-slate-700 dark:text-slate-300 space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <li className="flex items-start gap-1.5">
                      <span className="text-emerald-500 font-bold">✓</span>
                      <span>Botão <strong>+</strong> minimalista para adicionar Notas de Campo, Subnotas/Insights e Tags</span>
                    </li>
                    <li className="flex items-start gap-1.5">
                      <span className="text-emerald-500 font-bold">✓</span>
                      <span>Navegação completa: Mover a tela (Pan), Parallax, Zoom e física de nós arrastáveis</span>
                    </li>
                    <li className="flex items-start gap-1.5">
                      <span className="text-emerald-500 font-bold">✓</span>
                      <span>Botão "Planejar Aula com este Foco" para transferir o contexto direto para a IA</span>
                    </li>
                  </ul>
                </div>

                <button 
                  onClick={() => setCurrentView('second_brain')}
                  className="w-full py-2.5 rounded-xl bg-slate-100 hover:bg-purple-50 dark:bg-slate-800 dark:hover:bg-purple-950/60 text-slate-700 hover:text-purple-600 dark:text-slate-300 dark:hover:text-purple-300 font-bold text-xs transition flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <span>Explorar Rede Neural</span>
                  <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
                </button>
              </div>

              {/* GUIA 3: DIÁRIO DE BORDO & COBERTURA CURRICULAR */}
              <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col justify-between space-y-4 group">
                <div className="space-y-3">
                  <div className="w-12 h-12 rounded-2xl bg-emerald-100 dark:bg-emerald-950/80 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold">
                    <span className="material-symbols-outlined text-[26px]">edit_note</span>
                  </div>
                  <div className="space-y-1">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                      Prática Reflexiva
                    </span>
                    <h3 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-base text-slate-900 dark:text-white">
                      3. Diário de Bordo Pós-Aula &amp; Cobertura BNCC
                    </h3>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    Registre reflexões imediatas após cada aula ministrada: autoavaliação (estrelas), o que funcionou muito bem, o que ajustar e atualização automática do percentual de cobertura curricular da turma.
                  </p>
                  <ul className="text-xs text-slate-700 dark:text-slate-300 space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <li className="flex items-start gap-1.5">
                      <span className="text-emerald-500 font-bold">✓</span>
                      <span>Registro de evidências de aprendizagem e pontos de atenção da aula</span>
                    </li>
                    <li className="flex items-start gap-1.5">
                      <span className="text-emerald-500 font-bold">✓</span>
                      <span>Cálculo em tempo real do avanço das habilidades curriculares da BNCC</span>
                    </li>
                    <li className="flex items-start gap-1.5">
                      <span className="text-emerald-500 font-bold">✓</span>
                      <span>Acervo histórico filtrável por turma para reuniões de planejamento e conselho</span>
                    </li>
                  </ul>
                </div>

                <button 
                  onClick={() => setCurrentView('second_brain')}
                  className="w-full py-2.5 rounded-xl bg-slate-100 hover:bg-emerald-50 dark:bg-slate-800 dark:hover:bg-emerald-950/60 text-slate-700 hover:text-emerald-600 dark:text-slate-300 dark:hover:text-emerald-300 font-bold text-xs transition flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <span>Ver Diário de Bordo</span>
                  <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
                </button>
              </div>

              {/* GUIA 4: CRIADOR DE MATERIAIS DIDÁTICOS A4 */}
              <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col justify-between space-y-4 group">
                <div className="space-y-3">
                  <div className="w-12 h-12 rounded-2xl bg-amber-100 dark:bg-amber-950/80 text-amber-600 dark:text-amber-400 flex items-center justify-center font-bold">
                    <span className="material-symbols-outlined text-[26px]">menu_book</span>
                  </div>
                  <div className="space-y-1">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                      Materiais Prontos em A4
                    </span>
                    <h3 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-base text-slate-900 dark:text-white">
                      4. Criador de Materiais Didáticos A4
                    </h3>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    Gere recursos pedagógicos complementares em formato A4 oficial com um clique: listas de exercícios com gabarito comentado, resumos esquematizados, roteiros de aula e estrutura de slides com notas para o orador.
                  </p>
                  <ul className="text-xs text-slate-700 dark:text-slate-300 space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <li className="flex items-start gap-1.5">
                      <span className="text-emerald-500 font-bold">✓</span>
                      <span>4 tipos: Lista de Exercícios, Resumo Conceitual, Slides e Roteiro de Aula</span>
                    </li>
                    <li className="flex items-start gap-1.5">
                      <span className="text-emerald-500 font-bold">✓</span>
                      <span>Tom pedagógico configurável (Lúdico, Acadêmico, Prático Maker ou Desafiador)</span>
                    </li>
                    <li className="flex items-start gap-1.5">
                      <span className="text-emerald-500 font-bold">✓</span>
                      <span>Folha A4 oficial pronta para impressão física ou download em PDF</span>
                    </li>
                  </ul>
                </div>

                <button 
                  onClick={() => setCurrentView('materials')}
                  className="w-full py-2.5 rounded-xl bg-slate-100 hover:bg-amber-50 dark:bg-slate-800 dark:hover:bg-amber-950/60 text-slate-700 hover:text-amber-600 dark:text-slate-300 dark:hover:text-amber-300 font-bold text-xs transition flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <span>Criar Material Didático</span>
                  <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
                </button>
              </div>

              {/* GUIA 5: EXPLORADOR CURRICULAR BNCC, COMPUTAÇÃO & MAPA DE FOCO */}
              <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col justify-between space-y-4 group">
                <div className="space-y-3">
                  <div className="w-12 h-12 rounded-2xl bg-indigo-100 dark:bg-indigo-950/80 text-indigo-600 dark:text-indigo-400 flex items-center justify-center font-bold">
                    <span className="material-symbols-outlined text-[26px]">travel_explore</span>
                  </div>
                  <div className="space-y-1">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                      Currículo Oficial
                    </span>
                    <h3 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-base text-slate-900 dark:text-white">
                      5. Explorador BNCC, Computação &amp; Mapa de Foco
                    </h3>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    Navegue e pesquise entre 1.739 habilidades da Educação Infantil, Ensino Fundamental e Ensino Médio, incluindo a matriz completa de Computação (CNE 2022 / SEEC-RN) e as 396 habilidades do Mapa de Foco do Instituto Reúna.
                  </p>
                  <ul className="text-xs text-slate-700 dark:text-slate-300 space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <li className="flex items-start gap-1.5">
                      <span className="text-emerald-500 font-bold">✓</span>
                      <span>1.739 habilidades com busca semântica insensível a acentos</span>
                    </li>
                    <li className="flex items-start gap-1.5">
                      <span className="text-emerald-500 font-bold">✓</span>
                      <span>396 Habilidades essenciais com selo visual prioritário 🎯</span>
                    </li>
                    <li className="flex items-start gap-1.5">
                      <span className="text-emerald-500 font-bold">✓</span>
                      <span>Eixos de Computação: Pensamento Computacional, Mundo Digital e Cultura Digital</span>
                    </li>
                  </ul>
                </div>

                <button 
                  onClick={() => setCurrentView('explorer')}
                  className="w-full py-2.5 rounded-xl bg-slate-100 hover:bg-indigo-50 dark:bg-slate-800 dark:hover:bg-indigo-950/60 text-slate-700 hover:text-indigo-600 dark:text-slate-300 dark:hover:text-indigo-300 font-bold text-xs transition flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <span>Ir para o Explorador</span>
                  <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
                </button>
              </div>

              {/* GUIA 6: GERADOR DE PLANOS MULTI-PROVEDOR & CHROME GEMINI NANO */}
              <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col justify-between space-y-4 group">
                <div className="space-y-3">
                  <div className="w-12 h-12 rounded-2xl bg-sky-100 dark:bg-sky-950/80 text-sky-600 dark:text-sky-400 flex items-center justify-center font-bold">
                    <span className="material-symbols-outlined text-[26px]">psychology</span>
                  </div>
                  <div className="space-y-1">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-sky-600 dark:text-sky-400">
                      IA Multi-Provedor &amp; Gemini Nano
                    </span>
                    <h3 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-base text-slate-900 dark:text-white">
                      6. Planos de Aula com IA &amp; Seletor de Turma
                    </h3>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    Gere planos em 2 etapas: primeiro aprove e refine os objetivos de aprendizagem com IA; depois selecione a turma do Caderno Pedagógico para injetar automaticamente DUA, série e metodologia.
                  </p>
                  <ul className="text-xs text-slate-700 dark:text-slate-300 space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <li className="flex items-start gap-1.5">
                      <span className="text-emerald-500 font-bold">✓</span>
                      <span>Google Chrome Built-in AI (Gemini Nano on-device sem custo e privado)</span>
                    </li>
                    <li className="flex items-start gap-1.5">
                      <span className="text-emerald-500 font-bold">✓</span>
                      <span>Gemma 3 local via Ollama, Google Gemini Cloud e Hugging Face</span>
                    </li>
                    <li className="flex items-start gap-1.5">
                      <span className="text-emerald-500 font-bold">✓</span>
                      <span>Seletor Unificado de Turma que sincroniza nomes e requisitos DUA</span>
                    </li>
                  </ul>
                </div>

                <button 
                  onClick={() => setCurrentView('novo_plano')}
                  className="w-full py-2.5 rounded-xl bg-slate-100 hover:bg-sky-50 dark:bg-slate-800 dark:hover:bg-sky-950/60 text-slate-700 hover:text-sky-600 dark:text-slate-300 dark:hover:text-sky-300 font-bold text-xs transition flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <span>Criar Plano com IA</span>
                  <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
                </button>
              </div>

              {/* GUIA 7: MATERIAL COMPLEMENTAR ANEXO (RAG STATELESS) */}
              <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col justify-between space-y-4 group">
                <div className="space-y-3">
                  <div className="w-12 h-12 rounded-2xl bg-teal-100 dark:bg-teal-950/80 text-teal-600 dark:text-teal-400 flex items-center justify-center font-bold">
                    <span className="material-symbols-outlined text-[26px]">attach_file</span>
                  </div>
                  <div className="space-y-1">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-teal-600 dark:text-teal-400">
                      Contexto &amp; RAG
                    </span>
                    <h3 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-base text-slate-900 dark:text-white">
                      7. Material Complementar Anexo (RAG)
                    </h3>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    Enriqueça a geração do plano anexando arquivos PDF ou textos de apoio com até 8.000 caracteres para incorporação direta na dinâmica pedagógica.
                  </p>
                  <ul className="text-xs text-slate-700 dark:text-slate-300 space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <li className="flex items-start gap-1.5">
                      <span className="text-emerald-500 font-bold">✓</span>
                      <span>Leitura e extração de PDF e TXT até 8.000 caracteres</span>
                    </li>
                    <li className="flex items-start gap-1.5">
                      <span className="text-emerald-500 font-bold">✓</span>
                      <span>Arquitetura Stateless sem persistência de arquivos em servidor</span>
                    </li>
                    <li className="flex items-start gap-1.5">
                      <span className="text-emerald-500 font-bold">✓</span>
                      <span>Injeção contextual automática nas atividades e materiais da aula</span>
                    </li>
                  </ul>
                </div>

                <button 
                  onClick={() => setCurrentView('novo_plano')}
                  className="w-full py-2.5 rounded-xl bg-slate-100 hover:bg-teal-50 dark:bg-slate-800 dark:hover:bg-teal-950/60 text-slate-700 hover:text-teal-600 dark:text-slate-300 dark:hover:text-teal-300 font-bold text-xs transition flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <span>Criar com Material Anexo</span>
                  <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
                </button>
              </div>

              {/* GUIA 8: REFINAMENTO DIDÁTICO INTELIGENTE */}
              <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col justify-between space-y-4 group">
                <div className="space-y-3">
                  <div className="w-12 h-12 rounded-2xl bg-purple-100 dark:bg-purple-950/80 text-purple-600 dark:text-purple-400 flex items-center justify-center font-bold">
                    <span className="material-symbols-outlined text-[26px]">auto_fix_high</span>
                  </div>
                  <div className="space-y-1">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-purple-600 dark:text-purple-400">
                      Adaptação Pedagógica
                    </span>
                    <h3 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-base text-slate-900 dark:text-white">
                      8. Refinamento Didático Inteligente
                    </h3>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    Adapte e aperfeiçoe seu plano gerado com botões inteligentes: foco prático, inclusão/AEE (Desenho Universal), ajuste de tempo e avaliação formativa.
                  </p>
                  <ul className="text-xs text-slate-700 dark:text-slate-300 space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <li className="flex items-start gap-1.5">
                      <span className="text-emerald-500 font-bold">✓</span>
                      <span>Adaptação para Inclusão e AEE (Desenho Universal / DUA)</span>
                    </li>
                    <li className="flex items-start gap-1.5">
                      <span className="text-emerald-500 font-bold">✓</span>
                      <span>Transformação em atividade Mão na Massa / Mais Prática</span>
                    </li>
                    <li className="flex items-start gap-1.5">
                      <span className="text-emerald-500 font-bold">✓</span>
                      <span>Ajuste de tempo de aula e instrumentos de avaliação formativa</span>
                    </li>
                  </ul>
                </div>

                <button 
                  onClick={() => setCurrentView('novo_plano')}
                  className="w-full py-2.5 rounded-xl bg-slate-100 hover:bg-purple-50 dark:bg-slate-800 dark:hover:bg-purple-950/60 text-slate-700 hover:text-purple-600 dark:text-slate-300 dark:hover:text-purple-300 font-bold text-xs transition flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <span>Configurar no Gerador</span>
                  <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
                </button>
              </div>

              {/* GUIA 9: MEUS PLANOS, IMPRESSÃO A4 & BACKUP */}
              <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col justify-between space-y-4 group">
                <div className="space-y-3">
                  <div className="w-12 h-12 rounded-2xl bg-emerald-100 dark:bg-emerald-950/80 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold">
                    <span className="material-symbols-outlined text-[26px]">print</span>
                  </div>
                  <div className="space-y-1">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                      Gestão &amp; Portabilidade
                    </span>
                    <h3 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-base text-slate-900 dark:text-white">
                      9. Meus Planos, Impressão A4 &amp; Backup
                    </h3>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    Armazene seus planos no navegador, filtre por disciplina e turma sincronizada, exporte em folha A4 oficial e proteja seus dados com backup JSON.
                  </p>
                  <ul className="text-xs text-slate-700 dark:text-slate-300 space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <li className="flex items-start gap-1.5">
                      <span className="text-emerald-500 font-bold">✓</span>
                      <span>Impressão A4 oficial diagramada e download direto em PDF</span>
                    </li>
                    <li className="flex items-start gap-1.5">
                      <span className="text-emerald-500 font-bold">✓</span>
                      <span>Badges oficiais de turma e filtro rápido por classe cadastrada</span>
                    </li>
                    <li className="flex items-start gap-1.5">
                      <span className="text-emerald-500 font-bold">✓</span>
                      <span>Exportação e Importação JSON com modo de Mesclagem (Merge)</span>
                    </li>
                  </ul>
                </div>

                <button 
                  onClick={() => setCurrentView('saved_plans')}
                  className="w-full py-2.5 rounded-xl bg-slate-100 hover:bg-emerald-50 dark:bg-slate-800 dark:hover:bg-emerald-950/60 text-slate-700 hover:text-emerald-600 dark:text-slate-300 dark:hover:text-emerald-300 font-bold text-xs transition flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <span>Ver Meus Planos</span>
                  <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
                </button>
              </div>

              {/* GUIA 10: NATE DA 2ª DIREC */}
              <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col justify-between space-y-4 group">
                <div className="space-y-3">
                  <div className="w-12 h-12 rounded-2xl bg-rose-100 dark:bg-rose-950/80 text-rose-600 dark:text-rose-400 flex items-center justify-center font-bold">
                    <span className="material-symbols-outlined text-[26px]">support_agent</span>
                  </div>
                  <div className="space-y-1">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-rose-600 dark:text-rose-400">
                      Suporte Pedagógico
                    </span>
                    <h3 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-base text-slate-900 dark:text-white">
                      10. NATE da 2ª DIREC (SEEC/RN)
                    </h3>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    Apoio institucional da SEEC/RN para formação docente, esclarecimento de dúvidas sobre a BNCC Computação e atendimento especializado aos professores.
                  </p>
                  <ul className="text-xs text-slate-700 dark:text-slate-300 space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <li className="flex items-start gap-1.5">
                      <span className="text-emerald-500 font-bold">✓</span>
                      <span>Suporte pedagógico da 2ª Diretoria Regional de Educação (RN)</span>
                    </li>
                    <li className="flex items-start gap-1.5">
                      <span className="text-emerald-500 font-bold">✓</span>
                      <span>Orientação sobre os eixos e competências de Computação</span>
                    </li>
                    <li className="flex items-start gap-1.5">
                      <span className="text-emerald-500 font-bold">✓</span>
                      <span>Formulário direto de contato e e-mail: <strong>nate2direc@educar.rn.gov.br</strong></span>
                    </li>
                  </ul>
                </div>

                <button 
                  onClick={() => {
                    const el = document.getElementById('nate-contact-section');
                    if (el) el.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="w-full py-2.5 rounded-xl bg-slate-100 hover:bg-rose-50 dark:bg-slate-800 dark:hover:bg-rose-950/60 text-slate-700 hover:text-rose-600 dark:text-slate-300 dark:hover:text-rose-300 font-bold text-xs transition flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <span>Contatar Equipe NATE</span>
                  <span className="material-symbols-outlined text-[16px]">arrow_downward</span>
                </button>
              </div>

            </div>

            {/* ============================================================================ */}
            {/* SEÇÃO FAQ ULTRA-MODERNA: CENTRAL DE AJUDA & DÚVIDAS PEDAGÓGICAS (STITCH UI/UX) */}
            {/* ============================================================================ */}
            {(() => {
              const faqList = [
                {
                  id: 1,
                  category: 'cerebro',
                  categoryLabel: 'Segundo Cérebro',
                  icon: 'psychology',
                  color: 'indigo',
                  q: "O que é o Caderno Pedagógico (Segundo Cérebro) e como ele ajuda no meu dia a dia?",
                  a: "O Caderno Pedagógico & Memória de Turmas funciona como a inteligência longitudinal do docente. Ele armazena os perfis de cada turma, necessidades de inclusão (DUA/AEE), o histórico de aulas e o mapa de cobertura da BNCC, garantindo que nenhum detalhe pedagógico se perca ao longo do ano letivo.",
                  tip: "🧠 Dica Pedagógica: Cadastre as particularidades de cada sala (ex: alunos autistas, perfil agitado, preferência maker) para que os planos gerados já venham perfeitamente contextualizados."
                },
                {
                  id: 2,
                  category: 'cerebro',
                  categoryLabel: 'Rede Neural & Notas',
                  icon: 'hub',
                  color: 'purple',
                  q: "Como funciona a Rede Neural da Turma e as Notas com o botão '+'?",
                  a: "A Rede Neural é uma visualização espacial dinâmica que conecta o núcleo da turma às habilidades da BNCC, metodologias ativas e adaptações DUA. Você pode clicar no botão minimalista '+' no canto superior direito para criar Notas de Campo (observações), Subnotas/Insights IA e Conceitos (#Tags), que passam a orbitar como nós bioluminescentes no grafo com conexões elétricas ativas.",
                  tip: "➕ Microinteração: O botão '+' possui formato minimalista circular e permite criar nós satélites livremente arrastáveis pelo canvas."
                },
                {
                  id: 3,
                  category: 'cerebro',
                  categoryLabel: 'Diário de Bordo',
                  icon: 'edit_note',
                  color: 'emerald',
                  q: "O que é o Diário de Bordo e como ele atualiza a Cobertura Curricular?",
                  a: "O Diário de Bordo é a ferramenta de registro pós-aula. Ao concluir uma aula, você registra uma autoavaliação (estrelas de 1 a 5), o que funcionou muito bem e o que precisa de ajustes na próxima aula. As habilidades trabalhadas naquele dia são computadas automaticamente no percentual do Mapa de Cobertura Curricular da turma.",
                  tip: "📊 Prática Docente: O histórico do diário de bordo serve como evidência formativa para reuniões pedagógicas e conselhos de classe."
                },
                {
                  id: 4,
                  category: 'plans',
                  categoryLabel: 'Sincronização',
                  icon: 'sync',
                  color: 'blue',
                  q: "Como o Seletor Unificado de Turmas sincroniza meus planos e o Caderno Pedagógico?",
                  a: "No Passo 1 do Gerador de Planos, você pode selecionar diretamente a turma cadastrada no Caderno Pedagógico. O sistema sincroniza o nome oficial da turma, série, disciplina e perfil DUA. Em 'Meus Planos de Aula', cada plano exibe a etiqueta oficial da turma e pode ser filtrado com um clique.",
                  tip: "🎯 Vantagem: Garante que os nomes das turmas sejam exatamente os mesmos em todos os relatórios e impressões oficiais."
                },
                {
                  id: 5,
                  category: 'materiais',
                  categoryLabel: 'Materiais A4',
                  icon: 'menu_book',
                  color: 'amber',
                  q: "Como funciona o Criador de Materiais Didáticos em Folha A4?",
                  a: "O módulo de Materiais Didáticos gera 4 tipos de recursos estruturados: Listas de Exercícios com Gabarito Comentado, Resumos Conceituais Esquematizados, Slides de Apresentação com Notas do Orador e Roteiros de Aula Cronometrados. Todos os materiais são formatados diretamente para impressão em folha A4 oficial.",
                  tip: "📄 Folha A4: Perfeito para entregar atividades impressas aos alunos ou anexar aos planos entregues à coordenação."
                },
                {
                  id: 6,
                  category: 'bncc',
                  categoryLabel: 'BNCC Reúna',
                  icon: 'crisis_alert',
                  color: 'amber',
                  q: "O que é o selo de '🎯 Mapa de Foco' nas habilidades?",
                  a: "O Mapa de Foco é uma priorização curricular qualificada desenvolvida pelo Instituto Reúna que identifica as 396 habilidades essenciais da BNCC. Ele serve para orientar o planejamento docente e acelerar a recomposição de aprendizagens e defasagens escolares no Ensino Fundamental e Médio.",
                  tip: "💡 Dica Pedagógica: Habilidades com o selo 🎯 possuem prioridade alta para o desenvolvimento de competências estruturantes nos estudantes."
                },
                {
                  id: 7,
                  category: 'ai',
                  categoryLabel: 'RAG Stateless',
                  icon: 'upload_file',
                  color: 'sky',
                  q: "Como funciona o upload de Material Complementar (RAG)?",
                  a: "O recurso de Material Complementar Anexo (RAG Stateless) permite anexar arquivos PDF ou textos de apoio com até 8.000 caracteres (como apostilas, artigos, poemas ou roteiros). O motor de IA extrai o texto de forma stateless (sem gravar seus arquivos em servidores externos) e incorpora o conteúdo de forma contextual nas atividades e materiais do plano de aula gerado.",
                  tip: "🔒 Privacidade Total: Os arquivos são processados localmente na memória volátil da requisição e nunca são armazenados em nuvem."
                },
                {
                  id: 8,
                  category: 'ai',
                  categoryLabel: 'Motores de IA',
                  icon: 'psychology',
                  color: 'purple',
                  q: "Quais provedores de Inteligência Artificial posso utilizar?",
                  a: "A plataforma oferece suporte multi-provedor universal de ponta: você pode usar a IA Integrada do Google Chrome (Gemini Nano) que executa 100% localmente no navegador com custo zero e total privacidade; o modelo Gemma 3 via Ollama local; conectar sua chave do Google Gemini Flash ou Hugging Face; ou utilizar o Motor Pedagógico BNCC estruturado nativo sem requerer nenhuma chave externa.",
                  tip: "✨ Recomendação: Utilize o Chrome AI ou Gemini Flash para respostas instantâneas e criatividade ampliada."
                },
                {
                  id: 9,
                  category: 'plans',
                  categoryLabel: 'DUA & Metodologias',
                  icon: 'auto_fix_high',
                  color: 'indigo',
                  q: "O que é e como funciona o Refinamento Didático Inteligente?",
                  a: "Após a geração do plano de aula, você pode aplicar refinamentos com um clique para adaptar a proposta didática: tornando as atividades Mais Práticas (Mão na Massa / Maker), ajustando a abordagem para Inclusão e AEE (Desenho Universal para Aprendizagem - DUA), readequando a carga horária ou aprofundando os critérios de Avaliação Formativa.",
                  tip: "🎯 Prática Docente: Combine o refinamento Maker + Inclusão DUA para atender simultaneamente estudantes com necessidades específicas."
                },
                {
                  id: 10,
                  category: 'bncc',
                  categoryLabel: 'Normas CNE / SEEC',
                  icon: 'terminal',
                  color: 'emerald',
                  q: "As habilidades de Computação são obrigatórias na BNCC?",
                  a: "Sim. O Conselho Nacional de Educação (CNE) aprovou as Normas sobre Computação na Educação Básica (Resolução CNE/CP nº 1/2022). No Rio Grande do Norte, a SEEC/RN disponibilizou diretrizes curriculares integradas aos eixos de Pensamento Computacional, Mundo Digital e Cultura Digital, todas disponíveis para consulta e planejamento neste ambiente.",
                  tip: "📖 Eixos Oficiais: Pensamento Computacional (Algoritmos/Automação), Mundo Digital (Redes/Hardware) e Cultura Digital (Ética/Impacto)."
                },
                {
                  id: 11,
                  category: 'plans',
                  categoryLabel: 'Backup & Nuvem',
                  icon: 'cloud_sync',
                  color: 'blue',
                  q: "Onde ficam salvos os Meus Planos e como funciona o Backup?",
                  a: "Todos os seus planos de aula ficam salvos localmente e com total privacidade no armazenamento do seu próprio navegador (LocalStorage e IndexedDB). Você pode gerar um arquivo de backup em formato JSON a qualquer momento através da Central de Backup para salvar na nuvem ou restaurar em outro computador com a opção de mesclagem (Merge).",
                  tip: "💾 Dica de Segurança: Exporte periodicamente seu arquivo .json de backup para manter seus planos seguros."
                },
                {
                  id: 12,
                  category: 'plans',
                  categoryLabel: 'Folha Oficial A4',
                  icon: 'print',
                  color: 'rose',
                  q: "Como imprimir ou salvar o plano em formato PDF (Folha A4 Oficial)?",
                  a: "Na visualização de qualquer plano salvo em 'Meus Planos', clique no botão 'Imprimir / Salvar PDF (A4)'. O sistema abre uma folha diagramada institucionalmente com regras de @media print limpas, sem botões de tela, pronta para impressão física ou download direto em PDF pelo navegador.",
                  tip: "📄 Padrão SEEC/RN: O documento inclui cabeçalho oficial, código da turma, habilidades da BNCC e rúbricas avaliativas."
                },
                {
                  id: 13,
                  category: 'cerebro',
                  categoryLabel: 'Inclusão DUA',
                  icon: 'accessibility_new',
                  color: 'teal',
                  q: "O que é o Desenho Universal para a Aprendizagem (DUA) e como ele é aplicado?",
                  a: "O DUA é uma abordagem pedagógica estruturada em três pilares: Múltiplos Meios de Engajamento (o porquê aprender), Representação (o que aprender) e Ação/Expressão (o como aprender). Ao cadastrar notas e necessidades AEE na turma, a IA projeta atividades acessíveis a todos os estudantes desde o princípio.",
                  tip: "🌈 Educação Inclusiva: O DUA beneficia não apenas estudantes com deficiência ou neurodivergências, mas toda a diversidade da sala de aula."
                },
                {
                  id: 14,
                  category: 'nate',
                  categoryLabel: '2ª DIREC SEEC/RN',
                  icon: 'support_agent',
                  color: 'teal',
                  q: "Como entrar em contato ou solicitar suporte ao NATE da 2ª DIREC?",
                  a: "Você pode preencher o formulário institucional no final desta página ou enviar um e-mail direto para nate2direc@educar.rn.gov.br para agendamento de oficinas escolares, capacitações e esclarecimento de dúvidas sobre a integração curricular de Computação.",
                  tip: "✉️ E-mail Oficial: nate2direc@educar.rn.gov.br • Atendimento à rede estadual em Parnamirim/RN e região."
                }
              ];

              const filteredFaq = faqList.filter(item => {
                // Filtro por Categoria
                if (helpActiveTab !== 'all' && item.category !== helpActiveTab) return false;
                
                // Filtro por Busca
                if (helpSearchQuery) {
                  const qLower = helpSearchQuery.toLowerCase();
                  return (
                    item.q.toLowerCase().includes(qLower) || 
                    item.a.toLowerCase().includes(qLower) ||
                    item.categoryLabel.toLowerCase().includes(qLower)
                  );
                }
                return true;
              });

              return (
                <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-6">
                  
                  {/* CABEÇALHO DO FAQ */}
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-5">
                    <div className="space-y-1">
                      <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200/70 dark:border-indigo-800/60">
                        <span className="material-symbols-outlined text-[16px] text-indigo-600 dark:text-indigo-400">quiz</span>
                        <span>CENTRAL DE AJUDA &amp; SUPORTE</span>
                      </div>
                      <h2 className="font-['Plus_Jakarta_Sans',sans-serif] font-extrabold text-xl sm:text-2xl text-slate-900 dark:text-white">
                        Perguntas Frequentes (FAQ)
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Esclarecimentos pedagógicos, metodologias ativas, segundo cérebro e funcionamento técnico da plataforma.
                      </p>
                    </div>

                    {/* BARRA DE PESQUISA RÁPIDA DE DÚVIDAS */}
                    <div className="w-full lg:w-80 relative">
                      <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-[18px]">
                        search
                      </span>
                      <input
                        type="text"
                        value={helpSearchQuery}
                        onChange={(e) => setHelpSearchQuery(e.target.value)}
                        placeholder="Pesquisar dúvida..."
                        className="w-full pl-10 pr-9 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:ring-2 focus:ring-primary focus:outline-none transition shadow-inner"
                      />
                      {helpSearchQuery && (
                        <button
                          onClick={() => setHelpSearchQuery('')}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-white text-xs cursor-pointer"
                          title="Limpar busca"
                        >
                          ✕
                        </button>
                      )}
                    </div>
                  </div>

                  {/* CHIPS DE FILTRO POR CATEGORIA */}
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {[
                      { id: 'all', label: 'Todas as Dúvidas', icon: 'apps', count: faqList.length },
                      { id: 'cerebro', label: 'Segundo Cérebro', icon: 'psychology', count: faqList.filter(f => f.category === 'cerebro').length },
                      { id: 'bncc', label: 'BNCC & Computação', icon: 'school', count: faqList.filter(f => f.category === 'bncc').length },
                      { id: 'ai', label: 'IA & RAG Stateless', icon: 'psychology', count: faqList.filter(f => f.category === 'ai').length },
                      { id: 'materiais', label: 'Materiais A4', icon: 'menu_book', count: faqList.filter(f => f.category === 'materiais').length },
                      { id: 'plans', label: 'Planos & PDF', icon: 'description', count: faqList.filter(f => f.category === 'plans').length },
                      { id: 'nate', label: 'NATE 2ª DIREC', icon: 'assured_workload', count: faqList.filter(f => f.category === 'nate').length }
                    ].map((cat) => (
                      <button
                        key={cat.id}
                        onClick={() => setHelpActiveTab(cat.id)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                          helpActiveTab === cat.id
                            ? 'bg-primary text-white shadow-sm shadow-primary/25'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200/80 dark:hover:bg-slate-700 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        <span className="material-symbols-outlined text-[15px]">{cat.icon}</span>
                        <span>{cat.label}</span>
                        <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                          helpActiveTab === cat.id 
                            ? 'bg-white/20 text-white' 
                            : 'bg-slate-200 dark:bg-slate-700 text-slate-500 dark:text-slate-400'
                        }`}>
                          {cat.count}
                        </span>
                      </button>
                    ))}
                  </div>

                  {/* LISTA DE ACCORDIONS MODERNOS */}
                  <div className="space-y-3 pt-1">
                    {filteredFaq.length === 0 ? (
                      <div className="text-center py-10 px-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-800">
                        <span className="material-symbols-outlined text-[36px] text-slate-400">help_center</span>
                        <h4 className="font-bold text-sm text-slate-700 dark:text-slate-300 mt-2">Nenhuma dúvida encontrada</h4>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Tente utilizar outros termos na busca ou selecione outra categoria.</p>
                        <button
                          onClick={() => { setHelpSearchQuery(''); setHelpActiveTab('all'); }}
                          className="mt-3 px-3.5 py-1.5 rounded-xl bg-primary text-white text-xs font-bold hover:bg-primary/90 transition cursor-pointer"
                        >
                          Limpar Filtros
                        </button>
                      </div>
                    ) : (
                      filteredFaq.map((faq) => {
                        const isOpen = openFaqIndex === faq.id;
                        
                        const colorStyles = {
                          amber: 'bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-300 border-amber-200 dark:border-amber-800/50',
                          sky: 'bg-sky-50 dark:bg-sky-950/40 text-sky-600 dark:text-sky-300 border-sky-200 dark:border-sky-800/50',
                          purple: 'bg-purple-50 dark:bg-purple-950/40 text-purple-600 dark:text-purple-300 border-purple-200 dark:border-purple-800/50',
                          indigo: 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800/50',
                          emerald: 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/50',
                          blue: 'bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-300 border-blue-200 dark:border-blue-800/50',
                          rose: 'bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-300 border-rose-200 dark:border-rose-800/50',
                          teal: 'bg-teal-50 dark:bg-teal-950/40 text-teal-600 dark:text-teal-300 border-teal-200 dark:border-teal-800/50'
                        }[faq.color] || 'bg-slate-100 text-slate-600 border-slate-200';

                        return (
                          <div 
                            key={faq.id}
                            className={`rounded-2xl border transition-all duration-200 overflow-hidden ${
                              isOpen 
                                ? 'bg-white dark:bg-slate-900 border-indigo-300 dark:border-indigo-700/60 shadow-md ring-1 ring-indigo-500/10' 
                                : 'bg-slate-50/70 dark:bg-slate-800/40 border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 hover:bg-slate-100/50 dark:hover:bg-slate-800/60'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => setOpenFaqIndex(isOpen ? null : faq.id)}
                              className="w-full p-4 sm:p-5 text-left flex items-center justify-between gap-4 cursor-pointer group"
                            >
                              <div className="flex items-center gap-3.5 min-w-0">
                                <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${colorStyles} transition group-hover:scale-105 shadow-xs`}>
                                  <span className="material-symbols-outlined text-[20px]">{faq.icon}</span>
                                </div>
                                <div className="min-w-0">
                                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 block mb-0.5">
                                    {faq.categoryLabel}
                                  </span>
                                  <h3 className={`font-['Plus_Jakarta_Sans',sans-serif] font-bold text-xs sm:text-sm transition ${
                                    isOpen ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-900 dark:text-white group-hover:text-primary'
                                  }`}>
                                    {faq.q}
                                  </h3>
                                </div>
                              </div>

                              <div className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 border transition-all duration-200 ${
                                isOpen 
                                  ? 'bg-indigo-600 text-white border-indigo-600 rotate-180 shadow-xs' 
                                  : 'bg-slate-200/80 dark:bg-slate-700 text-slate-500 dark:text-slate-400 border-slate-300 dark:border-slate-600'
                              }`}>
                                <span className="material-symbols-outlined text-[18px]">expand_more</span>
                              </div>
                            </button>

                            {isOpen && (
                              <div className="px-5 pb-5 pt-1 space-y-3.5 border-t border-slate-100 dark:border-slate-800/80 animate-fade-in text-xs leading-relaxed">
                                <p className="text-slate-600 dark:text-slate-300 leading-relaxed font-medium">
                                  {faq.a}
                                </p>
                                
                                {faq.tip && (
                                  <div className="p-3.5 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/40 border border-indigo-100 dark:border-indigo-900/40 text-indigo-900 dark:text-indigo-200 text-[11.5px] leading-relaxed flex items-start gap-2">
                                    <span>{faq.tip}</span>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>

                </div>
              );
            })()}

            {/* SEÇÃO INSTITUCIONAL NATE DA 2ª DIREC & FORMULÁRIO DE CONTATO */}
            <div id="nate-contact-section" className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              
              {/* CARD INSTITUCIONAL DO NATE */}
              <div className="lg:col-span-5 p-6 sm:p-8 rounded-3xl bg-gradient-to-br from-indigo-900 via-indigo-950 to-slate-950 text-white border border-indigo-800/60 shadow-xl space-y-6 flex flex-col justify-between">
                <div className="space-y-4">
                  <div className="inline-flex items-center gap-2 px-3 py-1 bg-white/10 backdrop-blur-md rounded-full text-xs font-bold text-sky-300 border border-white/15">
                    <span className="material-symbols-outlined text-[16px]">assured_workload</span>
                    <span>Secretaria de Estado da Educação - SEEC/RN</span>
                  </div>

                  <h3 className="font-['Plus_Jakarta_Sans',sans-serif] font-extrabold text-xl sm:text-2xl text-white tracking-tight leading-snug">
                    Núcleo de Apoio à Tecnologia Educacional (NATE)
                  </h3>

                  <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                    O <strong>NATE da 2ª DIREC</strong> atua diretamente na formação continuada de professores, na integração de tecnologias digitais ao currículo e na disseminação das diretrizes de Computação para as escolas da rede estadual do Rio Grande do Norte.
                  </p>

                  <div className="space-y-2.5 pt-2 text-xs text-slate-300">
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-lg bg-white/10 flex items-center justify-center text-sky-300">
                        <span className="material-symbols-outlined text-[16px]">location_on</span>
                      </div>
                      <span>2ª Diretoria Regional de Educação e Cultura • Parnamirim/RN</span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-lg bg-white/10 flex items-center justify-center text-emerald-300">
                        <span className="material-symbols-outlined text-[16px]">mail</span>
                      </div>
                      <span className="font-mono text-emerald-300">nate2direc@educar.rn.gov.br</span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-lg bg-white/10 flex items-center justify-center text-purple-300">
                        <span className="material-symbols-outlined text-[16px]">code</span>
                      </div>
                      <span>Eixos: Pensamento Computacional, Mundo Digital &amp; Cultura Digital</span>
                    </div>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-white/10 backdrop-blur-md border border-white/15 text-xs text-sky-100 flex items-center gap-3">
                  <span className="material-symbols-outlined text-[24px] text-sky-300 shrink-0">info</span>
                  <p>
                    Para solicitação de oficinas escolares ou suporte pedagógico da BNCC Computação, utilize o canal oficial ao lado.
                  </p>
                </div>
              </div>

              {/* FORMULÁRIO DE CONTATO PEDAGÓGICO / DÚVIDAS */}
              <div className="lg:col-span-7 p-6 sm:p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-5">
                <div className="space-y-2 border-b border-slate-100 dark:border-slate-800 pb-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <h3 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-lg text-slate-900 dark:text-white">
                      Canal de Contato &amp; Suporte Pedagógico
                    </h3>
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/60">
                      <span className="material-symbols-outlined text-[13px]">mail</span>
                      <span>nate2direc@educar.rn.gov.br</span>
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Envie sua dúvida, sugestão ou solicitação de suporte à equipe do <strong>NATE da 2ª DIREC</strong>.
                  </p>
                </div>

                {isContactSent ? (
                  <div className="p-6 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-center space-y-4 animate-fade-in">
                    <div className="w-12 h-12 mx-auto rounded-full bg-emerald-100 dark:bg-emerald-900 text-emerald-600 dark:text-emerald-300 flex items-center justify-center">
                      <span className="material-symbols-outlined text-[28px]">mark_email_read</span>
                    </div>
                    <div className="space-y-1">
                      <h4 className="font-bold text-sm text-emerald-950 dark:text-emerald-200">
                        Mensagem Direcionada com Sucesso!
                      </h4>
                      <p className="text-xs text-emerald-800 dark:text-emerald-300 max-w-md mx-auto leading-relaxed">
                        Obrigado, professor(a) <strong>{contactForm.nome}</strong>! Sua solicitação foi formatada para envio à equipe do <strong>NATE 2ª DIREC</strong> (<code className="font-bold">nate2direc@educar.rn.gov.br</code>) e copiada para a área de transferência.
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                      <a
                        href={`mailto:nate2direc@educar.rn.gov.br?subject=${encodeURIComponent(`[EduPlan AI] Suporte Pedagógico - ${contactForm.nome} (${contactForm.escola || 'Rede Estadual RN'})`)}&body=${encodeURIComponent(`Nome: ${contactForm.nome}\nEscola: ${contactForm.escola || 'Não informada'}\nE-mail do Professor: ${contactForm.email}\n\nMensagem/Dúvida Pedagógica:\n${contactForm.mensagem}`)}`}
                        className="px-4 py-2.5 rounded-xl bg-indigo-600 text-white font-bold text-xs hover:bg-indigo-700 transition flex items-center gap-1.5 shadow-md shadow-indigo-600/20"
                      >
                        <span className="material-symbols-outlined text-[16px]">open_in_new</span>
                        <span>Abrir no seu E-mail / Gmail</span>
                      </a>
                      <button
                        type="button"
                        onClick={() => {
                          const fullMsg = `[EduPlan AI - Suporte Pedagógico NATE 2ª DIREC]\nDestinatário: nate2direc@educar.rn.gov.br\n\nNome: ${contactForm.nome}\nEscola: ${contactForm.escola || 'Não informada'}\nE-mail: ${contactForm.email}\n\nMensagem/Dúvida:\n${contactForm.mensagem}`;
                          try {
                            navigator.clipboard.writeText(fullMsg);
                            showNotification('Mensagem copiada novamente! ✨');
                          } catch (err) {}
                        }}
                        className="px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs hover:bg-slate-50 dark:hover:bg-slate-700 transition flex items-center gap-1.5 cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[16px]">content_copy</span>
                        <span>Copiar Texto</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setContactForm({ nome: '', escola: '', email: '', mensagem: '' });
                          setIsContactSent(false);
                        }}
                        className="px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 font-bold text-xs hover:text-slate-900 dark:hover:text-white transition cursor-pointer"
                      >
                        Enviar Outra Mensagem
                      </button>
                    </div>
                  </div>
                ) : (
                  <form 
                    onSubmit={(e) => {
                      e.preventDefault();
                      const fullMsg = `[EduPlan AI - Suporte Pedagógico NATE 2ª DIREC]\nDestinatário: nate2direc@educar.rn.gov.br\n\nNome: ${contactForm.nome}\nEscola: ${contactForm.escola || 'Não informada'}\nE-mail: ${contactForm.email}\n\nMensagem/Dúvida:\n${contactForm.mensagem}`;
                      try {
                        navigator.clipboard.writeText(fullMsg);
                      } catch (err) {}
                      
                      const mailtoUrl = `mailto:nate2direc@educar.rn.gov.br?subject=${encodeURIComponent(`[EduPlan AI] Suporte Pedagógico - ${contactForm.nome} (${contactForm.escola || 'Rede Estadual RN'})`)}&body=${encodeURIComponent(`Nome: ${contactForm.nome}\nEscola: ${contactForm.escola || 'Não informada'}\nE-mail do Professor: ${contactForm.email}\n\nMensagem/Dúvida Pedagógica:\n${contactForm.mensagem}`)}`;
                      
                      try {
                        window.open(mailtoUrl, '_blank');
                      } catch (err) {}

                      setIsContactSent(true);
                      showNotification('Mensagem direcionada para nate2direc@educar.rn.gov.br! ✨');
                    }}
                    className="space-y-4 text-xs"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label className="font-bold text-slate-700 dark:text-slate-300">Seu Nome Completo *</label>
                        <input 
                          type="text" 
                          required
                          value={contactForm.nome}
                          onChange={(e) => setContactForm(prev => ({ ...prev, nome: e.target.value }))}
                          placeholder="Ex: Prof. Mariana Silva"
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-primary focus:outline-none"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="font-bold text-slate-700 dark:text-slate-300">Escola Estadual / Município</label>
                        <input 
                          type="text" 
                          value={contactForm.escola}
                          onChange={(e) => setContactForm(prev => ({ ...prev, escola: e.target.value }))}
                          placeholder="Ex: E. E. Santos Dumont • Parnamirim/RN"
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-primary focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="font-bold text-slate-700 dark:text-slate-300">E-mail Institucional ou Pessoal do Professor *</label>
                      <input 
                        type="email" 
                        required
                        value={contactForm.email}
                        onChange={(e) => setContactForm(prev => ({ ...prev, email: e.target.value }))}
                        placeholder="Ex: mariana.prof@educacao.rn.gov.br"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-primary focus:outline-none"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="font-bold text-slate-700 dark:text-slate-300">Dúvida, Sugestão ou Necessidade de Suporte *</label>
                      <textarea 
                        required
                        rows={4}
                        value={contactForm.mensagem}
                        onChange={(e) => setContactForm(prev => ({ ...prev, mensagem: e.target.value }))}
                        placeholder="Descreva sua dúvida sobre o uso da plataforma, habilidades BNCC ou solicitação de suporte ao NATE..."
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-primary focus:outline-none resize-none"
                      />
                    </div>

                    <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-3">
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                        <span>Destinatário Oficial: <strong>NATE 2ª DIREC</strong></span>
                      </span>
                      <button 
                        type="submit"
                        className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-gradient-to-r from-primary to-indigo-600 hover:from-indigo-600 hover:to-primary text-white font-bold shadow-md shadow-primary/20 transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-95"
                      >
                        <span className="material-symbols-outlined text-[18px]">send</span>
                        <span>Enviar ao NATE 2ª DIREC</span>
                      </button>
                    </div>
                  </form>
                )}
              </div>

            </div>

          </div>
        )}

        {/* ============================================================ */}
        {/* RODAPÉ GLOBAL DA APLICAÇÃO (Estilo Stitch Design System) */}
        {/* ============================================================ */}
        {currentView !== 'landing' && (
          <footer className="mt-auto border-t border-slate-200/80 dark:border-slate-800/80 py-5 bg-white/70 dark:bg-slate-950/70 backdrop-blur-md select-none">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
              <div className="flex flex-wrap items-center gap-2.5">
                <EduPlanLogo size="sm" onClick={() => setCurrentView('landing')} />
                <span>• © 2026 EduPlan AI</span>
                <span className="hidden sm:inline text-slate-300 dark:text-slate-700">|</span>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-bold border border-indigo-200/70 dark:border-indigo-800/60 shadow-xs">
                  <span className="material-symbols-outlined text-[15px] text-indigo-600 dark:text-indigo-400">verified</span>
                  Produzido pelo NATE da 2ª DIREC
                </span>
              </div>
              <div className="flex items-center gap-4 text-[11px] font-medium text-slate-400 dark:text-slate-500">
                <span className="flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block"></span>
                  SEEC / RN • 2ª DIREC
                </span>
                <span>•</span>
                <span>BNCC &amp; Computação Básica</span>
              </div>
            </div>
          </footer>
        )}

      </div>

      {/* ============================================================ */}
      {/* MODAL DE DETALHES DA HABILIDADE (Formatação ABNT & Bubbles) */}
      {/* ============================================================ */}
      {isModalOpen && activeSkillModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fade-in">
          <div className="bg-surface rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-8 space-y-5 shadow-2xl relative border border-outline-variant">
            {/* Fechar */}
            <button 
              onClick={() => setIsModalOpen(false)}
              className="absolute top-5 right-5 p-1.5 rounded-lg hover:bg-surface-container text-on-surface-variant hover:text-on-surface transition"
            >
              <span className="material-symbols-outlined">close</span>
            </button>

            {/* Modal Header */}
            <div className="flex items-center space-x-3 pb-3 border-b border-outline-variant flex-wrap gap-2">
              <span className="bg-primary-container text-on-primary font-mono text-sm font-bold px-3 py-1 rounded-lg">
                {activeSkillModal.codigo}
              </span>
              <div className="flex items-center gap-1.5">
                {activeSkillModal.tag === 'Diretrizes do RN' || activeSkillModal.codigo?.startsWith('RN-COMP') || activeSkillModal.codigo?.endsWith('RN') ? (
                  <span className="bg-purple-100 dark:bg-purple-950/80 text-purple-800 dark:text-purple-300 text-[11px] font-bold px-2.5 py-0.5 rounded-md border border-purple-200 dark:border-purple-800">
                    Diretrizes RN
                  </span>
                ) : activeSkillModal.tag === 'BNCC Computação' || activeSkillModal.componente === 'Computação' || activeSkillModal.codigo?.includes('CO') ? (
                  <span className="bg-sky-100 dark:bg-sky-950/80 text-sky-800 dark:text-sky-300 text-[11px] font-bold px-2.5 py-0.5 rounded-md border border-sky-200 dark:border-sky-800">
                    BNCC Computação
                  </span>
                ) : (
                  <span className="bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 text-[11px] font-bold px-2.5 py-0.5 rounded-md border border-emerald-200 dark:border-emerald-800">
                    BNCC
                  </span>
                )}
                {activeSkillModal.em_foco && (
                  <span className="bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 text-[11px] font-bold px-2.5 py-0.5 rounded-md border border-amber-200 dark:border-amber-800">
                    🎯 Mapa de Foco
                  </span>
                )}
              </div>
              <div className="w-full sm:w-auto">
                <h2 className="text-sm font-bold text-on-surface">
                  {activeSkillModal.componente || activeSkillModal.area || ((activeSkillModal.tag === 'Diretrizes do RN') ? 'Computação (Diretrizes RN)' : 'Geral')}
                </h2>
                <p className="text-xs text-on-surface-variant">
                  {(activeSkillModal.tag === 'Diretrizes do RN')
                    ? 'Ensino Fundamental • Diretrizes (RN)'
                    : [activeSkillModal.etapa, formatGradeLabel(activeSkillModal)].filter(Boolean).join(' • ') || 'Educação Básica'}
                </p>
              </div>
            </div>

            {/* Texto da Habilidade (ABNT Justificado com Indentação) */}
            <div className="bg-surface-container-low p-4 rounded-xl border border-outline-variant space-y-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-primary">
                Texto Oficial da Habilidade
              </span>
              <div className="text-on-surface text-sm max-h-60 overflow-y-auto pr-2 space-y-3">
                {cleanAndFormatSkillText(activeSkillModal.habilidade).map((paragraph, idx) => (
                  <p key={idx} className="text-justify indent-8 leading-relaxed font-normal">
                    {paragraph}
                  </p>
                ))}
              </div>
            </div>

            {/* Estrutura Curricular (Bubbles Coloridos Lado a Lado) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 rounded-xl border border-emerald-200 dark:border-emerald-800/60">
                <span className="text-emerald-700 dark:text-emerald-400 font-bold block mb-0.5">Unidade Temática:</span>
                <span className="text-emerald-900 dark:text-emerald-200 font-medium">
                  {activeSkillModal.unidade_tematica || ((activeSkillModal.tag === 'Diretrizes do RN') ? 'Mundo Digital & Cultura Digital' : 'Tema Transversal')}
                </span>
              </div>
              
              <div className="p-3 bg-amber-50 dark:bg-amber-950/40 rounded-xl border border-amber-200 dark:border-amber-800/60">
                <span className="text-amber-700 dark:text-amber-400 font-bold block mb-0.5">Objeto de Conhecimento:</span>
                <span className="text-amber-900 dark:text-amber-200 font-medium">
                  {activeSkillModal.objeto_conhecimento || ((activeSkillModal.tag === 'Diretrizes do RN') ? 'Diretrizes Curriculares do Ensino de Computação' : 'Conteúdo Curricular')}
                </span>
              </div>

              {activeSkillModal.eixo && (
                <div className="p-3 bg-sky-50 dark:bg-sky-950/40 rounded-xl border border-sky-200 dark:border-sky-800/60 sm:col-span-2">
                  <span className="text-sky-700 dark:text-sky-400 font-bold block mb-0.5">Eixo de Computação:</span>
                  <span className="text-sky-900 dark:text-sky-200 font-medium">{activeSkillModal.eixo}</span>
                </div>
              )}

              {activeSkillModal.campo_experiencia && (
                <div className="p-3 bg-fuchsia-50 dark:bg-fuchsia-950/40 rounded-xl border border-fuchsia-200 dark:border-fuchsia-800/60 sm:col-span-2">
                  <span className="text-fuchsia-700 dark:text-fuchsia-400 font-bold block mb-0.5">Campo de Experiência:</span>
                  <span className="text-fuchsia-900 dark:text-fuchsia-200 font-medium">{activeSkillModal.campo_experiencia}</span>
                </div>
              )}
            </div>

            {/* Mapa de Foco / Objetivos de Aprendizagem */}
            {activeSkillModal.mapa_foco?.objetivos_aprendizagem && (
              <div className="bg-amber-500/10 p-4 rounded-xl border border-amber-500/20 space-y-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300 flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-[16px]">target</span>
                  <span>
                    Objetivos de Aprendizagem {activeSkillModal.tag === 'Diretrizes do RN' ? '(Diretrizes Curriculares RN)' : (activeSkillModal.componente === 'Computação' || activeSkillModal.codigo?.includes('CO')) ? '(BNCC Computação)' : activeSkillModal.em_foco ? '(Mapa de Foco Reúna)' : '(BNCC / MEC)'}
                  </span>
                </span>
                <div className="text-on-surface text-xs space-y-1.5 whitespace-pre-line leading-relaxed">
                  {activeSkillModal.mapa_foco.objetivos_aprendizagem}
                </div>
              </div>
            )}

            {activeSkillModal.mapa_foco?.comentarios && (
              <div className="bg-surface-container-low p-4 rounded-xl border border-outline-variant space-y-1.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-primary flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-[16px]">lightbulb</span>
                  <span>
                    Comentários Pedagógicos Oficiais {activeSkillModal.tag === 'Diretrizes do RN' ? '(SEEC/RN)' : '(BNCC / MEC)'}
                  </span>
                </span>
                <p className="text-on-surface-variant text-xs text-justify leading-relaxed">
                  {activeSkillModal.mapa_foco.comentarios}
                </p>
              </div>
            )}

            {/* Modal Actions */}
            <div className="flex items-center justify-between pt-3 border-t border-outline-variant">
              <button 
                onClick={() => {
                  navigator.clipboard.writeText(activeSkillModal.codigo);
                  showNotification(`Código ${activeSkillModal.codigo} copiado!`);
                }}
                className="px-4 py-2 border border-outline-variant rounded-lg text-xs font-semibold text-on-surface hover:bg-surface-container flex items-center gap-1.5 transition"
              >
                <span className="material-symbols-outlined text-[16px]">content_copy</span>
                <span>Copiar Código</span>
              </button>

              <button 
                onClick={() => {
                  toggleBasket(activeSkillModal.codigo);
                  setIsModalOpen(false);
                }}
                className={`px-5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition ${
                  basket.includes(activeSkillModal.codigo)
                    ? 'bg-secondary text-on-secondary'
                    : 'bg-primary text-on-primary hover:bg-primary-container'
                }`}
              >
                <span className="material-symbols-outlined text-[16px]">
                  {basket.includes(activeSkillModal.codigo) ? 'check' : 'add'}
                </span>
                <span>{basket.includes(activeSkillModal.codigo) ? 'Incluído no Plano' : 'Incluir no Plano de Aula'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================ */}
      {/* MODAL: EDITOR EXPANDIDO DE CAMPO INDIVIDUAL */}
      {/* ================================================================ */}
      {editFieldModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={() => { setEditFieldModal(null); setAiRefineModal(false); setAiRefineInstruction(''); }}></div>
          <div className="relative bg-white dark:bg-slate-900 w-full max-w-2xl rounded-2xl shadow-2xl overflow-hidden border border-slate-200 dark:border-slate-800 animate-slide-up max-h-[85vh] flex flex-col">
            {/* Header */}
            <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center bg-slate-50/50 dark:bg-slate-800/30">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-300 flex items-center justify-center">
                  <span className="material-symbols-outlined text-[20px]">edit_note</span>
                </div>
                <div>
                  <h2 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-base text-slate-900 dark:text-white leading-tight">Editar Campo</h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{editFieldModal.fieldLabel}</p>
                </div>
              </div>
              <button
                onClick={() => { setEditFieldModal(null); setAiRefineModal(false); setAiRefineInstruction(''); }}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            {/* Body */}
            <div className="p-5 flex-1 overflow-y-auto space-y-4">
              {editFieldModal.fieldType === 'input' ? (
                <input
                  type="text"
                  value={editFieldModal.fieldValue || ''}
                  onChange={(e) => setEditFieldModal(prev => ({ ...prev, fieldValue: e.target.value }))}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  autoFocus
                />
              ) : (
                <textarea
                  rows={8}
                  value={editFieldModal.fieldValue || ''}
                  onChange={(e) => setEditFieldModal(prev => ({ ...prev, fieldValue: e.target.value }))}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
                  autoFocus
                />
              )}

              {/* Seção "Assim mas..." (refine com IA) */}
              {aiRefineModal && (
                <div className="bg-violet-50 dark:bg-violet-950/30 rounded-xl border border-violet-200 dark:border-violet-800 p-4 space-y-3 animate-slide-up">
                  <label className="block text-xs font-bold text-violet-700 dark:text-violet-300">
                    O que você gostaria de mudar?
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={aiRefineInstruction}
                      onChange={(e) => setAiRefineInstruction(e.target.value)}
                      onKeyDown={(e) => { if (e.key === 'Enter') handleAiRefineField(); }}
                      placeholder="Ex: Mais voltado para atividades práticas e maker..."
                      className="flex-1 bg-white dark:bg-slate-800 border border-violet-200 dark:border-violet-700 rounded-lg px-3 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-violet-500 placeholder:text-slate-400"
                      autoFocus
                      disabled={isAiRefining}
                    />
                    <button
                      onClick={handleAiRefineField}
                      disabled={isAiRefining || !aiRefineInstruction.trim()}
                      className="px-4 py-2.5 rounded-lg bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold transition shadow-sm flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                    >
                      {isAiRefining ? (
                        <>
                          <span className="material-symbols-outlined text-[16px] animate-spin">progress_activity</span>
                          <span>Refinando...</span>
                        </>
                      ) : (
                        <>
                          <span className="material-symbols-outlined text-[16px]">send</span>
                          <span>Aplicar</span>
                        </>
                      )}
                    </button>
                  </div>
                  {/* Quick Suggestions */}
                  <div className="flex flex-wrap gap-2">
                    {['Mais prático e mão na massa', 'Mais inclusivo (DUA)', 'Simplificar linguagem'].map(sug => (
                      <button
                        key={sug}
                        type="button"
                        onClick={() => { setAiRefineInstruction(sug); handleAiRefineField(sug); }}
                        disabled={isAiRefining}
                        className="px-3 py-1.5 rounded-full bg-white dark:bg-slate-800 border border-violet-200 dark:border-violet-700 text-xs font-medium text-violet-700 dark:text-violet-300 hover:bg-violet-100 dark:hover:bg-violet-900/30 transition cursor-pointer disabled:opacity-50 flex items-center gap-1"
                      >
                        <span className="material-symbols-outlined text-[13px]">auto_awesome</span>
                        <span>{sug}</span>
                      </button>
                    ))}
                  </div>
                  {isAiRefining && (
                    <div className="flex items-center gap-2 text-xs text-violet-600 dark:text-violet-400">
                      <span className="material-symbols-outlined text-[16px] animate-spin">auto_awesome</span>
                      <span>A IA está refinando o texto com base na sua instrução...</span>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="p-5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <button
                onClick={() => { setAiRefineModal(true); setAiRefineInstruction(''); }}
                className={`px-4 py-2.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                  aiRefineModal
                    ? 'bg-violet-100 dark:bg-violet-950/50 text-violet-700 dark:text-violet-300 border border-violet-300 dark:border-violet-700'
                    : 'bg-gradient-to-r from-violet-50 to-indigo-50 dark:from-violet-950/30 dark:to-indigo-950/30 text-violet-700 dark:text-violet-300 border border-violet-200 dark:border-violet-800 hover:from-violet-100 hover:to-indigo-100'
                }`}
              >
                <span className="material-symbols-outlined text-[16px]">auto_fix_high</span>
                Assim mas...
              </button>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => { setEditFieldModal(null); setAiRefineModal(false); setAiRefineInstruction(''); }}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 transition cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleSaveFieldModal}
                  className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition shadow-sm flex items-center gap-1.5 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[16px]">check</span>
                  Salvar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================ */}
      {/* MODAL: CONFIGURAÇÕES DE INTELIGÊNCIA ARTIFICIAL */}
      {/* ================================================================ */}
      {isAiSettingsModalOpen && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={() => setIsAiSettingsModalOpen(false)}></div>
          <div className="relative bg-white dark:bg-slate-900 w-full max-w-xl rounded-2xl shadow-2xl overflow-hidden border border-slate-200 dark:border-slate-800 animate-slide-up max-h-[90vh] flex flex-col">
            <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center bg-slate-50/50 dark:bg-slate-800/30">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-violet-100 dark:bg-violet-950/60 text-violet-600 dark:text-violet-300 flex items-center justify-center">
                  <span className="material-symbols-outlined text-[22px]">psychology</span>
                </div>
                <div>
                  <h2 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-lg text-slate-900 dark:text-white leading-tight">
                    Configurações do Motor de IA
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Google Gemini • Groq Cloud • Ollama Local</p>
                </div>
              </div>
              <button 
                onClick={() => setIsAiSettingsModalOpen(false)} 
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <div className="p-6 space-y-4 overflow-y-auto flex-1 text-xs">
              {/* Status de Conexão Ativo */}
              <div className="p-3.5 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 rounded-xl flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
                  <div>
                    <p className="text-xs font-bold text-emerald-800 dark:text-emerald-300">Motor de IA Pronto para Geração</p>
                    <p className="text-[11px] text-emerald-600 dark:text-emerald-400">Google Gemini 2.5 Flash integrado como provedor padrão</p>
                  </div>
                </div>
                <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-900 text-emerald-700 dark:text-emerald-300">
                  ONLINE
                </span>
              </div>

              {/* Seleção do Provedor */}
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  Provedor de Inteligência Artificial:
                </label>
                <select
                  value={aiSettings.provider || 'auto'}
                  onChange={(e) => setAiSettings({ ...aiSettings, provider: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-violet-500"
                >
                  <option value="auto">Automático (Google Gemini Flash - Recomendado)</option>
                  <option value="gemini">Google Gemini Cloud (gemini-2.5-flash)</option>
                  <option value="groq">Groq Cloud (Llama-3.3-70B Versatile)</option>
                  <option value="ollama">Ollama Local (Servidor Localhost)</option>
                </select>
              </div>

              {/* Chave Personalizada Google Gemini */}
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Chave de API Google Gemini (Opcional):
                </label>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-1.5">
                  Deixe em branco para utilizar a chave padrão integrada do sistema.
                </p>
                <input
                  type="password"
                  value={aiSettings.geminiKey || ''}
                  onChange={(e) => setAiSettings({ ...aiSettings, geminiKey: e.target.value })}
                  placeholder="AIzaSy... (Opcional - chave própria)"
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-violet-500 font-mono"
                />
              </div>

              {/* Chave Personalizada Groq */}
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Chave de API Groq (Opcional):
                </label>
                <input
                  type="password"
                  value={aiSettings.groqKey || ''}
                  onChange={(e) => setAiSettings({ ...aiSettings, groqKey: e.target.value })}
                  placeholder="gsk_... (Opcional)"
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-violet-500 font-mono"
                />
              </div>

              {/* URL do Ollama */}
              {aiSettings.provider === 'ollama' && (
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    URL do Servidor Ollama:
                  </label>
                  <input
                    type="text"
                    value={aiSettings.ollamaUrl || 'http://localhost:11434'}
                    onChange={(e) => setAiSettings({ ...aiSettings, ollamaUrl: e.target.value })}
                    placeholder="http://localhost:11434"
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-violet-500 font-mono"
                  />
                </div>
              )}
            </div>

            <div className="p-6 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-3 bg-slate-50/50 dark:bg-slate-800/30">
              <button
                type="button"
                onClick={() => setIsAiSettingsModalOpen(false)}
                className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
              >
                Fechar
              </button>
              <button
                type="button"
                onClick={() => {
                  localStorage.setItem('eduplan_ai_settings', JSON.stringify(aiSettings));
                  setIsAiSettingsModalOpen(false);
                  showNotification('Configurações de IA salvas com sucesso! 🤖');
                }}
                className="px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white font-bold transition shadow-sm flex items-center gap-1.5 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px]">save</span>
                Salvar Configurações
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Configuração Universal do Motor de IA (Chrome Built-in AI, Ollama, Gemini, Hugging Face, Auto) */}
      {/* Modal de Edição de Plano de Aula */}
      {editingPlanModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={() => setEditingPlanModal(null)}></div>
          <div className="relative bg-white dark:bg-slate-900 w-full max-w-xl rounded-2xl shadow-2xl overflow-hidden border border-slate-200 dark:border-slate-800 animate-slide-up max-h-[90vh] flex flex-col">
            <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center bg-slate-50/50 dark:bg-slate-800/30">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-300 flex items-center justify-center">
                  <span className="material-symbols-outlined text-[20px]">edit_note</span>
                </div>
                <div>
                  <h2 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-lg text-slate-900 dark:text-white leading-tight">
                    Editar Plano de Aula
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Atualize as informações do plano estruturado</p>
                </div>
              </div>
              <button 
                onClick={() => setEditingPlanModal(null)} 
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <form 
              onSubmit={(e) => {
                e.preventDefault();
                setSavedPlans(prev => prev.map(p => p.id === editingPlanModal.id ? editingPlanModal : p));
                if (activePlanView?.id === editingPlanModal.id) {
                  setActivePlanView(editingPlanModal);
                }
                setEditingPlanModal(null);
                showNotification('Plano de aula atualizado com sucesso!');
              }}
              className="p-6 space-y-4 overflow-y-auto flex-1 text-xs"
            >
              {/* Tema / Título */}
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  Tema Central / Título da Aula:
                </label>
                <input
                  type="text"
                  required
                  value={editingPlanModal.tema || ''}
                  onChange={(e) => setEditingPlanModal({ ...editingPlanModal, tema: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              {/* Disciplina e Série */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                    Disciplina / Componente:
                  </label>
                  <input
                    type="text"
                    required
                    value={editingPlanModal.disciplina || ''}
                    onChange={(e) => setEditingPlanModal({ ...editingPlanModal, disciplina: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                    Ano / Série Escolar:
                  </label>
                  <input
                    type="text"
                    required
                    value={editingPlanModal.serie || ''}
                    onChange={(e) => setEditingPlanModal({ ...editingPlanModal, serie: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              {/* Duração */}
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  Duração Estimada:
                </label>
                <input
                  type="text"
                  value={editingPlanModal.duracao || ''}
                  onChange={(e) => setEditingPlanModal({ ...editingPlanModal, duracao: e.target.value })}
                  placeholder="Ex: 2 Aulas (100 minutos)"
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              {/* Dica Pedagógica / Sugestão */}
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  Dica Pedagógica / Sugestão da IA:
                </label>
                <textarea
                  rows="3"
                  value={editingPlanModal.sugestao_ia || ''}
                  onChange={(e) => setEditingPlanModal({ ...editingPlanModal, sugestao_ia: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
                ></textarea>
              </div>

              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setEditingPlanModal(null)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold transition shadow-sm flex items-center gap-1.5 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[16px]">save</span>
                  Salvar Alterações
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal de Compartilhamento */}
      {sharePlanModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={() => setSharePlanModal(null)}></div>
          <div className="relative bg-white dark:bg-slate-900 w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden border border-slate-200 dark:border-slate-800 animate-slide-up">
            <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center bg-slate-50/50 dark:bg-slate-800/30">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-sky-100 dark:bg-sky-950/60 text-sky-600 dark:text-sky-300 flex items-center justify-center">
                  <span className="material-symbols-outlined text-[20px]">share</span>
                </div>
                <div>
                  <h2 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-lg text-slate-900 dark:text-white leading-tight">
                    Compartilhar Plano de Aula
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Envie para colegas ou compartilhe nas redes</p>
                </div>
              </div>
              <button 
                onClick={() => setSharePlanModal(null)} 
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <div className="p-6 space-y-5">
              {/* Card Resumo do Plano */}
              <div className="p-4 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200/80 dark:border-slate-700/80">
                <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                  {sharePlanModal.disciplina} • {sharePlanModal.serie}
                </span>
                <h4 className="font-bold text-sm text-slate-900 dark:text-white mt-0.5 mb-1">
                  {sharePlanModal.tema}
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Duração: {sharePlanModal.duracao} • {sharePlanModal.habilidades?.length || 0} habilidade(s) BNCC
                </p>
              </div>

              {/* Botões de Ação de Compartilhamento */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* WhatsApp */}
                <button
                  onClick={() => {
                    const text = `📚 *Plano de Aula - EduPlan AI*\n\n*Tema:* ${sharePlanModal.tema}\n*Disciplina:* ${sharePlanModal.disciplina}\n*Série:* ${sharePlanModal.serie}\n*Duração:* ${sharePlanModal.duracao}\n\nGerado com IA e alinhado à BNCC no EduPlan AI!`;
                    window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`, '_blank');
                  }}
                  className="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-2 transition shadow-sm cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px]">chat</span>
                  <span>Enviar no WhatsApp</span>
                </button>

                {/* Copiar Texto Completo */}
                <button
                  onClick={() => {
                    const text = `PLANO DE AULA: ${sharePlanModal.tema}\nDisciplina: ${sharePlanModal.disciplina}\nSérie/Ano: ${sharePlanModal.serie}\nDuração: ${sharePlanModal.duracao}\n\nOBJETIVOS:\n${(sharePlanModal.objetivos || []).map(o => '• ' + o).join('\n')}\n\nETAPAS:\n${(sharePlanModal.etapas || []).map(e => e.titulo + ':\n' + e.descricao).join('\n\n')}\n\nEduPlan AI - Plataforma Pedagógica BNCC`;
                    navigator.clipboard.writeText(text);
                    showNotification('Texto completo do plano copiado para a área de transferência!');
                    setSharePlanModal(null);
                  }}
                  className="w-full py-3 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs flex items-center justify-center gap-2 transition shadow-sm cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px]">content_copy</span>
                  <span>Copiar Texto Completo</span>
                </button>
              </div>

              {/* Copiar Link */}
              <button
                onClick={() => {
                  navigator.clipboard.writeText(window.location.href);
                  showNotification('Link da aplicação copiado com sucesso!');
                  setSharePlanModal(null);
                }}
                className="w-full py-2.5 px-4 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold text-xs flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px]">link</span>
                <span>Copiar Link do EduPlan AI</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Confirmação de Exclusão */}
      {deleteConfirmPlan && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={() => setDeleteConfirmPlan(null)}></div>
          <div className="relative bg-white dark:bg-slate-900 w-full max-w-md rounded-2xl shadow-2xl overflow-hidden border border-slate-200 dark:border-slate-800 animate-slide-up p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-12 h-12 rounded-2xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center flex-shrink-0">
                <span className="material-symbols-outlined text-[24px]">delete_forever</span>
              </div>
              <div>
                <h3 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-lg text-slate-900 dark:text-white leading-tight">
                  Excluir Plano de Aula?
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">Esta ação não poderá ser desfeita</p>
              </div>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300 mb-6 leading-relaxed">
              Você tem certeza de que deseja excluir permanentemente o plano de aula <strong className="text-slate-900 dark:text-white">"{deleteConfirmPlan.tema}"</strong>?
            </p>

            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeleteConfirmPlan(null)}
                className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-semibold text-xs hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  setSavedPlans(prev => prev.filter(p => p.id !== deleteConfirmPlan.id));
                  showNotification('Plano de aula excluído com sucesso!');
                  setDeleteConfirmPlan(null);
                }}
                className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs transition shadow-sm flex items-center gap-1.5 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px]">delete</span>
                Sim, Excluir Plano
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* MODAL DE BACKUP & RESTAURAÇÃO DE PLANOS (.JSON) */}
      {/* ============================================================ */}
      {isBackupModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <div 
            className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm transition-opacity" 
            onClick={() => {
              if (!isProcessingBackup) {
                setIsBackupModalOpen(false);
                setBackupPreviewData(null);
                setBackupImportFile(null);
                setBackupError(null);
              }
            }}
          ></div>
          
          <div className="relative bg-white dark:bg-slate-900 w-full max-w-2xl rounded-3xl shadow-2xl overflow-hidden border border-slate-200 dark:border-slate-800 animate-slide-up flex flex-col max-h-[90vh]">
            {/* Header do Modal */}
            <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center bg-gradient-to-r from-slate-50 via-indigo-50/30 to-sky-50/30 dark:from-slate-800/40 dark:via-indigo-950/20 dark:to-slate-800/40">
              <div className="flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-indigo-500 to-sky-500 text-white flex items-center justify-center shadow-md shadow-indigo-500/20">
                  <span className="material-symbols-outlined text-[24px]">backup_table</span>
                </div>
                <div>
                  <h2 className="font-['Plus_Jakarta_Sans',sans-serif] font-extrabold text-lg sm:text-xl text-slate-900 dark:text-white leading-tight">
                    Central de Backup &amp; Restauração
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Exporte, importe e preserve todos os seus planos de aula BNCC
                  </p>
                </div>
              </div>
              <button 
                onClick={() => {
                  setIsBackupModalOpen(false);
                  setBackupPreviewData(null);
                  setBackupImportFile(null);
                  setBackupError(null);
                }} 
                disabled={isProcessingBackup}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            {/* Conteúdo com Scroll */}
            <div className="p-6 space-y-6 overflow-y-auto flex-1 custom-scrollbar text-xs">
              {backupError && (
                <div className="p-4 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-2xl flex items-start gap-3 text-rose-700 dark:text-rose-300">
                  <span className="material-symbols-outlined text-rose-500 text-[20px] shrink-0 mt-0.5">error</span>
                  <div className="flex-1 text-xs">
                    <p className="font-bold">Não foi possível processar o arquivo</p>
                    <p className="mt-0.5 opacity-90">{backupError}</p>
                  </div>
                </div>
              )}

              {/* SEÇÃO 1: EXPORTAR BACKUP */}
              <div className="p-5 rounded-2xl bg-gradient-to-br from-indigo-50/50 to-purple-50/30 dark:from-slate-800/60 dark:to-indigo-950/20 border border-indigo-100 dark:border-indigo-900/40 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-indigo-100 dark:bg-indigo-900/60 text-indigo-600 dark:text-indigo-300 flex items-center justify-center font-bold">
                      <span className="material-symbols-outlined text-[18px]">file_download</span>
                    </div>
                    <div>
                      <h4 className="font-bold text-sm text-slate-900 dark:text-white">Exportar Acervo Atual</h4>
                      <p className="text-slate-500 dark:text-slate-400 text-[11px]">
                        Gera um arquivo <code className="font-mono bg-white dark:bg-slate-900 px-1 py-0.5 rounded border border-slate-200 dark:border-slate-700">.json</code> contendo todos os seus planos catalogados
                      </p>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 bg-indigo-100 dark:bg-indigo-900/80 text-indigo-700 dark:text-indigo-300 rounded-full font-bold text-[11px] shrink-0">
                    {savedPlans.length} {savedPlans.length === 1 ? 'plano' : 'planos'}
                  </span>
                </div>

                <div className="pt-2 flex items-center justify-between">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Esquema estruturado: <strong>v3.35 (JSON Oficial)</strong>
                  </div>
                  <button
                    type="button"
                    onClick={handleExportBackupJSON}
                    className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 active:scale-95 text-white font-bold text-xs shadow-md shadow-indigo-500/20 transition-all flex items-center gap-2 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[18px]">download</span>
                    <span>Baixar Backup (.json)</span>
                  </button>
                </div>
              </div>

              {/* SEÇÃO 2: IMPORTAR / RESTAURAR */}
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-sky-100 dark:bg-sky-900/60 text-sky-600 dark:text-sky-300 flex items-center justify-center font-bold">
                    <span className="material-symbols-outlined text-[18px]">upload_file</span>
                  </div>
                  <div>
                    <h4 className="font-bold text-sm text-slate-900 dark:text-white">Restaurar / Importar Planos</h4>
                    <p className="text-slate-500 dark:text-slate-400 text-[11px]">
                      Arraste ou selecione um backup exportado anteriormente
                    </p>
                  </div>
                </div>

                {/* Área Drag and Drop */}
                <div
                  onDragOver={(e) => { e.preventDefault(); setBackupDragActive(true); }}
                  onDragLeave={(e) => { e.preventDefault(); setBackupDragActive(false); }}
                  onDrop={(e) => {
                    e.preventDefault();
                    setBackupDragActive(false);
                    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
                      handleFileSelection(e.dataTransfer.files[0]);
                    }
                  }}
                  onClick={() => document.getElementById('eduplan-backup-file-input').click()}
                  className={`border-2 border-dashed rounded-2xl p-6 sm:p-8 text-center cursor-pointer transition-all duration-200 flex flex-col items-center justify-center gap-2.5 ${
                    backupDragActive 
                      ? 'border-indigo-500 bg-indigo-50/50 dark:bg-indigo-950/30 scale-[1.01]' 
                      : 'border-slate-300 dark:border-slate-700 hover:border-indigo-400 dark:hover:border-indigo-500 bg-slate-50/50 dark:bg-slate-800/30'
                  }`}
                >
                  <input
                    id="eduplan-backup-file-input"
                    type="file"
                    accept=".json,application/json"
                    className="hidden"
                    onChange={(e) => {
                      if (e.target.files && e.target.files[0]) {
                        handleFileSelection(e.target.files[0]);
                      }
                    }}
                  />
                  <div className="w-12 h-12 rounded-2xl bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                    <span className="material-symbols-outlined text-[28px]">cloud_upload</span>
                  </div>
                  <div>
                    <p className="font-bold text-slate-800 dark:text-slate-200 text-sm">
                      {backupImportFile ? backupImportFile.name : 'Arraste e solte o arquivo .json aqui'}
                    </p>
                    <p className="text-slate-500 dark:text-slate-400 text-xs mt-0.5">
                      ou clique para navegar no seu computador
                    </p>
                  </div>
                </div>

                {/* Pré-visualização do Arquivo Carregado */}
                {backupPreviewData && (
                  <div className="p-4.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-3.5">
                    <div className="flex items-center justify-between border-b border-slate-200/80 dark:border-slate-700 pb-3">
                      <div>
                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                          <span className="material-symbols-outlined text-[14px]">check_circle</span> Arquivo Verificado
                        </span>
                        <h5 className="font-bold text-sm text-slate-900 dark:text-white mt-0.5">
                          {backupPreviewData.total_plans} {backupPreviewData.total_plans === 1 ? 'plano encontrado' : 'planos encontrados'}
                        </h5>
                      </div>
                      <div className="text-right text-[11px] text-slate-500 dark:text-slate-400">
                        <div>Origem: <strong>{backupPreviewData.app} v{backupPreviewData.version}</strong></div>
                        <div>Data: {backupPreviewData.export_date}</div>
                      </div>
                    </div>

                    {/* Amostra dos Planos */}
                    {backupPreviewData.samplePlans && backupPreviewData.samplePlans.length > 0 && (
                      <div className="space-y-1.5">
                        <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                          Exemplos de planos no arquivo:
                        </span>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {backupPreviewData.samplePlans.map((sp, idx) => (
                            <div key={idx} className="p-2 bg-white dark:bg-slate-900 rounded-xl border border-slate-200/80 dark:border-slate-800 text-[11px]">
                              <p className="font-bold text-slate-800 dark:text-slate-200 truncate">{sp.tema || 'Sem título'}</p>
                              <p className="text-slate-500 dark:text-slate-400 text-[10px] truncate">{sp.disciplina} • {sp.serie}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Modo de Importação (Radio / Seletor) */}
                    <div className="pt-2 border-t border-slate-200/80 dark:border-slate-700 space-y-2">
                      <span className="font-bold text-slate-700 dark:text-slate-300 text-xs">Modo de Restauração:</span>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <label className={`p-3 rounded-xl border cursor-pointer transition-all flex items-start gap-2.5 ${
                          backupImportMode === 'merge' 
                            ? 'border-indigo-600 bg-indigo-50/50 dark:bg-indigo-950/40 text-indigo-950 dark:text-indigo-200 ring-1 ring-indigo-500' 
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300'
                        }`}>
                          <input 
                            type="radio" 
                            name="importMode" 
                            value="merge" 
                            checked={backupImportMode === 'merge'} 
                            onChange={() => setBackupImportMode('merge')} 
                            className="mt-0.5 text-indigo-600 focus:ring-indigo-500"
                          />
                          <div>
                            <div className="font-bold text-xs">Mesclar (Recomendado)</div>
                            <div className="text-[10px] text-slate-500 dark:text-slate-400">Adiciona os novos planos e atualiza existentes sem perder seu acervo atual.</div>
                          </div>
                        </label>

                        <label className={`p-3 rounded-xl border cursor-pointer transition-all flex items-start gap-2.5 ${
                          backupImportMode === 'replace' 
                            ? 'border-amber-600 bg-amber-50/50 dark:bg-amber-950/40 text-amber-950 dark:text-amber-200 ring-1 ring-amber-500' 
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300'
                        }`}>
                          <input 
                            type="radio" 
                            name="importMode" 
                            value="replace" 
                            checked={backupImportMode === 'replace'} 
                            onChange={() => setBackupImportMode('replace')} 
                            className="mt-0.5 text-amber-600 focus:ring-amber-500"
                          />
                          <div>
                            <div className="font-bold text-xs">Substituir Tudo</div>
                            <div className="text-[10px] text-slate-500 dark:text-slate-400">Substitui completamente todo o acervo atual pelos planos deste arquivo.</div>
                          </div>
                        </label>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Footer do Modal */}
            <div className="p-5 bg-slate-50 dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <button 
                type="button"
                onClick={() => {
                  setIsBackupModalOpen(false);
                  setBackupPreviewData(null);
                  setBackupImportFile(null);
                  setBackupError(null);
                }}
                disabled={isProcessingBackup}
                className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
              >
                Cancelar
              </button>

              <div className="flex items-center gap-2">
                {backupPreviewData && (
                  <button
                    type="button"
                    disabled={isProcessingBackup}
                    onClick={() => handleImportBackupJSON(backupPreviewData.rawContent, backupImportMode)}
                    className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-bold text-xs shadow-md shadow-emerald-500/20 transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {isProcessingBackup ? (
                      <>
                        <span className="material-symbols-outlined text-[16px] animate-spin">progress_activity</span>
                        <span>Importando Planos...</span>
                      </>
                    ) : (
                      <>
                        <span className="material-symbols-outlined text-[16px]">system_update_alt</span>
                        <span>Confirmar e Importar {backupPreviewData.total_plans} Planos</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>

          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* MODAL DE PRÉVIA DO DOCUMENTO ESTRUTURADO (RAG IA / OpenDataLoader) */}
      {/* ============================================================ */}
      {isRagPreviewOpen && ragDocText && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fade-in">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-3xl w-full max-h-[85vh] flex flex-col shadow-2xl relative border border-slate-200 dark:border-slate-800 overflow-hidden">
            {/* Header */}
            <div className="p-5 sm:p-6 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4 bg-slate-50/70 dark:bg-slate-800/50">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-indigo-600/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-[22px]">description</span>
                </div>
                <div>
                  <h3 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
                    Prévia do Conteúdo Estruturado
                  </h3>
                  <div className="flex items-center gap-2 flex-wrap text-xs text-slate-500 dark:text-slate-400 font-mono mt-0.5">
                    <span>📄 {ragDocName}</span>
                    <span>•</span>
                    <span>{ragDocPages || 1} {ragDocPages === 1 ? 'página' : 'páginas'}</span>
                    {ragDocTables > 0 && (
                      <>
                        <span>•</span>
                        <span>{ragDocTables} {ragDocTables === 1 ? 'tabela' : 'tabelas'}</span>
                      </>
                    )}
                    <span>•</span>
                    <span>{ragDocText.length} caracteres</span>
                  </div>
                </div>
              </div>

              <button 
                onClick={() => setIsRagPreviewOpen(false)}
                className="p-2 rounded-xl hover:bg-slate-200/60 dark:hover:bg-slate-700 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition cursor-pointer"
                title="Fechar"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            {/* Conteúdo Markdown / Texto Estruturado */}
            <div className="p-5 sm:p-6 flex-1 overflow-y-auto font-mono text-xs leading-relaxed text-slate-800 dark:text-slate-200 bg-slate-50/40 dark:bg-slate-950/40 whitespace-pre-wrap selection:bg-indigo-500 selection:text-white border-y border-slate-100 dark:border-slate-800">
              {ragDocText}
            </div>

            {/* Footer */}
            <div className="p-4 sm:p-5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 bg-white dark:bg-slate-900">
              <div className="flex items-center gap-2 text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                <span className="material-symbols-outlined text-[16px]">check_circle</span>
                <span>Contexto pronto para RAG e geração pedagógica</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(ragDocText);
                    showNotification('Texto copiado para a área de transferência!');
                  }}
                  className="px-3.5 py-2 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-300 transition flex items-center gap-1.5 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[16px]">content_copy</span>
                  <span>Copiar Texto</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsRagPreviewOpen(false)}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-xs hover:shadow transition cursor-pointer"
                >
                  Fechar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

            {/* ── BOTTOM NAVIGATION BAR MOBILE PWA NATIVA (Safe-Area Aware & Glassmorphic) ── */}
      <nav className="fixed bottom-0 left-0 w-full bg-white/95 backdrop-blur-xl border-t border-slate-200/60 pb-[env(safe-area-inset-bottom)] z-50 md:hidden print:hidden shadow-[0_-4px_24px_-8px_rgba(0,0,0,0.05)]">
        <div className="flex justify-around items-center h-[72px] px-2 relative">
          
          {/* Tab 1: Início */}
          <button 
            onClick={() => setCurrentView('dashboard')}
            className={`flex flex-col items-center justify-center w-16 h-full min-w-[48px] transition-colors ${currentView === 'dashboard' || currentView === 'landing' ? 'text-[#3525cd]' : 'text-slate-400 hover:text-slate-700'}`}
          >
            <div className={`px-4 py-1 rounded-full mb-1 transition-all ${currentView === 'dashboard' || currentView === 'landing' ? 'bg-indigo-50/80 scale-110' : ''}`}>
              <span className="material-symbols-outlined text-[24px]" style={{fontVariationSettings: (currentView === 'dashboard' || currentView === 'landing') ? "'FILL' 1" : "'FILL' 0"}}>home</span>
            </div>
            <span className="text-[10px] font-semibold tracking-wide">Início</span>
          </button>
          
          {/* Tab 2: BNCC */}
          <button 
            onClick={() => setCurrentView('explorer')}
            className={`flex flex-col items-center justify-center w-16 h-full min-w-[48px] transition-colors ${currentView === 'explorer' ? 'text-[#3525cd]' : 'text-slate-400 hover:text-slate-700'}`}
          >
            <div className={`px-4 py-1 rounded-full mb-1 transition-all ${currentView === 'explorer' ? 'bg-indigo-50/80 scale-110' : ''}`}>
              <span className="material-symbols-outlined text-[24px]" style={{fontVariationSettings: currentView === 'explorer' ? "'FILL' 1" : "'FILL' 0"}}>travel_explore</span>
            </div>
            <span className="text-[10px] font-semibold tracking-wide">BNCC</span>
          </button>
          
          {/* Center FAB (NOVO) */}
          <div className="relative -top-6 mx-2 group">
            <div className="absolute inset-0 bg-[#3525cd] rounded-full blur opacity-30 group-hover:opacity-50 transition-opacity"></div>
            <button 
              onClick={() => setCurrentView('novo_plano')}
              className="relative flex items-center justify-center w-[60px] h-[60px] bg-gradient-to-tr from-[#3525cd] to-indigo-500 text-white rounded-[20px] shadow-lg transform transition-all hover:scale-105 active:scale-95 border-4 border-white/80 backdrop-blur-md"
            >
              <span className="material-symbols-outlined text-[32px]">add</span>
            </button>
          </div>
          
          {/* Tab 4: Planos */}
          <button 
            onClick={() => setCurrentView('saved_plans')}
            className={`flex flex-col items-center justify-center w-16 h-full relative min-w-[48px] transition-colors ${currentView === 'saved_plans' ? 'text-[#3525cd]' : 'text-slate-400 hover:text-slate-700'}`}
          >
            <div className={`px-4 py-1 rounded-full mb-1 transition-all ${currentView === 'saved_plans' ? 'bg-indigo-50/80 scale-110' : ''}`}>
              <span className="material-symbols-outlined text-[24px]" style={{fontVariationSettings: currentView === 'saved_plans' ? "'FILL' 1" : "'FILL' 0"}}>folder_open</span>
            </div>
            <span className="text-[10px] font-semibold tracking-wide">Planos</span>
            {savedPlans && savedPlans.length > 0 && (
              <span className="absolute top-2 right-2 bg-rose-500 text-white text-[9px] font-bold px-1.5 py-0.5 rounded-full border-2 border-white shadow-sm flex items-center justify-center min-w-[18px] min-h-[18px]">
                {savedPlans.length}
              </span>
            )}
          </button>
          
          {/* Tab 5: Agente */}
          <button 
            onClick={() => setCurrentView('second_brain')}
            className={`flex flex-col items-center justify-center w-16 h-full min-w-[48px] transition-colors ${currentView === 'second_brain' ? 'text-[#3525cd]' : 'text-slate-400 hover:text-slate-700'}`}
          >
            <div className={`px-4 py-1 rounded-full mb-1 transition-all ${currentView === 'second_brain' ? 'bg-indigo-50/80 scale-110' : ''}`}>
              <span className="material-symbols-outlined text-[24px]" style={{fontVariationSettings: currentView === 'second_brain' ? "'FILL' 1" : "'FILL' 0"}}>smart_toy</span>
            </div>
            <span className="text-[10px] font-semibold tracking-wide">Agente</span>
          </button>
        </div>
      </nav>

    </div>
  );
}

// Renderizar React
const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);
