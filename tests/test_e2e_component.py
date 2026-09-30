# -*- coding: utf-8 -*-
"""
E2E do bug de componente curricular — matriz que trava o bug nas 4 camadas.

Camadas verificadas em cada caso:

 1. Resposta da API — POST /api/ai/generate-lesson-plan (modos ia e offline) ou
    POST /api/export/docx (modo factory: a AIFactory gera no cliente e nunca
    chama /api/ai — app.jsx:962-972 —, então a única API que consome o objeto
    salvo é a de export).
 2. Objeto salvo — espelho do que app/static/app.jsx monta em
    handleGeneratePlan (app.jsx:947-1022) + cascata de normalizePlanData.
    A AUTORIDADE desta camada é o Jest __tests__/e2e-component.test.js, que
    executa o plan-normalizer.js verdadeiro; aqui usamos um espelho em Python
    apenas para manter a matriz E2E completa num único arquivo.
 3. DOCX — generate_docx_plan -> texto extraído: cabeçalho
    "Série/Componente: ..." + linha de auditoria no formato exato
    "Habilidades: <códigos> — <componente>" (U+2014, separador ", ").
 4. PDF/tela — o PDF A4 oficial agora é gerado no backend (reportlab,
    POST /api/export/pdf) com o MESMO cabeçalho; o html2pdf do DOM
    (#a4-plan-sheet) ficou como fallback offline. Aqui conferimos a string que
    LessonPlan.jsx:105-150 renderiza na tela e nesse fallback
    (resolveSerieComponente / resolveComponenteDoPlano / linhaAuditoriaHabilidades).

Modos de geração:
 * ia      — _aexecute_universal_ai é trocado pelo teste e devolve JSON da IA
             (muitas vezes com disciplina/serie_componente ERRADOS de propósito).
 * factory — plano do fallback local da AIFactory (local-ai.js:_fallbackLessonPlan),
             normalizado no cliente por normalizeFactoryPlan (app.jsx:60-108).
 * offline — IA 100% falhando -> _build_fallback_plan (ai_engine.py:490).

Condições do formulário (NovoPlano.jsx):
 * correta          — select no componente derivado da cesta, disciplinaTouched=False.
 * historia_fixada  — o BUG ORIGINAL: campo em 'História' com disciplinaTouched=False
                      (o select foi sobrescrito sem toque; NovoPlano.jsx:81-84 e
                      app.jsx:948/994 devem ignorá-lo e usar o derivado da cesta).
 * override_manual  — usuário escolheu manualmente um componente divergente
                      (disciplinaTouched=True): o valor MANUAL prevalece e o
                      formulário emite o aviso de divergência (NovoPlano.jsx:89).

Os espelhos _derive_componente_js / _cascata_componente / _resolve_* replicam
plan-normalizer.js e exports.js SOMENTE para os asserts desta matriz; a
implementação real é JS e é exercitada pelo Jest.
"""
import io
import json
import logging
import unicodedata

import pytest
from docx import Document

from app.services import ai_engine
from app.services.docx_generator import generate_docx_plan
from bncc_mcp.server import REGISTROS

# ----------------------------------------------------------------------------
# Códigos/componentes REAIS, verificados em bncc_mcp/server.py (REGISTROS)
# ----------------------------------------------------------------------------
CI7 = "EF07CI07"
CI8 = "EF07CI08"
HI3 = "EF08HI03"
MA1 = "EF06MA01"
LP5 = "EF05LP05"

C_CI = REGISTROS[CI7]["componente"]   # Ciências
C_HI = REGISTROS[HI3]["componente"]   # História
C_MA = REGISTROS[MA1]["componente"]   # Matemática
C_LP = REGISTROS[LP5]["componente"]   # Língua Portuguesa
HISTORIA = C_HI
NEUTRO = "Componente Curricular"
# Componente que nunca deve aparecer quando o esperado é História.
OUTRO = "Geografia"

S7 = "7º Ano - Ensino Fundamental"
S6 = "6º Ano - Ensino Fundamental"
S8 = "8º Ano - Ensino Fundamental"
S5 = "5º Ano - Ensino Fundamental"

# Contaminaria a asserção "História ausente" se entrasse na cesta.
CESTA_SEM_HISTORIA = {CI7, CI8, MA1, LP5}


