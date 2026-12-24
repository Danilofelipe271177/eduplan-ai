# -*- coding: utf-8 -*-
"""
Rotas de Documentos, Upload e Extração Estruturada de PDF (RAG).
"""
import logging
import re
import time
import uuid
from collections import OrderedDict
from typing import Any, Dict, Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from pydantic import BaseModel

from app.core.auth import require_auth
from app.core.rate_limiter import rate_limit
from app.core.store import delete_document as delete_persisted_document
from app.core.store import get_document as get_persisted_document
from app.core.store import (
    purge_expired_documents,
    save_document,
)
from bncc_mcp.pdf_loader import PDFDocumentLoader

logger = logging.getLogger("eduplan-ai.documents")

router = APIRouter(tags=["Documentos & RAG"])


class TTLDict:
    """Dict com LRU eviction e TTL (time-to-live) para limitar uso de memória.

    - max_size: número máximo de entradas (default: 50)
    - ttl_seconds: tempo de vida em segundos (default: 7200 = 2h)
    """

    def __init__(self, max_size: int = 50, ttl_seconds: int = 7200):
        self._max_size = max_size
        self._ttl = ttl_seconds
        self._data: OrderedDict[str, tuple[Any, float]] = OrderedDict()

    def _evict_expired(self):
        now = time.time()
        expired = [k for k, (_, ts) in self._data.items() if now - ts > self._ttl]
        for k in expired:
            del self._data[k]

    def _evict_oldest(self):
        while len(self._data) > self._max_size:
            self._data.popitem(last=False)

    def __setitem__(self, key: str, value: Any):
        if key in self._data:
            del self._data[key]
        self._data[key] = (value, time.time())
        self._evict_oldest()

    def __getitem__(self, key: str) -> Any:
        value, ts = self._data[key]
        if time.time() - ts > self._ttl:
            del self._data[key]
            raise KeyError(key)
        self._data.move_to_end(key)
        return value

    def __contains__(self, key: str) -> bool:
        try:
            self[key]
            return True
        except KeyError:
            return False

    def __len__(self) -> int:
        self._evict_expired()
        return len(self._data)

    def get(self, key: str, default=None) -> Any:
        try:
            return self[key]
        except KeyError:
            return default

    @property
    def stats(self) -> Dict[str, int]:
        self._evict_expired()
        return {"total": len(self._data), "max_size": self._max_size, "ttl_seconds": self._ttl}


rag_documents = TTLDict(max_size=50, ttl_seconds=7200)


def _validate_pdf_magic_bytes(content_bytes: bytes) -> bool:
    """Valida se o conteudo comeca com o header PDF (%PDF)."""
    if len(content_bytes) < 5:
        return False
    header = content_bytes[:5]
    return header == b'%PDF-'


def _sanitize_filename(filename: str) -> str:
    """Remove caracteres perigosos do nome do arquivo."""
    filename = filename.replace("\\", "/").split("/")[-1]
    filename = re.sub(r'[^\w\-. ]', '', filename)
    filename = filename.strip(". ")
    if not filename:
        filename = "documento.pdf"
    return filename[:200]


def _extract_xlsx_markdown(content_bytes: bytes, filename: str = "planilha.xlsx") -> Dict[str, Any]:
    """Extrai planilhas .xlsx/.xls como markdown (evita lixo binário ZIP no RAG)."""
    try:
        import openpyxl
    except ImportError:
        raise HTTPException(status_code=400, detail="Planilha .xlsx não suportada neste ambiente (openpyxl ausente)") from None
    try:
        import io as _io
        wb = openpyxl.load_workbook(_io.BytesIO(content_bytes), read_only=True, data_only=True)
        ws = wb.active
        rows = list(ws.iter_rows(values_only=True))
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Planilha inválida ou ilegível: {e}") from None
    # Limitar para não estourar contexto RAG
    rows = [r for r in rows if any(c not in (None, "") for c in r)][:201]
    md_lines: list[str] = []
    for r in rows:
        md_lines.append("| " + " | ".join("" if c is None else str(c) for c in r) + " |")
    text = f"# {filename}\n\n" + "\n".join(md_lines)
    return {
        "text": text,
        "markdown": text,
        "pages": 1,
        "engine": "openpyxl",
        "tables_detected": 1 if rows else 0,
        "word_count": len(text.split()),
        "chars": len(text),
        "metadata": {"rows": len(rows), "sheet": getattr(ws, "title", "")},
    }


