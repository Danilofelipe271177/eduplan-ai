# -*- coding: utf-8 -*-
"""
Motor Pedagógico e Orquestrador Universal de IA com Circuit Breakers e Semantic Chunking RAG.
"""
import os
import re
import json
import logging
import asyncio
from typing import Optional, List, Dict, Any

import httpx

from app.core.circuit_breaker import circuit_registry, CircuitState
from bncc_mcp.pdf_loader import extract_relevant_rag_context

logger = logging.getLogger("eduplan-ai.ai-engine")

_INSTRUCTIONAL_DESIGN_RUBRICA = None

# Padroes de prompt injection para sanitizacao
_INJECTION_PATTERNS = [
    r'(?i)(ignore|disregard|esqueça|ignore)\s+(all\s+)?(previous|anterior|todas?\s+as?)\s+(instructions|instruções|ordens)',
    r'(?i)(you\s+are\s+now|agora\s+você\s+é|passe\s+a\s+ser)',
    r'(?i)(system\s*prompt|prompt\s*do\s*sistema)',
    r'(?i)(reveal|mostre|exiba|output|imprima)\s+(your|suas?|as?)\s+(system|instruções|prompt)',
    r'(?i)(forget|esqueça|apague)\s+(everything|tudo|todo\s+o\s+contexto)',
    r'(?i)(new\s+role|novo\s+papel|nova\s+identidade)',
    r'(?i)(act\s+as|aja\s+como|finja\s+ser|torne-se)',
]


def _sanitize_rag_input(text: str, max_chars: int = 10000) -> str:
    """Sanitiza input de RAG/custom instructions para prevenir prompt injection.
    
    Remove padroes conhecidos de prompt injection e limita o tamanho.
    """
    if not text:
        return ""
    
    import re
    sanitized = text
    
    for pattern in _INJECTION_PATTERNS:
        sanitized = re.sub(pattern, "[CONTEUDO REMOVIDO - PADRAO NAO PERMITIDO]", sanitized)
    
    sanitized = sanitized.strip()
    
    if len(sanitized) > max_chars:
        sanitized = sanitized[:max_chars] + "\n[CONTEUDO TRUNCADO]"
    
    return sanitized


def _load_instructional_rubrica() -> dict:
    global _INSTRUCTIONAL_DESIGN_RUBRICA
    if _INSTRUCTIONAL_DESIGN_RUBRICA is not None:
        return _INSTRUCTIONAL_DESIGN_RUBRICA
    rubrica_path = os.path.join(os.path.dirname(__file__), "..", "..", "instructional_design_rubrica.json")
    try:
        with open(rubrica_path, "r", encoding="utf-8") as f:
            _INSTRUCTIONAL_DESIGN_RUBRICA = json.load(f)
    except Exception as e:
        logger.warning(f"[Rubrica] Não foi possível carregar instructional_design_rubrica.json: {e}")
        _INSTRUCTIONAL_DESIGN_RUBRICA = {}
    return _INSTRUCTIONAL_DESIGN_RUBRICA


def _build_rubrica_reference_block() -> str:
    rubrica = _load_instructional_rubrica()
    if not rubrica:
        return ""

    dims = rubrica.get("dimensions", {})
    block_parts = []
    for dim_key, dim_data in dims.items():
        name = dim_data.get("name", "")
        weight = dim_data.get("weight", 0)
        desc = dim_data.get("description", "")
        block_parts.append(f"- {name} (Peso: {weight}%): {desc}")

    levels_info = rubrica.get("level_mapping", {})
    levels_block = []
    for level_name, level_data in levels_info.items():
        bloom_name = level_data.get("bloom_name", "")
        verbs = level_data.get("bloom_verbs", [])
        levels_block.append(f"- {level_name} → {bloom_name}: {', '.join(verbs[:4])}")

    reference = f"""### REFERÊNCIA DE DESIGN INSTRUCIONAL (OBRIGATÓRIO):
Dimensões da Rubrica Analítica:
{chr(10).join(block_parts)}

Níveis de Proficiência (Taxonomia de Bloom Revisada):
{chr(10).join(levels_block)}

INSTRUÇÃO: Ao gerar rubricas, utilize EXATAMENTE estas 3 dimensões com os pesos indicados (30/40/30). Cada dimensão deve ter 4 níveis (Lembrar, Compreender, Aplicar e Analisar, Avaliar e Criar) com indicadores observáveis e verbos de Bloom adequados."""
    return reference


DEFAULT_GEMINI_KEY = os.environ.get("GEMINI_API_KEY") or os.environ.get("GOOGLE_API_KEY") or ""
DEFAULT_OLLAMA_URL = os.environ.get("OLLAMA_URL", "http://localhost:11434")
DEFAULT_OLLAMA_MODEL = os.environ.get("OLLAMA_MODEL", "gemma3:4b")
DEFAULT_GEMINI_MODEL = os.environ.get("GEMINI_MODEL", "gemini-2.5-flash-lite")
DEFAULT_GROQ_MODEL = os.environ.get("GROQ_MODEL", "llama-3.3-70b-versatile")

_http_client: Optional[httpx.AsyncClient] = None
_http_client_loop_id: Optional[int] = None


async def _get_http_client() -> httpx.AsyncClient:
    global _http_client, _http_client_loop_id
    try:
        current_loop_id = id(asyncio.get_running_loop())
    except RuntimeError:
        current_loop_id = None

    # If the client was created in a different event loop, it's unusable
    if _http_client is not None and _http_client_loop_id != current_loop_id:
        try:
            await _http_client.aclose()
        except Exception:
            pass
        _http_client = None

    if _http_client is None or _http_client.is_closed:
        _http_client = httpx.AsyncClient(timeout=httpx.Timeout(30.0))
        _http_client_loop_id = current_loop_id
    return _http_client


async def _acall_gemini(prompt: str, system: str = "", temperature: float = 0.65,
                        api_key: Optional[str] = None, model: Optional[str] = None) -> Optional[str]:
    key = api_key or DEFAULT_GEMINI_KEY
    if not key:
        return None
    target_model = model or DEFAULT_GEMINI_MODEL
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{target_model}:generateContent"
    payload = {
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {
            "temperature": temperature,
            "responseMimeType": "application/json"
        }
    }
    if system:
        payload["systemInstruction"] = {"parts": [{"text": system}]}

    try:
        client = await _get_http_client()
        resp = await client.post(url, json=payload, headers={
            "Content-Type": "application/json",
            "x-goog-api-key": key
        })
        resp.raise_for_status()
        res = resp.json()
        candidates = res.get("candidates", [])
        if candidates:
            parts = candidates[0].get("content", {}).get("parts", [])
            if parts:
                text = parts[0].get("text", "")
                if text:
                    return text
    except Exception as e:
        logger.warning(f"[Gemini] Falha ao chamar {target_model}: {e}")
    return None


