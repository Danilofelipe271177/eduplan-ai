# -*- coding: utf-8 -*-
"""
Rotas de Documentos, Upload e Extração Estruturada de PDF (RAG).
"""
import time
import uuid
import re
from collections import OrderedDict
from typing import Dict, Any, Optional
from pydantic import BaseModel
from fastapi import APIRouter, UploadFile, File, Form, HTTPException, Depends
from bncc_mcp.pdf_loader import PDFDocumentLoader
from app.core.rate_limiter import rate_limit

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

    def __delitem__(self, key: str):
        del self._data[key]

    def get(self, key: str, default=None) -> Any:
        try:
            return self[key]
        except KeyError:
            return default

    def pop(self, key: str, default=None) -> Any:
        try:
            val = self[key]
            del self._data[key]
            return val
        except KeyError:
            return default

    @property
    def stats(self) -> Dict[str, int]:
        self._evict_expired()
        return {"total": len(self._data), "max_size": self._max_size, "ttl_seconds": self._ttl}


rag_documents = TTLDict(max_size=15, ttl_seconds=7200)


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


class ExtractRequest(BaseModel):
    file_id: Optional[str] = None
    content_base64: Optional[str] = None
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


@router.post("/api/documents/upload", dependencies=[Depends(rate_limit(30, 60))])
@router.post("/api/ai/upload-context", dependencies=[Depends(rate_limit(30, 60))])
async def upload_document(
    file: UploadFile = File(...),
    doc_type: str = Form("curriculum_context")
):
    filename = _sanitize_filename(file.filename or "documento.pdf")

    content_bytes = await file.read()
    if len(content_bytes) > 10 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="Arquivo excede o limite de 10MB")

    doc_id = f"doc-{uuid.uuid4().hex[:8]}"

    if filename.lower().endswith(".pdf"):
        if not _validate_pdf_magic_bytes(content_bytes):
            raise HTTPException(status_code=400, detail="Arquivo não é um PDF válido (magic bytes inválidos)")
        extracted = _extract_pdf_markdown(content_bytes, filename)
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
        "extracted": extracted
    }

    return {
        "status": "success",
        "doc_id": doc_id,
        "filename": filename,
        "extracted": extracted,
        "cache_stats": rag_documents.stats
    }


@router.get("/api/documents/cache-stats", dependencies=[Depends(rate_limit(30, 60))])
def get_cache_stats():
    return {"status": "success", "cache": rag_documents.stats}


@router.post("/api/documents/extract", dependencies=[Depends(rate_limit(30, 60))])
def extract_document(req: ExtractRequest):
    if req.file_id and req.file_id in rag_documents:
        return {"status": "success", "extracted": rag_documents[req.file_id]["extracted"]}
    raise HTTPException(status_code=404, detail="Documento não encontrado")
