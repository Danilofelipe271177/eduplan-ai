# -*- coding: utf-8 -*-
"""Esqueleto de avaliação do RAG (hit@5 / MRR / precision@k) sobre tests/rag_golden.jsonl.

Uso baseline (motor TF-IDF em memória):
    python scripts/eval_rag.py
    -> gera docs/rag-evals/eval_rag_baseline.md

Uso com índice novo (TODO para o time de retrieval):
    from scripts.eval_rag import run_eval
    run_eval(search_fn=minha_busca, k=5, out_md="eval_rag_novo.md")

Contrato da função de busca injetável:
    search_fn(query: str, limit: int) -> list[dict]
    cada item com ao menos {"codigo": str, "text": str}
    onde "text" é o conteúdo pesquisável (habilidade + objeto + unidade).

TODO (índice novo):
- Trocar `baseline_search_fn` por backend vetorial novo mantendo o mesmo contrato.
- Comparar eval_rag_novo.md contra eval_rag_baseline.md (delta de hit@5/MRR).
"""
from __future__ import annotations

import json
import os
import re
import sys
import time

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if REPO_ROOT not in sys.path:
    sys.path.insert(0, REPO_ROOT)

GOLDEN_PATH = os.path.join(REPO_ROOT, "tests", "rag_golden.jsonl")

RE_COMP = re.compile(r"(EF\d{2}CO|EM13CO|EI\d{2}CO|RN-?COMP|COMP)", re.IGNORECASE)
RN_ORIGINS = ("Regional (RN)", "Estadual (RN)")


def classify_doc(code: str, rec: dict | None = None) -> str:
    """Mapeia um registro para uma das 5 categorias do golden.

    - rn-computacao: código de computação (EFxxCOxx/EM13COxx/EIxxCOxx/RN-COMP)
      + marcador RN (sufixo RN, prefixo RN ou origem Regional/Estadual RN).
    - bncc-computacao: código de computação sem marcador RN.
    - rn-em: currículo 'RN Ensino Médio' (ou origem RN + código EM13/RN* de EM).
    - rn-ef: demais marcadores RN.
    - bncc-geral: resto (BNCC nacional).
    """
    rec = rec or {}
    cu = (code or "").upper()
    cur = str(rec.get("curriculo") or "")
    ori = str(rec.get("origem") or "")
    is_comp = bool(RE_COMP.search(cu))
    is_rn = cu.endswith("RN") or cu.startswith("RN") or ori in RN_ORIGINS
    is_em = cur.startswith("RN Ensino M")
    if is_comp and is_rn:
        return "rn-computacao"
    if is_comp:
        return "bncc-computacao"
    if is_em:
        return "rn-em"
    if is_rn:
        return "rn-ef"
    return "bncc-geral"


def load_golden(path: str = GOLDEN_PATH) -> list[dict]:
    items = []
    with open(path, encoding="utf-8") as f:
        for ln, line in enumerate(f, 1):
            line = line.strip()
            if not line:
                continue
            obj = json.loads(line)
            assert {"id", "query", "skill_hint", "expected_doc", "expected_keywords"} <= set(obj), \
                f"linha {ln}: campos ausentes em {obj.get('id')}"
            assert isinstance(obj["expected_keywords"], list) and obj["expected_keywords"], \
                f"linha {ln}: expected_keywords vazio"
            items.append(obj)
    return items


def baseline_search_fn(query: str, limit: int = 5) -> list[dict]:
    """Backend baseline: BNCCSemanticEngine (TF-IDF em memória)."""
    from app.core.text_utils import normalize_text
    from bncc_mcp.semantic_search import get_semantic_engine

    engine = get_semantic_engine()
    res = engine.search(query, limit=limit)
    out = []
    for r in res.get("results", []):
        text = " ".join([
            str(r.get("codigo") or ""),
            str(r.get("habilidade") or ""),
            str(r.get("objeto_conhecimento") or ""),
            str(r.get("unidade_tematica") or ""),
        ])
        out.append({
            "codigo": r.get("codigo", ""),
            "text": text,
            "text_norm": normalize_text(text),
            "score": r.get("semantic_score"),
            "match_type": r.get("match_type"),
            "category": classify_doc(r.get("codigo", ""), r),
        })
    return out


def corpus_search_fn(query: str, limit: int = 5) -> list[dict]:
    """Backend corpus: RagIndex TF-IDF sobre data/rag_corpus/corpus_chunks.jsonl.

    Mapeia o contrato do eval:
      codigo   = chunk_id (único, rastreável)
      text     = titulo + section_title + content (pesquisável p/ keywords)
      category = doc_id (== expected_doc: bncc-geral, bncc-computacao,
                 rn-ef, rn-computacao, rn-em) — evita classify_doc falhar
                 no caso rn-em (doc_id "rn-em" não tem marcador de EM no código).
    """
    from app.core.text_utils import normalize_text
    from bncc_mcp.rag_index import get_rag_index

    index = get_rag_index()
    results, _expanded, _ms = index.search(query, top_k=limit)
    out = []
    for r in results:
        text = " ".join([
            str(r.get("titulo") or ""),
            str(r.get("section_title") or ""),
            str(r.get("text") or ""),
        ])
        out.append({
            "codigo": r.get("chunk_id", ""),
            "doc_id": r.get("doc_id", ""),
            "text": text,
            "text_norm": normalize_text(text),
            "score": r.get("score"),
            "match_type": r.get("match_type"),
            # doc_id do corpus == categoria do golden -> hit direto
            "category": r.get("doc_id", ""),
            "citation": r.get("citation", ""),
        })
    return out


