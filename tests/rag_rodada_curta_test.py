# -*- coding: utf-8 -*-
"""Rodada curta do RAG (2026-12-23): piso de relevância, código BNCC,
chunks de capa e etapa inferida. Corpus real (índice em memória)."""
import pytest

from bncc_mcp.pdf_loader import extract_relevant_rag_context
from bncc_mcp.rag_index import _is_front_matter, get_rag_index, infer_query_filters


@pytest.fixture(scope="module")
def index():
    return get_rag_index()


def test_busca_sem_relacao_retorna_vazio(index):
    for q in ("receita de bolo de chocolate", "como trocar pneu de carro"):
        results, _, _, _ = index.search_fused(q, top_k=8)
        assert results == [], q
        plain, _, _ = index.search(q, top_k=8)
        assert plain == [], q


def test_busca_legitima_continua_encontrando(index):
    results, _, _, _ = index.search_fused(
        "pensamento computacional algoritmos", top_k=8
    )
    assert results and results[0]["score"] >= 0.12


def test_codigo_bncc_sozinho_encontra_habilidade(index):
    results, _, _, inferred = index.search_fused("EF08CI01", top_k=8)
    assert results
    top = results[0]
    assert top["match_type"] == "exact_code"
    assert "EF08CI01" in top["text"]
    assert "energia" in top["text"].lower()
    assert inferred["etapa"] == "EF"
    # E traz trechos do corpus relacionados, não só a habilidade
    assert len(results) > 1


def test_codigo_inexistente_nao_inventa(index):
    results, _, _, _ = index.search_fused("EF99ZZ99", top_k=8)
    assert all(r["match_type"] != "exact_code" for r in results)


def test_chunk_de_capa_fora_do_resultado(index):
    results, _, _, _ = index.search_fused(
        "caatinga domínios morfoclimáticos", top_k=8
    )
    sections = " ".join(str(r.get("section_title") or "") for r in results)
    assert "Governador" not in sections
    assert all(not _is_front_matter(
        next(c for c in index.chunks if c["chunk_id"] == r["chunk_id"])
    ) for r in results if r["doc_id"] != "bncc-habilidades")


def test_etapa_inferida_do_codigo_e_respeitada(index):
    assert infer_query_filters("EF08CI01")["etapa"] == "EF"
    assert infer_query_filters("EI03CO01")["etapa"] == "EI"
    assert infer_query_filters("EM13MAT101")["etapa"] == "EM"
    results, _, _, _ = index.search_fused(
        "frações números racionais", top_k=5, skill_hint="EF06MA10"
    )
    assert results[0]["match_type"] == "exact_code"
    # Chunk só de códigos EI não lidera quando a etapa é EF
    assert "Ei02" not in results[1]["text"][:40]


def test_upload_sem_relacao_devolve_vazio():
    doc = "Horta escolar: gotejamento no tomateiro e na alface. " * 20
    assert extract_relevant_rag_context(
        doc, query_or_skills="astronomia planetas", max_chars=3000
    ) == ""
    assert extract_relevant_rag_context(
        doc, query_or_skills="gotejamento tomate", max_chars=3000
    )
