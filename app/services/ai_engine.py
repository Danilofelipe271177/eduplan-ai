# -*- coding: utf-8 -*-
"""
Motor Pedagógico e Orquestrador Universal de IA com Circuit Breakers e Semantic Chunking RAG.
"""
import os
import re
import json
import logging
import urllib.request
import urllib.parse
from typing import Optional, List, Dict, Any

from app.core.circuit_breaker import circuit_registry
from bncc_mcp.pdf_loader import extract_relevant_rag_context

logger = logging.getLogger("eduplan-ai.ai-engine")

DEFAULT_OLLAMA_URL = os.environ.get("OLLAMA_URL", "http://localhost:11434")
DEFAULT_OLLAMA_MODEL = os.environ.get("OLLAMA_MODEL", "gemma3:4b")
DEFAULT_GEMINI_MODEL = os.environ.get("GEMINI_MODEL", "gemini-2.5-flash")
DEFAULT_GROQ_MODEL = os.environ.get("GROQ_MODEL", "llama-3.3-70b-versatile")


def _call_gemini(prompt: str, system: str = "", temperature: float = 0.7,
                 api_key: Optional[str] = None, model: Optional[str] = None) -> Optional[str]:
    cb = circuit_registry.get("gemini", failure_threshold=2, recovery_timeout=60.0)
    if not cb.can_execute():
        logger.info("[Gemini] Circuito OPEN. Pulando chamada para evitar latência.")
        return None

    key = api_key or os.environ.get("GEMINI_API_KEY") or os.environ.get("GOOGLE_API_KEY")
    if not key:
        return None
    target_model = model or DEFAULT_GEMINI_MODEL
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{target_model}:generateContent?key={key}"
    payload = {
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {"temperature": temperature}
    }
    if system:
        payload["systemInstruction"] = {"parts": [{"text": system}]}

    try:
        data_bytes = json.dumps(payload).encode("utf-8")
        req = urllib.request.Request(url, data=data_bytes, headers={"Content-Type": "application/json"}, method="POST")
        with urllib.request.urlopen(req, timeout=25) as r:
            res = json.loads(r.read().decode("utf-8"))
            candidates = res.get("candidates", [])
            if candidates:
                parts = candidates[0].get("content", {}).get("parts", [])
                if parts:
                    text = parts[0].get("text", "")
                    if text:
                        cb.record_success()
                        return text
        cb.record_failure(Exception("Resposta vazia do Gemini"))
    except Exception as e:
        logger.warning(f"[Gemini] Falha ao chamar {target_model}: {e}")
        cb.record_failure(e)
    return None


def _call_groq(prompt: str, system: str = "", temperature: float = 0.7,
               api_key: Optional[str] = None, model: Optional[str] = None) -> Optional[str]:
    cb = circuit_registry.get("groq", failure_threshold=2, recovery_timeout=60.0)
    if not cb.can_execute():
        logger.info("[Groq] Circuito OPEN. Pulando chamada para evitar latência.")
        return None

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
        data_bytes = json.dumps(payload).encode("utf-8")
        req = urllib.request.Request(url, data=data_bytes, headers={
            "Content-Type": "application/json",
            "Authorization": f"Bearer {key}"
        }, method="POST")
        with urllib.request.urlopen(req, timeout=25) as r:
            res = json.loads(r.read().decode("utf-8"))
            choices = res.get("choices", [])
            if choices:
                content = choices[0].get("message", {}).get("content", "")
                if content:
                    cb.record_success()
                    return content
        cb.record_failure(Exception("Resposta vazia do Groq"))
    except Exception as e:
        logger.warning(f"[Groq] Falha ao chamar {target_model}: {e}")
        cb.record_failure(e)
    return None


