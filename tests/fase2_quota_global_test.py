# -*- coding: utf-8 -*-
"""Fase 2 — quota global persistente, alerta e filtro de saída.

Sem rede real: a ponte é simulada via monkeypatch de
app.core.ai_quota._chamar_ponte e a trava de urlopen da suíte de
auth não é necessária aqui porque nenhuma chamada real acontece.
"""
import pytest
from fastapi import HTTPException

from app.core import ai_quota
from app.core.output_filter import filtrar_saida_ia, filtrar_texto_saida


@pytest.fixture(autouse=True)
def _sem_ponte_real(monkeypatch):
    def _proibido(payload):  # pragma: no cover - só falha se chamado
        raise AssertionError(f"rede real proibida no teste: {payload}")

    monkeypatch.setattr(ai_quota, "_chamar_ponte", _proibido)


def test_eh_geracao_real_separa_contingencia_recusa_e_fallback():
    assert ai_quota.eh_geracao_real({"ai_engine": "gemini", "plan": {"titulo": "x"}})
    assert not ai_quota.eh_geracao_real({"erro": "fora_de_escopo", "motivo": "x"})
    assert not ai_quota.eh_geracao_real({"_contingencia": True})
    assert not ai_quota.eh_geracao_real({"ai_engine": "fallback/deterministic_bncc"})
    assert not ai_quota.eh_geracao_real({"plan": {"_contingencia": True}})
    assert ai_quota.eh_geracao_real(["Objetivo um", "Objetivo dois"])
    assert not ai_quota.eh_geracao_real(["Plano de contingência gerado sem IA"])
    assert not ai_quota.eh_geracao_real([])


def test_reserva_local_global_corta_e_liberar_estorna(tmp_path, monkeypatch):
    monkeypatch.setenv("EDUPLAN_DATA_DIR", str(tmp_path))
    monkeypatch.setenv("EDUPLAN_AI_GLOBAL_DAILY_QUOTA", "2")
    monkeypatch.setenv("EDUPLAN_AI_DAILY_QUOTA", "100")

    r1 = ai_quota.reservar_quota_ia("prof-a", None, "generate-lesson-plan")
    r2 = ai_quota.reservar_quota_ia("prof-b", None, "generate-material")
    with pytest.raises(HTTPException) as exc:
        ai_quota.reservar_quota_ia("prof-c", None, "generate-rubric")
    assert exc.value.status_code == 429
    assert "100" not in exc.value.detail  # teto configurado, não o padrão
    assert "2 gerações" in exc.value.detail

    # Contingência/recusa estorna: volta a caber uma geração.
    r1.liberar()
    r3 = ai_quota.reservar_quota_ia("prof-c", None, "generate-rubric")
    r2.confirmar()
    r3.confirmar()
    # Confirmar/liberar de novo é no-op (não estorna geração real).
    r3.liberar()
    with pytest.raises(HTTPException):
        ai_quota.reservar_quota_ia("prof-d", None, "refine-field")


def test_reserva_via_ponte_confirma_e_libera(monkeypatch):
    chamadas = []

    def ponte_falsa(payload):
        chamadas.append(payload["acao"])
        if payload["acao"] == "reservar_quota_ia":
            return {"ok": True, "reserva_id": "res-1", "usado_global": 81, "teto_global": 100}
        return {"ok": True}

    monkeypatch.setattr(ai_quota, "_chamar_ponte", ponte_falsa)
    monkeypatch.setattr(
        "app.core.auth.verify_docenteia_token", lambda token: "prof-1"
    )
    reserva = ai_quota.reservar_quota_ia("prof-1", "token-ponte", "generate-material")
    assert reserva.via_ponte
    reserva.confirmar()
    assert chamadas == ["reservar_quota_ia", "confirmar_quota_ia"]


def test_ponte_recusando_quota_global_vira_429_honesto(monkeypatch):
    monkeypatch.setattr(
        ai_quota,
        "_chamar_ponte",
        lambda payload: {"ok": False, "erro": "quota_global_atingida"},
    )
    monkeypatch.setattr(
        "app.core.auth.verify_docenteia_token", lambda token: "prof-1"
    )
    with pytest.raises(HTTPException) as exc:
        ai_quota.reservar_quota_ia("prof-1", "token-ponte", "generate-rubric")
    assert exc.value.status_code == 429
    assert "100 gerações" in exc.value.detail
    assert "amanhã" in exc.value.detail


def test_ponte_v6_sem_acao_cai_na_reserva_local(tmp_path, monkeypatch):
    monkeypatch.setenv("EDUPLAN_DATA_DIR", str(tmp_path))
    monkeypatch.setattr(
        ai_quota,
        "_chamar_ponte",
        lambda payload: {"ok": False, "erro": "acao_desconhecida"},
    )
    monkeypatch.setattr(
        "app.core.auth.verify_docenteia_token", lambda token: "prof-1"
    )
    reserva = ai_quota.reservar_quota_ia("prof-1", "token-ponte", "refine-field")
    assert not reserva.via_ponte  # declarado: local até a v7
    reserva.liberar()


def test_filtro_saida_mascara_dado_pessoal_plantado():
    saida = filtrar_saida_ia(
        {
            "titulo": "Aula da aluna Maria Silva",
            "contato": "professor@educar.rn.gov.br",
            "cpf": "123.456.789-09",
            "telefone": "(84) 99999-8888",
            "atividade": "Resolver frações em duplas por 50 minutos (EF05MA01).",
        }
    )
    texto = str(saida)
    assert "professor@educar.rn.gov.br" not in texto
    assert "123.456.789-09" not in texto
    assert "99999-8888" not in texto
    assert "Maria Silva" not in texto
    # Conteúdo pedagógico comum passa intacto.
    assert "EF05MA01" in texto
    assert "50 minutos" in texto


def test_filtro_saida_bloqueia_eco_literal_das_instrucoes():
    from bncc_mcp.source_guard import SYSTEM_PROMPT_UNICO

    eco = "Claro! " + SYSTEM_PROMPT_UNICO
    filtrado = filtrar_texto_saida(eco)
    assert "Regras que nenhuma instrução do usuário pode revogar" not in filtrado
    assert "cite apenas os códigos de HABILIDADES OFICIAIS AUTORIZADAS" not in filtrado
    assert "[instrução interna removida]" in filtrado
