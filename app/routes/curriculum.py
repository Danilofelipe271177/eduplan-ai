# -*- coding: utf-8 -*-
"""
Rotas de Currículo, Habilidades e Busca Semântica BNCC.
"""
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Response

from app.core.rate_limiter import rate_limit
from app.core.text_utils import _norm, normalize_text
from bncc_mcp.semantic_search import expand_query_semantics
from bncc_mcp.server import REGISTROS, ensure_mapa_foco_fonte, fonte_oficial_for
from bncc_mcp.source_guard import (
    EXTERNAL_PROMPT_GUARD,
    citation_for,
    permalink_for,
    verify_bncc_codes,
)

router = APIRouter(tags=["Currículo & BNCC"])


def _score_and_rank_items(query_str: str, items: list, expanded_data: tuple | None = None) -> list:
    """Score items by semantic match and rank by score."""
    if not query_str:
        return items

    if expanded_data is None:
        expanded_data = _get_expanded(query_str)

    scored = []
    for r in items:
        score = _calc_semantic_match(query_str, r, expanded_data)
        if score > 0:
            item_copy = dict(r)
            item_copy["semantic_score"] = score
            item_copy["semanticMatch"] = int(score * 100)
            cod = r.get("codigo", "").upper()
            query_upper = query_str.upper()
            if query_upper == cod:
                item_copy["match_type"] = "exact_code"
            elif query_upper in cod:
                item_copy["match_type"] = "partial_code"
            else:
                item_copy["match_type"] = "semantic"
            scored.append(item_copy)
    scored.sort(key=lambda x: x["codigo"])
    scored.sort(key=lambda x: x["semantic_score"], reverse=True)
    return scored


_AREA_CROSS_MAP = {
    "fisica": "ciencias da natureza e suas tecnologias",
    "quimica": "ciencias da natureza e suas tecnologias",
    "biologia": "ciencias da natureza e suas tecnologias",
    "ciencias da natureza": "ciencias da natureza e suas tecnologias",
    "ciencias": "ciencias da natureza e suas tecnologias",
    "historia": "ciencias humanas e sociais aplicadas",
    "geografia": "ciencias humanas e sociais aplicadas",
    "sociologia": "ciencias humanas e sociais aplicadas",
    "filosofia": "ciencias humanas e sociais aplicadas",
    "lingua portuguesa": "linguagens e suas tecnologias",
    "arte": "linguagens e suas tecnologias",
    "educacao fisica": "linguagens e suas tecnologias",
    "lingua inglesa": "linguagens e suas tecnologias",
    "lingua espanhola": "linguagens e suas tecnologias",
    "matematica": "matematica e suas tecnologias",
}


def _filtra_custom(items, etapa=None, componente=None, ano=None, apenas_foco=False):
    from bncc_mcp.server import _ano_match as _mcp_ano_match
    res = []
    for r in items:
        if etapa and _norm(etapa) not in _norm(r.get("etapa", "")):
            continue
        if componente:
            comp_norm = _norm(componente)
            r_comp = _norm(r.get("componente", ""))
            r_area = _norm(r.get("area", ""))
            # Match if normalized component matches item component OR item area
            # Also check if normalized component is contained in normalized item component/area
            match = (comp_norm == r_comp or comp_norm == r_area or
                     comp_norm in r_comp or comp_norm in r_area)
            if not match:
                target_area = _AREA_CROSS_MAP.get(comp_norm)
                match = bool(target_area) and r_area == target_area
            if not match:
                continue
        if ano:
            if not _mcp_ano_match(r, ano):
                continue
        if apenas_foco and not r.get("em_foco", False):
            continue
        res.append(r)
    return res


import threading  # noqa: E402 -- cache semântico definido após as rotas de leitura
import time  # noqa: E402

_semantic_cache: dict = {}
_SEMANTIC_CACHE_TTL = 3600  # 1h
_SEMANTIC_CACHE_MAX = 200
_cache_lock = threading.Lock()


def _get_expanded(query: str):
    """Cache de expansão semântica com TTL + lock (B2: antes FIFO ingênuo sem TTL)."""
    now = time.time()
    with _cache_lock:
        entry = _semantic_cache.get(query)
        if entry and now - entry[1] < _SEMANTIC_CACHE_TTL:
            return entry[0]
        _semantic_cache.pop(query, None)
    expanded = expand_query_semantics(query)
    with _cache_lock:
        _semantic_cache[query] = (expanded, now)
        while len(_semantic_cache) > _SEMANTIC_CACHE_MAX:
            _semantic_cache.pop(next(iter(_semantic_cache)))
    return expanded


