# -*- coding: utf-8 -*-
"""
Serviço dedicado de geração de materiais didáticos via IA.

Cobre 4 tipos de material: exercises, summary, lesson_plan (roteiro de aula)
e presentation (slides). Cada gerador monta system+prompt específicos em PT-BR,
chama o orquestrador universal `_aexecute_universal_ai` e aplica fallback
determinístico com conteúdo real derivado da skill BNCC quando a IA falha.
"""
import json
import logging
import re
from typing import Any, Dict, List, Optional, Tuple

from app.services.ai_engine import _aexecute_universal_ai, _sanitize_rag_input

logger = logging.getLogger("eduplan-ai.material-engine")

MATERIAL_TYPES = ("exercises", "summary", "lesson_plan", "presentation")

TONE_INSTRUCTIONS = {
    "ludico": "Use tom lúdico e acolhedor em PT-BR: linguagem divertida e motivadora, exemplos do cotidiano do estudante, analogias criativas e, quando cabível, elementos de jogo ou desafio. Mantenha o rigor pedagógico.",
    "simplificado": "Use tom simplificado em PT-BR: frases curtas, vocabulário acessível, explique cada termo técnico logo após usá-lo e evite jargões. Adequado para recomposição de aprendizagem.",
    "academico": "Use tom acadêmico em PT-BR: linguagem formal e precisa, terminologia técnica correta, estrutura lógica rigorosa e referências conceituais claras.",
    "neutro": "Use tom neutro e claro em PT-BR: linguagem didática, objetiva e inclusiva, adequada a qualquer turma da Educação Básica.",
}

_BLOOM_ANCHORS = {
    "lembrar": ("Lembrar", ["listar", "identificar"]),
    "compreender": ("Compreender", ["explicar", "exemplificar"]),
    "aplicar": ("Aplicar", ["resolver", "demonstrar"]),
    "analisar": ("Analisar", ["comparar", "investigar"]),
    "avaliar": ("Avaliar", ["justificar", "argumentar"]),
    "criar": ("Criar", ["elaborar", "propor"]),
}


def _resolve_bloom_anchor(bloom_level: str) -> Tuple[str, List[str]]:
    key = (bloom_level or "").strip().lower()
    if key in _BLOOM_ANCHORS:
        return _BLOOM_ANCHORS[key]
    lowered = key
    for candidate in _BLOOM_ANCHORS:
        if candidate in lowered:
            return _BLOOM_ANCHORS[candidate]
    if "lembr" in lowered or "remember" in lowered or "recordar" in lowered:
        return _BLOOM_ANCHORS["lembrar"]
    if "aplic" in lowered or "apply" in lowered or "execut" in lowered:
        return _BLOOM_ANCHORS["aplicar"]
    if "analis" in lowered or "compar" in lowered:
        return _BLOOM_ANCHORS["analisar"]
    if "avali" in lowered or "critic" in lowered or "julg" in lowered:
        return _BLOOM_ANCHORS["avaliar"]
    if "cria" in lowered or "create" in lowered or "projet" in lowered or "elabor" in lowered:
        return _BLOOM_ANCHORS["criar"]
    return _BLOOM_ANCHORS["compreender"]


def _primary_skill(skills_data: Any) -> Dict[str, Any]:
    if isinstance(skills_data, list) and skills_data:
        first = skills_data[0]
        if isinstance(first, dict):
            return first
    if isinstance(skills_data, dict):
        return skills_data
    return {}


def _skill_summary(skills_data: Any) -> Tuple[str, str, str, str, str]:
    primary = _primary_skill(skills_data)
    code = str(primary.get("codigo", "") or "").strip() or "BNCC (código não informado)"
    habilidade = str(primary.get("habilidade", "") or "").strip() or "Habilidade BNCC não informada — trabalhar o tema proposto com progressão didática."
    componente = str(primary.get("componente") or primary.get("area") or "").strip() or "Componente Curricular"
    unidade = str(primary.get("unidade_tematica") or primary.get("eixo") or "").strip() or "Unidade temática geral"
    objeto_conhecimento = str(primary.get("objeto_conhecimento") or "").strip()
    return code, habilidade, componente, unidade, objeto_conhecimento