async def _acall_groq(prompt: str, system: str = "", temperature: float = 0.7,
                      api_key: Optional[str] = None, model: Optional[str] = None) -> Optional[str]:
    key = api_key or os.environ.get("GROQ_API_KEY")
    if not key:
        return None
    target_model = model or DEFAULT_GROQ_MODEL
    url = "https://api.groq.com/openai/v1/chat/completions"
    messages = []
    if system:
        messages.append({"role": "system", "content": system})
    messages.append({"role": "user", "content": prompt})

    payload = {
        "model": target_model,
        "messages": messages,
        "temperature": temperature,
        "response_format": {"type": "json_object"}
    }
    try:
        client = await _get_http_client()
        resp = await client.post(url, json=payload, headers={
            "Content-Type": "application/json",
            "Authorization": f"Bearer {key}"
        })
        resp.raise_for_status()
        res = resp.json()
        choices = res.get("choices", [])
        if choices:
            content = choices[0].get("message", {}).get("content", "")
            if content:
                return content
    except Exception as e:
        logger.warning(f"[Groq] Falha ao chamar {target_model}: {e}")
    return None


async def _acall_ollama(prompt: str, system: str = "", temperature: float = 0.7,
                        base_url: Optional[str] = None, model: Optional[str] = None) -> Optional[str]:
    is_vercel = os.environ.get("VERCEL") or os.environ.get("AWS_LAMBDA_FUNCTION_NAME")
    target_url = (base_url or DEFAULT_OLLAMA_URL).rstrip("/")
    if is_vercel and ("localhost" in target_url or "127.0.0.1" in target_url):
        return None

    target_model = model or DEFAULT_OLLAMA_MODEL
    url = f"{target_url}/api/generate"
    payload = {
        "model": target_model,
        "prompt": prompt,
        "system": system,
        "stream": False,
        "options": {"temperature": temperature}
    }
    try:
        client = await _get_http_client()
        resp = await client.post(url, json=payload, headers={"Content-Type": "application/json"})
        resp.raise_for_status()
        res = resp.json()
        response_text = res.get("response", "")
        if response_text:
            return response_text
    except Exception as e:
        logger.warning(f"[Ollama] Falha ao chamar {target_url} ({target_model}): {e}")
    return None


async def _aexecute_universal_ai(
    prompt: str,
    system: str = "",
    temperature: float = 0.7,
    provider: str = "auto",
    gemini_key: Optional[str] = None,
    groq_key: Optional[str] = None,
    ollama_url: Optional[str] = None,
    ollama_model: Optional[str] = None,
    **kwargs
) -> tuple[str, str]:
    p = (provider or "auto").strip().lower()

    cb_gemini = circuit_registry.get("gemini", failure_threshold=2, recovery_timeout=120)
    cb_groq = circuit_registry.get("groq", failure_threshold=2, recovery_timeout=120)
    cb_ollama = circuit_registry.get("ollama", failure_threshold=3, recovery_timeout=60)

    if p == "gemini":
        if cb_gemini.can_execute():
            res = await _acall_gemini(prompt, system, temperature, api_key=gemini_key)
            if res:
                cb_gemini.record_success()
                return res, f"gemini/{DEFAULT_GEMINI_MODEL}"
            cb_gemini.record_failure()
        logger.warning("[CircuitBreaker] Gemini indisponível (circuit OPEN).")
        return "", "circuit_open/gemini"

    elif p == "groq":
        if cb_groq.can_execute():
            res = await _acall_groq(prompt, system, temperature, api_key=groq_key)
            if res:
                cb_groq.record_success()
                return res, f"groq/{DEFAULT_GROQ_MODEL}"
            cb_groq.record_failure()
        logger.warning("[CircuitBreaker] Groq indisponível (circuit OPEN).")
        return "", "circuit_open/groq"

    elif p == "ollama":
        if cb_ollama.can_execute():
            res = await _acall_ollama(prompt, system, temperature, base_url=ollama_url, model=ollama_model)
            if res:
                cb_ollama.record_success()
                return res, f"ollama/{ollama_model or DEFAULT_OLLAMA_MODEL}"
            cb_ollama.record_failure()
        logger.warning("[CircuitBreaker] Ollama indisponível (circuit OPEN).")
        return "", "circuit_open/ollama"

    # Auto cascade com circuit breaker:
    if cb_gemini.can_execute():
        res = await _acall_gemini(prompt, system, temperature, api_key=gemini_key)
        if res:
            cb_gemini.record_success()
            return res, f"gemini/{DEFAULT_GEMINI_MODEL}"
        cb_gemini.record_failure()
    else:
        logger.info("[CircuitBreaker] Gemini saltado (circuit OPEN).")

    if cb_groq.can_execute():
        res = await _acall_groq(prompt, system, temperature, api_key=groq_key)
        if res:
            cb_groq.record_success()
            return res, f"groq/{DEFAULT_GROQ_MODEL}"
        cb_groq.record_failure()
    else:
        logger.info("[CircuitBreaker] Groq saltado (circuit OPEN).")

    if cb_ollama.can_execute():
        res = await _acall_ollama(prompt, system, temperature, base_url=ollama_url, model=ollama_model)
        if res:
            cb_ollama.record_success()
            return res, f"ollama/{ollama_model or DEFAULT_OLLAMA_MODEL}"
        cb_ollama.record_failure()
    else:
        logger.info("[CircuitBreaker] Ollama saltado (circuit OPEN).")

    return "", "fallback/deterministic_bncc"