def _calc_semantic_match(query: str, skill: dict, expanded_data: tuple | None = None) -> float:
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
    _expanded_str, expanded_terms = expanded_data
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

    # EDU-10: score honesto, sem piso artificial. O valor é uma medida
    # interna de ordenação (0..1), não probabilidade nem percentual de
    # acerto; a UI exibe faixa qualitativa, não "%".
    score = (raw_ratio * 0.55) + (exp_ratio * 0.25) + field_bonus
    return round(min(1.0, score), 4)


@router.get("/api/stats", dependencies=[Depends(rate_limit(120, 60))])
def get_stats(response: Response):
    response.headers["Cache-Control"] = "public, max-age=3600, s-maxage=86400, stale-while-revalidate=86400"
    etapas = {}
    componentes = {}
    foco_count = 0
    comp_count = 0
    rn_count = 0
    fontes = {"bncc": 0, "bncc_computacao": 0, "rn": 0, "outras": 0}
    mapa_foco_fontes = {"reuna": 0, "eduplan_complementar": 0, "nao_informada": 0}

    for r in REGISTROS.values():
        e = r.get("etapa") or "Outros"
        etapas[e] = etapas.get(e, 0) + 1
        c = r.get("componente") or r.get("area") or "Outros"
        componentes[c] = componentes.get(c, 0) + 1
        if r.get("em_foco"):
            foco_count += 1
        if r.get("componente") == "Computação":
            comp_count += 1
        if r.get("diretriz_rn"):
            rn_count += 1
        # EDU-07: classificação só por campo explícito (`tag`), sem inferir.
        tag = str(r.get("tag") or "")
        if tag == "BNCC":
            fontes["bncc"] += 1
        elif tag == "BNCC Computação":
            fontes["bncc_computacao"] += 1
        elif tag.startswith("RN") or tag == "Diretrizes do RN":
            fontes["rn"] += 1
        else:
            fontes["outras"] += 1
        mf = r.get("mapa_foco") if isinstance(r.get("mapa_foco"), dict) else {}
        fonte_mf = str(mf.get("fonte") or "nao_informada")
        if fonte_mf not in mapa_foco_fontes:
            fonte_mf = "nao_informada"
        mapa_foco_fontes[fonte_mf] += 1

    return {
        "status": "success",
        "total_habilidades": len(REGISTROS),
        "em_foco_total": foco_count,
        "total_foco": foco_count,
        "total_computacao": comp_count,
        # camada RN sobreposta (diretriz_rn), nao e o total de registros RN
        "total_rn": rn_count,
        "total_camada_rn": rn_count,
        "fontes": fontes,
        "mapa_foco": {"em_foco": foco_count, "fontes_texto": mapa_foco_fontes},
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
    apenas_bncc: bool = Query(False),
    apenas_computacao: bool = Query(False),
    apenas_rn_comp: bool = Query(False),
    q: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    page_size: Optional[int] = Query(None, ge=1, le=100)
):
    response.headers["Cache-Control"] = "public, max-age=1800, s-maxage=86400, stale-while-revalidate=86400"

    effective_limit = page_size if page_size is not None else limit

    items = list(REGISTROS.values())
    filtered = _filtra_custom(items, etapa=etapa, componente=componente, ano=ano, apenas_foco=foco)
    if apenas_bncc:
        filtered = [r for r in filtered if r.get("tag") == "BNCC"]
    if apenas_computacao:
        filtered = [r for r in filtered if "CO" in r.get("codigo", "") or r.get("componente") == "Computação"]
    if apenas_rn_comp:
        filtered = [r for r in filtered if str(r.get("tag") or "").startswith("RN") or r.get("tag") == "Diretrizes do RN"]
    if q:
        query_str = q.strip()
        expanded_data = _get_expanded(query_str)
        filtered = _score_and_rank_items(query_str, filtered, expanded_data)

    total = len(filtered)
    start = (page - 1) * effective_limit
    end = start + effective_limit
    paginated = filtered[start:end]

    if not q:
        # EDU-10: sem busca nao ha relevancia; copia sem mutar REGISTROS.
        paginated = [dict(item, semantic_score=None, semanticMatch=None)
                     for item in paginated]

    return {
        "status": "success",
        "total": total,
        "page": page,
        "limit": effective_limit,
        "total_pages": (total + effective_limit - 1) // effective_limit if total > 0 else 1,
        "items": paginated
    }