def _tone_instruction(tone: str) -> str:
    return TONE_INSTRUCTIONS.get((tone or "").strip().lower(), TONE_INSTRUCTIONS["neutro"])


def _rag_block(rag_context: str) -> str:
    if not rag_context:
        return ""
    safe = _sanitize_rag_input(rag_context, max_chars=4000)
    if len(safe) > 4000:
        safe = safe[:4000]
    if not safe.strip():
        return ""
    return (
        "\n\n### CONTEXTO COMPLEMENTAR (RAG — use como referência, sem inventar fatos):\n"
        "----------------------------------------\n"
        f"{safe}\n"
        "----------------------------------------"
    )


def _parse_material_json(raw: str) -> Optional[dict]:
    if not raw:
        return None
    text = raw.strip()
    for marker in ["```json", "```JSON", "```"]:
        text = text.replace(marker, "")
    text = text.strip()
    try:
        parsed = json.loads(text)
        if isinstance(parsed, dict):
            return parsed
    except Exception as exc:
        logger.debug("JSON do material ilegível; tentando próximo formato: %s", exc)
    try:
        match = re.search(r"\{[\s\S]*\}", text)
        if match:
            parsed = json.loads(match.group())
            if isinstance(parsed, dict):
                return parsed
    except Exception as exc:
        logger.debug("JSON embutido do material ilegível; devolvendo None: %s", exc)
    return None


def _safe_int(value: Any, default: int, minimum: int = 1, maximum: int = 20) -> int:
    try:
        number = int(value)
    except (TypeError, ValueError):
        return default
    return max(minimum, min(maximum, number))


# ---------------------------------------------------------------------------
# Fallbacks determinísticos (conteúdo real derivado da skill — nunca vazio)
# ---------------------------------------------------------------------------

def _fallback_base(theme: str, education_level: str, skills_data: Any,
                   bloom_level: str, title_prefix: str) -> tuple[str, str, str, str, str, str, str]:
    """Lógica comum de fallback: skill summary + bloom level normalization."""
    code, habilidade, componente, unidade, objeto = _skill_summary(skills_data)
    base_theme = (theme or objeto or unidade or habilidade[:60]).strip() or "o tema da aula"
    bloom_name, _ = _resolve_bloom_anchor(bloom_level)
    return code, base_theme, bloom_name, componente, habilidade, unidade, objeto


def _fallback_exercises(theme: str, education_level: str, skills_data: Any,
                        bloom_level: str, num_questions: int, num_options: int = 4) -> dict:
    code, base_theme, bloom_name, componente, habilidade, unidade, _objeto = _fallback_base(theme, education_level, skills_data, bloom_level, "")
    num_options = _safe_int(num_options, 4, 4, 5)
    questions = []
    answer_key = []
    for i in range(1, num_questions + 1):
        statement = (
            f"Questão {i}: Considerando o tema '{base_theme}' ({componente}, {education_level or 'Educação Básica'}), "
            f"à luz da habilidade {code} — '{habilidade[:120]}' — assinale a alternativa que melhor demonstra {bloom_name.lower()} do conteúdo."
        )
        options = [
            f"Alternativa A — Noção introdutória de {base_theme} ainda incompleta.",
            f"Alternativa B — Aplicação correta de {base_theme} articulada à habilidade {code}.",
            f"Alternativa C — Interpretação parcial de {base_theme}, sem considerar {unidade}.",
            f"Alternativa D — Afirmação incompatível com {base_theme}.",
        ]
        if num_options >= 5:
            options.append(
                f"Alternativa E — Generalização apressada sobre {base_theme}, sem evidência em {unidade}."
            )
        questions.append({
            "statement": statement,
            "options": options,
            "correct_answer": options[1],
            "explanation": (
                f"A alternativa B está correta porque expressa a compreensão de {base_theme} "
                f"conforme a habilidade {code} ({habilidade[:100]}), no nível Bloom '{bloom_name}'."
            ),
        })
        answer_key.append({
            "number": i,
            "answer": options[1],
            "comment": f"Gabarito da questão {i}: alternativa B — síntese de {base_theme} ({code}).",
        })
    return {
        "type": "exercises",
        "title": f"Exercícios sobre {base_theme} ({code})",
        "theme": base_theme,
        "bncc_code": code,
        "bloom_level": bloom_name,
        "questions": questions,
        "answer_key": answer_key,
    }


