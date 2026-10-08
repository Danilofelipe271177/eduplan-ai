# -*- coding: utf-8 -*-
"""Task 5 (T2): cobertura P0 de app/core/store.py — jobs, plans, disk cache TTL."""
import time

import pytest

from app.core import store


@pytest.fixture()
def _tmp_data(monkeypatch, tmp_path):
    monkeypatch.setenv("EDUPLAN_DATA_DIR", str(tmp_path))
    return tmp_path


# -- jobs ---------------------------------------------------------------

def test_save_get_job_roundtrip(_tmp_data):
    saved = store.save_job("job-1", "plan", status="pending", payload={"a": 1})
    assert saved["id"] == "job-1"
    got = store.get_job("job-1")
    assert got is not None
    assert got["type"] == "plan"
    assert got["status"] == "pending"


def test_get_job_missing_returns_none(_tmp_data):
    assert store.get_job("inexistente") is None


def test_save_job_upsert_updates_status(_tmp_data):
    store.save_job("job-2", "export", status="pending")
    store.save_job("job-2", "export", status="done", result={"ok": True})
    got = store.get_job("job-2")
    assert got["status"] == "done"


def test_update_job_status_with_result(_tmp_data):
    store.save_job("job-3", "plan", status="pending")
    updated = store.update_job_status("job-3", "done", result={"plan_id": "p1"})
    assert updated is not None
    assert updated["status"] == "done"
    assert "p1" in updated["result"]


def test_update_job_status_without_result_keeps_result(_tmp_data):
    store.save_job("job-4", "plan", status="pending", result={"x": 1})
    updated = store.update_job_status("job-4", "running")
    assert updated["status"] == "running"


def test_update_job_status_missing_returns_none(_tmp_data):
    assert store.update_job_status("job-ghost", "done") is None

# -- plans --------------------------------------------------------------


def test_save_get_plan_roundtrip(_tmp_data):
    store.save_plan("plan-1", "alice", {"tema": "Frações"})
    got = store.get_plan("plan-1")
    assert got is not None
    assert got["owner"] == "alice"
    assert got["data"]["tema"] == "Frações"


def test_get_plan_missing_returns_none(_tmp_data):
    assert store.get_plan("plan-ghost") is None


def test_list_plans_filters_by_owner(_tmp_data):
    store.save_plan("plan-a", "alice", {"tema": "A"})
    store.save_plan("plan-b", "bob", {"tema": "B"})
    alice = store.list_plans(owner="alice")
    assert {p["id"] for p in alice} == {"plan-a"}
    all_plans = store.list_plans()
    assert {"plan-a", "plan-b"} <= {p["id"] for p in all_plans}


def test_save_plan_anonymous_owner_default(_tmp_data):
    store.save_plan("plan-anon", "", {"tema": "X"})
    got = store.get_plan("plan-anon")
    assert got["owner"] == "anonymous"


def test_delete_plan_idempotent(_tmp_data):
    # Inserir e excluir
    store.save_plan("plan-del", "alice", {"tema": "Teste de exclusao"})
    result = store.delete_plan("plan-del", "alice")
    assert result is True
    # Plano deve sumir da lista
    plans = store.list_plans(owner="alice")
    assert not any(p["id"] == "plan-del" for p in plans)


def test_delete_plan_nonexistent_idempotent(_tmp_data):
    # Excluir plano que nunca existiu — deve ser idempotente (retornar True)
    result = store.delete_plan("plan-never-existed", "alice")
    assert result is True


def test_delete_plan_wrong_owner(_tmp_data):
    store.save_plan("plan-other", "bob", {"tema": "Outro"})
    # Tentar excluir de outro dono — deve ser idempotente, não quebrar
    result = store.delete_plan("plan-other", "alice")
    assert result is True
    # O plano do bob ainda deve estar lá
    plans = store.list_plans(owner="bob")
    assert any(p["id"] == "plan-other" for p in plans)


# -- disk cache ---------------------------------------------------------

def test_set_get_cache_roundtrip(_tmp_data):
    store.set_cache("k1", {"v": 42}, ttl_seconds=60)
    assert store.get_cache("k1") == {"v": 42}


def test_get_cache_missing_returns_default(_tmp_data):
    assert store.get_cache("nope") is None
    assert store.get_cache("nope", default="dflt") == "dflt"


def test_get_cache_expired_returns_default(_tmp_data):
    store.set_cache("kexp", "valor", ttl_seconds=1)
    # força expiração manipulando o arquivo
    import json
    path = store._cache_path("kexp")
    with open(path, encoding="utf-8") as f:
        payload = json.load(f)
    payload["expires_at"] = time.time() - 10
    with open(path, "w", encoding="utf-8") as f:
        json.dump(payload, f)
    assert store.get_cache("kexp") is None


def test_get_cache_corrupted_returns_default(_tmp_data):
    store.set_cache("kbad", "x", ttl_seconds=60)
    with open(store._cache_path("kbad"), "w", encoding="utf-8") as f:
        f.write("{json corrompido!!!")
    assert store.get_cache("kbad", default="fallback") == "fallback"


def test_invalidate_cache(_tmp_data):
    store.set_cache("kdel", "x", ttl_seconds=60)
    store.invalidate_cache("kdel")
    assert store.get_cache("kdel") is None
    # invalidar chave inexistente não lança
    store.invalidate_cache("kdel-inexistente")