def _skills(*codes):
    """Cesta de skills a partir do acervo oficial."""
    return [REGISTROS[c] for c in codes]


def _texto_docx(buffer) -> str:
    """Texto completo do DOCX (parágrafos + células de tabela)."""
    buffer.seek(0)
    doc = Document(buffer)
    partes = [p.text for p in doc.paragraphs]

    def percorrer(tabelas):
        for tabela in tabelas:
            for linha in tabela.rows:
                for celula in linha.cells:
                    partes.extend(p.text for p in celula.paragraphs)
                    percorrer(celula.tables)

    percorrer(doc.tables)
    return "\n".join(partes)


def _texto_pdf(content: bytes) -> str:
    """Texto pesquisável do PDF reportlab (todas as páginas)."""
    from pypdf import PdfReader
    reader = PdfReader(io.BytesIO(content))
    return "\n".join(page.extract_text() or "" for page in reader.pages)


def _linha_serie_componente(texto: str) -> str:
    for linha in texto.splitlines():
        if linha.startswith("Série/Componente:"):
            return linha
    return ""


# ----------------------------------------------------------------------------
# Espelhos das funções JS (somente para assert — a autoridade é o Jest)
# ----------------------------------------------------------------------------

def _norm(valor) -> str:
    """app.jsx:5 — remove acentos (NFD) e caixa."""
    texto = unicodedata.normalize("NFD", str(valor or ""))
    texto = "".join(ch for ch in texto if unicodedata.category(ch) != "Mn")
    return texto.lower()


def _componente_apos_dois_pontos(texto) -> str:
    """componenteEmSerieComponente (app.jsx:54) / _componente_from_serie_componente."""
    t = str(texto or "").strip()
    if not t or ":" not in t:
        return ""
    return t[t.rfind(":") + 1:].strip()


def _cesta_do_plano(plano):
    """window.cestaDoPlano (exports.js:5): habilidades > skills > skill_codes
    > habilidades_bncc_selecionadas > basket."""
    for fonte in (plano.get("habilidades"), plano.get("skills"),
                  plano.get("skill_codes"), plano.get("habilidades_bncc_selecionadas"),
                  plano.get("basket")):
        if isinstance(fonte, (list, tuple)) and len(fonte) > 0:
            return list(fonte)
        if isinstance(fonte, str) and fonte.strip():
            return [fonte.strip()]
    return []


def _derive_componente_js(basket, pool) -> str:
    """Espelho de window.deriveComponente (plan-normalizer.js:1)."""
    def buscar(codigo):
        for s in pool or []:
            if s and (s.get("codigo") or s.get("code")) == codigo:
                return s
        return None

    for entry in basket or []:
        if not entry:
            continue
        if isinstance(entry, dict):
            proprio = (entry.get("componente") or entry.get("area")
                       or entry.get("disciplina") or entry.get("subject"))
            if proprio:
                return proprio
            achado = buscar(entry.get("codigo") or entry.get("code"))
            if achado and (achado.get("componente") or achado.get("area")):
                return achado.get("componente") or achado.get("area")
            continue
        achado = buscar(entry)
        if achado and (achado.get("componente") or achado.get("area")):
            return achado.get("componente") or achado.get("area")
    return ""


def _descricao_skill(codigo, pool) -> str:
    for s in pool or []:
        if s and (s.get("codigo") or s.get("code")) == codigo:
            return s.get("habilidade") or s.get("descricao") or ""
    return f"Desenvolver competências curriculares essenciais associadas ao código {codigo}."