def _call_ollama(prompt: str, system: str = "", temperature: float = 0.7,
                 base_url: Optional[str] = None, model: Optional[str] = None) -> Optional[str]:
    cb = circuit_registry.get("ollama", failure_threshold=2, recovery_timeout=60.0)
    if not cb.can_execute():
        logger.info("[Ollama] Circuito OPEN. Pulando chamada para evitar latência.")
        return None

    target_url = (base_url or DEFAULT_OLLAMA_URL).rstrip("/")
    target_model = model or DEFAULT_OLLAMA_MODEL
    url = f"{target_url}/api/generate"
    payload = {
        "model": target_model,
        "prompt": prompt,
        "system": system,
        "stream": False,
        "format": "json",
        "options": {"temperature": temperature}
    }
    try:
        data_bytes = json.dumps(payload).encode("utf-8")
        req = urllib.request.Request(url, data=data_bytes, headers={"Content-Type": "application/json"}, method="POST")
        with urllib.request.urlopen(req, timeout=30) as r:
            res = json.loads(r.read().decode("utf-8"))
            response_text = res.get("response", "")
            if response_text:
                cb.record_success()
                return response_text
        cb.record_failure(Exception("Resposta vazia do Ollama"))
    except Exception as e:
        logger.warning(f"[Ollama] Falha ao chamar {target_url} ({target_model}): {e}")
        cb.record_failure(e)
    return None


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
    p = (provider or "auto").strip().lower()

    if p == "gemini":
        res = _call_gemini(prompt, system, temperature, api_key=gemini_key)
        if res:
            return res, f"gemini/{DEFAULT_GEMINI_MODEL}"

    elif p == "groq":
        res = _call_groq(prompt, system, temperature, api_key=groq_key)
        if res:
            return res, f"groq/{DEFAULT_GROQ_MODEL}"

    elif p == "ollama":
        res = _call_ollama(prompt, system, temperature, base_url=ollama_url, model=ollama_model)
        if res:
            return res, f"ollama/{ollama_model or DEFAULT_OLLAMA_MODEL}"

    # Modo Auto em cascata protegida por Circuit Breakers:
    res = _call_gemini(prompt, system, temperature, api_key=gemini_key)
    if res:
        return res, f"gemini/{DEFAULT_GEMINI_MODEL}"

    res = _call_groq(prompt, system, temperature, api_key=groq_key)
    if res:
        return res, f"groq/{DEFAULT_GROQ_MODEL}"

    res = _call_ollama(prompt, system, temperature, base_url=ollama_url, model=ollama_model)
    if res:
        return res, f"ollama/{ollama_model or DEFAULT_OLLAMA_MODEL}"

    return "", "fallback/deterministic_bncc"