def _fallback_summary(theme: str, education_level: str, skills_data: Any,
                      bloom_level: str) -> dict:
    code, base_theme, bloom_name, componente, habilidade, unidade, objeto = _fallback_base(theme, education_level, skills_data, bloom_level, "")
    return {
        "type": "summary",
        "title": f"Resumo: {base_theme} ({code})",
        "theme": base_theme,
        "bncc_code": code,
        "bloom_level": bloom_name,
        "overview": (
            f"Este resumo apresenta os pontos essenciais de {base_theme} ({componente}, "
            f"{education_level or 'Educação Básica'}), alinhado à habilidade {code}: '{habilidade}'. "
            f"O foco cognitivo é {bloom_name.lower()}, com progressão do conceito à aplicação."
        ),
        "core_concepts": [
            {"term": base_theme, "definition": f"Ideia central de {base_theme} no contexto de {unidade}: {habilidade[:140]}"},
            {"term": f"Habilidade {code}", "definition": habilidade},
            {"term": unidade, "definition": f"Eixo/UNIDADE temática que organiza o estudo de {base_theme} em {componente}."},
        ],
        "mind_map": (
            f"{base_theme}\n"
            f"├── 1. Conceito central — {objeto or base_theme}\n"
            f"│   └── Habilidade {code}: {habilidade[:80]}\n"
            f"├── 2. Unidade temática — {unidade}\n"
            f"│   └── Componente: {componente} ({education_level or 'Educação Básica'})\n"
            f"└── 3. Aplicação — exemplos do cotidiano + revisão {bloom_name.lower()}"
        ),
        "study_tips": [
            f"Releia a habilidade {code} e sublinhe os verbos de ação.",
            f"Explique {base_theme} com suas palavras e dê um exemplo cotidiano.",
            "Monte flashcards com os 3 conceitos centrais e revise em 24h.",
        ],
    }


def _fallback_lesson_script(theme: str, education_level: str, skills_data: Any,
                            bloom_level: str, duration: str, methodology: str) -> dict:
    code, base_theme, bloom_name, componente, habilidade, unidade, _objeto = _fallback_base(theme, education_level, skills_data, bloom_level, "")
    return {
        "type": "lesson_plan",
        "title": f"Roteiro de aula: {base_theme} ({code})",
        "theme": base_theme,
        "bncc_code": code,
        "bloom_level": bloom_name,
        "duration": duration,
        "methodology": methodology,
        "objective": (
            f"Ao final da aula ({duration}, metodologia {methodology}), o estudante será capaz de "
            f"{bloom_name.lower()} {base_theme}, mobilizando a habilidade {code} ({habilidade[:120]})."
        ),
        "materials": [
            f"Quadro/lousa e material de registro sobre {base_theme}.",
            f"Textos/imagens de apoio sobre {unidade} ({componente}).",
            "Fichas de atividade em duplas e ticket de saída impresso ou digital.",
        ],
        "timeline": [
            {
                "time": "0–10 min — Abertura",
                "teacher_action": f"Apresenta o objetivo da aula sobre {base_theme} e conecta com a habilidade {code}.",
                "student_activity": "Ouvem, registram hipóteses iniciais e compartilham conhecimentos prévios.",
            },
            {
                "time": "10–35 min — Desenvolvimento",
                "teacher_action": f"Conduz investigação guiada ({methodology}) sobre {base_theme}, com exemplos e mediação.",
                "student_activity": f"Trabalham em grupos para {bloom_name.lower()} {base_theme} e registram sínteses.",
            },
            {
                "time": "35–50 min — Fechamento",
                "teacher_action": "Sistematiza as conclusões e aplica avaliação formativa (ticket de saída).",
                "student_activity": "Apresentam sínteses e respondem ao ticket de saída individualmente.",
            },
        ],
        "formative_eval": (
            f"Ticket de saída: explique em 5–8 linhas como {base_theme} se relaciona à habilidade {code}. "
            f"Critério de êxito: o estudante {bloom_name.lower()} o conceito com clareza e um exemplo fundamentado."
        ),
    }


