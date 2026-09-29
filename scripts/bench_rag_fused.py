# -*- coding: utf-8 -*-
"""Micro-benchmark: search puro vs search_fused em 20 queries golden.

Uso: python scripts/bench_rag_fused.py
"""
from __future__ import annotations

import json
import statistics
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

GOLDEN = Path(__file__).resolve().parent.parent / "tests" / "rag_golden.jsonl"


def main() -> None:
    from bncc_mcp.rag_index import get_rag_index

    rows = [json.loads(line) for line in GOLDEN.open(encoding="utf-8") if line.strip()][:20]
    ix = get_rag_index()
    ix.search("warmup")  # warmup

    pure, fused = [], []
    for row in rows:
        q, hint = row["query"], row.get("skill_hint", "")
        t0 = time.perf_counter()
        ix.search(q, top_k=8)
        pure.append((time.perf_counter() - t0) * 1000.0)
        t0 = time.perf_counter()
        ix.search_fused(q, top_k=8, skill_hint=hint)
        fused.append((time.perf_counter() - t0) * 1000.0)

    mp, mf = statistics.mean(pure), statistics.mean(fused)
    print(f"queries={len(rows)}")
    print(f"search       avg={mp:.1f}ms p95={sorted(pure)[int(len(pure)*0.95)]:.1f}ms")
    print(f"search_fused avg={mf:.1f}ms p95={sorted(fused)[int(len(fused)*0.95)]:.1f}ms")
    print(f"overhead_fused={mf-mp:+.1f}ms ({mf/max(mp,1e-9):.2f}x)")


if __name__ == "__main__":
    main()