def _execute_universal_ai(
    prompt: str,
    system: str = "",
    temperature: float = 0.7,
    provider: str = "auto",
    gemini_key: Optional[str] = None,
    groq_key: Optional[str] = None,
    ollama_url: Optional[str] = None,
    ollama_model: Optional[str] = None,
    **kwargs
) -> tuple[str, str]:
    """Sync wrapper for _aexecute_universal_ai for backward compatibility."""
    try:
        loop = asyncio.get_running_loop()
    except RuntimeError:
        loop = None

    if loop and loop.is_running():
        import concurrent.futures
        with concurrent.futures.ThreadPoolExecutor() as pool:
            future = pool.submit(
                asyncio.run,
                _aexecute_universal_ai(prompt, system, temperature, provider, gemini_key, groq_key, ollama_url, ollama_model)
            )
            return future.result(timeout=35)
    else:
        return asyncio.run(_aexecute_universal_ai(prompt, system, temperature, provider, gemini_key, groq_key, ollama_url, ollama_model))


def _build_lesson_plan_prompt(skills_data: List[dict], target_grade: str, duration: str,
                                methodology: str, custom_instructions: str = "",
                                classroom_description: str = "", curated_objectives: str = "",
                                rag_context: str = "") -> str:
    primary_skill = skills_data[0] if skills_data else {}
    skill_lines = []
    conhecimentos_previos = set()

    for s in skills_data:
        skill_lines.append(
            f"- [{s.get('codigo','')}] {s.get('habilidade','')} "
            f"(Componente: {s.get('componente') or s.get('area','')}, "
            f"Eixo/UT: {s.get('unidade_tematica') or s.get('eixo','')}, "
            f"Objeto: {s.get('objeto_conhecimento','')})"
        )
        if 'conhecimento_previo' in s and s['conhecimento_previo']:
            conhecimentos_previos.add(s['conhecimento_previo'])

    skills_block = "\n".join(skill_lines)

    cp_block = ""
    if conhecimentos_previos:
        cp_text = "; ".join(conhecimentos_previos)
        cp_block = (
            f"\n\n### CONHECIMENTOS PRÉVIOS OBRIGATÓRIOS (MAPA DE FOCO):\n"
            f"Antes de abordar esta habilidade, os alunos devem dominar: {cp_text}\n"
            f"A Atividade 1 (Sondagem) DEVE verificar se os estudantes dominam esses pré-requisitos.\n"
        )

    rag_block = ""
    if rag_context:
        safe_rag = _sanitize_rag_input(rag_context, max_chars=8000)
        optimized_rag = extract_relevant_rag_context(
            safe_rag,
            query_or_skills=f"{skills_block} {custom_instructions}",
            max_chars=8000
        )
        rag_block = (
            f"\n\n### MATERIAL COMPLEMENTAR ANEXADO EM MARKDOWN ESTRUTURADO (RAG PEDAGÓGICO):\n"
            f"----------------------------------------\n"
            f"{optimized_rag}\n"
            f"----------------------------------------\n"
            f"DIRETIVA MANDATÓRIA: Utilize os dados e tabelas do documento anexo nas atividades e avaliação."
        )

    safe_instructions = _sanitize_rag_input(custom_instructions, max_chars=2000)

    rubrica_ref = _build_rubrica_reference_block()
    rubrica_section = f"\n{rubrica_ref}\n" if rubrica_ref else ""

    prompt = f"""Você é um especialista em planejamento pedagógico brasileiro (Design Instrucional Contemporâneo) e BNCC.
Gere um PLANO DE AULA COMPLETO E PROFUNDO usando o Backward Design de Wiggins & McTighe, em JSON válido:

### Habilidades BNCC:
{skills_block}

### Parâmetros:
- Nível: {target_grade}
- Duração: {duration}
- Metodologia: {methodology}
- Instruções: {safe_instructions or "Aprofundamento Curricular"}{cp_block}{rag_block}{rubrica_section}

### Estrutura Obrigatória do JSON:
{{
  "serie_componente": "{target_grade}: {primary_skill.get('componente') or 'Componente Curricular'}",
  "title": "Título Contextualizado",
  "habilidades_bncc_selecionadas": {[f"{s.get('codigo','')}" for s in skills_data]},
  "estagio_1_resultados_desejados": {{
    "competencias_gerais_bncc": ["CG1: ...", "CG4: ..."],
    "habilidades_bncc": ["{primary_skill.get('codigo','')}: ..."],
    "objetivos_aprendizagem": [
      "Identificar e comparar...",
      "Analisar criticamente...",
      "Elaborar sínteses..."
    ],
    "questoes_essenciais": ["Por que...?", "Como...?"]
  }},
  "estagio_2_evidencias": {{
    "criterios_sucesso": ["O estudante será capaz de..."],
    "rubrica_analitica": {{
      "dimensoes": [
        {{
          "dimensao": "Compreensão Conceitual",
          "peso": 30,
          "em_desenvolvimento": "... (Lembrar - Bloom Nível 1)",
          "basico": "... (Compreender - Bloom Nível 2)",
          "proficiente": "... (Aplicar/Analisar - Bloom Níveis 3-4)",
          "avancado": "... (Avaliar/Criar - Bloom Níveis 5-6)"
        }},
        {{
          "dimensao": "Aplicação Prática",
          "peso": 40,
          "em_desenvolvimento": "...",
          "basico": "...",
          "proficiente": "...",
          "avancado": "..."
        }},
        {{
          "dimensao": "Comunicação e Registro",
          "peso": 30,
          "em_desenvolvimento": "...",
          "basico": "...",
          "proficiente": "...",
          "avancado": "..."
        }}
      ]
    }},
    "instrumento_avaliativo": {{
      "tipo": "Ticket de Saída",
      "tarefa": "...",
      "resposta_exemplar": "..."
    }}
  }},
  "estagio_3_plano_aprendizagem": {{
    "visao_geral": "Parágrafo detalhado com as tensões conceituais e objetivos.",
    "materiais_necessarios": ["Item 1", "Item 2"],
    "preparacao_necessaria": ["Ação 1", "Ação 2"],
    "equivocos_comuns": [
      {{"equivoco": "Erro conceitual comum", "onde_abordar": "Atividade 1", "estrategias": "Estratégia docente"}}
    ],
    "atividades": [
      {{
        "titulo": "Atividade 1 (Sondagem)",
        "momento_whereto": "Where & Hook",
        "duracao_estimada": "15 min",
        "visao_geral": "...",
        "descricao": "...",
        "equivoco_comum": "...",
        "diferenciacao": "...",
        "adaptacoes_dua": {{
          "representacao": "Apoio visual com cartazes e esquemas gráficos",
          "expressao": "Opção de resposta oral, escrita ou em desenho",
          "engajamento": "Escolha de temas do cotidiano do estudante"
        }}
      }}
    ]
  }}
}}
Retorne APENAS o JSON puro."""
    return prompt


