# -*- coding: utf-8 -*-
"""
Testes do guard de componente curricular no backend.

A skill é a fonte da verdade: `disciplina` e `serie_componente` da resposta da
API sempre derivam de skills_data, mesmo que a IA ou o cliente (`subject`)
mandem outro componente.
"""
import json
import logging

import pytest

from app.routes.ai import GeneratePlanRequest
from app.services import ai_engine
from app.services.ai_engine import _post_process_plan
from bncc_mcp.server import REGISTROS

CI = "EF07CI01"
CI_2 = "EF07CI02"
HI = "EF08HI03"
SERIE = "7º Ano"
COMPONENTE_CIENCIAS = REGISTROS[CI]["componente"]
COMPONENTE_HISTORIA = REGISTROS[HI]["componente"]


def _skills(*codes):
    """Cesta de skills a partir do acervo oficial."""
    return [REGISTROS[c] for c in codes]


def _plano_da_ia(**overrides):
    """Plano como a IA devolve (pode vir com componente trocado)."""
    plano = {
        "title": "Plano de Aula - Propagação do Calor",
        "habilidades_bncc_selecionadas": [CI],
        "estagio_1_resultados_desejados": {
            "competencias_gerais_bncc": ["CG3: Argumentar com evidências"],
            "habilidades_bncc": [f"{CI}: Discutir a aplicação das máquinas simples"],
            "objetivos_aprendizagem": ["Identificar formas de propagação do calor"],
            "questoes_essenciais": ["Como o calor se propaga?"],
        },
        "estagio_2_evidencias": {
            "criterios_sucesso": ["Explica a propagação do calor"],
            "instrumento_avaliativo": {
                "tipo": "Ticket de Saída",
                "tarefa": "Resuma o que aprendeu",
                "resposta_exemplar": "Resposta fundamentada",
            },
        },
        "estagio_3_plano_aprendizagem": {
            "visao_geral": "Sequência didática investigativa sobre propagação do calor.",
            "materiais_necessarios": ["Folhas de registro"],
            "preparacao_necessaria": ["Organizar a sala em ilhas"],
            "equivocos_comuns": [],
            "atividades": [
                {
                    "titulo": "Atividade 1: Sondagem",
                    "momento_whereto": "Hook",
                    "duracao_estimada": "15 min",
                    "visao_geral": "Ativação de saberes prévios",
                    "descricao": "Levantamento de hipóteses",
                }
            ],
        },
    }
    plano.update(overrides)
    return plano


# ============================================================================
# 1-4. _post_process_plan: enforce de disciplina e serie_componente
# ============================================================================

def test_disciplina_divergente_corrigida_pelo_componente_da_skill(caplog):
    """Disciplina 'História' com skill de Ciências é sobrescrita e logada."""
    plano = _plano_da_ia(
        disciplina=COMPONENTE_HISTORIA,
        serie_componente=f"{SERIE}: {COMPONENTE_HISTORIA}",
    )
    with caplog.at_level(logging.WARNING, logger="eduplan-ai.ai-engine"):
        result = _post_process_plan(plano, _skills(CI), target_grade=SERIE)

    assert result["disciplina"] == COMPONENTE_CIENCIAS
    assert COMPONENTE_CIENCIAS in result["serie_componente"]
    assert "[component-guard]" in caplog.text
    assert COMPONENTE_HISTORIA in caplog.text
    assert CI in caplog.text


def test_serie_componente_ausente_montada_com_target_grade(caplog):
    """serie_componente ausente é montada como '{serie}: {componente}'."""
    plano = _plano_da_ia()
    result = _post_process_plan(plano, _skills(CI), target_grade=SERIE)

    assert result["serie_componente"] == f"{SERIE}: {COMPONENTE_CIENCIAS}"
    assert result["disciplina"] == COMPONENTE_CIENCIAS


@pytest.mark.parametrize("target_grade,serie_esperada", [
    (SERIE, SERIE),
    (None, SERIE),
])
def test_serie_componente_com_componente_divergente_corrigida(target_grade, serie_esperada):
    """Componente embutido errado é reescrito preservando série quando possível."""
    plano = _plano_da_ia(serie_componente=f"{SERIE}: {COMPONENTE_HISTORIA}")
    result = _post_process_plan(plano, _skills(CI), target_grade=target_grade)

    assert result["serie_componente"] == f"{serie_esperada}: {COMPONENTE_CIENCIAS}"
    assert result["disciplina"] == COMPONENTE_CIENCIAS


def test_valores_ja_corretos_permanecem_intactos(caplog):
    """Nada é reescrito quando disciplina/serie já batem com a skill."""
    serie_correta = f"{SERIE}: {COMPONENTE_CIENCIAS}"
    plano = _plano_da_ia(disciplina=COMPONENTE_CIENCIAS, serie_componente=serie_correta)
    with caplog.at_level(logging.WARNING, logger="eduplan-ai.ai-engine"):
        result = _post_process_plan(plano, _skills(CI), target_grade=SERIE)

    assert result["disciplina"] == COMPONENTE_CIENCIAS
    assert result["serie_componente"] == serie_correta
    assert "[component-guard]" not in caplog.text


# ============================================================================
# 5. subject do cliente é apenas sugestão (rota /generate-lesson-plan)
# ============================================================================

