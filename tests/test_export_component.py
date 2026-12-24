# -*- coding: utf-8 -*-
"""
Testes do cabecalho do DOCX de export: componente derivado da skill.

O cabecalho nunca sai vazio nem com componente fixo errado:
- sem serie_componente/disciplina -> deriva da 1a skill (pool oficial ou campo proprio);
- com serie_componente preenchido -> valor mantido;
- sem nada -> 'Componente Curricular';
- linha de auditoria `Habilidades: <codigos> — <componente>` para conferencia no impresso.
"""
import io

from docx import Document

from app.services.docx_generator import generate_docx_plan
from bncc_mcp.server import REGISTROS

CI = "EF07CI01"
CI_7 = "EF07CI07"
CI_8 = "EF07CI08"
COMPONENTE_CIENCIAS = REGISTROS[CI]["componente"]
COMPONENTE_CI_7 = REGISTROS[CI_7]["componente"]
HISTORIA = "História"
NEUTRO = "Componente Curricular"


def _texto_docx(buffer) -> str:
    """Texto completo do DOCX (paragrafos + celulas de tabela)."""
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


def _plano(**overrides) -> dict:
    """Plano de Ciencias sem serie_componente nem disciplina."""
    plano = {
        "title": "Propagacao do Calor",
        "serie": "7º Ano",
        "habilidades": [
            {"codigo": CI_7, "descricao": "Explicar a propagacao do calor"},
            {"codigo": CI_8, "descricao": "Relacionar fontes e trocas de calor"},
        ],
    }
    plano.update(overrides)
    return plano


def _linha_serie_componente(texto: str) -> str:
    for linha in texto.splitlines():
        if linha.startswith("Série/Componente:"):
            return linha
    return ""


# ============================================================================
# 1-3. Cascata de derivacao do serie_comp do cabecalho
# ============================================================================

def test_docx_sem_serie_componente_deriva_componente_da_skill():
    """Sem serie_componente/disciplina, o cabecalho usa o componente da skill."""
    plano = _plano()
    assert "serie_componente" not in plano and "disciplina" not in plano

    texto = _texto_docx(generate_docx_plan(plano))
    linha = _linha_serie_componente(texto)

    assert linha.startswith(f"Série/Componente: 7º Ano - {COMPONENTE_CI_7}")
    assert COMPONENTE_CI_7 in texto
    assert HISTORIA not in texto
    assert "Série/Componente:  - " not in texto


def test_docx_serie_componente_preenchido_e_mantido():
    """serie_componente preenchido tem precedencia sobre a derivacao."""
    texto = _texto_docx(generate_docx_plan(
        _plano(serie_componente="9º Ano: Matematica")
    ))
    linha = _linha_serie_componente(texto)

    assert linha.startswith("Série/Componente: 9º Ano: Matematica")
    assert HISTORIA not in texto


def test_docx_sem_nada_usa_componente_neutro():
    """Plano vazio cai no componente neutro, sem string ' - ' vazia."""
    texto = _texto_docx(generate_docx_plan({}))
    linha = _linha_serie_componente(texto)

    assert linha.startswith(f"Série/Componente: {NEUTRO} |")
    assert "Série/Componente:  - " not in texto
    assert "Série/Componente: -" not in linha
    assert HISTORIA not in texto


def test_docx_componente_da_disciplina_combinado_com_a_serie():
    """disciplina + serie montam o cabecalho quando serie_componente falta."""
    texto = _texto_docx(generate_docx_plan(
        _plano(serie="3º Ano", disciplina="Geografia")
    ))

    assert _linha_serie_componente(texto).startswith("Série/Componente: 3º Ano - Geografia")


def test_docx_componente_inline_na_skill_sem_pool():
    """Skill com campo proprio de componente nao depende do acervo oficial."""
    texto = _texto_docx(generate_docx_plan(_plano(
        habilidades=[{"codigo": "ZZ99ZZ99", "componente": "Artes", "descricao": "x"}]
    )))

    assert _linha_serie_componente(texto).startswith("Série/Componente: 7º Ano - Artes")


