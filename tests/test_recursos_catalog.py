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


# =============================================================================
# Metas do plano .opencode/plans/recursos-digitais-expansao.md (volume, cobertura
# de disciplinas/faixas, equilíbrio de tipos e habilidades distintas)
# =============================================================================

META_VOLUME_MINIMO = 240
META_MIN_DISCIPLINAS = 15
META_MIN_ENSINO_MEDIO = 100
META_MIN_EDUCACAO_INFANTIL = 15
META_MAX_PROPORCAO_VIDEO = 0.45
META_MIN_POR_TIPO = {"video": 100, "app": 40, "ferramenta": 50, "dica": 60}
META_MIN_HABILIDADES_DISTINTAS = 400
META_MIN_FRACAO_COM_HABILIDADE = 0.90


def _contagem_por(campo, itens):
    """Conta itens por valor de um campo string simples (ex.: tipo, disciplina)."""
    contagem = {}
    for entry in itens:
        valor = entry.get(campo)
        contagem[valor] = contagem.get(valor, 0) + 1
    return contagem


def _codigos_habilidades(itens):
    """Conjunto de códigos BNCC distintos declarados em todo o catálogo."""
    codigos = set()
    for entry in itens:
        for code in entry.get("habilidades") or []:
            codigos.add(str(code).strip())
    return codigos


def test_catalogo_alcancou_volume_minimo():
    """O catálogo ampliado precisa manter o volume mínimo prometido (>=240)."""
    total = len(catalog_recursos())
    assert total >= META_VOLUME_MINIMO, (
        f"catálogo com {total} itens, abaixo da meta de {META_VOLUME_MINIMO}"
    )


def test_catalogo_cobre_todas_as_disciplinas_do_enum():
    """Pelo menos 15 das 17 disciplinas do enum precisam ter itens no catálogo."""
    disciplinas = {
        entry.get("disciplina") for entry in catalog_recursos()
        if entry.get("disciplina")
    }
    assert len(disciplinas) >= META_MIN_DISCIPLINAS, (
        f"só {len(disciplinas)} disciplinas distintas presentes "
        f"(mínimo {META_MIN_DISCIPLINAS}); faltando: "
        f"{sorted(set(DISCIPLINAS) - disciplinas)}"
    )
    desconhecidas = sorted(disciplinas - set(DISCIPLINAS))
    assert not desconhecidas, f"disciplinas fora do enum: {desconhecidas}"


def test_cobertura_de_faixas():
    """Ensino Médio >=100 itens e Educação Infantil >=15 (novas faixas da meta)."""
    itens = catalog_recursos()
    por_faixa = {faixa: 0 for faixa in SERIES}
    for entry in itens:
        for faixa in entry.get("serie_faixa") or []:
            if faixa in por_faixa:
                por_faixa[faixa] += 1

    assert por_faixa["ensino_medio"] >= META_MIN_ENSINO_MEDIO, (
        f"apenas {por_faixa['ensino_medio']} itens com ensino_medio "
        f"(mínimo {META_MIN_ENSINO_MEDIO})"
    )
    assert por_faixa["educacao_infantil"] >= META_MIN_EDUCACAO_INFANTIL, (
        f"apenas {por_faixa['educacao_infantil']} itens com educacao_infantil "
        f"(mínimo {META_MIN_EDUCACAO_INFANTIL})"
    )


def test_video_nao_domina_o_catalogo():
    """Vídeo fica em <=45% e os 4 tipos do enum seguem com massa mínima."""
    itens = catalog_recursos()
    total = len(itens)
    por_tipo = _contagem_por("tipo", itens)

    for tipo in TIPOS:
        assert por_tipo.get(tipo, 0) >= META_MIN_POR_TIPO[tipo], (
            f"tipo '{tipo}' com {por_tipo.get(tipo, 0)} itens, "
            f"abaixo do mínimo de {META_MIN_POR_TIPO[tipo]}"
        )

    proporcao = por_tipo.get("video", 0) / total if total else 1.0
    assert proporcao <= META_MAX_PROPORCAO_VIDEO, (
        f"vídeo representa {proporcao:.1%} do catálogo "
        f"({por_tipo.get('video', 0)}/{total}), acima do teto de "
        f"{META_MAX_PROPORCAO_VIDEO:.0%}"
    )


def test_habilidades_distintas_acima_da_meta():
    """O catálogo inteiro precisa cobrir >=400 códigos BNCC distintos."""
    codigos = _codigos_habilidades(catalog_recursos())
    assert len(codigos) >= META_MIN_HABILIDADES_DISTINTAS, (
        f"só {len(codigos)} códigos distintos no catálogo, "
        f"abaixo da meta de {META_MIN_HABILIDADES_DISTINTAS}"
    )


def test_quase_todo_item_tem_habilidade():
    """Pelo menos 90% dos itens declaram habilidade BNCC (resto = pendência curatorial)."""
    itens = catalog_recursos()
    total = len(itens)
    com_habilidade = sum(1 for entry in itens if entry.get("habilidades"))
    fracao = com_habilidade / total if total else 0.0
    sem = sorted(
        _rid(entry) for entry in itens if not entry.get("habilidades")
    )

    assert fracao >= META_MIN_FRACAO_COM_HABILIDADE, (
        f"só {com_habilidade}/{total} itens ({fracao:.1%}) têm habilidades "
        f"(mínimo {META_MIN_FRACAO_COM_HABILIDADE:.0%}); sem habilidade: {sem}"
    )
