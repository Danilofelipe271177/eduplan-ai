# -*- coding: utf-8 -*-
"""Fase 2: token de sessão da ponte Sheets aceito na API (IA/export).

O segredo é o mesmo das Script Properties (SEGREDO_SESSAO), via env
DOCENTEIA_SESSAO_SECRET. Sem ele, o token da conta não vale aqui.
"""
import base64
import hashlib
import hmac
import json
import time

import asyncio

from app.core import auth


def _b64url(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode()


def _token_ponte(segredo: str, uid: str = "prof-1", exp_ms=None) -> str:
    payload = {
        "uid": uid,
        "iat": int(time.time() * 1000),
        "exp": exp_ms if exp_ms is not None else int(time.time() * 1000) + 3600_000,
        "tv": 1,
    }
    corpo = _b64url(json.dumps(payload).encode())
    sig = _b64url(hmac.new(segredo.encode(), corpo.encode(), hashlib.sha256).digest())
    return f"{corpo}.{sig}"


def test_token_da_ponte_valido_retorna_usuario(monkeypatch):
    monkeypatch.setenv("DOCENTEIA_SESSAO_SECRET", "segredo-de-teste")
    assert auth.verify_docenteia_token(_token_ponte("segredo-de-teste")) == "prof-1"


def test_token_da_ponte_com_segredo_errado_e_recusado(monkeypatch):
    monkeypatch.setenv("DOCENTEIA_SESSAO_SECRET", "segredo-de-teste")
    assert auth.verify_docenteia_token(_token_ponte("outro-segredo")) is None


def test_token_da_ponte_expirado_e_recusado(monkeypatch):
    monkeypatch.setenv("DOCENTEIA_SESSAO_SECRET", "segredo-de-teste")
    expirado = _token_ponte("segredo-de-teste", exp_ms=int(time.time() * 1000) - 1000)
    assert auth.verify_docenteia_token(expirado) is None


def test_sem_segredo_configurado_token_da_conta_nao_vale(monkeypatch):
    monkeypatch.delenv("DOCENTEIA_SESSAO_SECRET", raising=False)
    assert auth.verify_docenteia_token(_token_ponte("segredo-de-teste")) is None


def test_require_auth_aceita_token_da_ponte(monkeypatch):
    monkeypatch.setenv("DOCENTEIA_SESSAO_SECRET", "segredo-de-teste")
    monkeypatch.delenv("EDUPLAN_AUTH_USERS", raising=False)
    from fastapi.security import HTTPAuthorizationCredentials

    cred = HTTPAuthorizationCredentials(
        scheme="Bearer", credentials=_token_ponte("segredo-de-teste", uid="prof-9")
    )
    assert asyncio.run(auth.require_auth(cred)) == "prof-9"
