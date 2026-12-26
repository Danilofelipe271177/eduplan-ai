# -*- coding: utf-8 -*-
"""Toggle DUA plano a plano (prévia aprovada em 2026-12-26).

Desligado (padrão): diretiva ausente dos prompts e nenhum selo.
Ligado: diretiva DUA nos objetivos/plano/material, plano carimbado
com dua_ativo e selo "DUA ATIVO" no cabeçalho do PDF e do DOCX.
Guarda de fonte, duração somando o total e Bloom em progressão
continuam valendo nos dois estados.
"""
import asyncio
import io
import json
import zipfile

from app.routes.ai import (
    GenerateMaterialRequest,
    GenerateObjectivesRequest,
    GeneratePlanRequest,
)
from app.services import ai_engine, material_engine
from app.services.docx_generator import generate_docx_plan
from app.services.pdf_generator import generate_pdf_plan

SKILLS = [{
    "codigo": "EF04CI04",
    "habilidade": (
        "Analisar e construir cadeias alimentares simples, reconhecendo a "
        "posição ocupada pelos seres vivos nessas cadeias e o papel do Sol "
        "como fonte primária de energia na produção de alimentos."
    ),
    "componente": "Ciências",
    "unidade_tematica": "Vida e evolução",
    "objeto_conhecimento": "Microrganismos",
}]

PLANO_JSON = json.dumps({
    "title": "Cadeias alimentares",
    "habilidades_bncc_selecionadas": ["EF04CI04"],
    "estagio_3_plano_aprendizagem": {
        "visao_geral": "Sequência sobre cadeias alimentares.",
        "atividades": [
            {"titulo": "Sondagem", "duracao_estimada": "10 min"},
            {"titulo": "Investigação", "duracao_estimada": "25 min"},
            {"titulo": "Síntese", "duracao_estimada": "15 min"},
        ],
    },
})


def _capturar(monkeypatch, modulo, resposta):
    chamadas = []

    async def falso(prompt="", system="", temperature=0.7, provider="auto", **kw):
        chamadas.append({"prompt": prompt, "system": system})
        return resposta, "fake/controlado"

    monkeypatch.setattr(modulo, "_aexecute_universal_ai", falso)
    return chamadas


def _gerar_plano(monkeypatch, dua_ativo):
    chamadas = _capturar(monkeypatch, ai_engine, PLANO_JSON)
    plano = asyncio.run(ai_engine._generate_pedagogical_lesson_plan_async(
        skills_data=SKILLS, target_grade="4º ano", duration="50 min",
        methodology="Investigativa", bloom_level="analisar",
        dua_ativo=dua_ativo, provider="fake",
    ))
    return plano, chamadas


def test_plano_desligado_sem_diretiva_e_sem_selo(monkeypatch):
    plano, chamadas = _gerar_plano(monkeypatch, False)
    assert "DUA ATIVO (toggle" not in chamadas[0]["prompt"]
    assert plano["dua_ativo"] is False


def test_plano_ligado_com_diretiva_e_selo(monkeypatch):
    plano, chamadas = _gerar_plano(monkeypatch, True)
    prompt = chamadas[0]["prompt"]
    assert "DUA ATIVO (toggle do professor)" in prompt
    for principio in ("múltiplos meios de representação",
                      "múltiplos meios de ação e expressão",
                      "múltiplos meios de engajamento"):
        assert principio in prompt
    # Sem diagnóstico/rótulo/separação; BNCC, duração e Bloom intactos.
    assert "Sem inventar diagnóstico" in prompt
    assert "sem rotular aluno" in prompt
    assert "sem separar a turma" in prompt
    assert "somando exatamente a duração" in prompt
    assert "nível alvo de Bloom" in prompt
    # Guarda de fonte com enunciado oficial continua no prompt.
    assert "EF04CI04" in prompt
    assert "Analisar e construir cadeias alimentares simples" in prompt
    assert plano["dua_ativo"] is True


def test_prompt_simples_respeita_toggle():
    base = dict(skills_data=SKILLS, target_grade="4º ano", duration="50 min",
                methodology="Investigativa")
    assert "DUA ATIVO (toggle" not in ai_engine._build_lesson_plan_prompt_simple(**base)
    ligado = ai_engine._build_lesson_plan_prompt_simple(**base, dua_ativo=True)
    assert "DUA ATIVO (toggle do professor)" in ligado


def test_objetivos_respeitam_toggle(monkeypatch):
    resposta = json.dumps({"objectives": ["Comparar cadeias alimentares"]})
    chamadas = _capturar(monkeypatch, ai_engine, resposta)
    asyncio.run(ai_engine._generate_learning_objectives_async(
        skills_data=SKILLS, theme="cadeias", target_grade="4º ano",
        dua_ativo=False, provider="fake"))
    assert "DUA ATIVO (toggle" not in chamadas[-1]["prompt"]
    asyncio.run(ai_engine._generate_learning_objectives_async(
        skills_data=SKILLS, theme="cadeias", target_grade="4º ano",
        dua_ativo=True, provider="fake"))
    assert "DUA ATIVO (toggle do professor)" in chamadas[-1]["prompt"]


