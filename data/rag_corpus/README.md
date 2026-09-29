# RAG Corpus — EduPlan BNCC (treino)

Corpus oficial chunkado, gerado **sem novas dependencias** (`bncc_mcp.pdf_loader.PDFDocumentLoader` + `SemanticChunker`).

## Re-gerar (idempotente)

```powershell
python scripts/ingest_treino_corpus.py --in "PDFs Treino" --out data/rag_corpus
```

Opcional: `--max-chars 500000` limita caracteres extraidos por documento.

## Artefatos

- `corpus_chunks.jsonl` — 1 linha por chunk (chunk_id, doc_id, titulo, etapa, rede, section_title, page_number, is_table, char_count, content).
- `corpus_meta.json` — versao, data ISO, docs, total_chunks, total_chars, sha256/paginas/tabelas/engine por doc.
- `corpus_index.json` — resumo leve dos docs (sem vetores).

Falhas isoladas de PDF geram `warning` no stderr e `status=error` no meta, sem abortar os demais.
Nao versiona vetores/embeddings — apenas texto + metadados.
