# -*- coding: utf-8 -*-
"""Rotas de busca RAG (Hybrid Retrieval Index) sobre o corpus oficial."""
from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, Depends, Query

from app.core.auth import require_auth
from app.core.rate_limiter import rate_limit
from bncc_mcp.rag_index import get_rag_index

router = APIRouter(tags=["RAG"])


@router.get("/api/rag/search", dependencies=[Depends(rate_limit(60, 60))])
def rag_search(
    q: str = Query(..., min_length=1, max_length=500, description="Consulta textual ou codigo BNCC"),
    top_k: int = Query(8, ge=1, le=50),
    etapa: Optional[str] = Query(None, max_length=200),
    rede: Optional[str] = Query(None, max_length=200),
    doc_id: Optional[str] = Query(None, max_length=200),
    skill_hint: Optional[str] = Query(None, max_length=200, description="Codigo(s) BNCC p/ fusao RRF"),
    fused: bool = Query(True, description="Usar fusao RRF corpus+baseline"),
):
    index = get_rag_index()
    if fused:
        results, expanded_terms, elapsed_ms, inferred = index.search_fused(
            q, top_k=top_k, skill_hint=skill_hint or "",
            etapa=etapa, rede=rede, doc_id=doc_id,
        )
        return {
            "status": "success",
            "query": q,
            "skill_hint": skill_hint,
            "inferred_filters": inferred,
            "expanded_terms": expanded_terms,
            "total_results": len(results),
            "execution_time_ms": elapsed_ms,
            "results": results,
        }
    results, expanded_terms, elapsed_ms = index.search(
        q, top_k=top_k, etapa=etapa, rede=rede, doc_id=doc_id
    )
    return {
        "status": "success",
        "query": q,
        "expanded_terms": expanded_terms,
        "total_results": len(results),
        "execution_time_ms": elapsed_ms,
        "results": results,
    }


@router.post(
    "/api/rag/reindex",
    dependencies=[Depends(rate_limit(10, 60)), Depends(require_auth)],
)
def rag_reindex(owner: str = Depends(require_auth)):
    index = get_rag_index()
    index.reload()
    return {
        "status": "success",
        "total_chunks": index.count,
        "index_time_ms": index.index_time_ms,
        "reindexed_by": owner,
    }