def _fallback_presentation(theme: str, education_level: str, skills_data: Any,
                           bloom_level: str, num_slides: int) -> dict:
    code, base_theme, bloom_name, componente, habilidade, unidade, objeto = _fallback_base(theme, education_level, skills_data, bloom_level, "")
    slides = [
        {
            "number": 1,
            "title": f"{base_theme} — {componente}",
            "bullets": [
                f"Tema: {base_theme} ({education_level or 'Educação Básica'})",
                f"Habilidade BNCC {code}: {habilidade[:100]}",
                f"Objetivo: {bloom_name.lower()} {base_theme}",
            ],
            "speaker_notes": f"Abertura: apresentar o objetivo da apresentação sobre {base_theme} e ativar conhecimentos prévios da turma.",
        }
    ]
    middle_titles = [
        f"Conceito central de {base_theme}",
        f"{base_theme} na prática",
        f"Investigando {unidade}",
        f"Aprofundamento: {objeto or base_theme}",
        f"Discussão guiada sobre {base_theme}",
        f"Síntese e conexões com {componente}",
        "Exemplos do cotidiano",
        f"Desafio {bloom_name.lower()}",
    ]
    for i in range(2, num_slides):
        title = middle_titles[(i - 2) % len(middle_titles)]
        slides.append({
            "number": i,
            "title": title,
            "bullets": [
                f"Ponto-chave {i - 1}: {base_theme} à luz da habilidade {code}.",
                f"Evidência/exemplo ligado a {unidade}.",
                "Pergunta disparadora para a turma participar.",
            ],
            "speaker_notes": f"Slide {i} ({title}): explique com um exemplo concreto de {base_theme} e cheque a compreensão com pergunta oral.",
        })
    if num_slides >= 2:
        slides.append({
            "number": num_slides,
            "title": f"Fechamento: o que aprendemos sobre {base_theme}?",
            "bullets": [
                f"Retomada da habilidade {code} em uma frase.",
                "Ticket de saída: registre uma ideia central e uma dúvida.",
                "Próximo passo da sequência didática.",
            ],
            "speaker_notes": f"Encerramento: sistematize {base_theme}, releia o objetivo ({bloom_name.lower()}) e aplique o ticket de saída.",
        })
    return {
        "type": "presentation",
        "title": f"Apresentação: {base_theme} ({code})",
        "theme": base_theme,
        "bncc_code": code,
        "bloom_level": bloom_name,
        "slides": slides,
    }


# ---------------------------------------------------------------------------
# Geradores por tipo (IA + validação + fallback)
# ---------------------------------------------------------------------------

