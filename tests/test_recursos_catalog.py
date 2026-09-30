# -*- coding: utf-8 -*-
"""Contrato do catálogo de recursos digitais: canônico válido + espelhos sincronizados."""
import json
import os
import sys

import pytest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)

from scripts.build_recursos_catalog import (
    CANONICAL,
    DISCIPLINAS,
    MIRRORS,
    SERIES,
    TIPOS,
    validate_entry,
)

SKILLS_PATH = os.path.join(ROOT, "app", "static", "bncc_all_skills.json")


def load_catalog():
    if not os.path.exists(CANONICAL):
        pytest.skip("catálogo canônico ainda não gerado (rode scripts/build_recursos_catalog.py)")
    with open(CANONICAL, "r", encoding="utf-8-sig") as f:
        data = json.load(f)
    assert isinstance(data, dict), "canônico deve ser um objeto JSON"
    return data


def catalog_recursos():
    data = load_catalog()
    assert "recursos" in data, "canônico sem campo 'recursos'"
    assert isinstance(data["recursos"], list), "'recursos' deve ser lista"
    return data["recursos"]


def _rid(entry):
    return entry.get("id", "?") if isinstance(entry, dict) else "?"


def test_canonical_exists_json_and_shape():
    data = load_catalog()
    assert "version" in data, "canônico sem campo 'version'"
    assert isinstance(data["version"], int), "'version' deve ser inteiro"
    assert "recursos" in data, "canônico sem campo 'recursos'"
    assert isinstance(data["recursos"], list), "'recursos' deve ser lista"


def test_entries_follow_schema():
    errors = []
    for index, entry in enumerate(catalog_recursos()):
        errors.extend(
            f"recursos[{index}] ({_rid(entry)}): {msg}"
            for msg in validate_entry(entry)
        )
    assert not errors, f"Entradas inválidas: {errors[:20]}"


def test_mirrors_present():
    load_catalog()
    for mirror in MIRRORS:
        assert os.path.exists(mirror), f"espelho ausente: {mirror}"


def test_mirrors_byte_identical():
    load_catalog()
    with open(CANONICAL, "rb") as f:
        canonical_bytes = f.read()
    for mirror in MIRRORS:
        assert os.path.exists(mirror), f"espelho ausente: {mirror}"
        with open(mirror, "rb") as f:
            assert f.read() == canonical_bytes, f"espelho dessincronizado: {mirror}"


def test_ids_unique():
    ids = [_rid(entry) for entry in catalog_recursos()]
    dupes = sorted({rid for rid in ids if ids.count(rid) > 1})
    assert not dupes, f"ids duplicados: {dupes}"


def test_enums_valid():
    for entry in catalog_recursos():
        rid = _rid(entry)
        assert entry.get("tipo") in TIPOS, f"{rid}: tipo inválido {entry.get('tipo')!r}"
        assert entry.get("disciplina") in DISCIPLINAS, (
            f"{rid}: disciplina inválida {entry.get('disciplina')!r}"
        )
        serie = entry.get("serie_faixa")
        assert isinstance(serie, list) and serie, f"{rid}: serie_faixa vazia"
        for item in serie:
            assert item in SERIES, f"{rid}: serie_faixa inválida {item!r}"


def test_urls_https_or_empty_dica():
    for entry in catalog_recursos():
        rid = _rid(entry)
        url = entry.get("url", "")
        if url == "":
            assert entry.get("tipo") == "dica", f"{rid}: url vazia fora de 'dica'"
        else:
            assert isinstance(url, str) and url.startswith("https://"), (
                f"{rid}: url deve começar com https:// ({url!r})"
            )


def test_habilidades_existem_na_bncc():
    if not os.path.exists(SKILLS_PATH):
        pytest.skip("bncc_all_skills.json ausente")
    with open(SKILLS_PATH, "r", encoding="utf-8-sig") as f:
        skills = json.load(f)
    if isinstance(skills, dict):
        skills = skills.get("habilidades", skills.get("registros", []))
    codes = {
        str(skill.get("codigo")).strip()
        for skill in skills
        if isinstance(skill, dict) and skill.get("codigo")
    }
    missing = []
    for entry in catalog_recursos():
        for code in entry.get("habilidades") or []:
            if str(code).strip() not in codes:
                missing.append(f"{_rid(entry)}: {code}")
    assert not missing, f"Códigos inexistentes em bncc_all_skills.json: {missing}"