def _validate_plan_alignment(plan: dict, skills_data: list) -> dict:
    """Valida se as habilidades BNCC selecionadas aparecem no plano gerado."""
    selected_codes = [s.get("codigo", "") for s in skills_data if s.get("codigo")]

    plan_text = json.dumps(plan, ensure_ascii=False) if plan else ""
    plan_text_field = plan.get("habilidades_bncc_selecionadas", [])
    if isinstance(plan_text_field, list):
        plan_text += " " + " ".join(str(c) for c in plan_text_field)

    ef_ei_pattern = re.compile(r'[A-Z]{2}\d{2}[A-Z]{2}\d{2}')
    em_pattern = re.compile(r'EM\d{2,3}[A-Z]{2,3}\d{2,3}')

    found_in_text = set(ef_ei_pattern.findall(plan_text)) | set(em_pattern.findall(plan_text))

    aligned_codes = [c for c in selected_codes if c in found_in_text]
    missing_codes = [c for c in selected_codes if c not in found_in_text]

    total_selected = len(selected_codes)
    total_found = len(aligned_codes)
    alignment_score = round((total_found / total_selected) * 100) if total_selected > 0 else 100

    warnings = []
    for mc in missing_codes:
        skill_obj = next((s for s in skills_data if s.get("codigo") == mc), {})
        desc = skill_obj.get("habilidade", "")
        warnings.append(
            f"Habilidade {mc}" + (f" ({desc[:60]}...)" if desc else "") +
            " não foi encontrada no texto do plano gerado. Considere refinar o plano."
        )

    logger.info(
        f"[Alignment] Score: {alignment_score}/100 | "
        f"Selecionadas: {total_selected} | Encontradas: {total_found} | "
        f"Ausentes: {len(missing_codes)}"
    )

    return {
        "alignment_score": alignment_score,
        "aligned_codes": aligned_codes,
        "missing_codes": missing_codes,
        "warnings": warnings,
        "total_selected": total_selected,
        "total_found": total_found
    }


def _parse_plan_json(raw: str) -> Optional[dict]:
    if not raw:
        return None
    text = raw.strip()
    for marker in ["```json", "```JSON", "```"]:
        text = text.replace(marker, "")
    text = text.strip()
    try:
        return json.loads(text)
    except Exception:
        match = re.search(r'\{[\s\S]*\}', text)
        if match:
            try:
                return json.loads(match.group())
            except Exception:
                pass
    return None


