# -*- coding: utf-8 -*-
"""Fase 2: token de sessão da ponte Sheets aceito na API (IA/export).

O segredo é o mesmo das Script Properties (SEGREDO_SESSAO), via env
DOCENTEIA_SESSAO_SECRET. Sem ele, o token da conta não vale aqui.
"""
import asyncio
import base64
import hashlib
import hmac
import json
import time

import pytest

from app.core import auth


@pytest.fixture(autouse=True)
def _sem_rede_real(monkeypatch):
    """Nenhum teste desta suíte chama a ponte real.

    Sem esta trava, test_require_auth_aceita_token_da_ponte fazia HTTP
    para a ponte pública: passou com a ponte v5 (ação desconhecida,
    reserva assinatura+expiração) e quebrou no CI pós-merge quando a
    v6 entrou no ar recusando o token inventado. Teste que precisa da
    ponte simula _sessao_valida_na_ponte ou urlopen explicitamente.
    """

    def _bloqueado(*args, **kwargs):
        raise AssertionError(
            "teste de auth tentou chamar a rede real; "
            "simule _sessao_valida_na_ponte ou urlopen"
        )

    monkeypatch.setattr(auth.urllib.request, "urlopen", _bloqueado)
    auth._cache_revogacao.clear()
    yield
    auth._cache_revogacao.clear()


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
    # Ponte simulada aceitando a sessão: sem isto o teste chamava a
    # ponte real e dependia da versão publicada (v5 aceitava pela
    # reserva, v6 recusa token inventado e o CI quebrava).
    monkeypatch.setattr(auth, "_sessao_valida_na_ponte", lambda t, uid: True)
    from fastapi.security import HTTPAuthorizationCredentials

    cred = HTTPAuthorizationCredentials(
        scheme="Bearer", credentials=_token_ponte("segredo-de-teste", uid="prof-9")
    )
    assert asyncio.run(auth.require_auth(cred)) == "prof-9"


def test_require_auth_recusa_token_revogado_na_ponte(monkeypatch):
    monkeypatch.setenv("DOCENTEIA_SESSAO_SECRET", "segredo-de-teste")
    monkeypatch.delenv("EDUPLAN_AUTH_USERS", raising=False)
    monkeypatch.setattr(auth, "_sessao_valida_na_ponte", lambda t, uid: False)
    import pytest
    from fastapi import HTTPException
    from fastapi.security import HTTPAuthorizationCredentials

    cred = HTTPAuthorizationCredentials(
        scheme="Bearer", credentials=_token_ponte("segredo-de-teste", uid="prof-9")
    )
    with pytest.raises(HTTPException) as exc:
        asyncio.run(auth.require_auth(cred))
    assert exc.value.status_code == 401


def test_sessao_valida_na_ponte_sessao_invalida_e_cache(monkeypatch):
    import json as _json

    chamadas = []

    class Resp:
        def __enter__(self):
            return self

        def __exit__(self, *a):
            return False

        def read(self):
            return _json.dumps(
                {"ok": False, "erro": "sessao_invalida"}
            ).encode()

    def fake_urlopen(req, timeout=0):
        chamadas.append(req)
        return Resp()

    monkeypatch.setattr(auth.urllib.request, "urlopen", fake_urlopen)
    auth._cache_revogacao.clear()
    assert auth._sessao_valida_na_ponte("tok-revogado", "prof-1") is False
    # segunda chamada usa cache de 60s, sem nova ida à ponte
    assert auth._sessao_valida_na_ponte("tok-revogado", "prof-1") is False
    assert len(chamadas) == 1
    auth._cache_revogacao.clear()


def test_erros_das_rotas_sao_genericos():
    import pathlib

    for fp in pathlib.Path("app/routes").glob("*.py"):
        texto = fp.read_text(encoding="utf-8")
        assert "detail=f\"Erro" not in texto or "{e" not in texto, fp
        if fp.name != "ai.py":
            assert "detail=str(e)" not in texto, fp
