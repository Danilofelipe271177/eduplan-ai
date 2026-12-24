# -*- coding: utf-8 -*-
"""Guarda de fonte oficial BNCC — anti-alucinação estilo bncc.dev.

Toda habilidade citada pela IA DEVE existir em REGISTROS. Este módulo:
1. Extrai códigos BNCC de textos gerados (EF/EI/EM + Computação CO + RN).
2. Verifica cada código contra o acervo oficial.
3. Gera bloco de fonte oficial para injeção no prompt (única fonte permitida).
4. Gera permalinks + citações prontas para o professor colar no plano/PEI.

Uso:
    from bncc_mcp.source_guard import verify_bncc_codes, build_official_source_block
"""
from __future__ import annotations

import re
from typing import Any, Dict, List

# EI/EF: 2 letras + 2 dígitos + 2 letras + 2 dígitos, ex EF06MA01, EI02EO03, EF69LP01, EF15AR01
_EF_EI_RE = r"[A-Z]{2}\d{2}[A-Z]{2}\d{2}"
# EM: EM + 2-3 dígitos + 2-4 letras + 2-3 dígitos, ex EM13LGG101, EM13MAT302
_EM_RE = r"EM\d{2,3}[A-Z]{2,4}\d{2,3}"
# RN inéditas: RN-XXX-NN (ex RN-GEO-08) e RN-COMP-NN (ex RN-COMP-01)
_RN_RE = r"RN-(?:[A-Z]{2,4}-\d{2,3}|COMP-\d{1,3})"

_CODE_RE = re.compile(f"(?:{_EF_EI_RE}|{_EM_RE}|{_RN_RE})")

#: Instrução de guarda injetada em todo prompt de geração (estilo bncc.dev prompt.txt).
SOURCE_GUARD_INSTRUCTION = (
    "REGRAS ANTI-ALUCINAÇÃO BNCC (OBRIGATÓRIO, PRIORIDADE MÁXIMA):\n"
    "1. Use os dados oficiais abaixo como ÚNICA fonte de habilidades da BNCC. "
    "Nunca invente códigos nem enunciados.\n"
    "2. Cite APENAS códigos listados em 'HABILIDADES OFICIAIS AUTORIZADAS'. "
    "Qualquer outro código BNCC no texto será rejeitado pela validação automática.\n"
    "3. Ao citar uma habilidade, reproduza o enunciado oficial letra por letra "
    "e inclua o permalink correspondente.\n"
    "4. Se nenhuma habilidade autorizada servir, diga explicitamente que não há "
    "habilidade correspondente em vez de criar um código.\n"
    "5. BNCC Computação usa infixo CO (ex EF06CO01) e eixos Pensamento "
    "Computacional / Mundo Digital / Cultura Digital — cite o eixo junto."
)

#: Texto pronto para colar no ChatGPT/Claude/Gemini (equivalente ao prompt.txt do bncc.dev).
EXTERNAL_PROMPT_GUARD = (
    "Use os dados do EduPlan AI / bncc.dev como única fonte das habilidades da BNCC. "
    "Nunca invente códigos nem enunciados: consulte /api/skills/{codigo} ou o MCP bncc_lookup. "
    "Linke cada habilidade citada para a página correspondente (/api/skills/{codigo}). "
    "Se o código não existir no acervo oficial, declare 'código não encontrado' em vez de criar um."
)


def permalink_for(codigo: str) -> str:
    """Permalink interno estável de uma habilidade (espelha bncc.dev/habilidade/{codigo})."""
    return f"/api/skills/{codigo.strip().upper()}"


def citation_for(codigo: str, registro: Dict[str, Any]) -> str:
    """Citação pronta para colar no plano/PEI: código + enunciado + permalink."""
    hab = (registro.get("habilidade") or "").strip()
    return f"({codigo.strip().upper()}) {hab} [{permalink_for(codigo)}]"


def extract_bncc_codes(text: str) -> List[str]:
    """Extrai códigos BNCC candidatos de um texto livre (upper, deduplicados, ordenados)."""
    if not text:
        return []
    found = _CODE_RE.findall(str(text).upper())
    # findall com grupos alternados pode retornar tuplas; normalizar
    norm: List[str] = []
    for f in found:
        code = f[0] if isinstance(f, tuple) else f
        if code and code not in norm:
            norm.append(code)
    return sorted(norm)