def _montar_plano_salvo(plan_data, basket, serie, disciplina_form,
                        disciplina_touched, pool, ai_engine_name="EduPlan AI"):
    """Espelho do objeto salvo por app.jsx handleGeneratePlan (app.jsx:947-1022)."""
    plan_data = plan_data or {}
    disciplina_derivada = _derive_componente_js(basket, pool)
    disciplina_manual = (disciplina_form or "") if (disciplina_touched and disciplina_form) else ""

    # app.jsx:994 — manual > derivada da cesta > plano > neutro
    disciplina_final = (disciplina_manual or disciplina_derivada
                        or str(plan_data.get("disciplina") or "").strip() or NEUTRO)

    sc_backend = str(plan_data.get("serie_componente") or "").strip()
    sc_componente = _componente_apos_dois_pontos(sc_backend)
    # app.jsx:996-1000
    if sc_backend and _norm(sc_componente) == _norm(disciplina_final):
        serie_componente_final = sc_backend
    else:
        serie_componente_final = f"{serie}: {disciplina_final}"

    tema = plan_data.get("title") or plan_data.get("tema") or "Plano de Aula Personalizado"
    return {
        "id": "plan-e2e0001",
        "class_id": None,
        "class_name": None,
        "turmaDescricao": "",
        "serie_componente": serie_componente_final,
        "tema": tema,
        "disciplina": disciplina_final,
        "disciplinaTouched": bool(disciplina_manual),
        "serie": serie,
        "duracao": "100 min",
        "metodologia": "Investigativa (Investigação guiada)",
        "bloom_level": "compreender",
        "bloom_label": "Compreender (Entender)",
        "data": "Hoje",
        "badge_cor": "border-l-primary",
        "ai_engine": ai_engine_name,
        "visao_geral": plan_data.get("visao_geral")
        or (f"Esta aula orienta os alunos na investigação crítica sobre {tema}, "
            f"articulando os conceitos de {disciplina_final}."),
        "materiais_necessarios": plan_data.get("materiais_necessarios")
        or [f"Cópias de textos e fontes documentais sobre {tema}."],
        "preparacao_necessaria": plan_data.get("preparacao_necessaria")
        or ["Organizar a sala em grupos de quatro a cinco alunos."],
        "equivocos_comuns": plan_data.get("equivocos_comuns")
        or [{"equivoco": f"Compreensão superficial de {tema}.",
             "onde_abordar": "Atividade 1",
             "estrategias": "Mediação com perguntas reflexivas."}],
        "atividades": plan_data.get("atividades")
        or [{"titulo": "Atividade 1: Investigação e Análise",
             "visao_geral": f"Compreensão das fontes sobre {tema}.",
             "descricao": "Apresentação das fontes disparadoras e debate mediado.",
             "equivoco_comum": "Compreensão simplista do tema.",
             "diferenciacao": "Fornecer glossários e apoio visual."}],
        "avaliacao": plan_data.get("avaliacao")
        or {"tarefa": f"Responder em 5 a 8 linhas sobre {tema}.",
            "resposta_exemplar": "O aluno deve argumentar com evidências."},
        "habilidades": [
            {"codigo": code, "descricao": _descricao_skill(code, pool)}
            for code in basket
        ],
    }


def _cascata_componente(plano, pool):
    """Espelho da cascata de normalizePlanData (plan-normalizer.js:134-147).

    Retorna os campos que a tela/export usam após a normalização.
    """
    sc_backend = str(plano.get("serie_componente") or "").strip()
    sc_componente = _componente_apos_dois_pontos(sc_backend)
    derivada = _derive_componente_js(_cesta_do_plano(plano), pool)
    serie = (plano.get("serie") or plano.get("ano") or plano.get("grade")
             or "9º Ano - Ensino Fundamental")
    manual = ((plano.get("disciplina") or plano.get("componente") or plano.get("area"))
              if plano.get("disciplinaTouched") else "")

    if sc_componente:
        disciplina = sc_componente
    elif manual:
        disciplina = manual
    elif derivada:
        disciplina = derivada
    elif plano.get("disciplina") or plano.get("componente") or plano.get("area"):
        disciplina = (plano.get("disciplina") or plano.get("componente") or plano.get("area"))
    else:
        disciplina = NEUTRO

    return {
        "disciplina": disciplina,
        "serie_componente": sc_backend or f"{serie}: {disciplina}",
        "serie": serie,
        "habilidades": plano.get("habilidades") or [],
    }


def _resolve_componente_do_plano(plano, pool) -> str:
    """window.resolveComponenteDoPlano (exports.js:15)."""
    for campo in ("disciplina", "componente", "area"):
        valor = str(plano.get(campo) or "").strip()
        if valor:
            return valor
    serie_comp = str(plano.get("serie_componente") or "").strip()
    if ":" in serie_comp:
        embutido = serie_comp[serie_comp.rfind(":") + 1:].strip()
        if embutido:
            return embutido
    derivado = _derive_componente_js(_cesta_do_plano(plano), pool)
    return derivado or NEUTRO