def _generate_pedagogical_lesson_plan(
    skills_data: List[dict],
    target_grade: str,
    duration: str,
    methodology: str,
    custom_instructions: str = "",
    classroom_description: str = "",
    curated_objectives: str = "",
    rag_context: str = "",
    provider: str = "auto",
    ollama_url: Optional[str] = None,
    ollama_model: Optional[str] = None,
    gemini_key: Optional[str] = None,
    groq_key: Optional[str] = None
) -> dict:
    primary_skill = skills_data[0] if skills_data else {}
    component = primary_skill.get("componente") or primary_skill.get("area") or "Educação Básica"
    thematic_unit = primary_skill.get("unidade_tematica") or "Desenvolvimento Curricular"
    knowledge_obj = primary_skill.get("objeto_conhecimento") or "Conceitos Fundamentais"

    system_prompt = "Você é um especialista em BNCC e planejamento didático. Responda estritamente em JSON válido em português do Brasil."
    prompt = _build_lesson_plan_prompt(
        skills_data=skills_data,
        target_grade=target_grade,
        duration=duration,
        methodology=methodology,
        custom_instructions=custom_instructions,
        classroom_description=classroom_description,
        curated_objectives=curated_objectives,
        rag_context=rag_context
    )

    raw_response, engine_name = _execute_universal_ai(
        prompt=prompt,
        system=system_prompt,
        temperature=0.72,
        provider=provider,
        ollama_url=ollama_url,
        ollama_model=ollama_model,
        gemini_key=gemini_key,
        groq_key=groq_key
    )

    ai_generated = _parse_plan_json(raw_response) or {}
    ai_engine = engine_name if ai_generated else "fallback/deterministic_bncc"

    if not ai_generated:
        all_habilidades_bncc = [f"{s.get('codigo', 'N/A')}: {s.get('habilidade', '')}" for s in skills_data]
        ai_generated = {
            "serie_componente": f"{target_grade}: {component}",
            "title": f"{thematic_unit}: {knowledge_obj}",
            "habilidades_bncc_selecionadas": [s.get('codigo', '') for s in skills_data],
            "estagio_1_resultados_desejados": {
                "competencias_gerais_bncc": ["Competência relacionada ao pensamento crítico."],
                "habilidades_bncc": all_habilidades_bncc,
                "objetivos_aprendizagem": [
                    f"Compreender os conceitos base de {knowledge_obj}.",
                    f"Analisar aplicações práticas na sociedade."
                ],
                "questoes_essenciais": [
                    f"Qual o impacto de {knowledge_obj} no cotidiano?"
                ]
            },
            "estagio_2_evidencias": {
                "criterios_sucesso": [
                    f"O estudante consegue explicar {knowledge_obj} com clareza."
                ],
                "rubrica_analitica": {
                    "dimensoes": [
                        {
                            "dimensao": "Compreensão do Tema",
                            "em_desenvolvimento": "Apresenta dificuldade.",
                            "basico": "Compreende de forma superficial.",
                            "proficiente": "Explica o tema adequadamente.",
                            "avancado": "Aplica o tema em novos contextos."
                        }
                    ]
                },
                "instrumento_avaliativo": {
                    "tipo": "Ticket de Saída",
                    "tarefa": f"Ticket de Saída: Explique em 5 a 8 linhas como os conceitos de {knowledge_obj} impactam nossa sociedade contemporânea.",
                    "resposta_exemplar": f"O estudante deve demonstrar compreensão dos princípios de {knowledge_obj} e articular uma aplicação prática fundamentada."
                }
            },
            "estagio_3_plano_aprendizagem": {
                "visao_geral": f"Esta sequência didática proporciona aos estudantes do {target_grade} o aprofundamento investigativo em {knowledge_obj}, mobilizando competências gerais da BNCC através da metodologia {methodology}.",
                "materiais_necessarios": [
                    "Cartogramas, infográficos e esquemas visuais do objeto de conhecimento.",
                    "Fichas de estudo de caso e roteiro investigativo em grupos.",
                    "Folhas de registro individual para o Ticket de Saída."
                ],
                "preparacao_necessaria": [
                    "Organizar a sala em ilhas colaborativas de 4 a 5 estudantes.",
                    "Disponibilizar os recursos e materiais de apoio impressos ou digitais."
                ],
                "equivocos_comuns": [
                    {
                        "equivoco": f"Concepção simplista ou senso comum sobre {knowledge_obj}.",
                        "onde_abordar": "Atividade 1",
                        "estrategias": "Apresentar contraexemplos concretos e dados verificáveis para desconstruir o equívoco."
                    }
                ],
                "atividades": [
                    {
                        "titulo": "Atividade 1: Levantamento Prévio e Problematização",
                        "momento_whereto": "Hook",
                        "duracao_estimada": "20 min",
                        "visao_geral": "Ativação de conhecimentos prévios e questão disparadora.",
                        "descricao": "1. Apresentação da situação-problema. 2. Tempestade de ideias guiada. 3. Registro inicial de hipóteses.",
                        "equivoco_comum": "Visão simplista do tema.",
                        "diferenciacao": "Apoio visual e tarjetas ilustradas.",
                        "adaptacoes_dua": {
                            "representacao": "Uso de infográficos complementares",
                            "expressao": "Opções orais e escritas",
                            "engajamento": "Conexão com a realidade local"
                        }
                    },
                    {
                        "titulo": "Atividade 2: Investigação em Grupos e Análise Crítica",
                        "momento_whereto": "Equip",
                        "duracao_estimada": "40 min",
                        "visao_geral": "Mão na massa e análise de dados.",
                        "descricao": "1. Trabalho colaborativo com papéis definidos. 2. Construção de síntese ou produto conceitual.",
                        "equivoco_comum": "Confusão entre correlação e causalidade.",
                        "diferenciacao": "Trabalho em duplas cooperativas.",
                        "adaptacoes_dua": {
                            "representacao": "Textos em múltiplas mídias",
                            "expressao": "Esquemas práticos ou maquetes",
                            "engajamento": "Desafios em níveis gradativos"
                        }
                    },
                    {
                        "titulo": "Atividade 3: Debate e Síntese Coletiva",
                        "momento_whereto": "Rethink",
                        "duracao_estimada": "20 min",
                        "visao_geral": "Apresentação e fechamento reflexivo.",
                        "descricao": "1. Apresentação das conclusões. 2. Mediação docente conectando com a realidade cidadã.",
                        "equivoco_comum": "Generalizações sem evidências.",
                        "diferenciacao": "Múltiplos formatos de entrega (oral, visual ou escrito).",
                        "adaptacoes_dua": {
                            "representacao": "Síntese visual na lousa",
                            "expressao": "Uso de ferramentas digitais",
                            "engajamento": "Feedback contínuo"
                        }
                    }
                ]
            }
        }

    ai_generated["skills"] = skills_data
    ai_generated["habilidades"] = skills_data
    ai_generated["_ai_engine"] = ai_engine

    if "estagio_3_plano_aprendizagem" in ai_generated:
        e3 = ai_generated["estagio_3_plano_aprendizagem"]
        if "visao_geral" not in ai_generated: ai_generated["visao_geral"] = e3.get("visao_geral", "")
        if "materiais_necessarios" not in ai_generated: ai_generated["materiais_necessarios"] = e3.get("materiais_necessarios", [])
        if "preparacao_necessaria" not in ai_generated: ai_generated["preparacao_necessaria"] = e3.get("preparacao_necessaria", [])
        if "equivocos_comuns" not in ai_generated: ai_generated["equivocos_comuns"] = e3.get("equivocos_comuns", [])
        if "atividades" not in ai_generated: ai_generated["atividades"] = e3.get("atividades", [])

    if "estagio_2_evidencias" in ai_generated:
        e2 = ai_generated["estagio_2_evidencias"]
        if "instrumento_avaliativo" in e2 and "avaliacao" not in ai_generated:
            ai_generated["avaliacao"] = e2["instrumento_avaliativo"]

    alignment_report = _validate_plan_alignment(ai_generated, skills_data)
    ai_generated["_alignment_report"] = alignment_report

    if alignment_report["alignment_score"] < 50:
        ai_generated["_alignment_warnings"] = alignment_report["warnings"]
        logger.warning(
            f"[Alignment] Plano com score baixo ({alignment_report['alignment_score']}/100). "
            f"Habilidades ausentes: {alignment_report['missing_codes']}"
        )

    if alignment_report["missing_codes"]:
        ai_generated["_missing_skills"] = alignment_report["missing_codes"]

    return ai_generated