async def generate_exercises_async(skills_data: Any = None, theme: str = "",
                                   education_level: str = "", tone: str = "neutro",
                                   bloom_level: str = "compreender", num_questions: int = 5,
                                   rag_context: str = "", provider: str = "auto",
                                   num_options: int = 4, custom_prompt: str = "",
                                   **kwargs) -> Tuple[dict, str]:
    num_questions = _safe_int(num_questions, 5, 1, 20)
    num_options = _safe_int(num_options if num_options else kwargs.get("num_options", 4), 4, 4, 5)
    code, habilidade, componente, unidade, _ = _skill_summary(skills_data)
    base_theme = (theme or "").strip() or "o tema da aula"
    bloom_name, bloom_verbs = _resolve_bloom_anchor(bloom_level)
    tone_txt = _tone_instruction(tone)
    extra_instruction = (custom_prompt or kwargs.get("custom_prompt", "") or "").strip()
    safe_extra = _sanitize_rag_input(extra_instruction, max_chars=2000) if extra_instruction else ""
    safe_rag = _sanitize_rag_input(rag_context or kwargs.get("custom_instructions", "") or "", max_chars=4000)
    extra_block = f"\n- Instrução adicional do professor: {safe_extra}" if safe_extra else ""

    system = (
        "Você é um especialista em pedagogia brasileira, BNCC e avaliação formativa. "
        "Gere exercícios de múltipla escolha rigorosos e alinhados à BNCC. "
        "Responda APENAS com JSON puro válido, sem markdown ou texto adicional."
    )
    letters = ["A", "B", "C", "D", "E"][:num_options]
    prompt = f"""Gere {num_questions} questões de múltipla escolha em PT-BR, em JSON válido.

- Tema: {base_theme}
- Nível de ensino: {education_level or 'Educação Básica'}
- Habilidade BNCC: [{code}] {habilidade}
- Componente: {componente} | Unidade temática/Eixo: {unidade}
- Tom de voz: {tone}. {tone_txt}
- Nível da Taxonomia de Bloom: {bloom_name} (verbos âncora: {', '.join(bloom_verbs)}). Todas as questões DEVEM priorizar esse nível cognitivo.{extra_block}
{_rag_block(safe_rag)}

Estrutura JSON obrigatória:
{{
  "type": "exercises",
  "title": "Título contextualizado",
  "theme": "{base_theme}",
  "bncc_code": "{code}",
  "bloom_level": "{bloom_name}",
  "questions": [
    {{"statement": "Enunciado", "options": ["A", "B", "C", "D"], "correct_answer": "Alternativa correta (texto igual a uma das options)", "explanation": "Explicação detalhada"}}
  ],
  "answer_key": [{{"number": 1, "answer": "Resposta", "comment": "Comentário do gabarito"}}]
}}

Gere EXATAMENTE {num_questions} questões, cada uma com {num_options} alternativas (options com {num_options} itens, letras {', '.join(letters)}).
Responda APENAS com JSON puro válido."""

    raw, engine = await _aexecute_universal_ai(prompt=prompt, system=system, temperature=0.7, provider=provider, **kwargs)
    parsed = _parse_material_json(raw or "")
    if isinstance(parsed, dict) and isinstance(parsed.get("questions"), list) and parsed["questions"]:
        questions = [q for q in parsed["questions"] if isinstance(q, dict) and q.get("statement") and isinstance(q.get("options"), list)]
        if questions:
            parsed["type"] = "exercises"
            parsed.setdefault("title", f"Exercícios sobre {base_theme} ({code})")
            parsed.setdefault("theme", base_theme)
            parsed.setdefault("bncc_code", code)
            parsed.setdefault("bloom_level", bloom_name)
            parsed["questions"] = questions[:num_questions]
            if not isinstance(parsed.get("answer_key"), list) or not parsed["answer_key"]:
                parsed["answer_key"] = [
                    {"number": i + 1, "answer": q.get("correct_answer", ""), "comment": q.get("explanation", "")}
                    for i, q in enumerate(parsed["questions"])
                ]
            parsed["_ai_engine"] = engine
            return parsed, engine
    logger.warning("[material-engine] IA indisponível/inválida p/ exercises — usando fallback determinístico.")
    fallback = _fallback_exercises(base_theme, education_level, skills_data, bloom_level, num_questions, num_options)
    fallback["_ai_engine"] = "fallback/deterministic_bncc"
    return fallback, "fallback/deterministic_bncc"