def _resolve_serie_componente_js(plano, pool) -> str:
    """window.resolveSerieComponente (exports.js:32)."""
    serie_comp = str(plano.get("serie_componente") or "").strip()
    if serie_comp:
        return serie_comp
    componente = _resolve_componente_do_plano(plano, pool)
    serie = str(plano.get("serie") or "").strip()
    if serie and componente:
        return f"{serie}: {componente}"
    return componente or serie or NEUTRO


def _linha_auditoria_js(plano, pool) -> str:
    """window.linhaAuditoriaHabilidades (exports.js:42) — U+2014."""
    codigos = []
    for h in _cesta_do_plano(plano):
        codigo = h if isinstance(h, str) else (h.get("codigo") or h.get("código") or h.get("code"))
        limpo = str(codigo).strip() if codigo else ""
        if limpo and limpo not in codigos:
            codigos.append(limpo)
    if not codigos:
        return ""
    return f"Habilidades: {', '.join(codigos)} — {_resolve_componente_do_plano(plano, pool)}"


# ----------------------------------------------------------------------------
# Payloads dos 3 modos de geração
# ----------------------------------------------------------------------------

def _plano_da_ia(codigos, componente_errado=None, serie_errada=None):
    """JSON como a IA devolve (pode vir com componente trocado)."""
    plano = {
        "title": "Plano de Aula - Propagação do Calor",
        "habilidades_bncc_selecionadas": list(codigos),
        "estagio_1_resultados_desejados": {
            "competencias_gerais_bncc": ["CG3: Argumentar com evidências"],
            "habilidades_bncc": [f"{c}: {REGISTROS[c]['habilidade']}" for c in codigos],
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
    if componente_errado:
        plano["disciplina"] = componente_errado
        plano["serie_componente"] = f"{S7}: {componente_errado}"
    return plano


def _plano_da_factory(codigos, tema="Conteúdo Curricular"):
    """Espelho de local-ai.js:_fallbackLessonPlan — sem disciplina/serie_componente
    (é aí que entra a cascata do cliente em normalizeFactoryPlan)."""
    return {
        "id": "plan-factory",
        "title": f"Plano de Aula: {tema}",
        "overview": f"Esta aula orienta os alunos na investigação crítica sobre {tema}.",
        "activities": [
            {"titulo": "Atividade 1: Introdução e contextualização",
             "visao_geral": "Apresentação do tema.",
             "descricao": "Apresentar o tema e conectar com conhecimentos prévios.",
             "diferenciacao": "Fornecer glossário."},
        ],
        "assessment": {"tarefa": "Responder em 5 a 8 linhas.",
                       "resposta_exemplar": "Resposta fundamentada."},
        "materiais_necessarios": ["Textos e imagens impressas."],
        "preparacao_necessaria": ["Organizar a sala em grupos."],
        "equivocos_comuns": [{"equivoco": "Compreensão superficial.",
                              "onde_abordar": "Atividade 1",
                              "estrategias": "Perguntas reflexivas."}],
        "habilidades": [{"codigo": c, "descricao": _descricao_skill(c, _skills(*codigos))}
                        for c in codigos],
        "skill_codes": list(codigos),
        "ai_engine": "Gemini Nano (Local)",
    }


def _normalize_factory_plan(raw, fb):
    """Espelho de normalizeFactoryPlan (app.jsx:60-108) — só a parte de componente."""
    plan = dict(raw)
    if not plan.get("serie") and fb.get("serie"):
        plan["serie"] = fb["serie"]
    serie = plan.get("serie") or ""
    sc_backend = str(plan.get("serie_componente") or "").strip()
    sc_componente = _componente_apos_dois_pontos(sc_backend)
    derivada = fb.get("disciplinaDerivada") or ""
    if sc_backend:
        plan["serie_componente"] = sc_backend
        if sc_componente:
            plan["disciplina"] = sc_componente
        elif not plan.get("disciplina") and fb.get("disciplinaTouched"):
            plan["disciplina"] = fb.get("disciplina")
    else:
        if not plan.get("disciplina"):
            plan["disciplina"] = derivada or (fb.get("disciplina") if fb.get("disciplinaTouched") else "")
        elif derivada and not fb.get("disciplinaTouched") and _norm(plan["disciplina"]) != _norm(derivada):
            plan["disciplina"] = derivada
        if plan.get("disciplina"):
            plan["serie_componente"] = f"{serie}: {plan['disciplina']}" if serie else plan["disciplina"]
        elif serie:
            plan["serie_componente"] = serie
    return plan


# ----------------------------------------------------------------------------
# Matriz E2E: 3 modos × 3 condições do form + subject + cesta mista = 12 casos
# ----------------------------------------------------------------------------

CASOS = [
    dict(id="ia-correta-ciencias", modo="ia", cesta=[CI7, CI8], serie=S7,
         cond="correta", ai_divergente=True),
    dict(id="ia-historia-fixada-ciencias", modo="ia", cesta=[CI7], serie=S7,
         cond="historia_fixada", ai_divergente=True),
    dict(id="ia-override-manual-matematica", modo="ia", cesta=[MA1], serie=S6,
         cond="override_manual", ai_divergente=True),
    dict(id="factory-correta-portugues", modo="factory", cesta=[LP5], serie=S5,
         cond="correta"),
    dict(id="factory-historia-fixada-matematica", modo="factory", cesta=[MA1], serie=S6,
         cond="historia_fixada"),
    dict(id="factory-override-manual-portugues", modo="factory", cesta=[LP5], serie=S5,
         cond="override_manual"),
    dict(id="offline-correta-historia", modo="offline", cesta=[HI3], serie=S8,
         cond="correta"),
    dict(id="offline-historia-fixada-ciencias", modo="offline", cesta=[CI7, CI8], serie=S7,
         cond="historia_fixada"),
    dict(id="offline-override-manual-ciencias", modo="offline", cesta=[CI7], serie=S7,
         cond="override_manual"),
    dict(id="ia-subject-historia-cesta-ciencias", modo="ia", cesta=[CI7], serie=S7,
         cond="correta", ai_divergente=True, subject=HISTORIA),
    dict(id="ia-cesta-mista-ciencias-historia", modo="ia", cesta=[CI7, HI3], serie=S7,
         cond="correta", ai_divergente=True),
    dict(id="factory-cesta-mista-historia-ciencias", modo="factory", cesta=[HI3, CI7], serie=S8,
         cond="correta"),
]


def _condicao_form(cond, esperado_api):
    """(disciplina do select, disciplinaTouched) para cada condição do formulário."""
    if cond == "correta":
        return esperado_api, False
    if cond == "historia_fixada":
        return HISTORIA, False
    if cond == "override_manual":
        return HISTORIA, True
    raise AssertionError(f"condição desconhecida: {cond}")


def _componente_errado(esperado_salvo):
    """Componente que NUNCA pode aparecer neste caso."""
    return OUTRO if _norm(esperado_salvo) == _norm(HISTORIA) else HISTORIA


def _gerar_plan_data(caso, client, monkeypatch, pool, caplog):
    """Camada 1 (modos ia/offline): devolve a resposta da API; factory -> None."""
    codigos = caso["cesta"]
    modo = caso["modo"]

    if modo == "factory":
        async def _nao_pode_chamar_ia(*args, **kwargs):
            raise AssertionError("/api/ai não pode ser chamada no modo factory "
                                 "(AIFactory gera no cliente, app.jsx:962)")

        monkeypatch.setattr(ai_engine, "_aexecute_universal_ai", _nao_pode_chamar_ia)
        return None

    if modo == "offline":
        async def ia_indisponivel(prompt, system="", temperature=0.7, provider="auto", **kwargs):
            return "", "nada"

        monkeypatch.setattr(ai_engine, "_aexecute_universal_ai", ia_indisponivel)
    else:
        componente_errado = OUTRO if caso.get("esperado") == HISTORIA else HISTORIA

        async def ia_divergente(prompt, system="", temperature=0.7, provider="auto", **kwargs):
            payload = _plano_da_ia(
                codigos,
                componente_errado=componente_errado if caso.get("ai_divergente") else None,
            )
            return json.dumps(payload, ensure_ascii=False), "ia-teste"

        monkeypatch.setattr(ai_engine, "_aexecute_universal_ai", ia_divergente)

    body = {
        "skill_codes": codigos,
        "target_grade": caso["serie"],
        "duration": "100 minutos",
        "methodology": "Investigativa",
        "ai_provider": "auto",
    }
    if caso.get("subject"):
        body["subject"] = caso["subject"]

    with caplog.at_level(logging.WARNING):
        resp = client.post("/api/ai/generate-lesson-plan", json=body)
    assert resp.status_code == 200, resp.text
    return resp.json()["plan"]


def _esperar_componente_na_api(plan_api, esperado_api, errado):
    """Camada 1: resposta da API coerente com a 1ª skill."""
    assert plan_api["disciplina"] == esperado_api, plan_api["disciplina"]
    assert _componente_apos_dois_pontos(plan_api["serie_componente"]) == esperado_api, \
        plan_api["serie_componente"]
    assert plan_api["disciplina"] != errado
    assert errado not in plan_api["serie_componente"]


# ----------------------------------------------------------------------------
# 1. Matriz (12 casos × 4 camadas)
# ----------------------------------------------------------------------------

@pytest.mark.parametrize("caso", CASOS, ids=[c["id"] for c in CASOS])
def test_matriz_e2e_componente(caso, client, monkeypatch, clean_rate_limiter, caplog):
    codigos = list(caso["cesta"])
    serie = caso["serie"]
    esperado_api = REGISTROS[codigos[0]]["componente"]
    caso = dict(caso, esperado=esperado_api)
    form_disciplina, touched = _condicao_form(caso["cond"], esperado_api)
    esperado_salvo = form_disciplina if touched else esperado_api
    errado = _componente_errado(esperado_salvo)
    pool = _skills(*codigos)

    # ---- Camada 1: resposta da API -----------------------------------------
    plan_api = _gerar_plan_data(caso, client, monkeypatch, pool, caplog)
    if plan_api is not None:
        _esperar_componente_na_api(plan_api, esperado_api, errado)
        if caso.get("ai_divergente") or caso.get("subject"):
            assert "[component-guard]" in caplog.text
    # modo factory: camada 1 é a API de export (assert abaixo).

    # ---- Objeto que o frontend recebe (factory normalizado no cliente) ------
    if plan_api is None:
        fb = {"serie": serie, "disciplina": form_disciplina,
              "disciplinaDerivada": esperado_api, "disciplinaTouched": touched}
        plan_data = _normalize_factory_plan(_plano_da_factory(codigos), fb)
    else:
        plan_data = plan_api

    # ---- Camada 2: objeto salvo (espelho de app.jsx) + normalização ---------
    salvo = _montar_plano_salvo(
        plan_data, codigos, serie, form_disciplina, touched, pool,
        ai_engine_name="Gemini Nano (Local)" if plan_api is None else "Motor Especialista BNCC",
    )
    assert salvo["disciplina"] == esperado_salvo, salvo["disciplina"]
    assert salvo["serie_componente"] == f"{serie}: {esperado_salvo}", salvo["serie_componente"]
    assert salvo["disciplinaTouched"] is (caso["cond"] == "override_manual")
    assert [h["codigo"] for h in salvo["habilidades"]] == codigos

    normalizado = _cascata_componente(salvo, pool)
    assert normalizado["disciplina"] == esperado_salvo
    assert normalizado["serie_componente"] == salvo["serie_componente"]
    blob = json.dumps({"salvo": salvo, "normalizado": normalizado}, ensure_ascii=False)
    assert "EF09HI01" not in blob
    assert errado not in blob

    # ---- Camada 1 (modo factory): exportação via API ------------------------
    if plan_api is None:
        resp = client.post("/api/export/docx", json=salvo)
        assert resp.status_code == 200, resp.text
        assert b"PK" in resp.content[:4]
        texto_api = _texto_docx(io.BytesIO(resp.content))
        assert _linha_serie_componente(texto_api).startswith(
            f"Série/Componente: {serie}: {esperado_salvo}")
        assert f"Habilidades: {', '.join(codigos)} — {esperado_salvo}" in texto_api

    # ---- Camada 3: DOCX -----------------------------------------------------
    texto = _texto_docx(generate_docx_plan(salvo))
    assert _linha_serie_componente(texto).startswith(
        f"Série/Componente: {serie}: {esperado_salvo}")
    assert f"Habilidades: {', '.join(codigos)} — {esperado_salvo}" in texto
    assert "Série/Componente:  - " not in texto
    assert "EF09HI01" not in texto
    if set(codigos) <= CESTA_SEM_HISTORIA and _norm(esperado_salvo) != _norm(HISTORIA):
        assert HISTORIA not in texto

    # ---- Camada 4: string da tela/fallback (o PDF oficial é reportlab) ------
    # LessonPlan.jsx:8-10 lê o plano salvo bruto...
    assert _resolve_componente_do_plano(salvo, pool) == esperado_salvo
    # ...e LessonPlan.jsx:105 normaliza antes de renderizar o cabeçalho.
    serie_comp_tela = _resolve_serie_componente_js(normalizado, pool)
    componente_tela = _resolve_componente_do_plano(normalizado, pool)
    auditoria_tela = _linha_auditoria_js(normalizado, pool)

    assert serie_comp_tela == f"{serie}: {esperado_salvo}"
    assert componente_tela == esperado_salvo
    assert auditoria_tela == f"Habilidades: {', '.join(codigos)} — {esperado_salvo}"
    assert errado != esperado_salvo and errado not in serie_comp_tela
    assert "EF09HI01" not in json.dumps(
        {"serie_comp": serie_comp_tela, "componente": componente_tela,
         "auditoria": auditoria_tela}, ensure_ascii=False)


# ----------------------------------------------------------------------------
# 2. Regressão travada do bug original
# ----------------------------------------------------------------------------

def test_regressao_cesta_ciencias_form_historia(client, monkeypatch,
                                                clean_rate_limiter, caplog):
    """REGRESSÃO DO BUG ORIGINAL: cesta [EF07CI07] + select em 'História'
    (disciplinaTouched=False) tem de resultar em Ciências em TODAS as 4 camadas —
    nunca 'História' e nunca 'EF09HI01'."""
    codigos = [CI7]
    serie = S7
    esperado = C_CI
    pool = _skills(*codigos)

    # IA devolve o plano com o componente errado (o bug original, simulado).
    async def ia_com_historia(prompt, system="", temperature=0.7, provider="auto", **kwargs):
        payload = _plano_da_ia(codigos, componente_errado=HISTORIA)
        return json.dumps(payload, ensure_ascii=False), "ia-teste"

    monkeypatch.setattr(ai_engine, "_aexecute_universal_ai", ia_com_historia)

    with caplog.at_level(logging.WARNING):
        resp = client.post("/api/ai/generate-lesson-plan", json={
            "skill_codes": codigos, "target_grade": serie, "ai_provider": "auto",
        })
    assert resp.status_code == 200, resp.text

    # Camada 1 — resposta da API
    plan_api = resp.json()["plan"]
    _esperar_componente_na_api(plan_api, esperado, HISTORIA)
    assert "[component-guard]" in caplog.text
    assert HISTORIA in caplog.text
    assert CI7 in caplog.text

    # Camada 2 — objeto salvo com o form em 'História' (touched=False)
    salvo = _montar_plano_salvo(plan_api, codigos, serie, HISTORIA, False, pool)
    assert salvo["disciplina"] == esperado
    assert salvo["serie_componente"] == f"{serie}: {esperado}"
    assert salvo["disciplinaTouched"] is False
    normalizado = _cascata_componente(salvo, pool)
    assert normalizado["disciplina"] == esperado
    blob = json.dumps({"plan_api": plan_api, "salvo": salvo,
                       "normalizado": normalizado}, ensure_ascii=False)
    assert HISTORIA not in blob
    assert "EF09HI01" not in blob

    # Camada 3 — DOCX
    texto = _texto_docx(generate_docx_plan(salvo))
    assert _linha_serie_componente(texto).startswith(f"Série/Componente: {serie}: {esperado}")
    assert f"Habilidades: {CI7} — {esperado}" in texto
    assert HISTORIA not in texto
    assert "EF09HI01" not in texto

    # Camada 4 — string da tela/fallback (o PDF oficial é o reportlab abaixo)
    serie_comp_tela = _resolve_serie_componente_js(normalizado, pool)
    componente_tela = _resolve_componente_do_plano(normalizado, pool)
    auditoria_tela = _linha_auditoria_js(normalizado, pool)
    assert serie_comp_tela == f"{serie}: {esperado}"
    assert componente_tela == esperado
    assert auditoria_tela == f"Habilidades: {CI7} — {esperado}"
    assert HISTORIA not in serie_comp_tela
    assert "EF09HI01" not in auditoria_tela

    # O export pela API produz o mesmo DOCX coerente.
    resp_docx = client.post("/api/export/docx", json=salvo)
    assert resp_docx.status_code == 200, resp_docx.text
    texto_rota = _texto_docx(io.BytesIO(resp_docx.content))
    assert f"Série/Componente: {serie}: {esperado}" in texto_rota
    assert f"Habilidades: {CI7} — {esperado}" in texto_rota
    assert HISTORIA not in texto_rota

    # ...e o PDF oficial (reportlab) repete exatamente o mesmo cabeçalho.
    resp_pdf = client.post("/api/export/pdf", json=salvo)
    assert resp_pdf.status_code == 200, resp_pdf.text
    assert resp_pdf.content[:5] == b"%PDF-"
    texto_pdf = _texto_pdf(resp_pdf.content)
    assert f"Série/Componente: {serie}: {esperado}" in texto_pdf
    assert f"Habilidades: {CI7} — {esperado}" in texto_pdf
    assert HISTORIA not in texto_pdf
    assert "EF09HI01" not in texto_pdf


def test_regressao_plano_sem_serie_componente_nem_disciplina():
    """Cenário 2 da regressão: plano SEM serie_componente/disciplina + pool só de
    Ciências. As camadas de tela e DOCX derivam da cesta e nunca devolvem
    'História' nem 'EF09HI01'. (A camada do normalizador JS real fica no Jest:
    __tests__/e2e-component.test.js.)"""
    pool = _skills(CI7, CI8)
    plano = {
        "serie": "7º Ano",
        "tema": "Ecossistemas Brasileiros",
        "habilidades": [
            {"codigo": CI7, "descricao": REGISTROS[CI7]["habilidade"]},
            {"codigo": CI8, "descricao": REGISTROS[CI8]["habilidade"]},
        ],
    }
    assert "serie_componente" not in plano and "disciplina" not in plano

    # Camada 3 — DOCX deriva o componente da 1ª skill
    texto = _texto_docx(generate_docx_plan(plano))
    assert _linha_serie_componente(texto).startswith(f"Série/Componente: 7º Ano - {C_CI}")
    assert f"Habilidades: {CI7}, {CI8} — {C_CI}" in texto
    assert HISTORIA not in texto
    assert "EF09HI01" not in texto

    # Camada 4 — cascata do normalizador + strings do DOM
    normalizado = _cascata_componente(plano, pool)
    assert normalizado["disciplina"] == C_CI
    assert normalizado["serie_componente"] == f"7º Ano: {C_CI}"
    assert _resolve_componente_do_plano(normalizado, pool) == C_CI
    assert _linha_auditoria_js(normalizado, pool) == f"Habilidades: {CI7}, {CI8} — {C_CI}"
    blob = json.dumps(normalizado, ensure_ascii=False)
    assert HISTORIA not in blob
    assert "EF09HI01" not in blob

    # Plano legado: disciplina 'História' gravada sem serie_componente e SEM a
    # flag de toque — a cesta de Ciências tem de mandar.
    legado = {"disciplina": HISTORIA, "disciplinaTouched": False, "skill_codes": [CI7]}
    norm_legado = _cascata_componente(legado, pool)
    assert norm_legado["disciplina"] == C_CI
    # série default do normalizador (plan-normalizer.js:137)
    assert norm_legado["serie_componente"] == f"9º Ano - Ensino Fundamental: {C_CI}"
    assert _resolve_componente_do_plano(norm_legado, pool) == C_CI

    # Sem cesta alguma: componente neutro, nunca o fallback fixo 'História'.
    vazio = _cascata_componente({}, [])
    assert vazio["disciplina"] == NEUTRO
    assert HISTORIA not in json.dumps(vazio, ensure_ascii=False)
