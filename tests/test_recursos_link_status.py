# -*- coding: utf-8 -*-
"""Verificação de links: três estados, exclusão da seleção e substituição."""
import json

import pytest

from app.services import recursos_catalog as rc


def _recurso(rid, **extra):
    base = {
        "id": rid, "tipo": "video", "titulo": f"Recurso {rid}",
        "url": f"https://example.org/{rid}", "fonte": "Fonte",
        "descricao": "desc", "disciplina": "Geografia",
        "serie_faixa": ["anos_finais"], "habilidades": ["EF07GE01"],
        "tags": ["mapas"],
    }
    base.update(extra)
    return base


@pytest.fixture()
def catalogo_status(tmp_path, monkeypatch):
    catalogo = {"version": 1, "recursos": [
        _recurso("ok-1"), _recurso("morto-1"), _recurso("vivo-1"),
        _recurso("novo-1"), _recurso("dica-1", tipo="dica", url=""),
    ]}
    status = {"version": 1, "checked_at": "2026-12-26", "recursos": {
        "ok-1": {"status": "ok", "verificado_em": "2026-12-26",
                 "ultima_tentativa": "2026-12-26", "http_status": 200},
        "morto-1": {"status": "quebrado", "ultima_tentativa": "2026-12-26",
                    "http_status": 404},
        "vivo-1": {"status": "inconclusivo", "ultima_tentativa": "2026-12-26",
                   "http_status": 403},
    }}
    cat = tmp_path / "catalogo.json"
    sta = tmp_path / "status.json"
    cat.write_text(json.dumps(catalogo), encoding="utf-8")
    sta.write_text(json.dumps(status), encoding="utf-8")
    monkeypatch.setattr(rc, "CATALOG_PATH", cat)
    monkeypatch.setattr(rc, "LINK_STATUS_PATH", sta)
    rc.reload_catalog()
    yield
    rc._CATALOG_CACHE = None
    rc._LINK_STATUS_CACHE = None


def test_tres_estados_sem_data_inventada(catalogo_status):
    por_id = {r["id"]: r for r in rc._entries()}
    assert rc.formatar_status_link(por_id["ok-1"]) == "✓ link conferido em 26/12/2026"
    assert rc.formatar_status_link(por_id["novo-1"]) == "link ainda não conferido"
    assert "link_verificado_em" not in por_id["novo-1"]
    assert rc.formatar_status_link(por_id["vivo-1"]) == "link ainda não conferido"
    assert rc.formatar_status_link(por_id["dica-1"]) == ""


def test_quebrado_fora_da_selecao_inconclusivo_fica(catalogo_status):
    ids = [r["id"] for r in rc.select_recursos("Geografia", "7º ano", ["EF07GE01"], "mapas", limit=10)]
    assert "morto-1" not in ids
    assert "vivo-1" in ids and "ok-1" in ids


def test_plano_salvo_substitui_quebrado_sem_quebrar(catalogo_status):
    resolvidos = rc.resolve_ids(["morto-1"])
    assert len(resolvidos) == 1
    assert resolvidos[0]["id"] != "morto-1"
    assert resolvidos[0]["link_substitui_id"] == "morto-1"
    assert rc.formatar_status_link(resolvidos[0]).startswith("link substituído em 26/12/2026")


def test_404_isolado_nao_aposenta_segundo_confirma():
    from scripts.verificar_links_recursos import confirmar_quebrado

    assert confirmar_quebrado("quebrado", 404, {}) == "inconclusivo"
    assert confirmar_quebrado(
        "quebrado", 404, {"status": "ok", "http_status": 200}) == "inconclusivo"
    assert confirmar_quebrado(
        "quebrado", 404,
        {"status": "inconclusivo", "http_status": 404}) == "quebrado"
    assert confirmar_quebrado(
        "quebrado", 410,
        {"status": "quebrado", "http_status": 410}) == "quebrado"
    # Vídeo privado/removido (oEmbed 401) confirma de primeira.
    assert confirmar_quebrado("quebrado", 401, {}) == "quebrado"
    assert confirmar_quebrado("ok", 200, {}) == "ok"


def test_confirmado_manual_nao_cai_por_404_de_robo(catalogo_status):
    from scripts.verificar_links_recursos import confirmar_quebrado

    anterior = {"status": "inconclusivo", "http_status": 404,
                "confirmado_manual_em": "2026-12-26",
                "verificado_em": "2026-12-26"}
    assert confirmar_quebrado("quebrado", 404, anterior) == "inconclusivo"
    # Card mostra a data da conferência manual, sem inventar data nova.
    recurso = {"url": "https://example.org/kaggle", "link_status": "inconclusivo",
               "link_verificado_em": "2026-12-26"}
    assert rc.formatar_status_link(recurso) == "✓ link conferido em 26/12/2026"


def test_status_real_cobre_catalogo_com_url():
    """Arquivo de status publicado cobre todos os recursos com URL."""
    catalogo = json.loads(rc.CATALOG_PATH.read_text(encoding="utf-8"))
    status = json.loads(rc.LINK_STATUS_PATH.read_text(encoding="utf-8"))
    com_url = {r["id"] for r in catalogo["recursos"] if r.get("url")}
    assert com_url <= set(status["recursos"])
    for rid in com_url:
        entry = status["recursos"][rid]
        assert entry["status"] in ("ok", "quebrado", "inconclusivo")
        if entry["status"] == "ok":
            assert entry["verificado_em"] == status["checked_at"]