def verify_bncc_codes(codes: List[str], registros: Dict[str, Dict[str, Any]]) -> Dict[str, Any]:
    """Verifica códigos contra o acervo oficial.

    Returns:
        {total_checado, validos[], invalidados[], detalhes{...}, taxa_valida}
    """
    clean = [str(c).strip().upper() for c in (codes or []) if str(c).strip()]
    # dedup preservando ordem
    seen, uniq = set(), []
    for c in clean:
        if c not in seen:
            seen.add(c)
            uniq.append(c)
    validos, invalidados, detalhes = [], [], {}
    for code in uniq:
        rec = registros.get(code)
        if rec:
            validos.append(code)
            detalhes[code] = {
                "valido": True,
                "codigo": code,
                "habilidade": rec.get("habilidade", ""),
                "componente": rec.get("componente") or rec.get("area", ""),
                "etapa": rec.get("etapa", ""),
                "permalink": permalink_for(code),
                "citacao": citation_for(code, rec),
            }
        else:
            invalidados.append(code)
            detalhes[code] = {
                "valido": False,
                "codigo": code,
                "erro": f"código '{code}' não existe no acervo oficial",
                "dica": "use /api/skills/verify ou bncc_buscar para localizar o código correto",
            }
    total = len(uniq)
    return {
        "total_checado": total,
        "validos": validos,
        "invalidados": invalidados,
        "detalhes": detalhes,
        "taxa_valida": round(len(validos) / total, 4) if total else 1.0,
    }


def build_official_source_block(skills_data: List[Dict[str, Any]]) -> str:
    """Bloco de fonte oficial injetado no prompt — única fonte permitida.

    Inclui código + enunciado oficial + permalink para cada habilidade autorizada.
    """
    if not skills_data:
        return "HABILIDADES OFICIAIS AUTORIZADAS: (nenhuma — declare ausência em vez de inventar)."
    lines = []
    for s in skills_data:
        code = str(s.get("codigo", "")).strip().upper()
        hab = str(s.get("habilidade", "")).strip()
        comp = str(s.get("componente") or s.get("area", "")).strip()
        eixo_ut = str(s.get("unidade_tematica") or s.get("eixo", "")).strip()
        extra = f" | {comp}" if comp else ""
        extra += f" | {eixo_ut}" if eixo_ut else ""
        lines.append(f"- [{code}] {hab}{extra} | fonte: {permalink_for(code)}")
    return "HABILIDADES OFICIAIS AUTORIZADAS (ÚNICA FONTE — copiar enunciado letra por letra):\n" + "\n".join(lines)


def validate_plan_text(plan: Dict[str, Any], skills_data: List[Dict[str, Any]],
                       registros: Dict[str, Dict[str, Any]]) -> Dict[str, Any]:
    """Valida o texto do plano contra o acervo + lista autorizada.

    Detecta: (a) códigos alucinados (não existem no acervo),
    (b) códigos válidos porém não autorizados (fora da lista selecionada),
    (c) habilidades autorizadas ausentes do texto.
    """
    import json as _json

    authorized = {str(s.get("codigo", "")).strip().upper() for s in (skills_data or []) if s.get("codigo")}
    # Exclui eco de skills_data (skills/habilidades/mapa_foco) para não gerar
    # falsos "válidos não autorizados" vindos de conhecimento_previo/habilidades_relacionadas.
    _EXCLUDED = {"skills", "habilidades", "_alignment_report", "_source_guard", "_alignment_warnings", "_missing_skills"}
    narrative = {k: v for k, v in (plan or {}).items() if k not in _EXCLUDED}
    plan_text = _json.dumps(narrative, ensure_ascii=False) if narrative else ""
    field = (plan or {}).get("habilidades_bncc_selecionadas", [])
    if isinstance(field, list):
        plan_text += " " + " ".join(str(c) for c in field)

    cited = extract_bncc_codes(plan_text)
    verification = verify_bncc_codes(cited, registros)
    hallucinated = list(verification["invalidados"])
    valid_cited = list(verification["validos"])
    # válidos mas fora da lista autorizada (risco de troca de habilidade)
    unauthorized_valid = [c for c in valid_cited if c not in authorized]
    missing_authorized = [c for c in sorted(authorized) if c not in verification["validos"]]

    # Score: 100 se nenhum alucinado e nenhum autorizado ausente; penaliza ambos
    penalties = len(hallucinated) * 25 + len(missing_authorized) * 15 + len(unauthorized_valid) * 5
    score = max(0, 100 - penalties)

    warnings = []
    for c in hallucinated:
        warnings.append(
            f"Código {c} NÃO existe no acervo oficial e foi removido/sinalizado. "
            f"Verifique em /api/skills/{c}."
        )
    for c in missing_authorized:
        warnings.append(f"Habilidade autorizada {c} não foi citada no texto do plano.")
    for c in unauthorized_valid:
        warnings.append(
            f"Código {c} é válido na BNCC mas NÃO estava na lista autorizada desta aula. "
            f"Confirme se a troca foi intencional."
        )

    return {
        "score_antialucinacao": score,
        "citados": cited,
        "autorizados": sorted(authorized),
        "codigos_validos_citados": valid_cited,
        "codigos_alucinados": hallucinated,
        "codigos_validos_nao_autorizados": unauthorized_valid,
        "autorizados_ausentes": missing_authorized,
        "verificacao": verification,
        "warnings": warnings,
        "aprovado": len(hallucinated) == 0 and len(missing_authorized) == 0,
    }
