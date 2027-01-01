# -*- coding: utf-8 -*-
"""Trava de CI da camada Matriz EDM (MEC/SEB, dez/2026) — Fase 0.

Transcrição fiel dos Quadros 1-3 (matrizes) e 4-6 (descritores) do
"Marco Teórico e Matrizes de Referência para Avaliação de Competências
Digitais e Midiáticas" em data/matriz_edm_mec_2026.json. A matriz é
camada de leitura sobre 109 habilidades BNCC Computação; não altera o
catálogo de 2.330. Esta trava falha se:
- código citado não existir no catálogo (ou não for BNCC Computação);
- contagens divergirem de 41/42/26 habilidades, 8/9/7 objetos e
  47/66/55 linhas de descritores (167 codificadas + 1 sem código);
- descritor estiver órfão (etapa/objeto inexistente ou código BNCC
  fora do recorte da etapa);
- campo obrigatório estiver vazio, fora das anomalias documentadas
  da fonte (complexidade em branco em 4 linhas; 1 linha sem código);
- complemento (Resolução CNE/CEB nº 2/2025 / guia MEC) estiver sem
  referência normativa.
"""
import copy
import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DADOS = os.path.join(ROOT, "data", "matriz_edm_mec_2026.json")
CATALOGO = os.path.join(ROOT, "app", "static", "bncc_all_skills.json")

ESPERADO = {
    "anos_iniciais": {"habilidades": 41, "objetos": 8, "linhas": 47,
                      "codificados": 47, "enunciados": 26,
                      "eixos": ["Reconhecer", "Compreender", "Aplicar",
                                "Analisar", "Avaliar"]},
    "anos_finais": {"habilidades": 42, "objetos": 9, "linhas": 66,
                    "codificados": 66, "enunciados": 30,
                    "eixos": ["Compreender", "Aplicar", "Analisar",
                              "Avaliar", "Criar"]},
    "ensino_medio": {"habilidades": 26, "objetos": 7, "linhas": 55,
                     "codificados": 54, "enunciados": 28,
                     "eixos": ["Compreender", "Aplicar", "Analisar",
                               "Avaliar", "Criar"]},
}
# Anomalias da fonte, documentadas no JSON (duvidas_e_anomalias_da_fonte).
COMPLEXIDADE_EM_BRANCO = {"AI-SD02", "AF-CT01", "AF-AC01", "EM-AG08"}
# EF01CO03 está na matriz AI, mas nenhum descritor AI a cita na fonte.
NAO_CITADA_NOS_DESCRITORES = {"EF01CO03"}


def _carregar():
    with open(DADOS, encoding="utf-8") as f:
        dados = json.load(f)
    with open(CATALOGO, encoding="utf-8") as f:
        catalogo = json.load(f)
    return dados, catalogo