class ExtractRequest(BaseModel):
    file_id: Optional[str] = None
    filename: Optional[str] = "documento.pdf"


def _extract_pdf_markdown(content_bytes: bytes, filename: str = "documento.pdf") -> Dict[str, Any]:
    loader = PDFDocumentLoader(content_bytes, filename=filename)
    res = loader.extract_structured()
    text = res.get("conteudo_markdown", "")
    return {
        "text": text,
        "markdown": text,
        "pages": res.get("num_paginas", 1),
        "engine": res.get("estrategia_utilizada") or res.get("engine_extracao", "PDFDocumentLoader"),
        "tables_detected": res.get("tabelas_detectadas", 0),
        "word_count": len(text.split()),
        "chars": len(text),
        "metadata": res.get("metadados", {})
    }


@router.post("/api/documents/upload", dependencies=[Depends(rate_limit(30, 60)), Depends(require_auth)])
@router.post("/api/ai/upload-context", dependencies=[Depends(rate_limit(30, 60)), Depends(require_auth)])
async def upload_document(
    file: UploadFile = File(...),
    doc_type: str = Form("curriculum_context"),
    owner: str = Depends(require_auth),
):
    filename = _sanitize_filename(file.filename or "documento.pdf")

    # EDU-16: allowlist de extensoes e leitura em streaming com corte
    # em 10 MB (nao carrega arquivo gigante inteiro para so depois barrar).
    if not filename.lower().endswith((".pdf", ".xlsx", ".xls", ".txt", ".md", ".csv")):
        raise HTTPException(status_code=400, detail="Tipo de arquivo nao suportado (PDF, XLSX, TXT, MD ou CSV)")
    chunks, total = [], 0
    while True:
        chunk = await file.read(1024 * 1024)
        if not chunk:
            break
        total += len(chunk)
        if total > 10 * 1024 * 1024:
            raise HTTPException(status_code=413, detail="Arquivo excede o limite de 10MB")
        chunks.append(chunk)
    content_bytes = b"".join(chunks)

    doc_id = f"doc-{uuid.uuid4().hex}"  # EDU-02: 128 bits, não enumerável

    if filename.lower().endswith(".pdf"):
        if not _validate_pdf_magic_bytes(content_bytes):
            raise HTTPException(status_code=400, detail="Arquivo não é um PDF válido (magic bytes inválidos)")
        import asyncio as _asyncio
        extracted = await _asyncio.to_thread(_extract_pdf_markdown, content_bytes, filename)
        if extracted.get("pages", 0) > 200:
            raise HTTPException(status_code=400, detail="PDF excede o limite de 200 paginas")
        # Sinalizar PDF corrompido/ilegível em vez de poluir o RAG silenciosamente
        eng = str(extracted.get("engine", ""))
        txt = str(extracted.get("text", ""))
        if "fallback" in eng.lower() and ("corrupted" in txt.lower() or extracted.get("word_count", 0) < 3):
            extracted["quality_warning"] = "PDF corrompido ou ilegível — conteúdo parcial via fallback"
    elif filename.lower().endswith((".xlsx", ".xls")):
        import asyncio as _asyncio
        extracted = await _asyncio.to_thread(_extract_xlsx_markdown, content_bytes, filename)
    else:
        try:
            text = content_bytes.decode("utf-8")
        except Exception:
            text = content_bytes.decode("latin-1", errors="ignore")
        extracted = {
            "text": text,
            "markdown": text,
            "pages": 1,
            "engine": "plaintext",
            "tables_detected": 0,
            "word_count": len(text.split()),
            "chars": len(text),
            "metadata": {}
        }

    rag_documents[doc_id] = {
        "id": doc_id,
        "filename": filename,
        "doc_type": doc_type,
        "owner": owner or "anonymous",
        "extracted": extracted
    }

    # Chunking best-effort p/ RAG top-3 do upload: nunca quebra o upload.
    try:
        from bncc_mcp.pdf_loader import SemanticChunker
        _chunker = SemanticChunker(900)
        _chunks = _chunker.chunk_markdown(extracted.get("text", "") or "")
        rag_documents[doc_id]["chunks"] = [
            {"section": c.section_title, "page": c.page_number, "content": c.content}
            for c in _chunks[:200]
        ]
    except Exception as exc:
        logger.debug("índice RAG do documento falhou; upload segue: %s", exc)

    # Fase 2: persiste também no SQLite (L2); TTLDict segue como L1.
    # Best-effort: falha de disco nunca quebra o upload.
    try:
        save_document(doc_id, owner or "anonymous", filename, extracted.get("text", ""))
    except Exception as exc:
        logger.debug("persistência SQLite do documento falhou (best-effort): %s", exc)

    return {
        "status": "success",
        "doc_id": doc_id,
        "filename": filename,
        "extracted": extracted,
        "cache_stats": rag_documents.stats
    }