def fused_search_fn(query: str, limit: int = 5, skill_hint: str = "") -> list[dict]:
    """Backend fundido (Ajuste 1): RRF corpus + baseline com skill_hint.

    Usa RagIndex.search_fused(query, skill_hint) para refletir o uso real
    (ai_engine envia códigos + instruções). Mantém o mesmo contrato do eval.
    """
    from app.core.text_utils import normalize_text
    from bncc_mcp.rag_index import get_rag_index

    index = get_rag_index()
    results, _expanded, _ms, _inf = index.search_fused(
        query, top_k=limit, skill_hint=skill_hint or ""
    )
    out = []
    for r in results:
        text = " ".join([
            str(r.get("titulo") or ""),
            str(r.get("section_title") or ""),
            str(r.get("text") or ""),
        ])
        out.append({
            "codigo": r.get("chunk_id", ""),
            "doc_id": r.get("doc_id", ""),
            "text": text,
            "text_norm": normalize_text(text),
            "score": r.get("score"),
            "match_type": r.get("match_type"),
            "category": r.get("doc_id", ""),
            "citation": r.get("citation", ""),
        })
    return out


BACKENDS = {
    "baseline": baseline_search_fn,
    "corpus": corpus_search_fn,
    "fused": fused_search_fn,
}

BACKEND_LABELS = {
    "baseline": "BNCCSemanticEngine.search (baseline, sem índice novo)",
    "corpus": "RagIndex.search (corpus data/rag_corpus/corpus_chunks.jsonl, 4270 chunks)",
    "fused": "RagIndex.search_fused (RRF corpus+baseline, skill_hint, boost rede/etapa)",
}


def _norm(s: str) -> str:
    from app.core.text_utils import normalize_text
    return normalize_text(s or "")


def eval_item(item: dict, search_fn, k: int = 5) -> dict:
    import inspect as _inspect

    t0 = time.perf_counter()
    try:
        _sig = _inspect.signature(search_fn)
        if "skill_hint" in _sig.parameters:
            hits = search_fn(item["query"], limit=k, skill_hint=item.get("skill_hint", "")) or []
        else:
            hits = search_fn(item["query"], limit=k) or []
    except TypeError:
        hits = search_fn(item["query"], limit=k) or []
    dt_ms = round((time.perf_counter() - t0) * 1000.0, 2)
    kw_norm = [_norm(w) for w in item["expected_keywords"]]

    ranks_with_kw = []
    for rank, h in enumerate(hits, 1):
        hay = h.get("text_norm") or _norm(h.get("text", ""))
        if any(kw and kw in hay for kw in kw_norm):
            ranks_with_kw.append(rank)

    first_rank = ranks_with_kw[0] if ranks_with_kw else None
    cats = [h.get("category") or classify_doc(h.get("codigo", "")) for h in hits]
    return {
        "id": item["id"],
        "query": item["query"],
        "expected_doc": item["expected_doc"],
        "top5": [h.get("codigo") for h in hits][:k],
        "top5_cats": cats[:k],
        "cat_hit_at_5": item["expected_doc"] in cats[:k],
        "kw_hit_at_5": bool(ranks_with_kw),
        "mrr": round(1.0 / first_rank, 4) if first_rank else 0.0,
        "first_kw_rank": first_rank,
        "precision_at_k": round(len(ranks_with_kw) / float(k), 4),
        "latency_ms": dt_ms,
        "top1_score": (hits[0].get("score") if hits else None),
        "top1_match": (hits[0].get("match_type") if hits else None),
    }


