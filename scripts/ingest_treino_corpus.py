# -*- coding: utf-8 -*-
"""Ingestão oficial do corpus de treino EduPlan BNCC (Agente 1 — Ingestion Builder).

Uso:
    python scripts/ingest_treino_corpus.py --in "PDFs Treino" --out data/rag_corpus [--max-chars 500000]

- Extrai cada PDF via bncc_mcp.pdf_loader.PDFDocumentLoader.extract_structured()
- Ch unka via bncc_mcp.pdf_loader.SemanticChunker (sem novas dependencias)
- Idempotente: re-execucoes sobrescrevem os mesmos 3 artefatos de forma deterministica.
- Falha isolada: PDF com erro gera warning no stderr, registra status=error no meta,
  mas nao aborta os demais.
"""
from __future__ import annotations

import argparse
import datetime
import hashlib
import json
import sys
import unicodedata
from pathlib import Path

# Garante import de bncc_mcp quando executado como `python scripts/...`
# (nesse modo, sys.path[0] = scripts/, nao a raiz do projeto).
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))


def _norm(s: str) -> str:
    nfkd = unicodedata.normalize("NFKD", s or "")
    no_acc = "".join(c for c in nfkd if not unicodedata.combining(c))
    return no_acc.lower()


# (match_substring_normalizado, doc_id, titulo, etapa, rede)
DOC_CATALOG = [
    ("bncc-documento-final", "bncc-geral", "BNCC – Documento Final", "EI/EF/EM", "BNCC"),
    ("bncccomputaocompletodiagramado", "bncc-computacao", "BNCC – Computacao (Complemento)", "EF/EM", "BNCC"),
    ("curriculo ensino fundamental", "rn-ef", "Curriculo RN – Ensino Fundamental", "EF", "RN"),
    ("diretrizes curriculares do ensino de computacao", "rn-computacao", "Diretrizes de Computacao RN – Educacao Basica", "EF/EM", "RN"),
    ("referencial curricular ensino medio", "rn-em", "Referencial Curricular Potiguar – Ensino Medio", "EM", "RN"),
]

VERSION = "1.0.0"


def resolve_meta(pdf_name: str):
    key = _norm(pdf_name)
    for substr, doc_id, titulo, etapa, rede in DOC_CATALOG:
        if _norm(substr) in key:
            return {"doc_id": doc_id, "titulo": titulo, "etapa": etapa, "rede": rede}
    # Fallback: slug do nome do arquivo
    slug = "".join(c if c.isalnum() else "-" for c in key).strip("-")
    while "--" in slug:
        slug = slug.replace("--", "-")
    return {"doc_id": (slug[:60] or "doc"), "titulo": pdf_name, "etapa": "EF", "rede": "RN"}


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for blk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(blk)
    return h.hexdigest()