async def generate_summary_async(skills_data: Any = None, theme: str = "",
                                 education_level: str = "", tone: str = "neutro",
                                 bloom_level: str = "compreender", rag_context: str = "",
                                 provider: str = "auto", custom_prompt: str = "",
                                 **kwargs) -> Tuple[dict, str]:
    code, habilidade, componente, unidade, _ = _skill_summary(skills_data)
    base_theme = (theme or "").strip() or "o tema da aula"
    bloom_name, bloom_verbs = _resolve_bloom_anchor(bloom_level)
    tone_txt = _tone_instruction(tone)
    _extra = (custom_prompt or kwargs.get("custom_prompt", "") or "").strip()
    _extra_block = f"\n- Instrução adicional do professor: {_sanitize_rag_input(_extra, max_chars=2000)}" if _extra else ""
    safe_rag = _sanitize_rag_input(rag_context or kwargs.get("custom_instructions", "") or "", max_chars=4000)

    system = (
        "Você é um especialista em pedagogia brasileira e BNCC, com talento para sínteses didáticas claras. "
        "Gere resumos estruturados para estudo. "
        "Responda APENAS com JSON puro válido, sem markdown ou texto adicional."
    )
    prompt = f"""Gere um resumo didático em PT-BR, em JSON válido.

- Tema: {base_theme}
- Nível de ensino: {education_level or 'Educação Básica'}
- Habilidade BNCC: [{code}] {habilidade}
- Componente: {componente} | Unidade temática/Eixo: {unidade}
- Tom de voz: {tone}. {tone_txt}
- Nível da Taxonomia de Bloom: {bloom_name} (verbos âncora: {', '.join(bloom_verbs)}). O resumo DEVE priorizar esse nível cognitivo.{_extra_block}
{_rag_block(safe_rag)}

Estrutura JSON obrigatória:
{{
  "type": "summary",
  "title": "Título do resumo",
  "overview": "Visão geral em 4-6 linhas",
  "core_concepts": [{{"term": "Termo", "definition": "Definição clara"}}],
  "mind_map": "Mapa mental em texto hierárquico (use indentação/├── └──)",
  "study_tips": ["Dica 1", "Dica 2", "Dica 3"]
}}

Inclua no mínimo 3 conceitos centrais (core_concepts) e 3 dicas de estudo (study_tips).
Responda APENAS com JSON puro válido."""

    raw, engine = await _aexecute_universal_ai(prompt=prompt, system=system, temperature=0.7, provider=provider, **kwargs)
    parsed = _parse_material_json(raw or "")
    if isinstance(parsed, dict) and parsed.get("overview") and isinstance(parsed.get("core_concepts"), list) and parsed["core_concepts"]:
        parsed["type"] = "summary"
        parsed.setdefault("title", f"Resumo: {base_theme} ({code})")
        parsed.setdefault("mind_map", f"{base_theme}\n├── Conceito central\n└── Aplicação")
        parsed.setdefault("study_tips", [])
        parsed["_ai_engine"] = engine
        return parsed, engine
    logger.warning("[material-engine] IA indisponível/inválida p/ summary — usando fallback determinístico.")
    fallback = _fallback_summary(base_theme, education_level, skills_data, bloom_level)
    fallback["_ai_engine"] = "fallback/deterministic_bncc"
    return fallback, "fallback/deterministic_bncc"


async def generate_lesson_script_async(skills_data: Any = None, theme: str = "",
                                       education_level: str = "", tone: str = "neutro",
                                       bloom_level: str = "compreender",
                                       duration: str = "1 Aula (50 min)",
                                       methodology: str = "Investigativa",
                                       rag_context: str = "", provider: str = "auto",
                                       custom_prompt: str = "",
                                       **kwargs) -> Tuple[dict, str]:
    code, habilidade, componente, unidade, _ = _skill_summary(skills_data)
    base_theme = (theme or "").strip() or "o tema da aula"
    bloom_name, bloom_verbs = _resolve_bloom_anchor(bloom_level)
    tone_txt = _tone_instruction(tone)
    _extra = (custom_prompt or kwargs.get("custom_prompt", "") or "").strip()
    _extra_block = f"\n- Instrução adicional do professor: {_sanitize_rag_input(_extra, max_chars=2000)}" if _extra else ""
    safe_rag = _sanitize_rag_input(rag_context or kwargs.get("custom_instructions", "") or "", max_chars=4000)

    system = (
        "Você é um especialista em planejamento pedagógico brasileiro e BNCC. "
        "Gere roteiros de aula práticos e bem sequenciados. "
        "Responda APENAS com JSON puro válido, sem markdown ou texto adicional."
    )
    prompt = f"""Gere um roteiro de aula (lesson plan simplificado) em PT-BR, em JSON válido.

- Tema: {base_theme}
- Nível de ensino: {education_level or 'Educação Básica'}
- Habilidade BNCC: [{code}] {habilidade}
- Componente: {componente} | Unidade temática/Eixo: {unidade}
- Duração: {duration} | Metodologia: {methodology}
- Tom de voz: {tone}. {tone_txt}
- Nível da Taxonomia de Bloom: {bloom_name} (verbos âncora: {', '.join(bloom_verbs)}). Objetivo, timeline e avaliação DEVEM priorizar esse nível cognitivo.{_extra_block}
{_rag_block(safe_rag)}

Estrutura JSON obrigatória:
{{
  "type": "lesson_plan",
  "title": "Título da aula",
  "objective": "Objetivo de aprendizagem mensurável",
  "materials": ["Material 1", "Material 2"],
  "timeline": [{{"time": "0-10 min", "teacher_action": "Ação do professor", "student_activity": "Atividade do estudante"}}],
  "formative_eval": "Descrição da avaliação formativa (ex.: ticket de saída)"
}}

Inclua no mínimo 3 momentos na timeline (abertura, desenvolvimento, fechamento).
Responda APENAS com JSON puro válido."""

    raw, engine = await _aexecute_universal_ai(prompt=prompt, system=system, temperature=0.7, provider=provider, **kwargs)
    parsed = _parse_material_json(raw or "")
    if isinstance(parsed, dict) and parsed.get("objective") and isinstance(parsed.get("timeline"), list) and parsed["timeline"]:
        parsed["type"] = "lesson_plan"
        parsed.setdefault("title", f"Roteiro de aula: {base_theme} ({code})")
        parsed.setdefault("materials", [])
        parsed.setdefault("formative_eval", "")
        parsed["_ai_engine"] = engine
        return parsed, engine
    logger.warning("[material-engine] IA indisponível/inválida p/ lesson_plan — usando fallback determinístico.")
    fallback = _fallback_lesson_script(base_theme, education_level, skills_data, bloom_level, duration, methodology)
    fallback["_ai_engine"] = "fallback/deterministic_bncc"
    return fallback, "fallback/deterministic_bncc"