def run_eval(search_fn=None, k: int = 5, out_md: str = "docs/rag-evals/eval_rag_baseline.md",
             golden_path: str = GOLDEN_PATH, backend: str = "baseline") -> dict:
    search_fn = search_fn or BACKENDS.get(backend, baseline_search_fn)
    backend_label = BACKEND_LABELS.get(backend, backend)
    golden = load_golden(golden_path)
    per_item = [eval_item(it, search_fn, k=k) for it in golden]
    n = len(per_item)

    def mean(key):
        return round(sum(p[key] for p in per_item) / n, 4) if n else 0.0

    summary = {
        "n": n,
        "k": k,
        "cat_hit_at_5": round(sum(1 for p in per_item if p["cat_hit_at_5"]) / n, 4),
        "kw_hit_at_5": round(sum(1 for p in per_item if p["kw_hit_at_5"]) / n, 4),
        "mrr": mean("mrr"),
        "precision_at_k": mean("precision_at_k"),
        "avg_latency_ms": round(sum(p["latency_ms"] for p in per_item) / n, 2) if n else 0.0,
    }

    by_cat: dict[str, dict] = {}
    for p, g in zip(per_item, golden, strict=True):
        c = g["expected_doc"]
        by_cat.setdefault(c, {"n": 0, "cat_hit": 0, "kw_hit": 0, "mrr": 0.0})
        by_cat[c]["n"] += 1
        by_cat[c]["cat_hit"] += 1 if p["cat_hit_at_5"] else 0
        by_cat[c]["kw_hit"] += 1 if p["kw_hit_at_5"] else 0
        by_cat[c]["mrr"] += p["mrr"]
    for _c, v in by_cat.items():
        v["cat_hit_at_5"] = round(v["cat_hit"] / v["n"], 4)
        v["kw_hit_at_5"] = round(v["kw_hit"] / v["n"], 4)
        v["mrr"] = round(v["mrr"] / v["n"], 4)

    lines = []
    title = ("Baseline RAG — BNCCSemanticEngine (TF-IDF em memória)"
             if backend == "baseline"
             else f"Eval RAG — backend `{backend}` (RagIndex corpus)")
    lines.append(f"# {title}")
    lines.append("")
    lines.append(f"Golden: `tests/rag_golden.jsonl` (n={n}) | k={k} | "
                f"backend: `{backend_label}`")
    lines.append("")
    lines.append("## Resumo")
    lines.append("")
    lines.append(f"- cat_hit@{k} (categoria esperada no top-{k}): **{summary['cat_hit_at_5']}**")
    lines.append(f"- kw_hit@{k} (keyword esperada no top-{k}): **{summary['kw_hit_at_5']}**")
    lines.append(f"- MRR (primeira keyword): **{summary['mrr']}**")
    lines.append(f"- precision@{k} (fração do top-{k} com keyword): **{summary['precision_at_k']}**")
    lines.append(f"- latência média por query: **{summary['avg_latency_ms']} ms**")
    lines.append("")
    lines.append("## Por categoria esperada")
    lines.append("")
    lines.append("| categoria | n | cat_hit@5 | kw_hit@5 | MRR |")
    lines.append("|---|---|---|---|---|")
    for c in ("bncc-geral", "bncc-computacao", "rn-ef", "rn-computacao", "rn-em"):
        v = by_cat.get(c, {"n": 0, "cat_hit_at_5": 0.0, "kw_hit_at_5": 0.0, "mrr": 0.0})
        lines.append(f"| {c} | {v['n']} | {v['cat_hit_at_5']} | {v['kw_hit_at_5']} | {v['mrr']} |")
    lines.append("")
    lines.append("## Por item")
    lines.append("")
    lines.append(f"| id | query | esperado | cat_hit@5 | kw_hit@5 | MRR | P@{k} | top1 (score/match) | top5 |")
    lines.append("|---|---|---|---|---|---|---|---|---|")
    for p in per_item:
        top1 = f"{(p['top5'] or ['-'])[0]} ({p['top1_score']}/{p['top1_match']})"
        lines.append(f"| {p['id']} | {p['query']} | {p['expected_doc']} | "
                     f"{p['cat_hit_at_5']} | {p['kw_hit_at_5']} | {p['mrr']} | "
                     f"{p['precision_at_k']} | {top1} | {', '.join(p['top5'])} |")
    lines.append("")
    lines.append("> TODO índice novo: re-executar com o backend vetorial novo via "
                 "`run_eval(search_fn=...)` e comparar deltas contra este baseline.")
    lines.append("")

    out_path = out_md if os.path.isabs(out_md) else os.path.join(REPO_ROOT, out_md)
    with open(out_path, "w", encoding="utf-8") as f:
        f.write("\n".join(lines))
    return {"summary": summary, "by_category": by_cat, "items": per_item, "report": out_path}


if __name__ == "__main__":
    import argparse
    ap = argparse.ArgumentParser(description="Eval RAG golden (hit@5/MRR/P@k)")
    ap.add_argument("--backend", choices=["baseline", "corpus", "fused"], default="baseline")
    ap.add_argument("--k", type=int, default=5)
    ap.add_argument("--out-md", default=None)
    ap.add_argument("--golden", default=GOLDEN_PATH)
    args = ap.parse_args()
    default_out = ("docs/rag-evals/eval_rag_baseline.md" if args.backend == "baseline"
                   else "docs/rag-evals/eval_rag_depois.md")
    out = run_eval(search_fn=BACKENDS[args.backend], k=args.k,
                   out_md=args.out_md or default_out,
                   golden_path=args.golden, backend=args.backend)
    print(json.dumps(out["summary"], indent=2, ensure_ascii=False))
    print("report:", out["report"])