def test_docx_skill_codes_derivam_componente_pelo_acervo():
    """Cesta apenas com codigos (skill_codes) tambem deriva pelo pool."""
    texto = _texto_docx(generate_docx_plan({"serie": "7º Ano", "skill_codes": [CI]}))

    assert _linha_serie_componente(texto).startswith(f"Série/Componente: 7º Ano - {COMPONENTE_CIENCIAS}")


# ============================================================================
# 4-5. Linha de auditoria de habilidades
# ============================================================================

def test_docx_linha_auditoria_de_habilidades():
    """Cabeecalho traz 'Habilidades: <codigos> — <componente>' para conferencia."""
    texto = _texto_docx(generate_docx_plan(_plano()))

    assert f"Habilidades: {CI_7}, {CI_8} — {COMPONENTE_CI_7}" in texto


def test_docx_linha_auditoria_usa_componente_do_serie_componente():
    """Com serie_componente preenchido a auditoria repete o componente exibido."""
    texto = _texto_docx(generate_docx_plan(
        _plano(serie_componente="9º Ano: Matematica")
    ))

    assert f"Habilidades: {CI_7}, {CI_8} — Matematica" in texto


def test_docx_sem_habilidades_nao_emite_linha_auditoria():
    """Sem cesta nao ha linha de auditoria (nao duplica informacao)."""
    texto = _texto_docx(generate_docx_plan({"title": "Plano Sem Cesta"}))

    assert "Habilidades:" not in texto


def test_docx_linha_auditoria_usa_cesta_alternativa():
    """skill_codes e basket tambem alimentam codigos + componente da auditoria."""
    por_codes = _texto_docx(generate_docx_plan({"serie": "7º Ano", "skill_codes": [CI]}))
    assert f"Habilidades: {CI} — {COMPONENTE_CIENCIAS}" in por_codes

    por_basket = _texto_docx(generate_docx_plan({"serie": "7º Ano", "basket": [CI_7]}))
    assert f"Habilidades: {CI_7} — {COMPONENTE_CI_7}" in por_basket


def test_docx_cesta_vazia_nao_oculta_fonte_alternativa():
    """habilidades vazio cai para skill_codes (mesma ordem de fontes do frontend)."""
    texto = _texto_docx(generate_docx_plan({
        "serie": "7º Ano", "habilidades": [], "skill_codes": [CI_7],
    }))

    assert f"Habilidades: {CI_7} — {COMPONENTE_CI_7}" in texto


def test_docx_nunca_imprime_historia_para_plano_de_ciencias():
    """Regressao do bug: cesta de Ciencias nunca vira História no DOCX."""
    texto = _texto_docx(generate_docx_plan(_plano(
        serie_componente="",
        disciplina="",
        habilidades=[{"codigo": CI, "descricao": "Skill de Ciencias"}],
    )))

    assert COMPONENTE_CIENCIAS in texto
    assert HISTORIA not in texto


# ============================================================================
# 6. Rota /api/export/docx (payload extra -> DOCX coerente)
# ============================================================================

def test_rota_export_docx_deriva_componente_da_skill(client, clean_rate_limiter):
    """POST /api/export/docx sem serie_componente deriva o componente correto."""
    resp = client.post("/api/export/docx", json={
        "title": "Propagacao do Calor",
        "serie": "7º Ano",
        "habilidades": [{"codigo": CI, "descricao": "Explicar a propagacao do calor"}],
    })

    assert resp.status_code == 200, resp.text
    assert b"PK" in resp.content[:4]
    texto = _texto_docx(io.BytesIO(resp.content))
    assert f"Série/Componente: 7º Ano - {COMPONENTE_CIENCIAS}" in texto
    assert f"Habilidades: {CI} — {COMPONENTE_CIENCIAS}" in texto
    assert HISTORIA not in texto


