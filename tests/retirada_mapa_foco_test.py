# -*- coding: utf-8 -*-
"""Trava da retirada do Mapa de Foco (escopo B, decisão de Danilo em
2027-01-01): priorização e textos `fonte=reuna` fora; conteúdo
complementar do projeto fica como `conteudo_complementar`; contagens
oficiais e espelhos do catálogo intactos.
"""
import csv
import hashlib
import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CATALOGO = os.path.join(ROOT, "app", "static", "bncc_all_skills.json")
ESPELHOS = [
    os.path.join(ROOT, "public", "static", "bncc_all_skills.json"),
    os.path.join(ROOT, "static", "bncc_all_skills.json"),
]
RN_JSONS = [
    os.path.join(ROOT, "bncc_mcp", "data", "diretrizes_rn.json"),
    os.path.join(ROOT, "bncc_mcp", "data", "diretrizes_rn_ineditas.json"),
]
CSV_FALLBACK = os.path.join(ROOT, "bncc_mcp", "data", "bncc_habilidades.csv")


def _catalogo():
    with open(CATALOGO, encoding="utf-8") as f:
        return json.load(f)


def test_catalogo_sem_mapa_de_foco_e_contagens_intactas():
    rows = _catalogo()
    assert len(rows) == 2330
    tags = {}
    for r in rows:
        tags[r.get("tag")] = tags.get(r.get("tag"), 0) + 1
        assert "em_foco" not in r, r["codigo"]
        assert "mapa_foco" not in r, r["codigo"]
    assert tags["BNCC"] == 1580
    assert tags["BNCC Computação"] == 141
    assert tags["RN Ensino Fundamental"] + tags["RN Ensino Médio"] == 609
    complementares = [r for r in rows if "conteudo_complementar" in r]
    assert len(complementares) == 565
    assert all(
        r["conteudo_complementar"].get("fonte") == "eduplan_complementar"
        for r in complementares
    )


def test_espelhos_identicos_ao_canonico():
    def sha(path):
        with open(path, "rb") as f:
            return hashlib.sha256(f.read()).hexdigest()

    canonico = sha(CATALOGO)
    for espelho in ESPELHOS:
        assert sha(espelho) == canonico, espelho


def test_rn_e_csv_sem_mapa_de_foco():
    for path in RN_JSONS:
        with open(path, encoding="utf-8") as f:
            for r in json.load(f):
                assert "em_foco" not in r, (path, r.get("codigo"))
                assert "mapa_foco" not in r, (path, r.get("codigo"))
    with open(CSV_FALLBACK, encoding="utf-8-sig", newline="") as f:
        campos = next(csv.reader(f))
    assert "em_foco" not in campos
    assert not [c for c in campos if c.startswith("mf_")]


def test_mcp_sem_tool_nem_filtro_de_foco():
    import inspect

    import bncc_mcp.server as s

    assert not hasattr(s, "bncc_mapa_de_foco")
    for fn in (s.bncc_buscar, s.bncc_busca_semantica):
        assert "apenas_em_foco" not in inspect.signature(fn).parameters
    r = s.bncc_lookup("EF06MA01")
    assert "em_foco" not in r and "mapa_foco" not in r