@router.get("/api/documents/cache-stats", dependencies=[Depends(rate_limit(30, 60)), Depends(require_auth)])
def get_cache_stats():
    return {"status": "success", "cache": rag_documents.stats}


@router.post("/api/documents/extract", dependencies=[Depends(rate_limit(30, 60)), Depends(require_auth)])
def extract_document(req: ExtractRequest, owner: str = Depends(require_auth)):
    """Extrai documento somente do próprio dono (EDU-02: anti-IDOR).

    Documento de outro usuário responde 404, igual a inexistente,
    para não vazar existência.
    """
    owner = owner or "anonymous"
    if req.file_id and req.file_id in rag_documents:
        entry = rag_documents[req.file_id]
        if entry.get("owner", "anonymous") == owner:
            return {"status": "success", "extracted": entry["extracted"]}
        raise HTTPException(status_code=404, detail="Documento não encontrado")
    # Fallback L2 (SQLite) quando L1 (TTLDict) expirou/evictou
    if req.file_id:
        try:
            purge_expired_documents()
            persisted = get_persisted_document(req.file_id)
        except Exception:
            persisted = None
        if persisted and persisted.get("owner", "anonymous") == owner:
            text = persisted.get("text", "")
            return {"status": "success", "extracted": {
                "text": text, "markdown": text,
                "pages": 1, "engine": "sqlite",
                "word_count": len(text.split()), "chars": len(text),
                "metadata": {"filename": persisted.get("filename", "")},
            }}
    raise HTTPException(status_code=404, detail="Documento não encontrado")


@router.delete("/api/documents/{doc_id}", dependencies=[Depends(rate_limit(30, 60)), Depends(require_auth)])
def delete_document(doc_id: str, owner: str = Depends(require_auth)):
    """Exclusão definitiva do documento do próprio dono (LGPD, EDU-02)."""
    owner = owner or "anonymous"
    removed = False
    entry = rag_documents.get(doc_id)
    if entry is not None and entry.get("owner", "anonymous") == owner:
        try:
            del rag_documents._data[doc_id]
        except KeyError:
            pass
        removed = True
    try:
        removed = delete_persisted_document(doc_id, owner) or removed
    except Exception as exc:
        logger.debug("remoção persistida do documento falhou; seguindo: %s", exc)
    if not removed:
        raise HTTPException(status_code=404, detail="Documento não encontrado")
    return {"status": "success", "deleted": doc_id}
