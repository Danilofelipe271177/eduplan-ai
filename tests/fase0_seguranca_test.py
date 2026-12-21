# -*- coding: utf-8 -*-
"""Regressões da Fase 0 (EDU-01 a EDU-05): segurança e deploy.

Cada teste aqui corresponde a um achado crítico/alto da auditoria de
2026-12-21. Se um deles voltar a falhar, a falha voltou.
"""
import re
import sqlite3

import pytest

from app.core import store
from app.core.auth import create_token, hash_password
from app.core.environment import is_production
from app.core.url_validator import get_safe_ollama_url


@pytest.fixture(autouse=True)
def _tmp_data(tmp_path, monkeypatch):
    monkeypatch.setenv("EDUPLAN_DATA_DIR", str(tmp_path))
    yield


@pytest.fixture()
def auth_headers(monkeypatch):
    users = ",".join(
        f"{name}:{hash_password('senha-' + name)}" for name in ("alice", "bob")
    )
    monkeypatch.setenv("EDUPLAN_AUTH_USERS", users)
    return {
        name: {"Authorization": f"Bearer {create_token(name)}"}
        for name in ("alice", "bob")
    }


# EDU-01 — SSRF no Fly -------------------------------------------------------

def test_is_production_reconhece_fly(monkeypatch):
    monkeypatch.delenv("EDUPLAN_ENV", raising=False)
    monkeypatch.delenv("VERCEL", raising=False)
    monkeypatch.setenv("FLY_APP_NAME", "bncc-eduplan-ai")
    assert is_production() is True


def test_ollama_url_do_cliente_ignorada_no_fly(monkeypatch):
    monkeypatch.setenv("FLY_APP_NAME", "bncc-eduplan-ai")
    monkeypatch.setenv("OLLAMA_URL", "https://ollama-do-operador.example.com")
    assert (
        get_safe_ollama_url("http://localhost:9999")
        == "https://ollama-do-operador.example.com"
    )
    assert (
        get_safe_ollama_url("https://servidor-do-atacante.example.com")
        == "https://ollama-do-operador.example.com"
    )


# EDU-02 — IDOR em documentos -------------------------------------------------

def test_documento_so_do_dono(client, auth_headers):
    up = client.post(
        "/api/documents/upload",
        files={"file": ("turma.txt", b"conteudo da turma da alice", "text/plain")},
        headers=auth_headers["alice"],
    )
    assert up.status_code == 200, up.text
    doc_id = up.json()["doc_id"]
    assert len(doc_id) > 20  # uuid completo, não enumerável

    # Outro usuário: 404 (não vaza existência), nem lê nem apaga.
    assert client.post(
        "/api/documents/extract", json={"file_id": doc_id},
        headers=auth_headers["bob"],
    ).status_code == 404
    assert client.delete(
        f"/api/documents/{doc_id}", headers=auth_headers["bob"]
    ).status_code == 404

    # Dona lê e apaga; depois some.
    ok = client.post(
        "/api/documents/extract", json={"file_id": doc_id},
        headers=auth_headers["alice"],
    )
    assert ok.status_code == 200
    assert "alice" in ok.json()["extracted"]["text"]
    assert client.delete(
        f"/api/documents/{doc_id}", headers=auth_headers["alice"]
    ).status_code == 200
    assert client.post(
        "/api/documents/extract", json={"file_id": doc_id},
        headers=auth_headers["alice"],
    ).status_code == 404


def test_documento_expira_e_e_expurgado():
    store.save_document("doc-ttl", "alice", "a.txt", "texto")
    conn = sqlite3.connect(store.get_db_path())
    conn.execute("UPDATE documents SET expires_at = 0 WHERE id = 'doc-ttl'")
    conn.commit()
    conn.close()
    assert store.get_document("doc-ttl") is None


def test_save_document_nao_sobrescreve_outro_dono():
    store.save_document("doc-x", "alice", "a.txt", "da alice")
    with pytest.raises(PermissionError):
        store.save_document("doc-x", "bob", "b.txt", "do bob")
    assert store.get_document("doc-x")["text"] == "da alice"


# EDU-03 — planos no backend ---------------------------------------------------

def test_planos_crud_por_dono(client, auth_headers):
    created = client.post(
        "/api/plans",
        json={"id": "plan-fase0", "data": {"id": "plan-fase0", "title": "Frações"}},
        headers=auth_headers["alice"],
    )
    assert created.status_code == 200, created.text

    mine = client.get("/api/plans", headers=auth_headers["alice"])
    assert mine.status_code == 200
    assert [p["id"] for p in mine.json()["plans"]] == ["plan-fase0"]
    assert mine.json()["plans"][0]["data"]["title"] == "Frações"

    # Bob não vê, não sobrescreve e o delete dele não apaga o da Alice.
    assert client.get("/api/plans", headers=auth_headers["bob"]).json()["plans"] == []
    assert client.post(
        "/api/plans",
        json={"id": "plan-fase0", "data": {"title": "roubado"}},
        headers=auth_headers["bob"],
    ).status_code == 403
    client.delete("/api/plans/plan-fase0", headers=auth_headers["bob"])
    assert len(client.get("/api/plans", headers=auth_headers["alice"]).json()["plans"]) == 1

    # Materials exige autenticação quando há usuários configurados.
    assert client.get("/api/materials").status_code == 401
    assert client.get("/api/materials", headers=auth_headers["alice"]).status_code == 200


# EDU-04 — contato persistido ---------------------------------------------------

def test_contato_persiste_antes_do_sucesso(client):
    resp = client.post("/api/contact", json={
        "name": "Professora Teste",
        "email": "prof@escola.rn.gov.br",
        "subject": "Dúvida pedagógica",
        "message": "Mensagem que não pode se perder.",
    })
    assert resp.status_code == 200, resp.text
    protocol = resp.json()["protocol"]
    assert re.match(r"^NATE-\d{8}-[0-9A-F]{8}$", protocol)
    saved = store.get_contact(protocol)
    assert saved is not None
    assert saved["message"] == "Mensagem que não pode se perder."


# EDU-05 — health real ------------------------------------------------------------

def test_health_reporta_checks(client):
    resp = client.get("/api/health")
    assert resp.status_code == 200, resp.text
    body = resp.json()
    assert body["status"] == "healthy"
    assert body["checks"]["skills"] >= 1700
    assert body["checks"]["database"] == "ok"
    assert body["checks"]["rag_corpus"] == "ok"
    assert body["checks"]["rubric"] == "ok"