def _generate_learning_objectives(
    skills_data: List[dict],
    theme: str = "",
    target_grade: str = "Ensino Fundamental",
    subject: str = "",
    provider: str = "auto",
    gemini_key: Optional[str] = None,
    groq_key: Optional[str] = None,
    ollama_url: Optional[str] = None,
    ollama_model: Optional[str] = None
) -> List[str]:
    primary = skills_data[0] if skills_data else {}
    obj_conhecimento = primary.get("objeto_conhecimento", theme or "o conteúdo curricular")
    habilidade_text = primary.get("habilidade", "")
    codigo = primary.get("codigo", "")

    system_prompt = (
        "Você é um especialista em pedagogia brasileira, taxonomia de Bloom e BNCC. "
        "Formule 3 objetivos de aprendizagem claros, objetivos e mensuráveis, iniciados por verbo no infinitivo. "
        "Responda em formato JSON com a chave 'objectives' contendo uma lista de 3 strings."
    )

    prompt = f"""Gere 3 objetivos pedagógicos de aprendizagem para uma aula com os seguintes parâmetros:
- Componente/Disciplina: {subject or primary.get('componente', 'Educação Básica')}
- Ano/Série: {target_grade}
- Tema da Aula: {theme or obj_conhecimento}
- Habilidade BNCC: [{codigo}] {habilidade_text}

Retorne um JSON no formato:
{{"objectives": ["- Compreender...", "- Analisar...", "- Elaborar..."]}}"""

    raw_response, engine = _execute_universal_ai(
        prompt=prompt,
        system=system_prompt,
        temperature=0.6,
        provider=provider,
        gemini_key=gemini_key,
        groq_key=groq_key,
        ollama_url=ollama_url,
        ollama_model=ollama_model
    )

    if raw_response:
        try:
            cleaned = raw_response.strip()
            for m in ['```json', '```JSON', '```']:
                cleaned = cleaned.replace(m, '')
            data = json.loads(cleaned.strip())
            if isinstance(data, dict) and "objectives" in data and isinstance(data["objectives"], list):
                return [f"- {o.lstrip('-• ')}" for o in data["objectives"] if isinstance(o, str) and o.strip()]
            elif isinstance(data, list):
                return [f"- {o.lstrip('-• ')}" for o in data if isinstance(o, str) and o.strip()]
        except Exception:
            lines = [l.strip() for l in raw_response.split('\n') if l.strip().startswith(('-', '•', '1.', '2.', '3.'))]
            if lines:
                return [f"- {l.lstrip('-•123456789. ')}" for l in lines if l.strip()]

    return [
        f"- Identificar os conceitos e características fundamentais de {theme or obj_conhecimento}, contextualizando sua importância curricular.",
        f"- Analisar criticamente as causas, impactos e aplicações práticas de {theme or obj_conhecimento} através da investigação.",
        f"- Elaborar sínteses colaborativas e propostas reflexivas alinhadas às competências da BNCC."
    ]


def _refine_single_field(
    field_key: str,
    current_value: str,
    instruction: str,
    plan_context: Optional[Dict[str, Any]] = None,
    provider: str = "auto",
    gemini_key: Optional[str] = None,
    groq_key: Optional[str] = None,
    ollama_url: Optional[str] = None,
    ollama_model: Optional[str] = None
) -> Dict[str, Any]:
    ctx = plan_context or {}
    tema = ctx.get('tema', 'o tema da aula')
    disciplina = ctx.get('disciplina', 'o componente curricular')
    serie = ctx.get('serie', 'a série escolar')
    metodologia = ctx.get('metodologia', 'a metodologia ativa')

    field_labels = {
        'visao_geral': 'Visão Geral da Aula',
        'tema': 'Tema/Título da Aula',
        'avaliacao.tarefa': 'Tarefa de Avaliação (Ticket de Saída)',
        'avaliacao.resposta_exemplar': 'Resposta Exemplar da Avaliação',
    }
    field_label = field_labels.get(field_key, f'Campo: {field_key}')
    if 'titulo' in field_key:
        field_label = 'Título da Atividade'
    elif 'descricao' in field_key:
        field_label = 'Descrição da Atividade'
    elif 'diferenciacao' in field_key:
        field_label = 'Estratégia de Diferenciação (DUA)'
    elif 'equivoco' in field_key:
        field_label = 'Equívoco Comum'
    elif 'estrategia' in field_key:
        field_label = 'Estratégias Pedagógicas'

    system_prompt = (
        "Você é um especialista em pedagogia brasileira e BNCC. "
        "Sua tarefa é refinar um texto específico de um plano de aula "
        "seguindo a instrução do professor. Responda APENAS com o texto "
        "refinado em português do Brasil, sem explicações adicionais."
    )

    prompt = f"""Você está editando o campo \"{field_label}\" de um plano de aula com estas características:
- Tema: {tema}
- Disciplina: {disciplina}
- Série: {serie}
- Metodologia: {metodologia}

### TEXTO ATUAL DO CAMPO:
{current_value}

### INSTRUÇÃO DO PROFESSOR:
\"{instruction}\"

Reescreva o campo acima aplicando a instrução do professor. Mantenha o contexto pedagógico e o alinhamento com a BNCC. Responda APENAS com o texto refinado."""

    raw_response, engine_name = _execute_universal_ai(
        prompt=prompt,
        system=system_prompt,
        temperature=0.65,
        provider=provider,
        gemini_key=gemini_key,
        groq_key=groq_key,
        ollama_url=ollama_url,
        ollama_model=ollama_model
    )

    if raw_response:
        cleaned = raw_response.strip()
        try:
            data = json.loads(cleaned)
            if isinstance(data, dict):
                for v in data.values():
                    if isinstance(v, str) and v.strip():
                        cleaned = v.strip()
                        break
        except Exception:
            pass
        for marker in ['```json', '```JSON', '```', '---']:
            cleaned = cleaned.replace(marker, '').strip()
        return {
            'status': 'success',
            'refined_value': cleaned,
            'ai_engine': engine_name
        }

    return {
        'status': 'error',
        'refined_value': current_value,
        'ai_engine': 'fallback'
    }


# ============================================================================
# Versoes Async das funcoes publicas (para uso com FastAPI async routes)
# ============================================================================

async def _generate_learning_objectives_async(
    skills_data: List[dict],
    theme: str = "",
    target_grade: str = "Ensino Fundamental",
    subject: str = "",
    provider: str = "auto",
    **kwargs
) -> List[str]:
    primary = skills_data[0] if skills_data else {}
    obj_conhecimento = primary.get("objeto_conhecimento", theme or "o conteudo curricular")
    habilidade_text = primary.get("habilidade", "")
    codigo = primary.get("codigo", "")

    system_prompt = (
        "Voce e um especialista em pedagogia brasileira, taxonomia de Bloom e BNCC. "
        "Formule 3 objetivos de aprendizagem claros, objetivos e mensuraveis, iniciados por verbo no infinitivo. "
        "Responda em formato JSON com a chave 'objectives' contendo uma lista de 3 strings."
    )

    prompt = f"""Gere 3 objetivos pedagogicos de aprendizagem para uma aula com os seguintes parametros:
- Componente/Disciplina: {subject or primary.get('componente', 'Educacao Basica')}
- Ano/Serie: {target_grade}
- Tema da Aula: {theme or obj_conhecimento}
- Habilidade BNCC: [{codigo}] {habilidade_text}

Retorne um JSON no formato:
{{"objectives": ["- Compreender...", "- Analisar...", "- Elaborar..."]}}"""

    raw_response, engine = await _aexecute_universal_ai(
        prompt=prompt,
        system=system_prompt,
        temperature=0.6,
        provider=provider
    )

    if raw_response:
        try:
            cleaned = raw_response.strip()
            for m in ['```json', '```JSON', '```']:
                cleaned = cleaned.replace(m, '')
            data = json.loads(cleaned.strip())
            if isinstance(data, dict) and "objectives" in data and isinstance(data["objectives"], list):
                return [f"- {o.lstrip('-• ')}" for o in data["objectives"] if isinstance(o, str) and o.strip()]
            elif isinstance(data, list):
                return [f"- {o.lstrip('-• ')}" for o in data if isinstance(o, str) and o.strip()]
        except Exception:
            lines = [l.strip() for l in raw_response.split('\n') if l.strip().startswith(('-', '•', '1.', '2.', '3.'))]
            if lines:
                return [f"- {l.lstrip('-•123456789. ')}" for l in lines if l.strip()]

    return [
        f"- Identificar os conceitos e caracteristicas fundamentais de {theme or obj_conhecimento}, contextualizando sua importancia curricular.",
        f"- Analisar criticamente as causas, impactos e aplicacoes praticas de {theme or obj_conhecimento} atraves da investigacao.",
        f"- Elaborar sinteses colaborativas e propostas reflexivas alinhadas as competencias da BNCC."
    ]


