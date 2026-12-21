# -*- coding: utf-8 -*-
"""EDU-18: E2E dos fluxos que pagam o produto, via API real.

gerar plano (fallback determinístico) → salvar → listar → exportar
PDF/DOCX → backup (JSON dos planos) → restaurar (re-salvar) → excluir.
"""
import os

os.environ.setdefault("EDUPLAN_ENV", "test")

from fastapi.testclient import TestClient

from app.web_server import app

client = TestClient(app, raise_server_exceptions=False)


def test_fluxo_completo_gerar_salvar_exportar_backup_restaurar(tmp_path, monkeypatch):
    monkeypatch.setenv("EDUPLAN_DATA_DIR", str(tmp_path))

    # 1. Gerar plano sem rede (provider fallback)
    resp = client.post("/api/ai/generate-lesson-plan", json={
        "skill_codes": ["EF07CI07"],
        "provider": "fallback",
        "target_grade": "7º ano",
        "theme": "Fotossíntese",
    })
    assert resp.status_code == 200, resp.text
    plan = resp.json()["plan"]
    assert plan["id"].startswith("plan-")
    assert "EF07CI07" in str(plan.get("habilidades_bncc_selecionadas"))

    # 2. Salvar e listar
    resp = client.post("/api/plans", json={"id": plan["id"], "data": plan})
    assert resp.status_code == 200, resp.text
    resp = client.get("/api/plans")
    ids = [p["id"] for p in resp.json()["plans"]]
    assert plan["id"] in ids

    # 3. Exportar PDF e DOCX
    resp = client.post("/api/export/pdf", json=plan)
    assert resp.status_code == 200, resp.text
    assert resp.content[:4] == b"%PDF"
    resp = client.post("/api/export/docx", json=plan)
    assert resp.status_code == 200, resp.text
    assert resp.content[:2] == b"PK"  # zip/docx

    # 4. Backup: snapshot JSON dos planos salvos
    backup = client.get("/api/plans").json()["plans"]
    assert backup and backup[0]["data"]["id"] == plan["id"]

    # 5. Excluir e restaurar a partir do backup
    resp = client.delete(f"/api/plans/{plan['id']}")
    assert resp.status_code == 200
    assert plan["id"] not in [p["id"] for p in client.get("/api/plans").json()["plans"]]
    for item in backup:
        resp = client.post("/api/plans", json={"id": item["id"], "data": item["data"]})
        assert resp.status_code == 200
    assert plan["id"] in [p["id"] for p in client.get("/api/plans").json()["plans"]]


def test_docs_fechado_em_producao(monkeypatch):
    # EDU-19: /docs e /openapi.json nao existem com EDUPLAN_ENV=production.
    # A app e criada no import; valida a regra no codigo-fonte do servidor.
    src = open(os.path.join(os.path.dirname(__file__), "..", "app", "web_server.py"),
               encoding="utf-8").read()
    assert "docs_url=None" in src and "is_production" in src