async def generate_presentation_async(skills_data: Any = None, theme: str = "",
                                      education_level: str = "", tone: str = "neutro",
                                      bloom_level: str = "compreender", num_slides: int = 6,
                                      rag_context: str = "", provider: str = "auto",
                                      custom_prompt: str = "",
                                      **kwargs) -> Tuple[dict, str]:
    num_slides = _safe_int(num_slides, 6, 2, 15)
    code, habilidade, componente, unidade, _ = _skill_summary(skills_data)
    base_theme = (theme or "").strip() or "o tema da aula"
    bloom_name, bloom_verbs = _resolve_bloom_anchor(bloom_level)
    tone_txt = _tone_instruction(tone)
    _extra = (custom_prompt or kwargs.get("custom_prompt", "") or "").strip()
    _extra_block = f"\n- Instrução adicional do professor: {_sanitize_rag_input(_extra, max_chars=2000)}" if _extra else ""
    safe_rag = _sanitize_rag_input(rag_context or kwargs.get("custom_instructions", "") or "", max_chars=4000)

    system = (
        "Você é um designer instrucional especialista em BNCC e apresentações didáticas. "
        "Gere roteiros de slides claros, visuais e participativos. "
        "Responda APENAS com JSON puro válido, sem markdown ou texto adicional."
    )
    prompt = f"""Gere uma apresentação didática em PT-BR, em JSON válido, com EXATAMENTE {num_slides} slides.

- Tema: {base_theme}
- Nível de ensino: {education_level or 'Educação Básica'}
- Habilidade BNCC: [{code}] {habilidade}
- Componente: {componente} | Unidade temática/Eixo: {unidade}
- Tom de voz: {tone}. {tone_txt}
- Nível da Taxonomia de Bloom: {bloom_name} (verbos âncora: {', '.join(bloom_verbs)}). Os slides DEVEM priorizar esse nível cognitivo.{_extra_block}
{_rag_block(safe_rag)}

Estrutura JSON obrigatória:
{{
  "type": "presentation",
  "title": "Título da apresentação",
  "slides": [
    {{"number": 1, "title": "Título do slide", "bullets": ["Ponto 1", "Ponto 2"], "speaker_notes": "Notas para o professor"}}
  ]
}}

Gere EXATAMENTE {num_slides} slides (primeiro de abertura, último de fechamento com ticket de saída).
Responda APENAS com JSON puro válido."""

    raw, engine = await _aexecute_universal_ai(prompt=prompt, system=system, temperature=0.7, provider=provider, **kwargs)
    parsed = _parse_material_json(raw or "")
    if isinstance(parsed, dict) and isinstance(parsed.get("slides"), list) and parsed["slides"]:
        slides = [s for s in parsed["slides"] if isinstance(s, dict) and s.get("title")]
        if slides:
            parsed["type"] = "presentation"
            parsed.setdefault("title", f"Apresentação: {base_theme} ({code})")
            parsed["slides"] = slides[:num_slides]
            parsed["_ai_engine"] = engine
            return parsed, engine
    logger.warning("[material-engine] IA indisponível/inválida p/ presentation — usando fallback determinístico.")
    fallback = _fallback_presentation(base_theme, education_level, skills_data, bloom_level, num_slides)
    fallback["_ai_engine"] = "fallback/deterministic_bncc"
    return fallback, "fallback/deterministic_bncc"


