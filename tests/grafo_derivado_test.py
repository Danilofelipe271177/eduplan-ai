"""Trava do grafo derivado mínimo (graph engineering, 2027-01-02).

Relações explícitas somente onde a fonte afirma, cada aresta com
fonte. Sem pré-requisito/progressão e sem relação inferida: se um
tipo de aresta novo aparecer, este teste reprova até a decisão ser
registrada. O grafo versionado precisa bater com catálogo + matriz.
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
GRAFO = json.loads((ROOT / "data/grafo_derivado.json").read_text("utf-8"))
LEVE = json.loads((ROOT / "app/static/grafo-derivado.json").read_text("utf-8"))
CATALOGO = json.loads(
    (ROOT / "app/static/bncc_all_skills.json").read_text("utf-8"))
MATRIZ = json.loads(
    (ROOT / "data/matriz_edm_mec_2026.json").read_text("utf-8"))

TIPOS_ARESTA = {
    "pertence_etapa", "pertence_ano", "pertence_componente",
    "eixo_conhecimento", "origem", "variante_de",
    "esta_no_objeto_edm", "eixo_cognitivo_edm", "descritor_de",
}
FONTES = {
    "Catálogo DocenteIA (BNCC/BNCC Computação/Diretrizes RN)",
    "Matriz EDM (MEC/SEB, dez/2026)",
}


def test_toda_aresta_tem_fonte_e_tipo_conhecido():
    for aresta in GRAFO["arestas"]:
        assert aresta["tipo"] in TIPOS_ARESTA, aresta
        assert aresta["fonte"] in FONTES, aresta
    # Nada de progressão/pré-requisito: a BNCC não afirma isso.
    texto = json.dumps(GRAFO["meta"], ensure_ascii=False)
    assert "Sem pré-requisito/progressão" in texto


def test_nos_e_arestas_consistentes():
    ids = {n["id"] for n in GRAFO["nos"]}
    assert len(ids) == len(GRAFO["nos"])
    for aresta in GRAFO["arestas"]:
        assert aresta["de"] in ids and aresta["para"] in ids, aresta
    contagens = GRAFO["meta"]["contagens"]
    assert contagens["nos"] == len(GRAFO["nos"])
    assert contagens["arestas"] == len(GRAFO["arestas"])


def test_habilidades_batem_com_catalogo():
    codigos = {h["codigo"] for h in CATALOGO}
    nos_hab = {n["rotulo"] for n in GRAFO["nos"] if n["tipo"] == "habilidade"}
    assert nos_hab == codigos
    assert len(codigos) == 2330
    assert set(LEVE["habilidades"]) == codigos


def test_matriz_109_objetos_24_descritores_168():
    contagens = GRAFO["meta"]["contagens"]
    assert contagens["habilidades_matriz_edm"] == 109
    assert contagens["nos_por_tipo"]["objeto_edm"] == 24
    assert contagens["nos_por_tipo"]["descritor"] == 168
    assert contagens["arestas_por_tipo"]["esta_no_objeto_edm"] == 109
    # Toda habilidade citada pela matriz existe no catálogo.
    codigos = {h["codigo"] for h in CATALOGO}
    for etapa in MATRIZ["etapas"]:
        for objeto in etapa["objetos"]:
            for celula in objeto["celulas"]:
                for enunciado in celula["enunciados"]:
                    for codigo in enunciado.get("codigos_bncc") or []:
                        assert codigo in codigos


def test_indice_leve_so_109_com_objeto():
    com_objeto = [c for c, h in LEVE["habilidades"].items()
                  if h["objetos_edm"]]
    assert len(com_objeto) == 109
    assert LEVE["habilidades"]["EF05CO08"]["objetos_edm"] == [
        "Pesquisa e avaliação de informações"]
    assert LEVE["habilidades"]["EF05LP01"]["objetos_edm"] == []