def validar(dados, catalogo):
    erros = []
    por_codigo = {r["codigo"]: r for r in catalogo}
    if len(catalogo) != 2330:
        erros.append(f"catálogo com {len(catalogo)} registros, esperado 2330")
    fonte = dados.get("fonte") or {}
    for campo in ("titulo", "orgao", "local_data", "anexo"):
        if not fonte.get(campo):
            erros.append(f"fonte sem {campo}")

    etapas = {e["id"]: e for e in dados.get("etapas", [])}
    if set(etapas) != set(ESPERADO):
        erros.append(f"etapas {sorted(etapas)} != {sorted(ESPERADO)}")
    codigos_por_etapa = {}
    for etapa_id, esp in ESPERADO.items():
        etapa = etapas.get(etapa_id)
        if not etapa:
            continue
        if etapa.get("eixos_cognitivos") != esp["eixos"]:
            erros.append(f"{etapa_id}: eixos cognitivos divergentes")
        objetos = etapa.get("objetos", [])
        if len(objetos) != esp["objetos"]:
            erros.append(f"{etapa_id}: {len(objetos)} objetos, "
                         f"esperado {esp['objetos']}")
        codigos = set()
        enunciados = 0
        for objeto in objetos:
            if not objeto.get("nome"):
                erros.append(f"{etapa_id}: objeto sem nome")
            if etapa_id == "ensino_medio":
                if objeto.get("eixo_conhecimento") is not None:
                    erros.append("ensino_medio: eixo_conhecimento deve ser "
                                 "null (EM não usa os três eixos)")
            elif objeto.get("eixo_conhecimento") not in (
                    "Pensamento Computacional", "Mundo Digital",
                    "Cultura Digital"):
                erros.append(f"{etapa_id} objeto {objeto.get('numero')}: "
                             "eixo_conhecimento inválido")
            celulas = objeto.get("celulas", [])
            if [c.get("eixo_cognitivo") for c in celulas] != esp["eixos"]:
                erros.append(f"{etapa_id} objeto {objeto.get('numero')}: "
                             "células fora dos eixos da etapa")
            for celula in celulas:
                for en in celula.get("enunciados", []):
                    enunciados += 1
                    if not en.get("texto"):
                        erros.append(f"{etapa_id}: enunciado vazio")
                    codigos.update(en.get("codigos_bncc", []))
                    if en.get("tipo") in ("complemento",
                                          "desdobramento_e_complemento") \
                            and not en.get("referencia_normativa"):
                        erros.append(f"{etapa_id}: complemento sem "
                                     "referência normativa")
                    if en.get("tipo") == "desdobramento" \
                            and not en.get("codigos_bncc"):
                        erros.append(f"{etapa_id}: desdobramento sem código")
        codigos_por_etapa[etapa_id] = codigos
        if len(codigos) != esp["habilidades"]:
            erros.append(f"{etapa_id}: {len(codigos)} habilidades na "
                         f"matriz, esperado {esp['habilidades']}")
        if enunciados != esp["enunciados"]:
            erros.append(f"{etapa_id}: {enunciados} enunciados, "
                         f"esperado {esp['enunciados']}")
        for codigo in codigos:
            reg = por_codigo.get(codigo)
            if reg is None:
                erros.append(f"{codigo} fora do catálogo")
            elif reg.get("tag") != "BNCC Computação":
                erros.append(f"{codigo} não é BNCC Computação no catálogo")
    total = sum(len(c) for c in codigos_por_etapa.values())
    if total != 109:
        erros.append(f"total de habilidades {total}, esperado 109")

    descritores = dados.get("descritores", [])
    codigos_desc = [d.get("codigo") for d in descritores if d.get("codigo")]
    if len(codigos_desc) != len(set(codigos_desc)):
        erros.append("código de descritor duplicado")
    if sum(1 for d in descritores if not d.get("codigo")) != 1:
        erros.append("esperada exatamente 1 linha de descritor sem código "
                     "(anomalia documentada após EM-DP06)")
    citados = set()
    for etapa_id, esp in ESPERADO.items():
        da_etapa = [d for d in descritores if d.get("etapa") == etapa_id]
        if len(da_etapa) != esp["linhas"]:
            erros.append(f"{etapa_id}: {len(da_etapa)} linhas de "
                         f"descritores, esperado {esp['linhas']}")
        if sum(1 for d in da_etapa if d.get("codigo")) != esp["codificados"]:
            erros.append(f"{etapa_id}: descritores codificados divergentes")
    for d in descritores:
        rotulo = d.get("codigo") or "(sem código)"
        etapa = etapas.get(d.get("etapa"))
        if etapa is None:
            erros.append(f"{rotulo}: descritor órfão, etapa inexistente")
            continue
        objetos = {o["numero"]: o for o in etapa["objetos"]}
        objeto = objetos.get(d.get("objeto_numero"))
        if objeto is None or objeto["nome"] != d.get("objeto"):
            erros.append(f"{rotulo}: descritor órfão, objeto inexistente")
        for campo in ("habilidade_enunciado", "descritor", "contexto",
                      "evidencia_esperada"):
            if not d.get(campo):
                erros.append(f"{rotulo}: campo obrigatório vazio: {campo}")
        if d.get("codigo"):
            if d.get("eixo_cognitivo") not in ESPERADO[d["etapa"]]["eixos"]:
                erros.append(f"{rotulo}: eixo cognitivo inválido")
            if not d.get("verbos_associados"):
                erros.append(f"{rotulo}: verbos associados vazios")
        if d.get("complexidade") is None:
            if d.get("codigo") not in COMPLEXIDADE_EM_BRANCO:
                erros.append(f"{rotulo}: complexidade vazia não documentada")
        elif d["complexidade"] not in ("Baixa", "Média", "Alta"):
            erros.append(f"{rotulo}: complexidade inválida")
        if d.get("tipo") in ("complemento", "desdobramento_e_complemento") \
                and not d.get("referencia_normativa"):
            erros.append(f"{rotulo}: complemento sem referência normativa")
        for codigo in d.get("codigos_bncc", []):
            citados.add(codigo)
            if codigo not in por_codigo:
                erros.append(f"{rotulo}: código {codigo} fora do catálogo")
            elif codigo not in codigos_por_etapa.get(d["etapa"], set()):
                erros.append(f"{rotulo}: código {codigo} fora do recorte "
                             f"da etapa {d['etapa']}")
    todas = set().union(*codigos_por_etapa.values()) if codigos_por_etapa \
        else set()
    faltando = todas - citados - NAO_CITADA_NOS_DESCRITORES
    if faltando:
        erros.append(f"habilidades da matriz sem descritor: "
                     f"{sorted(faltando)}")
    return erros


def test_matriz_edm_valida():
    dados, catalogo = _carregar()
    assert validar(dados, catalogo) == []


def test_trava_reprova_dado_errado():
    dados, catalogo = _carregar()

    mutado = copy.deepcopy(dados)
    mutado["descritores"][0]["codigos_bncc"] = ["EF99CO99"]
    assert any("fora do catálogo" in e for e in validar(mutado, catalogo))

    mutado = copy.deepcopy(dados)
    mutado["etapas"][0]["objetos"] = mutado["etapas"][0]["objetos"][:-1]
    assert validar(mutado, catalogo)

    mutado = copy.deepcopy(dados)
    mutado["descritores"][0]["objeto_numero"] = 99
    assert any("órfão" in e for e in validar(mutado, catalogo))

    mutado = copy.deepcopy(dados)
    mutado["descritores"][0]["evidencia_esperada"] = ""
    assert any("campo obrigatório vazio" in e
               for e in validar(mutado, catalogo))

    mutado = copy.deepcopy(dados)
    for d in mutado["descritores"]:
        if d["tipo"] == "complemento":
            d["referencia_normativa"] = None
            break
    assert any("complemento sem referência" in e
               for e in validar(mutado, catalogo))