# ---------------------------------------------------------------------------
# Função principal (dispatch)
# ---------------------------------------------------------------------------

async def generate_material_async(material_type: str = "exercises", skills_data: Any = None,
                                  theme: str = "", education_level: str = "",
                                  tone: str = "neutro", bloom_level: str = "compreender",
                                  num_questions: int = 5, num_slides: int = 6,
                                  duration: str = "1 Aula (50 min)",
                                  methodology: str = "Investigativa",
                                  rag_context: str = "", provider: str = "auto",
                                  num_options: int = 4, custom_prompt: str = "",
                                  **kwargs) -> Tuple[dict, str]:
    """Gera um material didático do tipo solicitado via IA (com fallback determinístico).

    Retorna tupla ``(material_dict, engine_name)``. ``material_dict`` sempre
    contém a chave ``"type"``.
    """
    normalized = (material_type or "").strip().lower()
    if normalized not in MATERIAL_TYPES:
        logger.warning(f"[material-engine] material_type inválido '{material_type}' — fallback para 'exercises'.")
        normalized = "exercises"

    clean_rag = _sanitize_rag_input(rag_context or "", max_chars=4000)
    custom_prompt = (custom_prompt or kwargs.pop("custom_prompt", "") or "").strip()
    if custom_prompt:
        custom_prompt = _sanitize_rag_input(str(custom_prompt), max_chars=2000)
    if kwargs.get("custom_instructions"):
        kwargs["custom_instructions"] = _sanitize_rag_input(str(kwargs["custom_instructions"]), max_chars=2000)
    num_options = _safe_int(num_options if num_options else kwargs.pop("num_options", 4), 4, 4, 5)
    num_questions = _safe_int(num_questions, 5, 1, 20)

    if normalized == "summary":
        material, engine = await generate_summary_async(
            skills_data=skills_data, theme=theme, education_level=education_level,
            tone=tone, bloom_level=bloom_level, rag_context=clean_rag,
            provider=provider, custom_prompt=custom_prompt, **kwargs,
        )
    elif normalized == "lesson_plan":
        material, engine = await generate_lesson_script_async(
            skills_data=skills_data, theme=theme, education_level=education_level,
            tone=tone, bloom_level=bloom_level, duration=duration,
            methodology=methodology, rag_context=clean_rag,
            provider=provider, custom_prompt=custom_prompt, **kwargs,
        )
    elif normalized == "presentation":
        material, engine = await generate_presentation_async(
            skills_data=skills_data, theme=theme, education_level=education_level,
            tone=tone, bloom_level=bloom_level, num_slides=num_slides,
            rag_context=clean_rag, provider=provider, custom_prompt=custom_prompt, **kwargs,
        )
    else:
        material, engine = await generate_exercises_async(
            skills_data=skills_data, theme=theme, education_level=education_level,
            tone=tone, bloom_level=bloom_level, num_questions=num_questions,
            rag_context=clean_rag, provider=provider, num_options=num_options,
            custom_prompt=custom_prompt, **kwargs,
        )

    if not isinstance(material, dict):
        material = {"type": normalized, "error": "Falha ao gerar material."}
    material["type"] = normalized
    return material, engine
