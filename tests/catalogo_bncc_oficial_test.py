# -*- coding: utf-8 -*-
"""Trava de CI do catálogo contra os códigos oficiais (2026-12-23).

Decisão do Danilo: "Exclua os 1.302 sintéticos e corrija os 12 textos".
Os 1.302 eram registros com tag BNCC + curriculo "RN Ensino Fundamental"
(913 variantes -ANO + 389 códigos inventados), textos gerados por 7
moldes, etiquetados como BNCC sem existir na BNCC nem no Currículo
Potiguar. Este teste roda offline contra o snapshot versionado
(tests/fixtures/bncc_oficiais_snapshot.json, fonte bncc-dev/bncc-dados,
CC BY 4.0 — ver ATTRIBUTION.md) e falha se:
- código oficial sumir do catálogo;
- registro com tag BNCC/BNCC Computação não estiver no snapshot
  (sintético de volta, inclusive variante -ANO com tag BNCC);
- algum dos 7 moldes sintéticos reaparecer em qualquer registro;
- os 12 textos de LP corrigidos divergirem do oficial;
- espelho (public/static, static) divergir do canônico.
"""
import csv
import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CANONICO = os.path.join(ROOT, "app", "static", "bncc_all_skills.json")
ESPELHOS = [
    os.path.join(ROOT, "public", "static", "bncc_all_skills.json"),
    os.path.join(ROOT, "static", "bncc_all_skills.json"),
]
SNAPSHOT = os.path.join(ROOT, "tests", "fixtures", "bncc_oficiais_snapshot.json")

# Os 7 moldes dos sintéticos excluídos (prefixo do enunciado).
MOLDES = (
    "Mapear, interpretar e utilizar representações",
    "Reconhecer, comparar e classificar estruturas atreladas",
    "Planejar, produzir e avaliar registros referentes",
    "Compreender, aplicar e problematizar conceitos relativos",
    "Investigar, inferir e comunicar conclusões sobre",
    "Identificar e analisar elementos constitutivos de",
    "Formular hipóteses, resolver problemas e discutir",
)


def _catalogo():
    with open(CANONICO, encoding="utf-8") as f:
        return json.load(f)


def _snapshot():
    with open(SNAPSHOT, encoding="utf-8") as f:
        return json.load(f)


def test_contagens_honestas():
    recs = _catalogo()
    por_tag = {}
    for r in recs:
        por_tag[r.get("tag")] = por_tag.get(r.get("tag"), 0) + 1
    assert len(recs) == 2330
    assert por_tag == {
        "BNCC": 1580,
        "BNCC Computação": 141,
        "RN Ensino Médio": 452,
        "RN Ensino Fundamental": 157,
    }
    # Camada RN sobreposta (diretriz_rn): 609 RN próprias + 31 Computação
    # nacional adotada pela rede. Não é origem.
    assert sum(1 for r in recs if r.get("diretriz_rn")) == 640


def test_bncc_eh_exatamente_o_oficial():
    snap = _snapshot()
    recs = _catalogo()
    bncc = {r["codigo"] for r in recs if r.get("tag") == "BNCC"}
    comp = {r["codigo"] for r in recs if r.get("tag") == "BNCC Computação"}
    # Nem oficial sumindo, nem sintético voltando com tag oficial.
    assert bncc == set(snap["bncc_2018"])
    assert comp == set(snap["bncc_computacao_2022"])


def test_sem_variante_ano_com_tag_oficial():
    for r in _catalogo():
        if r.get("tag") in ("BNCC", "BNCC Computação"):
            assert "-ANO" not in r["codigo"] and not r["codigo"].endswith("ANO"), r["codigo"]


def test_sem_molde_sintetico():
    for r in _catalogo():
        texto = r.get("habilidade") or ""
        assert not texto.startswith(MOLDES), (r["codigo"], texto[:80])


def test_12_textos_lp_oficiais():
    snap = _snapshot()
    por_codigo = {r["codigo"]: r for r in _catalogo()}
    assert len(snap["textos_lp_corrigidos"]) == 12
    for codigo, texto in snap["textos_lp_corrigidos"].items():
        assert por_codigo[codigo]["habilidade"] == texto, codigo
    # A fonte CSV não pode reintroduzir o texto corrompido num rebuild.
    csv_path = os.path.join(ROOT, "bncc_mcp", "data", "bncc_habilidades.csv")
    with open(csv_path, encoding="utf-8-sig", newline="") as f:
        for row in csv.DictReader(f):
            if row["código"] in snap["textos_lp_corrigidos"]:
                assert row["habilidade"] == snap["textos_lp_corrigidos"][row["código"]]


def test_componente_lp_ensino_medio_preenchido():
    lp_em = [r for r in _catalogo() if r["codigo"].startswith("EM13LP")]
    assert len(lp_em) == 54
    assert all(r.get("componente") == "Língua Portuguesa" for r in lp_em)


def test_espelhos_iguais_ao_canonico():
    with open(CANONICO, "rb") as f:
        canonico = f.read()
    for espelho in ESPELHOS:
        with open(espelho, "rb") as f:
            assert f.read() == canonico, espelho


def test_recursos_so_citam_codigo_existente():
    codigos = {r["codigo"] for r in _catalogo()}
    path = os.path.join(ROOT, "app", "static", "recursos_catalog.json")
    with open(path, encoding="utf-8") as f:
        recursos = json.load(f)["recursos"]
    for item in recursos:
        assert item["habilidades"], item["id"]
        for codigo in item["habilidades"]:
            assert codigo in codigos, (item["id"], codigo)