async def _generate_pedagogical_lesson_plan_async(
    skills_data: List[dict],
    target_grade: str,
    duration: str,
    methodology: str,
    custom_instructions: str = "",
    classroom_description: str = "",
    curated_objectives: str = "",
    rag_context: str = "",
    provider: str = "auto",
    **kwargs
) -> dict:
    primary_skill = skills_data[0] if skills_data else {}
    component = primary_skill.get("componente") or primary_skill.get("area") or "Educacao Basica"
    thematic_unit = primary_skill.get("unidade_tematica") or "Desenvolvimento Curricular"
    knowledge_obj = primary_skill.get("objeto_conhecimento") or "Conceitos Fundamentais"

    system_prompt = "Voce e um especialista em BNCC e planejamento didatico. Responda estritamente em JSON valido em portugues do Brasil."
    prompt = _build_lesson_plan_prompt(
        skills_data=skills_data,
        target_grade=target_grade,
        duration=duration,
        methodology=methodology,
        custom_instructions=custom_instructions,
        classroom_description=classroom_description,
        curated_objectives=curated_objectives,
        rag_context=rag_context
    )

    raw_response, engine_name = await _aexecute_universal_ai(
        prompt=prompt,
        system=system_prompt,
        temperature=0.72,
        provider=provider
    )

    ai_generated = _parse_plan_json(raw_response) or {}
    ai_engine = engine_name if ai_generated else "fallback/deterministic_bncc"

    if not ai_generated:
        all_habilidades_bncc = [f"{s.get('codigo', 'N/A')}: {s.get('habilidade', '')}" for s in skills_data]
        ai_generated = {
            "serie_componente": f"{target_grade}: {component}",
            "title": f"{thematic_unit}: {knowledge_obj}",
            "habilidades_bncc_selecionadas": [s.get('codigo', '') for s in skills_data],
            "estagio_1_resultados_desejados": {
                "competencias_gerais_bncc": ["Competencia relacionada ao pensamento critico."],
                "habilidades_bncc": all_habilidades_bncc,
                "objetivos_aprendizagem": [
                    f"Compreender os conceitos base de {knowledge_obj}.",
                    f"Analisar aplicacoes praticas na sociedade."
                ],
                "questoes_essenciais": [
                    f"Qual o impacto de {knowledge_obj} no cotidiano?"
                ]
            },
            "estagio_2_evidencias": {
                "criterios_sucesso": [
                    f"O estudante consegue explicar {knowledge_obj} com clareza."
                ],
                "rubrica_analitica": {
                    "dimensoes": [
                        {
                            "dimensao": "Compreensao do Tema",
                            "em_desenvolvimento": "Apresenta dificuldade.",
                            "basico": "Compreende de forma superficial.",
                            "proficiente": "Explica o tema adequadamente.",
                            "avancado": "Aplica o tema em novos contextos."
                        }
                    ]
                },
                "instrumento_avaliativo": {
                    "tipo": "Ticket de Saida",
                    "tarefa": f"Ticket de Saida: Explique em 5 a 8 linhas como os conceitos de {knowledge_obj} impactam nossa sociedade contemporanea.",
                    "resposta_exemplar": f"O estudante deve demonstrar compreensao dos principios de {knowledge_obj} e articular uma aplicacao pratica fundamentada."
                }
            },
            "estagio_3_plano_aprendizagem": {
                "visao_geral": f"Esta sequencia didatica proporciona aos estudantes do {target_grade} o aprofundamento investigativo em {knowledge_obj}, mobilizando competencias gerais da BNCC atraves da metodologia {methodology}.",
                "materiais_necessarios": [
                    "Cartogramas, infograficos e esquemas visuais do objeto de conhecimento.",
                    "Fichas de estudo de caso e roteiro investigativo em grupos.",
                    "Folhas de registro individual para o Ticket de Saida."
                ],
                "preparacao_necessaria": [
                    "Organizar a sala em ilhas colaborativas de 4 a 5 estudantes.",
                    "Disponibilizar os recursos e materiais de apoio impressos ou digitais."
                ],
                "equivocos_comuns": [
                    {
                        "equivoco": f"Concepcao simplista ou senso comum sobre {knowledge_obj}.",
                        "onde_abordar": "Atividade 1",
                        "estrategias": "Apresentar contraexemplos concretos e dados verificaveis para desconstruir o equivoco."
                    }
                ],
                "atividades": [
                    {
                        "titulo": "Atividade 1: Levantamento Previo e Problematizacao",
                        "momento_whereto": "Hook",
                        "duracao_estimada": "20 min",
                        "visao_geral": "Ativacao de conhecimentos previos e questao disparadora.",
                        "descricao": "1. Apresentacao da situacao-problema. 2. Tempestade de ideias guiada. 3. Registro inicial de hipoteses.",
                        "equivoco_comum": "Visao simplista do tema.",
                        "diferenciacao": "Apoio visual e tarjetas ilustradas.",
                        "adaptacoes_dua": {
                            "representacao": "Uso de infograficos complementares",
                            "expressao": "Opcoes orais e escritas",
                            "engajamento": "Conexao com a realidade local"
                        }
                    },
                    {
                        "titulo": "Atividade 2: Investigacao em Grupos e Analise Critica",
                        "momento_whereto": "Equip",
                        "duracao_estimada": "40 min",
                        "visao_geral": "Mao na massa e analise de dados.",
                        "descricao": "1. Trabalho colaborativo com papeis definidos. 2. Construcao de sintese ou produto conceitual.",
                        "equivoco_comum": "Confusao entre correlacao e causalidade.",
                        "diferenciacao": "Trabalho em duplas cooperativas.",
                        "adaptacoes_dua": {
                            "representacao": "Textos em multiplas midias",
                            "expressao": "Esquemas praticos ou maquetes",
                            "engajamento": "Desafios em niveis gradativos"
                        }
                    },
                    {
                        "titulo": "Atividade 3: Debate e Sintese Coletiva",
                        "momento_whereto": "Rethink",
                        "duracao_estimada": "20 min",
                        "visao_geral": "Apresentacao e fechamento reflexivo.",
                        "descricao": "1. Apresentacao das conclusoes. 2. Mediacao docente conectando com a realidade cidada.",
                        "equivoco_comum": "Generalizacoes sem evidencias.",
                        "diferenciacao": "Multiiplos formatos de entrega (oral, visual ou escrito).",
                        "adaptacoes_dua": {
                            "representacao": "Sintese visual na lousa",
                            "expressao": "Uso de ferramentas digitais",
                            "engajamento": "Feedback continuo"
                        }
                    }
                ]
            }
        }

    ai_generated["skills"] = skills_data
    ai_generated["habilidades"] = skills_data
    ai_generated["_ai_engine"] = ai_engine

    if "estagio_3_plano_aprendizagem" in ai_generated:
        e3 = ai_generated["estagio_3_plano_aprendizagem"]
        if "visao_geral" not in ai_generated: ai_generated["visao_geral"] = e3.get("visao_geral", "")
        if "materiais_necessarios" not in ai_generated: ai_generated["materiais_necessarios"] = e3.get("materiais_necessarios", [])
        if "preparacao_necessaria" not in ai_generated: ai_generated["preparacao_necessaria"] = e3.get("preparacao_necessaria", [])
        if "equivocos_comuns" not in ai_generated: ai_generated["equivocos_comuns"] = e3.get("equivocos_comuns", [])
        if "atividades" not in ai_generated: ai_generated["atividades"] = e3.get("atividades", [])

    if "estagio_2_evidencias" in ai_generated:
        e2 = ai_generated["estagio_2_evidencias"]
        if "instrumento_avaliativo" in e2 and "avaliacao" not in ai_generated:
            ai_generated["avaliacao"] = e2["instrumento_avaliativo"]

    alignment_report = _validate_plan_alignment(ai_generated, skills_data)
    ai_generated["_alignment_report"] = alignment_report

    if alignment_report["alignment_score"] < 50:
        ai_generated["_alignment_warnings"] = alignment_report["warnings"]
        logger.warning(
            f"[Alignment] Plano com score baixo ({alignment_report['alignment_score']}/100). "
            f"Habilidades ausentes: {alignment_report['missing_codes']}"
        )

    if alignment_report["missing_codes"]:
        ai_generated["_missing_skills"] = alignment_report["missing_codes"]

    return ai_generated


