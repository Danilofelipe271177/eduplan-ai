# -*- coding: utf-8 -*-
"""
Testes da exportação PDF A4 do plano de aula (reportlab) — POST /api/export/pdf.

O PDF é o sucessor do html2pdf client-side: texto pesquisável, links clicáveis,
bookmarks de seção, rodapé "Página X de Y" e o MESMO cabeçalho do DOCX
(cascata série/componente + linha de auditoria em app.services.plan_fields).
"""
import io

from pypdf import PdfReader

from bncc_mcp.server import REGISTROS

CI7 = "EF07CI07"
CI8 = "EF07CI08"
COMPONENTE_CI = REGISTROS[CI7]["componente"]
HISTORIA = REGISTROS["EF08HI03"]["componente"]
NEUTRO = "Componente Curricular"


def _reader(content: bytes) -> PdfReader:
    return PdfReader(io.BytesIO(content))


def _texto_pdf(content: bytes) -> str:
    """Texto extraído de todas as páginas (o PDF é vetorial, não uma foto)."""
    return "\n".join(page.extract_text() or "" for page in _reader(content).pages)


def _linha_serie_componente(texto: str) -> str:
    for linha in texto.splitlines():
        if linha.startswith("Série/Componente:"):
            return linha
    return ""


def _plano(**overrides) -> dict:
    """Plano de Ciências do 7º ano, sem serie_componente nem disciplina."""
    plano = {
        "id": "plan-pdf-0001",
        "title": "Propagação do Calor",
        "serie": "7º Ano - Ensino Fundamental",
        "visao_geral": "Investigação dos mecanismos de transferência térmica.",
        "habilidades": [
            {"codigo": CI7, "descricao": "Relacionar fontes e trocas de calor."},
            {"codigo": CI8, "descricao": "Explicar a propagação do calor."},
        ],
    }
    plano.update(overrides)
    return plano


# ============================================================================
# 1. Contrato HTTP da rota
# ============================================================================

def test_export_pdf_success(client, clean_rate_limiter):
    """Rota devolve PDF real: 200, media type e magic bytes %PDF."""
    resp = client.post("/api/export/pdf", json=_plano())

    assert resp.status_code == 200, resp.text
    assert resp.headers["content-type"] == "application/pdf"
    assert resp.content[:5] == b"%PDF-"
    assert len(resp.content) > 1000


def test_export_pdf_filename(client, clean_rate_limiter):
    """Content-Disposition traz nome sanitizado com extensão .pdf."""
    resp = client.post("/api/export/pdf", json=_plano())

    assert resp.status_code == 200
    assert 'Plano_de_Aula_plan-pdf-0001.pdf' in resp.headers["content-disposition"]


def test_export_pdf_plano_vazio(client, clean_rate_limiter):
    """Payload cai no cabeçalho neutro sem quebrar (paridade com o DOCX)."""
    resp = client.post("/api/export/pdf", json={})

    assert resp.status_code == 200
    assert resp.content[:5] == b"%PDF-"
    linha = _linha_serie_componente(_texto_pdf(resp.content))
    assert linha.startswith(f"Série/Componente: {NEUTRO}")


def test_export_pdf_aceita_campos_extras(client, clean_rate_limiter):
    """Campos extras do plano não derrubam a exportação (model_config extra=allow)."""
    resp = client.post("/api/export/pdf", json=_plano(
        campo_custom="x" * 200,
        atividades=[{"titulo": "Momento 1", "descricao": "Desc"}],
    ))

    assert resp.status_code == 200, resp.text
    assert resp.content[:5] == b"%PDF-"


# ============================================================================
# 2. Cabeçalho: mesma cascata do DOCX/tela (regressão do bug Ciências->História)
# ============================================================================

