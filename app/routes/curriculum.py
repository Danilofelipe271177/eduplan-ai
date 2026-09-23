# -*- coding: utf-8 -*-
"""
Rotas de Currículo, Habilidades e Busca Semântica BNCC.
"""
from typing import Optional, List
from fastapi import APIRouter, Response, Query, HTTPException, Depends
from bncc_mcp.server import REGISTROS, _norm
from bncc_mcp.semantic_search import normalize_text, expand_query_semantics
from app.core.rate_limiter import rate_limit

router = APIRouter(tags=["Currículo & BNCC"])


def _filtra_custom(items, etapa=None, componente=None, ano=None, apenas_foco=False):
    res = []
    for r in items:
        if etapa and _norm(etapa) not in _norm(r.get("etapa", "")):
            continue
        if componente:
            comp_norm = _norm(componente)
            r_comp = _norm(r.get("componente", ""))
            r_area = _norm(r.get("area", ""))
            if comp_norm not in r_comp and comp_norm not in r_area:
                continue
        if ano:
            ano_norm = _norm(ano)
            r_ano = _norm(r.get("ano_ou_faixa", ""))
            if ano_norm not in r_ano:
                continue
        if apenas_foco and not r.get("em_foco", False):
            continue
        res.append(r)
    return res


_semantic_cache: dict = {}


def _get_expanded(query: str):
    if query not in _semantic_cache:
        _semantic_cache[query] = expand_query_semantics(query)
        if len(_semantic_cache) > 200:
            oldest = list(_semantic_cache.keys())[0]
            del _semantic_cache[oldest]
    return _semantic_cache[query]


def _calc_semantic_match(query: str, skill: dict, expanded_data: tuple = None) -> float:
    q_norm = normalize_text(query)
    raw_terms = [t for t in q_norm.split() if len(t) > 2]
    if not raw_terms:
        return 0.0

    cod = skill.get("codigo", "").upper()
    if query.upper() == cod:
        return 1.0
    if query.upper() in cod:
        return 0.95

    if expanded_data is None:
        expanded_data = _get_expanded(query)
    expanded_str, expanded_terms = expanded_data
    hab_norm = normalize_text(skill.get("habilidade", ""))
    obj_norm = normalize_text(skill.get("objeto_conhecimento", ""))
    und_norm = normalize_text(skill.get("unidade_tematica", "") or skill.get("eixo", ""))
    cmp_norm = normalize_text(skill.get("componente", "") or skill.get("area", ""))

    full_text = f"{hab_norm} {obj_norm} {und_norm} {cmp_norm}"
    raw_matches = sum(1 for t in raw_terms if t in full_text)
    raw_ratio = raw_matches / len(raw_terms) if raw_terms else 0.0

    exp_matches = sum(1 for t in expanded_terms if isinstance(t, str) and t in full_text)
    exp_ratio = exp_matches / len(expanded_terms) if expanded_terms else 0.0

    field_bonus = 0.0
    if any(t in hab_norm for t in raw_terms):
        field_bonus += 0.20
    if any(t in obj_norm for t in raw_terms):
        field_bonus += 0.15
    if any(t in und_norm for t in raw_terms):
        field_bonus += 0.10
    if any(t in cmp_norm for t in raw_terms):
        field_bonus += 0.10

    score = (raw_ratio * 0.55) + (exp_ratio * 0.25) + field_bonus
    if score > 0.15:
        return round(min(0.98, 0.65 + (score * 0.33)), 4)
    elif score > 0:
        return round(min(0.64, 0.50 + score), 4)
    return 0.0


@router.get("/api/stats", dependencies=[Depends(rate_limit(120, 60))])
def get_stats(response: Response):
    response.headers["Cache-Control"] = "public, max-age=3600, s-maxage=86400, stale-while-revalidate=86400"
    etapas = {}
    componentes = {}
    foco_count = 0
    comp_count = 0
    rn_count = 0

    for r in REGISTROS.values():
        e = r.get("etapa") or "Outros"
        etapas[e] = etapas.get(e, 0) + 1
        c = r.get("componente") or r.get("area") or "Outros"
        componentes[c] = componentes.get(c, 0) + 1
        if r.get("em_foco"):
            foco_count += 1
        if "CO" in r.get("codigo", "") or r.get("tag") == "BNCC Computação":
            comp_count += 1
        if r.get("diretriz_rn") == True or "RN" in r.get("codigo", "") or r.get("tag") == "Diretrizes do RN":
            rn_count += 1

    return {
        "status": "success",
        "total_habilidades": len(REGISTROS),
        "total_foco": foco_count,
        "total_computacao": comp_count,
        "total_rn": rn_count,
        "por_etapa": etapas,
        "por_componente": componentes
    }