def test_material_respeita_toggle(monkeypatch):
    resposta = json.dumps({"type": "summary", "title": "Resumo",
                           "overview": "Visão geral."})
    chamadas = _capturar(monkeypatch, material_engine, resposta)
    for dua, esperado in ((False, False), (True, True)):
        asyncio.run(material_engine.generate_material_async(
            material_type="summary", skills_data=SKILLS,
            theme="cadeias alimentares", education_level="4º ano",
            dua_ativo=dua, provider="fake"))
        assert ("DUA ATIVO (toggle" in chamadas[-1]["prompt"]) is esperado


def test_rotas_padrao_desligado():
    assert GeneratePlanRequest().dua_ativo is False
    assert GenerateObjectivesRequest().dua_ativo is False
    assert GenerateMaterialRequest().dua_ativo is False
    assert GeneratePlanRequest(dua_ativo=True).dua_ativo is True


def _plano_exportacao(dua_ativo):
    return {
        "tema": "Cadeias alimentares",
        "serie_componente": "4º ano: Ciências",
        "serie": "4º ano",
        "disciplina": "Ciências",
        "duracao": "50 min",
        "metodologia": "Investigativa",
        "dua_ativo": dua_ativo,
        "visao_geral": "Sequência sobre cadeias alimentares.",
        "habilidades": [{"codigo": "EF04CI04",
                         "descricao": SKILLS[0]["habilidade"]}],
        "atividades": [{"titulo": "Sondagem", "descricao": "Passos."}],
        "avaliacao": {"tarefa": "Ticket de saída.",
                      "resposta_exemplar": "Resposta fundamentada."},
    }


def test_selo_no_pdf_e_docx_so_quando_ligado():
    from pypdf import PdfReader

    def texto_pdf(dua):
        buf = generate_pdf_plan(_plano_exportacao(dua))
        reader = PdfReader(io.BytesIO(buf.getvalue()))
        return "\n".join(page.extract_text() or "" for page in reader.pages)

    assert "DUA ATIVO" in texto_pdf(True)
    assert "DUA ATIVO" not in texto_pdf(False)

    def texto_docx(dua):
        buf = generate_docx_plan(_plano_exportacao(dua))
        with zipfile.ZipFile(io.BytesIO(buf.getvalue())) as z:
            return z.read("word/document.xml").decode("utf-8")

    assert "DUA ATIVO" in texto_docx(True)
    assert "DUA ATIVO" not in texto_docx(False)


def test_contingencia_nao_carimba_selo_dua(monkeypatch):
    # IA não retorna plano válido (nem no reparo): contingência visível,
    # sem selo mesmo com o toggle ligado.
    _capturar(monkeypatch, ai_engine, "resposta sem json")
    plano = asyncio.run(ai_engine._generate_pedagogical_lesson_plan_async(
        skills_data=SKILLS, target_grade="4º ano", duration="50 min",
        methodology="Investigativa", dua_ativo=True, provider="fake",
    ))
    assert plano["_contingencia"] is True
    assert plano["dua_ativo"] is False
    assert "contingência" in plano["aviso_contingencia"]


def test_recusa_fora_de_escopo_nao_gera_plano(monkeypatch):
    import pytest
    _capturar(monkeypatch, ai_engine,
              json.dumps({"erro": "fora_de_escopo", "motivo": "tema fora"}))
    with pytest.raises(ValueError, match="fora_de_escopo"):
        asyncio.run(ai_engine._generate_pedagogical_lesson_plan_async(
            skills_data=SKILLS, target_grade="4º ano", duration="50 min",
            methodology="Investigativa", dua_ativo=True, provider="fake",
        ))


def test_refinamento_recebe_contexto_dua(monkeypatch):
    chamadas = _capturar(monkeypatch, ai_engine, "Texto refinado.")
    base = dict(field_key="atividades.0.diferenciacao",
                current_value="Opções visuais e orais.",
                instruction="Deixe mais claro.", provider="fake")
    asyncio.run(ai_engine._refine_single_field_async(
        **base, plan_context={"tema": "Cadeias", "dua_ativo": False}))
    assert "DUA ATIVO (toggle" not in chamadas[-1]["prompt"]
    resultado = asyncio.run(ai_engine._refine_single_field_async(
        **base, plan_context={"tema": "Cadeias", "dua_ativo": True}))
    prompt = chamadas[-1]["prompt"]
    assert "DUA ATIVO (toggle do professor)" in prompt
    assert "preserve as opções" in prompt
    assert "Sem inventar diagnóstico" in prompt
    assert resultado["refined_value"] == "Texto refinado."