def test_pdf_deriva_componente_da_skill(client, clean_rate_limiter):
    """Sem serie_componente/disciplina o cabeçalho usa o componente da skill."""
    resp = client.post("/api/export/pdf", json=_plano())
    texto = _texto_pdf(resp.content)

    linha = _linha_serie_componente(texto)
    assert linha.startswith(f"Série/Componente: 7º Ano - Ensino Fundamental - {COMPONENTE_CI}")
    assert COMPONENTE_CI in texto
    assert HISTORIA not in texto


def test_pdf_mantem_serie_componente_informado(client, clean_rate_limiter):
    """serie_componente preenchido tem precedência sobre a derivação."""
    resp = client.post("/api/export/pdf", json=_plano(
        serie_componente="9º Ano: Matemática"
    ))
    linha = _linha_serie_componente(_texto_pdf(resp.content))

    assert linha.startswith("Série/Componente: 9º Ano: Matemática")


def test_pdf_linha_auditoria_de_habilidades(client, clean_rate_limiter):
    """Cabeçalho traz 'Habilidades: <códigos> — <componente>' (U+2014)."""
    resp = client.post("/api/export/pdf", json=_plano())
    texto = _texto_pdf(resp.content)

    assert f"Habilidades: {CI7}, {CI8} — {COMPONENTE_CI}" in texto


def test_pdf_sem_cesta_nao_emite_auditoria(client, clean_rate_limiter):
    """Sem skills não há linha de auditoria (não duplica informação)."""
    resp = client.post("/api/export/pdf", json={"title": "Plano Sem Cesta"})
    texto = _texto_pdf(resp.content)

    assert "Habilidades:" not in texto


def test_pdf_cesta_apenas_codigos_deriva_componente(client, clean_rate_limiter):
    """skill_codes (strings) vira chip de código e deriva componente do acervo."""
    resp = client.post("/api/export/pdf", json={
        "title": "Plano por códigos",
        "serie": "7º Ano - Ensino Fundamental",
        "skill_codes": [CI7],
    })
    texto = _texto_pdf(resp.content)

    assert CI7 in texto
    assert f"Série/Componente: 7º Ano - Ensino Fundamental - {COMPONENTE_CI}" in texto


# ============================================================================
# 3. Conteúdo vetorial: seções, acentos, links, metadados, bookmarks
# ============================================================================

def test_pdf_renderiza_secoes_do_plano(client, clean_rate_limiter):
    """Todas as seções do plano aparecem como texto pesquisável."""
    resp = client.post("/api/export/pdf", json=_plano(
        materiais_necessarios=["Termômetros e copos com água."],
        preparacao_necessaria=["Preparar o material de laboratório."],
        equivocos_comuns=[{"equivoco": "Confundir sensação térmica com temperatura.",
                           "onde_abordar": "Atividade 1",
                           "estrategias": "Comparar com a leitura do termômetro."}],
        atividades=[{"titulo": "Investigação inicial",
                     "descricao": "Observação de amostras metálicas.",
                     "diferenciacao": "Glossário ilustrado."}],
        avaliacao={"tarefa": "Explique a condução do calor.",
                   "resposta_exemplar": "O metal é condutor."},
    ))
    texto = _texto_pdf(resp.content)

    for trecho in (
        "VISÃO GERAL DA AULA",
        "HABILIDADES DA BNCC",
        "MATERIAIS NECESSÁRIOS",
        "PREPARAÇÃO NECESSÁRIA",
        "EQUÍVOCOS COMUNS",
        "MOMENTOS PEDAGÓGICOS",
        "AVALIAÇÃO",
        "Termômetros e copos com água.",
        "Glossário ilustrado.",
        "O metal é condutor.",
        "Assinatura do(a) Professor(a)",
    ):
        assert trecho in texto, f"trecho ausente: {trecho}"


def test_pdf_acentuacao_integra(client, clean_rate_limiter):
    """Acentuação PT-BR sai correta nas fontes base-14 (cp1252), não como '?'/mojibake."""
    resp = client.post("/api/export/pdf", json=_plano(
        title="Avaliação Diagnóstica: concepções prévias",
        serie="7º Ano",
        disciplina="Ciências",
    ))
    texto = _texto_pdf(resp.content)

    assert "Avaliação Diagnóstica" in texto
    assert "concepções prévias" in texto
    assert "7º Ano" in texto
    assert "é" in texto and "ç" in texto and "ã" in texto