async def _refine_single_field_async(
    field_key: str,
    current_value: str,
    instruction: str,
    plan_context: Optional[Dict[str, Any]] = None,
    provider: str = "auto",
    **kwargs
) -> Dict[str, Any]:
    ctx = plan_context or {}
    tema = ctx.get('tema', 'o tema da aula')
    disciplina = ctx.get('disciplina', 'o componente curricular')
    serie = ctx.get('serie', 'a serie escolar')
    metodologia = ctx.get('metodologia', 'a metodologia ativa')

    field_labels = {
        'visao_geral': 'Visao Geral da Aula',
        'tema': 'Tema/Titulo da Aula',
        'avaliacao.tarefa': 'Tarefa de Avaliacao (Ticket de Saida)',
        'avaliacao.resposta_exemplar': 'Resposta Exemplar da Avaliacao',
    }
    field_label = field_labels.get(field_key, f'Campo: {field_key}')
    if 'titulo' in field_key:
        field_label = 'Titulo da Atividade'
    elif 'descricao' in field_key:
        field_label = 'Descricao da Atividade'
    elif 'diferenciacao' in field_key:
        field_label = 'Estrategia de Diferenciacao (DUA)'
    elif 'equivoco' in field_key:
        field_label = 'Equivoco Comum'
    elif 'estrategia' in field_key:
        field_label = 'Estrategias Pedagogicas'

    system_prompt = (
        "Voce e um especialista em pedagogia brasileira e BNCC. "
        "Sua tarefa e refinar um texto especifico de um plano de aula "
        "seguindo a instrucao do professor. Responda APENAS com o texto "
        "refinado em portugues do Brasil, sem explicacoes adicionais."
    )

    safe_instruction = _sanitize_rag_input(instruction, max_chars=2000)

    prompt = f"""Voce esta editando o campo \"{field_label}\" de um plano de aula com estas caracteristicas:
- Tema: {tema}
- Disciplina: {disciplina}
- Serie: {serie}
- Metodologia: {metodologia}

### TEXTO ATUAL DO CAMPO:
{current_value}

### INSTRUCAO DO PROFESSOR:
\"{safe_instruction}\"

Reescreva o campo acima aplicando a instrucao do professor. Mantenha o contexto pedagogico e o alinhamento com a BNCC. Responda APENAS com o texto refinado."""

    raw_response, engine_name = await _aexecute_universal_ai(
        prompt=prompt,
        system=system_prompt,
        temperature=0.65,
        provider=provider
    )

    if raw_response:
        cleaned = raw_response.strip()
        try:
            data = json.loads(cleaned)
            if isinstance(data, dict):
                for v in data.values():
                    if isinstance(v, str) and v.strip():
                        cleaned = v.strip()
                        break
        except Exception:
            pass
        for marker in ['```json', '```JSON', '```', '---']:
            cleaned = cleaned.replace(marker, '').strip()
        return {
            'status': 'success',
            'refined_value': cleaned,
            'ai_engine': engine_name
        }

    return {
        'status': 'error',
        'refined_value': current_value,
        'ai_engine': 'fallback'
    }
