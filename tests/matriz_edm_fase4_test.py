# -*- coding: utf-8 -*-
"""Fase 4 da adequação MEC: evidência do descritor na geração/exportação.

Critério do plano: plano de habilidade da matriz cita descritor
existente (validação anti-invenção igual à de código BNCC); plano
fora da matriz não cita nada. Complemento sem código BNCC entra como
sugestão transversal nomeada, nunca como habilidade.
"""
from bncc_mcp.matriz_edm import (
    alinhamento_para_habilidades,
    build_matriz_edm_block,
    carregar_matriz,
    linhas_alinhamento_exportacao,
    validate_descritores,
)

EF05CO08 = [{"codigo": "EF05CO08", "habilidade": "x", "componente": "Computação"}]
FORA = [{"codigo": "EF05MA01", "habilidade": "x", "componente": "Matemática"}]


def test_camada_tem_109_e_7_complementos():
    dados = carregar_matriz()
    assert len(dados["habilidades"]) == 109
    assert len(dados["complementos"]) == 7
    assert all(c["referencia_normativa"] for c in dados["complementos"])


def test_bloco_prompt_traz_evidencia_e_proibidos():
    bloco = build_matriz_edm_block(EF05CO08)
    assert "AI-PA04" in bloco
    assert "O que se observa" in bloco
    assert "Pesquisa e avaliação de informações" in bloco
    assert "não é nível nem escada" in bloco
    assert "complexidade do descritor não é proficiência" in bloco
    assert "Sugestão transversal (complemento — não é habilidade BNCC)" in bloco
    assert "CNE/CEB nº 2/2025" in bloco


def test_fora_da_matriz_nao_cita_nada():
    assert build_matriz_edm_block(FORA) == ""
    assert alinhamento_para_habilidades(FORA) == []
    assert linhas_alinhamento_exportacao(FORA) == []
    # EI e RN também fora.
    assert build_matriz_edm_block([{"codigo": "EI03CO01"}]) == ""
    assert build_matriz_edm_block([{"codigo": "EF05CO08RN"}]) == ""


def test_validacao_descritor_existente_ligado_aprova():
    plano = {"avaliacao": {"tarefa": "Ticket alinhado ao descritor AI-PA04."}}
    resultado = validate_descritores(plano, EF05CO08)
    assert resultado["aprovado"] is True
    assert resultado["descritores_citados"] == ["AI-PA04"]


def test_validacao_descritor_inventado_reprova():
    plano = {"avaliacao": {"tarefa": "Conforme o descritor AI-ZZ99."}}
    resultado = validate_descritores(plano, EF05CO08)
    assert resultado["aprovado"] is False
    assert resultado["descritores_inventados"] == ["AI-ZZ99"]
    assert resultado["warnings"]


def test_validacao_descritor_de_outra_habilidade_reprova():
    # AF-DP01 existe (complemento AF), mas não está ligado a EF05CO08.
    plano = {"avaliacao": {"tarefa": "Descritor AF-DP01."}}
    resultado = validate_descritores(plano, EF05CO08)
    assert resultado["aprovado"] is False
    assert resultado["descritores_nao_autorizados"] == ["AF-DP01"]


def test_linhas_exportacao_objeto_eixo_descritor_evidencia():
    linhas = linhas_alinhamento_exportacao(EF05CO08)
    texto = "\n".join(linhas)
    assert "MEC/SEB, dez/2026" in texto
    assert "objeto: Pesquisa e avaliação de informações" in texto
    assert "eixo cognitivo: Aplicar, Avaliar" in texto
    assert "descritor(es): AI-PA02, AI-PA03, AI-PA04" in texto
    assert "O que se observa (AI-PA04)" in texto
    assert "não é habilidade BNCC" in texto


def test_prompt_de_geracao_inclui_bloco_so_nas_109():
    from app.services.ai_engine import _build_lesson_plan_prompt

    base = dict(target_grade="5º ano", duration="50 min",
                methodology="Investigativa")
    prompt = _build_lesson_plan_prompt(EF05CO08, **base)
    assert "AI-PA04" in prompt and "O que se observa" in prompt
    prompt_fora = _build_lesson_plan_prompt(FORA, **base)
    assert "ALINHAMENTO — MATRIZ" not in prompt_fora
    assert "AI-PA04" not in prompt_fora


def test_post_process_anexa_alinhamento_e_sinaliza_inventado():
    from app.services.ai_engine import _post_process_plan

    plano = {
        "title": "Confiabilidade",
        "habilidades_bncc_selecionadas": ["EF05CO08"],
        "estagio_2_evidencias": {
            "instrumento_avaliativo": {
                "tipo": "Ticket de Saída",
                "tarefa": "Julgar a fonte (descritor AI-PA04).",
                "resposta_exemplar": "...",
            }
        },
    }
    resultado = _post_process_plan(dict(plano), EF05CO08)
    assert resultado["alinhamento_matriz_edm"][0]["codigo"] == "EF05CO08"
    assert resultado["_source_guard"]["matriz_edm"]["aprovado"] is True

    inventado = dict(plano)
    inventado["estagio_2_evidencias"] = {
        "instrumento_avaliativo": {
            "tipo": "Ticket de Saída",
            "tarefa": "Conforme AI-ZZ99.",
            "resposta_exemplar": "...",
        }
    }
    resultado2 = _post_process_plan(inventado, EF05CO08)
    assert resultado2["_source_guard"]["matriz_edm"]["aprovado"] is False
    assert resultado2["_source_guard"]["aprovado"] is False
    assert any("AI-ZZ99" in a for a in resultado2["_alignment_warnings"])

    fora = _post_process_plan(
        {"title": "Frações", "habilidades_bncc_selecionadas": ["EF05MA01"]},
        FORA,
    )
    assert "alinhamento_matriz_edm" not in fora
