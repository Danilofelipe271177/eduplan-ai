# -*- coding: utf-8 -*-
"""
Campos estruturados do plano de aula compartilhados pelos geradores (DOCX/PDF).

A autoridade da cascata de componente/série é o frontend (plan-normalizer.js +
exports.js): disciplina > componente embutido em 'serie_componente' > 1ª skill
do acervo oficial > componente neutro. Estas funções replicam essa cascata no
backend para que DOCX e PDF imprimam EXATAMENTE o mesmo cabeçalho e a mesma
linha de auditoria `Habilidades: <códigos> — <componente>` (U+2014).
"""
from typing import Any, Dict, Optional

COMPONENTE_NEUTRO = 'Componente Curricular'
_SKILL_COMPONENT_INDEX: Optional[Dict[str, str]] = None


def skill_component_index() -> Dict[str, str]:
    """Índice código -> componente do acervo oficial de skills (carregado uma vez)."""
    global _SKILL_COMPONENT_INDEX
    if _SKILL_COMPONENT_INDEX is None:
        index: Dict[str, str] = {}
        try:
            from bncc_mcp.server import REGISTROS
            for codigo, rec in REGISTROS.items():
                if not isinstance(rec, dict):
                    continue
                componente = str(rec.get('componente') or rec.get('area') or '').strip()
                if codigo and componente:
                    index[str(codigo).strip()] = componente
        except Exception:
            index = {}
        _SKILL_COMPONENT_INDEX = index
    return _SKILL_COMPONENT_INDEX


def plan_skills(plan_data: Dict[str, Any]) -> list:
    """Cesta de skills do plano (códigos ou dicts), em qualquer um dos formatos aceitos.

    Mesma ordem de fontes do `cestaDoPlano` de exports.js:
    habilidades > skills > skill_codes > habilidades_bncc_selecionadas > basket.
    """
    skills = (plan_data.get('habilidades') or plan_data.get('skills')
              or plan_data.get('skill_codes') or plan_data.get('habilidades_bncc_selecionadas')
              or plan_data.get('basket') or [])
    if isinstance(skills, (list, tuple)):
        return list(skills)
    if isinstance(skills, str):
        return [skills]
    return []


def skill_codes(skills: list) -> list:
    """Códigos das skills da cesta, na ordem e sem repetir."""
    codigos: list = []
    for h in skills:
        if isinstance(h, dict):
            codigo = h.get('codigo') or h.get('código') or h.get('code')
        else:
            codigo = h
        codigo = str(codigo or '').strip()
        if codigo and codigo not in codigos:
            codigos.append(codigo)
    return codigos


def componente_from_serie_componente(serie_componente: Any) -> str:
    """Componente embutido em 'Série: Componente' ('' quando não há separador)."""
    texto = str(serie_componente or '').strip()
    if ':' not in texto:
        return ''
    return texto[texto.rfind(':') + 1:].strip()


def componente_from_skills(skills: list) -> str:
    """Componente da 1ª skill: campo próprio da skill ou lookup no acervo oficial."""
    index = None
    for h in skills:
        codigo = ''
        if isinstance(h, dict):
            proprio = str(h.get('componente') or h.get('area') or h.get('disciplina') or '').strip()
            if proprio:
                return proprio
            codigo = str(h.get('codigo') or h.get('código') or h.get('code') or '').strip()
        else:
            codigo = str(h or '').strip()
        if not codigo:
            continue
        if index is None:
            index = skill_component_index()
        achado = index.get(codigo)
        if achado:
            return achado
    return ''


def derive_componente(plan_data: Dict[str, Any]) -> str:
    """Componente curricular: disciplina > componente embutido > skills > neutro."""
    for campo in ('disciplina', 'componente', 'area'):
        valor = str(plan_data.get(campo) or '').strip()
        if valor:
            return valor
    embutido = componente_from_serie_componente(plan_data.get('serie_componente'))
    if embutido:
        return embutido
    return componente_from_skills(plan_skills(plan_data)) or COMPONENTE_NEUTRO


def resolve_serie_componente(plan_data: Dict[str, Any]) -> str:
    """Série/Componente do cabeçalho: nunca vazio, nunca ' - ', nunca componente fixo."""
    serie_comp = str(plan_data.get('serie_componente') or '').strip()
    if serie_comp:
        return serie_comp
    componente = derive_componente(plan_data)
    serie = str(plan_data.get('serie') or plan_data.get('ano') or '').strip()
    if serie and componente:
        return f'{serie} - {componente}'.strip(' -')
    return (serie or componente or COMPONENTE_NEUTRO).strip(' -') or COMPONENTE_NEUTRO


def audit_line_skills(plan_data: Dict[str, Any], componente: str) -> str:
    """Linha curta de conferência: códigos + componente (vazia sem skills)."""
    codigos = skill_codes(plan_skills(plan_data))
    if not codigos:
        return ''
    return f'Habilidades: {", ".join(codigos)} — {componente}'


def normalize_rubrica(rubrica: dict) -> dict:
    """Normaliza shapes reais: {rubrica:{rubrica:{dimensoes}}} / dimensao->criterio."""
    if not isinstance(rubrica, dict):
        return {}
    r = dict(rubrica)
    # Desembrulha {rubrica: {...}} aninhado
    while isinstance(r.get("rubrica"), dict) and ("criterios" in r.get("rubrica", {}) or "dimensoes" in r.get("rubrica", {})):
        r = r["rubrica"]
    dims = r.get("dimensoes") or []
    if dims and not r.get("criterios"):
        crits = []
        for d in dims:
            if isinstance(d, dict):
                crits.append({
                    "criterio": d.get("criterio") or d.get("dimensao") or "",
                    "peso": d.get("peso", ""),
                    "em_desenvolvimento": d.get("em_desenvolvimento", ""),
                    "basico": d.get("basico", ""),
                    "proficiente": d.get("proficiente", ""),
                    "avancado": d.get("avancado", ""),
                })
        r["criterios"] = crits
    # Normaliza chave dimensao -> criterio em path criterios
    for c in r.get("criterios", []) or []:
        if isinstance(c, dict) and not c.get("criterio") and c.get("dimensao"):
            c["criterio"] = c["dimensao"]
    return r


def as_list(value) -> list:
    """Normaliza valor para lista (aceita None, string única ou lista)."""
    if value is None:
        return []
    if isinstance(value, str):
        return [value] if value.strip() else []
    if isinstance(value, (list, tuple)):
        return list(value)
    return [value]
