# -*- coding: utf-8 -*-
"""Regressões da Fase 1 (EDU-07 a EDU-11)."""
import os

os.environ.setdefault("EDUPLAN_ENV", "test")

from fastapi.testclient import TestClient

from app.core.privacy import minimize_personal_data
from app.web_server import app
from bncc_mcp.server import REGISTROS, ensure_mapa_foco_fonte, fonte_oficial_for

client = TestClient(app, raise_server_exceptions=False)


def test_stats_quebra_por_fonte_rotulada():
    data = client.get("/api/stats").json()
    fontes = data["fontes"]
    assert fontes["bncc"] + fontes["bncc_computacao"] + fontes["rn"] + fontes["outras"] == data["total_habilidades"]
    assert fontes["bncc"] == 1580
    assert fontes["bncc_computacao"] == 141
    assert fontes["rn"] == 609
    assert data["total_camada_rn"] == 640
    mf = data["mapa_foco"]["fontes_texto"]
    assert mf["nao_informada"] == 33  # antes inferidos como reuna
    assert data["mapa_foco"]["em_foco"] == 410


def test_fonte_mapa_foco_nao_inferida():
    rec = {"mapa_foco": {"objetivos_aprendizagem": "x", "comentarios": "y"}}
    ensure_mapa_foco_fonte(rec)
    assert rec["mapa_foco"]["fonte"] == "nao_informada"


def test_fonte_oficial_por_registro():
    assert "SEEC/RN" in fonte_oficial_for({"tag": "RN Ensino Médio"})
    assert "CNE/CEB" in fonte_oficial_for({"tag": "BNCC Computação"})
    assert fonte_oficial_for({"tag": "BNCC"}).startswith("BNCC (MEC)")


def test_skills_sem_busca_nao_muta_catalogo_nem_carimba_100():
    before = {c: dict(r) for c, r in list(REGISTROS.items())[:5]}
    data = client.get("/api/skills", params={"page": 1, "limit": 5}).json()
    assert all(item["semanticMatch"] is None for item in data["items"])
    for cod, rec in before.items():
        assert "semanticMatch" not in REGISTROS[cod] or REGISTROS[cod].get("semanticMatch") == rec.get("semanticMatch")


def test_score_sem_piso_artificial():
    from app.routes.curriculum import _calc_semantic_match
    skill = {"codigo": "EF07CI07", "habilidade": "fotossíntese plantas luz",
             "objeto_conhecimento": "", "unidade_tematica": "", "componente": "Ciências"}
    score = _calc_semantic_match("fotossíntese assunto inexistente xyzabc", skill)
    assert 0 < score < 0.65  # antes: piso de 65%


def test_minimizacao_remove_identificadores():
    out = minimize_personal_data("Aluno CPF 123.456.789-09, tel (84) 99999-8888, a@b.com, precisa de fonte ampliada")
    assert "123.456" not in out and "99999" not in out and "a@b.com" not in out
    assert "fonte ampliada" in out


def test_skill_forjada_nao_vira_fonte():
    # Sem auth configurada em teste, require_auth pode barrar; o que importa
    # é não gerar plano com habilidade inventada: resposta != 200 com plano.
    resp = client.post("/api/ai/generate-lesson-plan", json={
        "skills": [{"codigo": "XX99ZZ99", "habilidade": "inventada"}],
        "provider": "fallback",
    })
    assert resp.status_code in (401, 403, 404, 422)


def test_modelos_com_teto_de_campo():
    import pytest
    from pydantic import ValidationError

    from app.routes.ai import GeneratePlanRequest
    with pytest.raises(ValidationError):
        GeneratePlanRequest(classroom_description="x" * 2001)
    # chave enviada por cliente antigo é ignorada, não quebra
    req = GeneratePlanRequest(skill_codes=["EF07CI07"], gemini_key="segredo")
    assert not hasattr(req, "gemini_key")


def test_quota_e_idempotencia_store(tmp_path, monkeypatch):
    monkeypatch.setenv("EDUPLAN_DATA_DIR", str(tmp_path))
    from app.core.store import consume_ai_quota, get_idempotent_response, save_idempotent_response
    assert consume_ai_quota("prof", 2) is True
    assert consume_ai_quota("prof", 2) is True
    assert consume_ai_quota("prof", 2) is False
    assert get_idempotent_response("prof", "k1") is None
    save_idempotent_response("prof", "k1", {"status": "success"})
    assert get_idempotent_response("prof", "k1") == {"status": "success"}


def test_body_acima_do_limite_413():
    resp = client.post("/api/ai/generate-objectives",
                       content=b'{"theme":"' + b"x" * 600000 + b'"}',
                       headers={"Content-Type": "application/json"})
    assert resp.status_code == 413