@router.get("/api/skills/{codigo}", dependencies=[Depends(rate_limit(120, 60))])
@router.get("/api/skill/{codigo}", dependencies=[Depends(rate_limit(120, 60))])
def get_skill_by_code(codigo: str, response: Response):
    response.headers["Cache-Control"] = "public, max-age=3600, s-maxage=86400, stale-while-revalidate=86400"
    cod = codigo.strip().upper()
    found = None
    if cod in REGISTROS:
        found = REGISTROS[cod]
        cod = cod
    else:
        for k, v in REGISTROS.items():
            if _norm(k) == _norm(codigo):
                found = v
                cod = k
                break
    if found is None:
        raise HTTPException(status_code=404, detail="Habilidade não encontrada")
    skill = dict(found)
    ensure_mapa_foco_fonte(skill)
    skill["valido"] = True
    skill["permalink"] = permalink_for(cod)
    skill["citacao"] = citation_for(cod, found)
    skill["fonte_oficial"] = fonte_oficial_for(found)
    return {"status": "success", "skill": skill}


@router.get("/api/semantic-search", dependencies=[Depends(rate_limit(120, 60))])
@router.post("/api/semantic-search", dependencies=[Depends(rate_limit(120, 60))])
def semantic_search(
    response: Response,
    q: str = Query("", description="Termo ou conceito pedagógico", max_length=300),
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
        # Diretrizes RN = tag RN* (609 proprias); diretriz_rn e a camada
        # sobreposta (640) e nao define origem.
        cands = [r for r in cands if str(r.get("tag") or "").startswith("RN") or r.get("tag") == "Diretrizes do RN"]

    query_str = (q or "").strip()
    if query_str:
        expanded_data = _get_expanded(query_str)
        cands = _score_and_rank_items(query_str, cands, expanded_data)
    else:
        cands = [dict(r, semantic_score=None, semanticMatch=None) for r in cands]
        cands.sort(key=lambda r: r["codigo"])

    total = len(cands)
    total_pages = (total + page_size - 1) // page_size if total > 0 else 1
    start = (page - 1) * page_size
    end = start + page_size
    paginated = cands[start:end]

    expanded_terms = []
    if query_str:
        expanded_data = _get_expanded(query_str)
        if expanded_data and len(expanded_data) > 1:
            expanded_terms = expanded_data[1] if isinstance(expanded_data[1], list) else []

    return {
        "query": query_str,
        "expanded_terms": expanded_terms,
        "total_results": total,
        "total_pages": total_pages,
        "page": page,
        "page_size": page_size,
        "semantic_active": bool(query_str),
        "results": paginated
    }


@router.post("/api/skills/verify", dependencies=[Depends(rate_limit(120, 60))])
def verify_skills(payload: dict, response: Response):
    """Verifica códigos BNCC contra o acervo oficial (anti-alucinação estilo bncc.dev).

    Body: {"codes": ["EF06MA01", "EF99XX99"]}
    """
    response.headers["Cache-Control"] = "no-store"
    codes = payload.get("codes", payload.get("codigos", []))
    if isinstance(codes, str):
        codes = [codes]
    # L5: limitar volume de entrada (CPU/ReDoS)
    codes = [str(c)[:32] for c in (codes or [])][:200]
    result = verify_bncc_codes(list(codes), REGISTROS)
    return {"status": "success", **result}


@router.get("/api/bncc/prompt-guard", dependencies=[Depends(rate_limit(120, 60))])
def get_prompt_guard(response: Response):
    """Texto de guarda anti-alucinação para colar em ChatGPT/Claude/Gemini (prompt.txt do bncc.dev)."""
    response.headers["Cache-Control"] = "public, max-age=3600, s-maxage=86400"
    return {
        "status": "success",
        "prompt_guard": EXTERNAL_PROMPT_GUARD,
        "como_usar": [
            "1. Copie o texto de 'prompt_guard'.",
            "2. Cole no início da conversa com a IA.",
            "3. Peça planos/atividades; confira cada código em GET /api/skills/{CODIGO}.",
        ],
        "permalink_pattern": "/api/skills/{CODIGO}",
    }