# ============================================================================
# 7. Secoes do plano no DOCX (objetivos/materiais/preparacao/equivocos)
# ============================================================================

def _plano_completo() -> dict:
    return _plano(
        visao_geral="Contexto da aula de calor.",
        objetivos=["Explicar a propagacao do calor por conducao."],
        materiais_necessarios=["Termometro", "Recipientes com agua"],
        preparacao_necessaria=["Aquecer a agua antes da aula."],
        equivocos_comuns=[{
            "equivoco": "Calor e temperatura sao a mesma coisa.",
            "onde_abordar": "Atividade 1",
            "estrategias": "Comparar medidas em corpos diferentes.",
        }],
        atividades=[{"titulo": "Experimento", "descricao": "Medir temperaturas."}],
        avaliacao={"tarefa": "Explique a conducao.", "resposta_exemplar": "Resposta."},
    )


def test_docx_renderiza_objetivos_materiais_preparacao_equivocos():
    texto = _texto_docx(generate_docx_plan(_plano_completo()))

    for trecho in (
        "MATERIAIS NECESSÁRIOS", "Termometro", "Recipientes com agua",
        "PREPARAÇÃO PRÉVIA", "Aquecer a agua antes da aula.",
        "EQUÍVOCOS COMUNS & ESTRATÉGIAS PEDAGÓGICAS",
        "Calor e temperatura sao a mesma coisa.",
        "(abordar em: Atividade 1)",
        "Estratégia: Comparar medidas em corpos diferentes.",
        "OBJETIVOS DE APRENDIZAGEM",
        "Explicar a propagacao do calor por conducao.",
    ):
        assert trecho in texto, trecho


def test_docx_secoes_na_ordem_da_impressao_paginada():
    texto = _texto_docx(generate_docx_plan(_plano_completo()))

    ordem = [
        "HABILIDADES CURRICULARES MOBILIZADAS",
        "MATERIAIS NECESSÁRIOS",
        "PREPARAÇÃO PRÉVIA",
        "EQUÍVOCOS COMUNS",
        "OBJETIVOS DE APRENDIZAGEM",
        "MOMENTOS PEDAGÓGICOS",
        "INSTRUMENTO AVALIATIVO",
    ]
    posicoes = [texto.index(titulo) for titulo in ordem]
    assert posicoes == sorted(posicoes)


def test_docx_sem_campos_nao_mostra_secao_vazia():
    texto = _texto_docx(generate_docx_plan(_plano()))

    for titulo in ("MATERIAIS NECESSÁRIOS", "PREPARAÇÃO PRÉVIA",
                   "EQUÍVOCOS COMUNS", "OBJETIVOS DE APRENDIZAGEM"):
        assert titulo not in texto


def test_docx_campos_vazios_ou_invalidos_nao_quebram():
    texto = _texto_docx(generate_docx_plan(_plano(
        objetivos=["", None],
        materiais_necessarios="",
        preparacao_necessaria=[{}],
        equivocos_comuns=[{}, ""],
    )))

    for titulo in ("MATERIAIS NECESSÁRIOS", "PREPARAÇÃO PRÉVIA",
                   "EQUÍVOCOS COMUNS", "OBJETIVOS DE APRENDIZAGEM"):
        assert titulo not in texto


def test_docx_aceita_aliases_e_shape_estagios():
    texto = _texto_docx(generate_docx_plan(_plano(
        estagio_1_resultados_desejados={
            "objetivos_aprendizagem": ["Objetivo do estagio 1."],
        },
        estagio_3_plano_aprendizagem={
            "materiais_necessarios": ["Material do estagio 3."],
            "preparacao_necessaria": ["Preparacao do estagio 3."],
            "equivocos_comuns": ["Equivoco do estagio 3."],
        },
    )))

    for trecho in ("Objetivo do estagio 1.", "Material do estagio 3.",
                   "Preparacao do estagio 3.", "Equivoco do estagio 3."):
        assert trecho in texto, trecho