def _build_lesson_plan_prompt(skills_data: List[dict], target_grade: str, duration: str,
                                methodology: str, custom_instructions: str = "",
                                classroom_description: str = "", curated_objectives: str = "",
                                rag_context: str = "") -> str:
    primary_skill = skills_data[0] if skills_data else {}
    skill_lines = []
    for s in skills_data:
        skill_lines.append(
            f"- [{s.get('codigo','')}] {s.get('habilidade','')} "
            f"(Componente: {s.get('componente') or s.get('area','')}, "
            f"Eixo/UT: {s.get('unidade_tematica') or s.get('eixo','')}, "
            f"Objeto: {s.get('objeto_conhecimento','')})"
        )

    skills_block = "\n".join(skill_lines)
    rag_block = ""
    if rag_context:
        optimized_rag = extract_relevant_rag_context(
            rag_context,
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

    prompt = f"""Você é um especialista em planejamento pedagógico brasileiro e BNCC.
Gere um PLANO DE AULA COMPLETO E PROFUNDO em JSON válido:

### Habilidades BNCC:
{skills_block}

### Parâmetros:
- Nível: {target_grade}
- Duração: {duration}
- Metodologia: {methodology}
- Instruções: {custom_instructions or "Aprofundamento Curricular"}{rag_block}

### Estrutura Obrigatória do JSON:
{{
  "serie_componente": "{target_grade}: {primary_skill.get('componente') or 'Componente Curricular'}",
  "title": "Título Contextualizado",
  "visao_geral": "Parágrafo detalhado com as tensões conceituais e objetivos.",
  "materiais_necessarios": ["Item 1", "Item 2"],
  "preparacao_necessaria": ["Ação 1", "Ação 2"],
  "equivocos_comuns": [
    {{"equivoco": "Erro conceitual comum", "onde_abordar": "Atividade 1", "estrategias": "Estratégia docente"}}
  ],
  "atividades": [
    {{"titulo": "Atividade 1 (Sondagem)", "visao_geral": "...", "descricao": "...", "equivoco_comum": "...", "diferenciacao": "..."}},
    {{"titulo": "Atividade 2 (Investigação)", "visao_geral": "...", "descricao": "...", "equivoco_comum": "...", "diferenciacao": "..."}},
    {{"titulo": "Atividade 3 (Síntese e Debate)", "visao_geral": "...", "descricao": "...", "equivoco_comum": "...", "diferenciacao": "..."}}
  ],
  "avaliacao": {{
    "tarefa": "Ticket de Saída: Pergunta central reflexiva (5 a 8 linhas)",
    "resposta_exemplar": "Resposta esperada..."
  }}
}}
Retorne APENAS o JSON puro."""
    return prompt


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
        ai_generated = {
            "serie_componente": f"{target_grade}: {component}",
            "title": f"{thematic_unit}: {knowledge_obj}",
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
                    "visao_geral": "Ativação de conhecimentos prévios e questão disparadora.",
                    "descricao": "1. Apresentação da situação-problema. 2. Tempestade de ideias guiada. 3. Registro inicial de hipóteses.",
                    "equivoco_comum": "Visão simplista do tema.",
                    "diferenciacao": "Apoio visual e tarjetas ilustradas."
                },
                {
                    "titulo": "Atividade 2: Investigação em Grupos e Análise Crítica",
                    "visao_geral": "Mão na massa e análise de dados.",
                    "descricao": "1. Trabalho colaborativo com papéis definidos. 2. Construção de síntese ou produto conceitual.",
                    "equivoco_comum": "Confusão entre correlação e causalidade.",
                    "diferenciacao": "Trabalho em duplas cooperativas."
                },
                {
                    "titulo": "Atividade 3: Debate e Síntese Coletiva",
                    "visao_geral": "Apresentação e fechamento reflexivo.",
                    "descricao": "1. Apresentação das conclusões. 2. Mediação docente conectando com a realidade cidadã.",
                    "equivoco_comum": "Generalizações sem evidências.",
                    "diferenciacao": "Múltiplos formatos de entrega (oral, visual ou escrito)."
                }
            ],
            "avaliacao": {
                "tarefa": f"Ticket de Saída: Explique em 5 a 8 linhas como os conceitos de {knowledge_obj} impactam nossa sociedade contemporânea.",
                "resposta_exemplar": f"O estudante deve demonstrar compreensão dos princípios de {knowledge_obj} e articular uma aplicação prática fundamentada."
            }
        }

    ai_generated["skills"] = skills_data
    ai_generated["habilidades"] = skills_data
    ai_generated["_ai_engine"] = ai_engine
    return ai_generated


def _generate_learning_objectives(skills_data: List[dict], theme: str = "", target_grade: str = "Ensino Fundamental", subject: str = "") -> List[str]:
    primary = skills_data[0] if skills_data else {}
    obj_conhecimento = primary.get("objeto_conhecimento", theme or "o tema da aula")
    return [
        f"- Os estudantes serão capazes de identificar as principais características e conceitos fundamentais de {theme or obj_conhecimento}, compreendendo suas relações e desdobramentos práticos.",
        f"- Os estudantes conseguirão analisar criticamente as causas, impactos e aplicações de {theme or obj_conhecimento}, relacionando os conhecimentos prévios ao contexto curricular."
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
    """Refina um campo específico do plano de aula usando IA."""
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
    # Atividades: fieldKey pode vir como 'atividade_0_descricao', etc.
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
        # Limpa possíveis markers de code block
        cleaned = raw_response.strip()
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