def test_pdf_links_de_recursos_sao_clicaveis(client, clean_rate_limiter):
    """Recursos digitais viram anotação /URI clicável no PDF."""
    resp = client.post("/api/export/pdf", json=_plano(
        recursos_digitais=[{
            "id": "rec-1",
            "titulo": "Simulador de trocas térmicas",
            "tipo": "ferramenta",
            "url": "https://example.org/simulador",
        }],
    ))
    texto = _texto_pdf(resp.content)

    assert "Simulador de trocas térmicas" in texto
    assert "https://example.org/simulador" in texto
    assert b"/URI" in resp.content


def test_pdf_metadados_e_bookmarks(client, clean_rate_limiter):
    """PDF com título/autor definidos e outline (bookmarks) das seções."""
    resp = client.post("/api/export/pdf", json=_plano(
        materiais_necessarios=["Lousa"],
        atividades=[{"titulo": "Momento 1", "descricao": "Desc"}],
    ))
    reader = _reader(resp.content)
    texto = _texto_pdf(resp.content)

    assert (reader.metadata or {}).get("/Title") == "Propagação do Calor"
    assert (reader.metadata or {}).get("/Author") == "EduPlan AI"
    assert "Página 1 de" in texto
    assert len(reader.outline) >= 3


def test_pdf_multipagina_mantem_rodape(client, clean_rate_limiter):
    """Plano longo quebra página e cada página ganha numeração."""
    paragrafos = [f"Parágrafo {i} sobre a investigação científica em sala de aula. "
                  f"Texto longo para forçar a quebra de página no layout A4. " * 3
                  for i in range(12)]
    resp = client.post("/api/export/pdf", json=_plano(
        visao_geral="\n\n".join(paragrafos),
        atividades=[{"titulo": f"Momento {i}", "descricao": "Descrição " * 40}
                    for i in range(6)],
    ))
    reader = _reader(resp.content)
    texto = _texto_pdf(resp.content)

    assert len(reader.pages) > 1
    assert f"Página 1 de {len(reader.pages)}" in texto
    assert f"Página {len(reader.pages)} de {len(reader.pages)}" in texto


# ============================================================================
# 4. Shape "estágios" (motor pedagógico) e rubrica
# ============================================================================

def test_pdf_renderiza_shape_estagios(client, sample_plan, clean_rate_limiter):
    """Planos no shape estagio_* (sem campos top-level) também são impressos."""
    resp = client.post("/api/export/pdf", json=sample_plan)
    texto = _texto_pdf(resp.content)

    assert resp.status_code == 200, resp.text
    assert "Aula sobre equacoes do 2 grau" in texto
    assert "Lousa" in texto
    assert "Resolva as equacoes" in texto
    assert "Compreensao Conceitual" in texto    # rubrica de estagio_2


def test_pdf_rubrica_analitica_em_tabela(client, clean_rate_limiter):
    """Rubrica de avaliacao.rubrica vira tabela com os 4 níveis."""
    resp = client.post("/api/export/pdf", json=_plano(
        avaliacao={
            "tarefa": "Produzir um texto argumentativo.",
            "rubrica": {
                "titulo": "Rubrica Argumentativa",
                "dimensoes": [
                    {"dimensao": "Compreensão", "em_desenvolvimento": "a",
                     "basico": "b", "proficiente": "c", "avancado": "d"},
                ],
            },
        },
    ))
    texto = _texto_pdf(resp.content)

    assert "RUBRICA ANALÍTICA" in texto
    assert "Rubrica Argumentativa" in texto
    assert "Em Desenvolvimento" in texto
    assert "Avançado" in texto
    assert "Critério: Compreensão" in texto
