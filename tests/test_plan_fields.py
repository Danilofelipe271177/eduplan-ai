# -*- coding: utf-8 -*-
"""Task 5 (T2): cobertura P0 de app/services/plan_fields.py.

Espelha a cascata do frontend (plan-normalizer.js / exports.js):
disciplina > componente embutido em 'serie_componente' > 1ª skill > neutro.
"""
from app.services import plan_fields
from app.services.plan_fields import (
    audit_line_skills,
    componente_from_serie_componente,
    derive_componente,
    resolve_serie_componente,
)


# -- componente_from_serie_componente -----------------------------------

def test_componente_from_serie_componente_embedded():
    assert componente_from_serie_componente("9º Ano: Matemática") == "Matemática"
    assert componente_from_serie_componente("EI: Campos: Artes") == "Artes"


def test_componente_from_serie_componente_no_separator():
    assert componente_from_serie_componente("9º Ano") == ""
    assert componente_from_serie_componente("") == ""
    assert componente_from_serie_componente(None) == ""


# -- derive_componente ---------------------------------------------------
# CONCERN T5-1: backend derive_componente prioriza SEMPRE plan['disciplina']
# (sem flag disciplinaTouched do frontend normalizePlanData). Divergência
# documentada; teste reflete comportamento real do backend.

def test_derive_componente_disciplina_wins():
    plan = {"disciplina": "História", "serie_componente": "9º Ano: Matemática",
            "habilidades": [{"codigo": "EF09MA01", "componente": "Matemática"}]}
    assert derive_componente(plan) == "História"


def test_derive_componente_componente_alias():
    assert derive_componente({"componente": "Geografia"}) == "Geografia"
    assert derive_componente({"area": "Ciências"}) == "Ciências"


def test_derive_componente_embedded_before_skills():
    plan = {"serie_componente": "8º Ano: Português",
            "habilidades": [{"codigo": "EF09MA01", "componente": "Matemática"}]}
    assert derive_componente(plan) == "Português"


def test_derive_componente_from_skill_dict_componente():
    plan = {"habilidades": [{"codigo": "EF09MA01", "componente": "Matemática"}]}
    assert derive_componente(plan) == "Matemática"


def test_derive_componente_from_skill_string_codes_ei_em():
    # códigos string sem componente próprio: cai no índice do acervo ou neutro
    plan = {"habilidades": ["EF09MA01"]}
    got = derive_componente(plan)
    assert isinstance(got, str) and got  # nunca vazio


def test_derive_componente_neutral_fallback():
    assert derive_componente({}) == plan_fields.COMPONENTE_NEUTRO
    assert derive_componente({"habilidades": []}) == plan_fields.COMPONENTE_NEUTRO


# -- resolve_serie_componente --------------------------------------------

def test_resolve_serie_componente_passthrough():
    plan = {"serie_componente": "9º Ano: Matemática"}
    assert resolve_serie_componente(plan) == "9º Ano: Matemática"


def test_resolve_serie_componente_composes_serie_plus_componente():
    plan = {"serie": "7º Ano", "disciplina": "História"}
    assert resolve_serie_componente(plan) == "7º Ano - História"


# CONCERN T5-5: resolve_serie_componente SEMPRE compõe "serie - componente"
# (componente nunca é vazio: cai no neutro). Teste reflete a realidade.
def test_resolve_serie_componente_serie_only():
    got = resolve_serie_componente({"serie": "6º Ano"})
    assert got == f"6º Ano - {plan_fields.COMPONENTE_NEUTRO}"


def test_resolve_serie_componente_never_empty():
    got = resolve_serie_componente({})
    assert got and got != " - "


# -- audit_line_skills ----------------------------------------------------

def test_audit_line_skills_format():
    plan = {"habilidades": [{"codigo": "EF09MA01"}, {"codigo": "EF09MA02"}]}
    line = audit_line_skills(plan, "Matemática")
    assert line == "Habilidades: EF09MA01, EF09MA02 — Matemática"
    assert "—" in line  # U+2014, igual ao backend DOCX/PDF


def test_audit_line_skills_empty_without_skills():
    assert audit_line_skills({}, "Matemática") == ""
    assert audit_line_skills({"habilidades": []}, "Matemática") == ""


def test_audit_line_skills_dedupes_and_trims():
    plan = {"habilidades": [" EF09MA01 ", "EF09MA01", {"codigo": "EF09MA02"}]}
    line = audit_line_skills(plan, "Matemática")
    assert line.count("EF09MA01") == 1
    assert "EF09MA02" in line
