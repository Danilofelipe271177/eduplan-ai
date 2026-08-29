# -*- coding: utf-8 -*-
"""
Rotas de Documentos, Upload e Extração Estruturada de PDF (RAG).
"""
import uuid
from typing import Dict, Any, Optional
from pydantic import BaseModel
from fastapi import APIRouter, UploadFile, File, Form, HTTPException, Depends
from bncc_mcp.pdf_loader import PDFDocumentLoader
from app.core.rate_limiter import rate_limit

router = APIRouter(tags=["Documentos & RAG"])

rag_documents = {}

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
    content_bytes = await file.read()
    if len(content_bytes) > 25 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="Arquivo excede o limite de 25MB")

    filename = file.filename or "documento.pdf"
    doc_id = f"doc-{uuid.uuid4().hex[:8]}"

    if filename.lower().endswith(".pdf"):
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
        "extracted": extracted
    }


@router.post("/api/documents/extract", dependencies=[Depends(rate_limit(30, 60))])
def extract_document(req: ExtractRequest):
    if req.file_id and req.file_id in rag_documents:
        return {"status": "success", "extracted": rag_documents[req.file_id]["extracted"]}
    raise HTTPException(status_code=404, detail="Documento não encontrado")