def main() -> int:
    ap = argparse.ArgumentParser(description="Ingere PDFs Treino -> data/rag_corpus (idempotente).")
    ap.add_argument("--in", dest="input_dir", default="PDFs Treino")
    ap.add_argument("--out", dest="output_dir", default="data/rag_corpus")
    ap.add_argument("--max-chars", dest="max_chars", type=int, default=500000)
    args = ap.parse_args()

    for _s in (sys.stdout, sys.stderr):
        try:
            _s.reconfigure(encoding="utf-8", errors="replace")
        except Exception:  # noqa: S110 -- reconfigure de encoding, best-effort
            pass

    # Lazy import: mantem CLI rapido e erro claro
    try:
        from bncc_mcp.pdf_loader import PDFDocumentLoader, SemanticChunker
    except Exception as e:  # pragma: no cover
        print(f"[ERROR] Nao foi possivel importar bncc_mcp.pdf_loader: {e}", file=sys.stderr)
        return 2

    in_dir = Path(args.input_dir)
    out_dir = Path(args.output_dir)
    if not in_dir.is_dir():
        print(f"[ERROR] Diretório de entrada nao encontrado: {in_dir}", file=sys.stderr)
        return 2
    out_dir.mkdir(parents=True, exist_ok=True)

    pdfs = sorted([p for p in in_dir.iterdir() if p.is_file() and p.suffix.lower() == ".pdf"])
    if not pdfs:
        print(f"[ERROR] Nenhum PDF encontrado em: {in_dir}", file=sys.stderr)
        return 2

    chunker = SemanticChunker()  # usa defaults atuais (target 1200 / max 2000)
    all_rows: list[dict] = []
    docs_meta: list[dict] = []
    total_chars = 0

    for pdf in pdfs:
        meta = resolve_meta(pdf.name)
        doc_id = meta["doc_id"]
        sha = sha256_file(pdf)
        try:
            loader = PDFDocumentLoader(str(pdf), max_chars=args.max_chars)
            struct = loader.extract_structured()
        except Exception as e:
            print(f"[WARN] {pdf.name}: falha ao instanciar/extrair ({e}); engine=fallback-error. Pulando p/ proximo.",
                  file=sys.stderr)
            docs_meta.append({
                "doc_id": doc_id, "titulo": meta["titulo"], "etapa": meta["etapa"],
                "rede": meta["rede"], "arquivo_origem": pdf.name, "sha256": sha,
                "paginas": 0, "tabelas": 0, "engine": "error",
                "status": "error", "chunks": 0, "chars": 0, "erro": str(e),
            })
            continue

        if not struct.get("sucesso"):
            print(f"[WARN] {pdf.name}: extracao retornou erro ({struct.get('erro')}); "
                  f"engine={struct.get('estrategia_utilizada', 'desconhecida')}. Pulando p/ proximo.",
                  file=sys.stderr)
            docs_meta.append({
                "doc_id": doc_id, "titulo": meta["titulo"], "etapa": meta["etapa"],
                "rede": meta["rede"], "arquivo_origem": pdf.name, "sha256": sha,
                "paginas": int(struct.get("num_paginas", 0) or 0),
                "tabelas": int(struct.get("tabelas_detectadas", 0) or 0),
                "engine": struct.get("estrategia_utilizada") or "desconhecida",
                "status": "error", "chunks": 0, "chars": 0,
                "erro": struct.get("erro"),
            })
            continue

        md = struct.get("conteudo_markdown", "") or ""
        engine = struct.get("estrategia_utilizada") or "desconhecida"
        paginas = int(struct.get("num_paginas", 0) or 0)
        tabelas = int(struct.get("tabelas_detectadas", 0) or 0)
        if struct.get("fallback_acionado"):
            print(f"[WARN] {pdf.name}: fallback acionado (engine={engine}); seguindo com conteudo parcial.",
                  file=sys.stderr)

        try:
            sem_chunks = chunker.chunk_markdown(md)
        except Exception as e:
            print(f"[WARN] {pdf.name}: falha no chunking ({e}); engine={engine}. Pulando p/ proximo.",
                  file=sys.stderr)
            docs_meta.append({
                "doc_id": doc_id, "titulo": meta["titulo"], "etapa": meta["etapa"],
                "rede": meta["rede"], "arquivo_origem": pdf.name, "sha256": sha,
                "paginas": paginas, "tabelas": tabelas, "engine": engine,
                "status": "error", "chunks": 0, "chars": 0, "erro": f"chunking: {e}",
            })
            continue

        doc_chars = 0
        for c in sem_chunks:
            content = (c.content or "").strip()
            if not content:
                continue
            row = {
                "chunk_id": f"{doc_id}-c{c.index:05d}",
                "doc_id": doc_id,
                "titulo": meta["titulo"],
                "etapa": meta["etapa"],
                "rede": meta["rede"],
                "section_title": c.section_title or "Geral",
                "page_number": int(getattr(c, "page_number", 1) or 1),
                "is_table": bool(getattr(c, "is_table", False)),
                "char_count": len(content),
                "content": content,
            }
            all_rows.append(row)
            doc_chars += len(content)

        total_chars += doc_chars
        docs_meta.append({
            "doc_id": doc_id, "titulo": meta["titulo"], "etapa": meta["etapa"],
            "rede": meta["rede"], "arquivo_origem": pdf.name, "sha256": sha,
            "paginas": paginas, "tabelas": tabelas, "engine": engine,
            "status": "success", "chunks": len([r for r in all_rows if r["doc_id"] == doc_id]),
            "chars": doc_chars,
        })
        print(f"[OK] {pdf.name} -> {doc_id}: {len([r for r in all_rows if r['doc_id'] == doc_id])} chunks, "
              f"{doc_chars} chars, {paginas} pags, {tabelas} tabelas, engine={engine}")

    # Ordenacao deterministica (idempotencia)
    all_rows.sort(key=lambda r: (r["doc_id"], r["chunk_id"]))
    docs_meta.sort(key=lambda d: d["doc_id"])

    chunks_path = out_dir / "corpus_chunks.jsonl"
    with open(chunks_path, "w", encoding="utf-8") as f:
        for r in all_rows:
            f.write(json.dumps(r, ensure_ascii=False) + "\n")

    meta_obj = {
        "versao": VERSION,
        "data_geracao": datetime.datetime.now(datetime.timezone.utc).isoformat(),
        "max_chars_por_doc": args.max_chars,
        "total_docs": len(docs_meta),
        "docs_sucesso": sum(1 for d in docs_meta if d["status"] == "success"),
        "total_chunks": len(all_rows),
        "total_chars": total_chars,
        "docs": docs_meta,
    }
    with open(out_dir / "corpus_meta.json", "w", encoding="utf-8") as f:
        json.dump(meta_obj, f, ensure_ascii=False, indent=2)

    index_obj = {
        "versao": VERSION,
        "total_docs": len(docs_meta),
        "total_chunks": len(all_rows),
        "total_chars": total_chars,
        "docs": [
            {"doc_id": d["doc_id"], "titulo": d["titulo"], "etapa": d["etapa"],
             "rede": d["rede"], "arquivo_origem": d["arquivo_origem"],
             "paginas": d["paginas"], "tabelas": d["tabelas"], "engine": d["engine"],
             "status": d["status"], "chunks": d["chunks"], "chars": d["chars"],
             "sha256": d["sha256"]}
            for d in docs_meta
        ],
    }
    with open(out_dir / "corpus_index.json", "w", encoding="utf-8") as f:
        json.dump(index_obj, f, ensure_ascii=False, indent=2)

    readme = (
        "# RAG Corpus — EduPlan BNCC (treino)\n\n"
        "Corpus oficial chunkado, gerado **sem novas dependencias** "
        "(`bncc_mcp.pdf_loader.PDFDocumentLoader` + `SemanticChunker`).\n\n"
        "## Re-gerar (idempotente)\n\n"
        "```powershell\n"
        'python scripts/ingest_treino_corpus.py --in "PDFs Treino" --out data/rag_corpus\n'
        "```\n\n"
        "Opcional: `--max-chars 500000` limita caracteres extraidos por documento.\n\n"
        "## Artefatos\n\n"
        "- `corpus_chunks.jsonl` — 1 linha por chunk "
        "(chunk_id, doc_id, titulo, etapa, rede, section_title, page_number, is_table, char_count, content).\n"
        "- `corpus_meta.json` — versao, data ISO, docs, total_chunks, total_chars, sha256/paginas/tabelas/engine por doc.\n"
        "- `corpus_index.json` — resumo leve dos docs (sem vetores).\n\n"
        "Falhas isoladas de PDF geram `warning` no stderr e `status=error` no meta, sem abortar os demais.\n"
        "Nao versiona vetores/embeddings — apenas texto + metadados.\n"
    )
    with open(out_dir / "README.md", "w", encoding="utf-8") as f:
        f.write(readme)

    print(f"[DONE] docs={len(docs_meta)} sucesso={meta_obj['docs_sucesso']} "
          f"chunks={len(all_rows)} chars={total_chars} -> {out_dir}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