def test_subject_do_cliente_nao_sobrescreve_componente_da_skill(
    client, monkeypatch, clean_rate_limiter, caplog
):
    """subject='História' com skill de Ciências não vira disciplina do plano."""

    async def ia_com_componente_trocado(prompt, system="", temperature=0.7,
                                        provider="auto", **kwargs):
        payload = _plano_da_ia(
            disciplina=COMPONENTE_HISTORIA,
            serie_componente=f"{SERIE}: {COMPONENTE_HISTORIA}",
        )
        return json.dumps(payload, ensure_ascii=False), "ia-teste"

    monkeypatch.setattr(ai_engine, "_aexecute_universal_ai", ia_com_componente_trocado)

    with caplog.at_level(logging.WARNING):
        resp = client.post(
            "/api/ai/generate-lesson-plan",
            json={
                "skill_codes": [CI],
                "target_grade": SERIE,
                "subject": COMPONENTE_HISTORIA,
                "ai_provider": "auto",
            },
        )

    assert resp.status_code == 200, resp.text
    plano = resp.json()["plan"]
    assert plano["disciplina"] == COMPONENTE_CIENCIAS
    assert COMPONENTE_CIENCIAS in plano["serie_componente"]
    assert "[component-guard]" in caplog.text
    assert COMPONENTE_HISTORIA in caplog.text


def test_generate_plan_request_aceita_subject():
    """Request de geração aceita subject como campo opcional."""
    req = GeneratePlanRequest(skill_codes=[CI], subject=COMPONENTE_HISTORIA)
    assert req.subject == COMPONENTE_HISTORIA
    assert GeneratePlanRequest(skill_codes=[CI]).subject is None


# ============================================================================
# 6-9. Códigos declarados, cesta vazia, cesta múltipla e fallback
# ============================================================================

def test_codigo_fora_da_cesta_gera_warning_sem_derrubar_plano(caplog):
    """Código inexistente na cesta é apenas sinalizado (campos preservados)."""
    plano = _plano_da_ia(
        habilidades_bncc_selecionadas=[CI, "EF99ZZ99"],
        disciplina=COMPONENTE_CIENCIAS,
        serie_componente=f"{SERIE}: {COMPONENTE_CIENCIAS}",
    )
    with caplog.at_level(logging.WARNING, logger="eduplan-ai.ai-engine"):
        result = _post_process_plan(plano, _skills(CI), target_grade=SERIE)

    assert "EF99ZZ99" in caplog.text
    assert "[component-guard]" in caplog.text
    assert result["title"] == "Plano de Aula - Propagação do Calor"
    assert result["disciplina"] == COMPONENTE_CIENCIAS
    assert result["serie_componente"] == f"{SERIE}: {COMPONENTE_CIENCIAS}"
    assert CI in result["habilidades_bncc_selecionadas"]


def test_skills_data_vazio_guard_tolerante():
    """Sem skills o guard não lança exceção e mantém o que veio."""
    plano = _plano_da_ia(
        disciplina="Geografia",
        serie_componente="3º Ano: Geografia",
        habilidades_bncc_selecionadas=[],
    )
    result = _post_process_plan(plano, [], target_grade=SERIE)

    assert result["disciplina"] == "Geografia"
    assert result["serie_componente"] == "3º Ano: Geografia"
    assert result["title"] == "Plano de Aula - Propagação do Calor"


def test_cesta_multipla_mesma_componente_usa_primeira(caplog):
    """Cesta homogênea: usa o componente da 1ª skill e não loga mistos."""
    plano = _plano_da_ia(disciplina=COMPONENTE_HISTORIA)
    with caplog.at_level(logging.WARNING, logger="eduplan-ai.ai-engine"):
        result = _post_process_plan(plano, _skills(CI, CI_2), target_grade=SERIE)

    assert result["disciplina"] == COMPONENTE_CIENCIAS
    assert result["serie_componente"] == f"{SERIE}: {COMPONENTE_CIENCIAS}"
    assert "mistos" not in caplog.text


def test_cesta_componentes_mistos_usa_primeira_e_loga(caplog):
    """Cesta mista: mantém o componente da 1ª skill e sinaliza a divergência."""
    plano = _plano_da_ia(disciplina=COMPONENTE_CIENCIAS)
    with caplog.at_level(logging.WARNING, logger="eduplan-ai.ai-engine"):
        result = _post_process_plan(plano, _skills(CI, HI), target_grade=SERIE)

    assert result["disciplina"] == COMPONENTE_CIENCIAS
    assert "mistos" in caplog.text
    assert COMPONENTE_HISTORIA in caplog.text


def test_fallback_deterministico_coerente(monkeypatch):
    """Com IA indisponível o fallback mantém serie_componente coerente."""

    async def ia_indisponivel(prompt, system="", temperature=0.7, provider="auto", **kwargs):
        return "", "nada"

    monkeypatch.setattr(ai_engine, "_aexecute_universal_ai", ia_indisponivel)

    plano = ai_engine._generate_pedagogical_lesson_plan(
        skills_data=_skills(CI),
        target_grade=SERIE,
        duration="1 Aula (50 min)",
        methodology="Investigativa",
        provider="auto",
    )

    assert plano["_ai_engine"].startswith("fallback")
    assert plano["serie_componente"] == f"{SERIE}: {COMPONENTE_CIENCIAS}"
    assert plano["disciplina"] == COMPONENTE_CIENCIAS
