# -*- coding: utf-8 -*-
"""Task 5 (T2): cobertura P0 das rotas refine-field / generate-material (401/422).

CONCERNS (nomes do plano vs realidade):
- T5-2: plano diz "sem `field` → 422", mas o schema real é
  RefineFieldRequest.field_key (app/routes/ai.py). Teste usa field_key.
- T5-3: 401 só ocorre com EDUPLAN_AUTH_USERS configurado (fail-open em dev);
  por isso os testes de 401 usam a fixture _one_user.
- T5-4: GenerateMaterialRequest tem defaults em todos os campos, logo payload
  vazio NÃO gera 422; 422 é provocado com num_questions fora de [1, 20].
Só testa falhas pré-engine (401/422); caminho feliz chamaria o engine de IA.
"""
import pytest
from fastapi.testclient import TestClient

from app.core.auth import create_token, hash_password
from app.core.rate_limiter import limiter
from app.web_server import app


@pytest.fixture()
def client():
    return TestClient(app)


@pytest.fixture(autouse=True)
def _clean_ratelimit():
    limiter._records.clear()
    yield
    limiter._records.clear()


@pytest.fixture()
def _one_user(monkeypatch):
    pwd = "s3nha-forte-123"
    cred = hash_password(pwd)
    monkeypatch.setenv("EDUPLAN_AUTH_USERS", f"alice:{cred}")
    return {"username": "alice", "password": pwd}


@pytest.fixture()
def _auth_headers(_one_user):
    return {"Authorization": f"Bearer {create_token('alice')}"}


# -- refine-field ---------------------------------------------------------

def test_refine_field_without_token_is_401(client, _one_user):
    r = client.post("/api/ai/refine-field", json={
        "field_key": "visao_geral", "current_value": "x", "instruction": "melhore",
    })
    assert r.status_code == 401


def test_refine_field_missing_field_key_is_422(client, _auth_headers):
    r = client.post("/api/ai/refine-field", json={
        "current_value": "x", "instruction": "melhore",
    }, headers=_auth_headers)
    assert r.status_code == 422


def test_refine_field_empty_body_is_422(client, _auth_headers):
    r = client.post("/api/ai/refine-field", json={}, headers=_auth_headers)
    assert r.status_code == 422


# -- generate-material ----------------------------------------------------

def test_generate_material_without_token_is_401(client, _one_user):
    r = client.post("/api/ai/generate-material", json={"material_type": "exercises"})
    assert r.status_code == 401


def test_generate_material_num_questions_out_of_range_is_422(client, _auth_headers):
    r = client.post("/api/ai/generate-material", json={"num_questions": 99},
                    headers=_auth_headers)
    assert r.status_code == 422
    r2 = client.post("/api/ai/generate-material", json={"num_questions": 0},
                     headers=_auth_headers)
    assert r2.status_code == 422
