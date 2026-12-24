# -*- coding: utf-8 -*-
"""Ponte RAG para a suíte promptfoo offline.

Processo persistente: lê uma consulta JSON por linha em stdin
({"q": ..., "top_k": 4, "skill_hint": "EF04CI04"}) e responde uma linha
JSON com os trechos do corpus oficial (mesmo search_fused da API).
O índice TF-IDF carrega uma única vez. Sem rede, sem chave de IA.
"""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))

from bncc_mcp.rag_index import get_rag_index  # noqa: E402


def main() -> None:
    index = get_rag_index()
    for line in sys.stdin:
        line = line.strip()
        if not line:
            continue
        try:
            payload = json.loads(line)
            results, _, _, _ = index.search_fused(
                payload.get("q", ""),
                top_k=int(payload.get("top_k", 4)),
                skill_hint=payload.get("skill_hint") or "",
            )
            out = {
                "results": [
                    {
                        "doc_id": r.get("doc_id"),
                        "page": r.get("page_number"),
                        "score": r.get("score"),
                        "match_type": r.get("match_type"),
                        "text": (r.get("text") or "")[:600],
                    }
                    for r in results
                ]
            }
        except Exception as exc:  # erro honesto, sem derrubar a ponte
            out = {"results": [], "error": str(exc)}
        sys.stdout.write(json.dumps(out, ensure_ascii=False) + "\n")
        sys.stdout.flush()


if __name__ == "__main__":
    main()