@router.get("/api/filters", dependencies=[Depends(rate_limit(120, 60))])
def get_filters(response: Response):
    response.headers["Cache-Control"] = "public, max-age=3600, s-maxage=86400, stale-while-revalidate=86400"
    etapas = set()
    componentes = set()
    anos = set()

    for r in REGISTROS.values():
        if r.get("etapa"):
            etapas.add(r["etapa"])
        if r.get("componente"):
            componentes.add(r["componente"])
        elif r.get("area"):
            componentes.add(r["area"])
        if r.get("ano_ou_faixa"):
            anos.add(r["ano_ou_faixa"])

    return {
        "status": "success",
        "etapas": sorted(list(etapas)),
        "componentes": sorted(list(componentes)),
        "anos": sorted(list(anos))
    }


@router.get("/api/skills", dependencies=[Depends(rate_limit(120, 60))])
def get_skills(
    response: Response,
    etapa: Optional[str] = Query(None),
    componente: Optional[str] = Query(None),
    ano: Optional[str] = Query(None),
    foco: bool = Query(False),
    q: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100)
):
    response.headers["Cache-Control"] = "public, max-age=1800, s-maxage=86400, stale-while-revalidate=86400"
    items = list(REGISTROS.values())
    filtered = _filtra_custom(items, etapa=etapa, componente=componente, ano=ano, apenas_foco=foco)
    if q:
        query_str = q.strip()
        expanded_data = _get_expanded(query_str)
        scored = []
        for r in filtered:
            score = _calc_semantic_match(query_str, r, expanded_data)
            if score > 0:
                item_copy = dict(r)
                item_copy["semantic_score"] = score
                item_copy["semanticMatch"] = int(score * 100)
                scored.append(item_copy)
        scored.sort(key=lambda x: (x["semantic_score"], x["codigo"]), reverse=True)
        filtered = scored

    total = len(filtered)
    start = (page - 1) * limit
    end = start + limit
    paginated = filtered[start:end]

    return {
        "status": "success",
        "total": total,
        "page": page,
        "limit": limit,
        "total_pages": (total + limit - 1) // limit if total > 0 else 1,
        "skills": paginated
    }


@router.get("/api/skills/{codigo}", dependencies=[Depends(rate_limit(120, 60))])
@router.get("/api/skill/{codigo}", dependencies=[Depends(rate_limit(120, 60))])
def get_skill_by_code(codigo: str, response: Response):
    response.headers["Cache-Control"] = "public, max-age=3600, s-maxage=86400, stale-while-revalidate=86400"
    cod = codigo.strip().upper()
    if cod in REGISTROS:
        return {"status": "success", "skill": REGISTROS[cod]}
    for k, v in REGISTROS.items():
        if _norm(k) == _norm(codigo):
            return {"status": "success", "skill": v}
    raise HTTPException(status_code=404, detail="Habilidade não encontrada")


@router.get("/api/semantic-search", dependencies=[Depends(rate_limit(120, 60))])
@router.post("/api/semantic-search", dependencies=[Depends(rate_limit(120, 60))])
def semantic_search(
    response: Response,
    q: str = Query("", description="Termo ou conceito pedagógico"),
    etapa: str = Query(""),
    componente: str = Query(""),
    ano: str = Query(""),
    apenas_foco: bool = Query(False),
    apenas_computacao: bool = Query(False),
    apenas_rn_comp: bool = Query(False),
    page: int = Query(1, ge=1),
    page_size: int = Query(18, ge=1, le=100)
):
    response.headers["Cache-Control"] = "public, max-age=1800, s-maxage=86400, stale-while-revalidate=86400"
    cands = _filtra_custom(REGISTROS.values(), etapa=etapa, componente=componente, ano=ano, apenas_foco=apenas_foco)
    if apenas_computacao:
        cands = [r for r in cands if "CO" in r.get("codigo", "") or r.get("componente") == "Computação"]
    if apenas_rn_comp:
        cands = [r for r in cands if r.get("diretriz_rn") == True or "RN" in r.get("codigo", "") or r.get("tag") == "Diretrizes do RN"]

    query_str = (q or "").strip()
    if query_str:
        expanded_data = _get_expanded(query_str)
        scored = []
        for r in cands:
            score = _calc_semantic_match(query_str, r, expanded_data)
            if score > 0:
                item_copy = dict(r)
                item_copy["semantic_score"] = score
                item_copy["semanticMatch"] = int(score * 100)
                scored.append(item_copy)
        scored.sort(key=lambda x: (x["semantic_score"], x["codigo"]), reverse=True)
        cands = scored
    else:
        cands = [dict(r, semantic_score=0.0, semanticMatch=0) for r in cands]
        cands.sort(key=lambda r: r["codigo"])

    total = len(cands)
    total_pages = (total + page_size - 1) // page_size if total > 0 else 1
    start = (page - 1) * page_size
    end = start + page_size
    paginated = cands[start:end]

    return {
        "total": total,
        "page": page,
        "page_size": page_size,
        "total_pages": total_pages,
        "query": query_str,
        "semantic_active": bool(query_str),
        "items": paginated
    }
