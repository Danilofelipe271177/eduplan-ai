# -*- coding: utf-8 -*-
"""
Rota pública Fale Conosco (formulário de contato).
"""
import logging
import re
import uuid
from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field, field_validator

from app.core.rate_limiter import rate_limit
from app.core.store import save_contact

logger = logging.getLogger("eduplan-ai.contact")

router = APIRouter(tags=["Contato"])

DESTINATION = "nate2direc@educar.rn.gov.br"
EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
PROTOCOL_RE = re.compile(r"^NATE-\d{8}-[0-9A-F]{8}$")


def _mask_email(email: str) -> str:
    """Mascara e-mail para log (ex.: j***@dominio.com). Nunca vaza endereço completo."""
    try:
        local, domain = email.split("@", 1)
        if not local:
            return "***@" + domain
        return f"{local[0]}***@{domain}"
    except Exception:
        return "***"


def _new_protocol() -> str:
    date = datetime.now(timezone.utc).strftime("%Y%m%d")
    suffix = uuid.uuid4().hex[:8].upper()  # EDU-04: 32 bits, colisão improvável
    return f"NATE-{date}-{suffix}"


class ContactIn(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    email: str = Field(..., min_length=3, max_length=254)
    subject: Optional[str] = Field(default="Dúvida pedagógica", max_length=60)
    message: str = Field(..., min_length=1, max_length=2000)
    page: Optional[str] = Field(default=None, max_length=500)
    website: Optional[str] = Field(default="", max_length=500)

    @field_validator("name")
    @classmethod
    def _validate_name(cls, v: str) -> str:
        v = (v or "").strip()
        if not v:
            raise ValueError("Nome não pode ser vazio")
        if len(v) > 120:
            raise ValueError("Nome excede 120 caracteres")
        return v

    @field_validator("email")
    @classmethod
    def _validate_email(cls, v: str) -> str:
        v = (v or "").strip()
        if not EMAIL_RE.match(v):
            raise ValueError("E-mail inválido")
        return v

    @field_validator("message")
    @classmethod
    def _validate_message(cls, v: str) -> str:
        v = (v or "").strip()
        if not v:
            raise ValueError("Mensagem não pode ser vazia")
        if len(v) > 2000:
            raise ValueError("Mensagem excede 2000 caracteres")
        return v

    @field_validator("page")
    @classmethod
    def _validate_page(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return None
        v = v.strip()
        return v or None

    @field_validator("website")
    @classmethod
    def _validate_website(cls, v: Optional[str]) -> str:
        return (v or "").strip()


@router.post("/api/contact", dependencies=[Depends(rate_limit(5, 3600))])
def submit_contact(payload: ContactIn):
    # Honeypot anti-spam: finge sucesso, não processa nem loga dados reais.
    if payload.website:
        return {"status": "success", "protocol": _new_protocol()}
    protocol = _new_protocol()
    # EDU-04: persiste ANTES de confirmar sucesso. Se não gravar, o
    # usuário recebe erro honesto em vez de protocolo de mensagem perdida.
    try:
        save_contact(
            protocol=protocol,
            name=payload.name,
            email=payload.email,
            subject=payload.subject or "",
            message=payload.message,
            page=payload.page or "",
        )
    except Exception:
        logger.exception("Falha ao persistir contato protocol=%s", protocol)
        raise HTTPException(
            status_code=503,
            detail="Não foi possível registrar sua mensagem agora. Tente novamente em instantes.",
        ) from None
    # Log sem nome/mensagem (dado pessoal fica só na tabela contacts).
    logger.info(
        "Contato recebido protocol=%s email=%s assunto=%s page=%s msg_len=%d",
        protocol,
        _mask_email(payload.email),
        (payload.subject or "")[:60],
        (payload.page or "")[:120],
        len(payload.message),
    )
    return {"status": "success", "protocol": protocol, "destination": DESTINATION}
