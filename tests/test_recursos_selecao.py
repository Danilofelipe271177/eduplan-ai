# -*- coding: utf-8 -*-
"""
Seleção de recursos digitais: ranking determinístico, resolução de IDs e
integração com o plano de aula.

Fluxo (regra de ouro: a IA NUNCA escreve URLs):
prompt (IDs do catálogo) -> IA devolve `recursos_digitais_ids` -> resolve_ids
(expande só IDs válidos) -> se nada válido, select_recursos (fallback
determinístico). Nenhuma URL fora do catálogo chega ao plano.

Testes sem rede: provider "fallback" ou `_aexecute_universal_ai` mockado.
"""
import json

import pytest

from app.services import ai_engine, recursos_catalog as rc
from app.services.recursos_catalog import (
    build_prompt_block,
    load_catalog,
    reload_catalog,
    resolve_ids,
    select_recursos,
)
from bncc_mcp.server import REGISTROS

MAT = "EF07MA31"       # presente em app-matematica-geogebra (habilidade+disciplina)
CI = "EF07CI01"
SERIE = "7º Ano"
COMPONENTE_CI = REGISTROS[CI]["componente"]

ORIGINAL_CATALOG_PATH = rc.CATALOG_PATH


@pytest.fixture
def catalogo_vazio(monkeypatch, tmp_path):
    """Catálogo vazio ponteiro para o módulo (recarrega e restaura ao final)."""
    vazio = tmp_path / "recursos_catalog.json"
    vazio.write_text(json.dumps({"version": 1, "recursos": []}), encoding="utf-8")
    monkeypatch.setattr(rc, "CATALOG_PATH", vazio)
    reload_catalog()
    yield
    rc.CATALOG_PATH = ORIGINAL_CATALOG_PATH
    reload_catalog()


def _ids(selecao):
    return [r["id"] for r in selecao]


def _catalogo_ids():
    return {str(r.get("id")) for r in load_catalog().get("recursos", [])}


def _catalogo_urls():
    return {str(r.get("url") or "") for r in load_catalog().get("recursos", [])}


def _plano_ia(**overrides):
    """Plano como a IA devolve (sem recursos — default de `_post_process_plan`)."""
    plano = {
        "title": "Frações na reta numérica",
        "habilidades_bncc_selecionadas": [MAT],
        "estagio_1_resultados_desejados": {
            "competencias_gerais_bncc": ["CG1: Raciocínio lógico"],
            "habilidades_bncc": [f"{MAT}: {REGISTROS[MAT]['habilidade']}"],
            "objetivos_aprendizagem": ["Identificar frações na reta numérica"],
            "questoes_essenciais": ["Como representar frações?"],
        },
        "estagio_2_evidencias": {
            "criterios_sucesso": ["Representa frações na reta"],
            "instrumento_avaliativo": {
                "tipo": "Ticket de Saída",
                "tarefa": "Resuma o que aprendeu",
                "resposta_exemplar": "Resposta fundamentada",
            },
        },
        "estagio_3_plano_aprendizagem": {
            "visao_geral": "Sequência didática sobre frações na reta numérica.",
            "materiais_necessarios": ["Régua numérica desenhada"],
            "preparacao_necessaria": ["Preparar cartazes"],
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
# 1. select_recursos: ranking determinístico
# ============================================================================

def test_select_recursos_prioriza_habilidade_e_disciplina():
    """Habilidade + disciplina + série é o topo do ranking, sem IDs repetidos."""
    selecao = select_recursos("Matemática", SERIE, [MAT], "", limit=6)
    ids = _ids(selecao)

    assert ids, "catálogo real não pode retornar vazio"
    assert len(ids) == len(set(ids)), f"IDs duplicados: {ids}"
    assert MAT in selecao[0]["habilidades"]
    assert rc._norm(selecao[0]["disciplina"]) == "matematica"

    scores = [
        rc._score_recurso(r, disciplina_norm="matematica", faixas={"anos_finais"},
                          habilidades={MAT}, tema_words=set())
        for r in selecao
    ]
    assert scores == sorted(scores, reverse=True), f"fora de ordem: {scores}"
    assert scores[0] >= 6, "habilidade(3)+disciplina(2)+série(1) deve liderar"
    # Combinacões parciais ficam atrás: disciplina sozinha vale 2 (+1 de série).
    assert scores[0] > 3


def test_select_recursos_nunca_duplica_ids_e_respeita_limit():
    selecao = select_recursos("Matemática", SERIE, [MAT], "frações", limit=3)
    ids = _ids(selecao)

    assert 0 < len(ids) <= 3
    assert len(ids) == len(set(ids))
    assert len(select_recursos("Matemática", SERIE, [MAT], "frações", limit=1)) <= 1


def test_select_recursos_sem_criterios_retorna_os_melhores_neutros():
    """Score 0 só é descartado se há positivos: nunca vazio com catálogo cheio."""
    todos = select_recursos("", "", [], "", limit=1000)
    catalogo = load_catalog()["recursos"]
    # Link confirmado quebrado sai da seleção (verificação periódica).
    vivos = [r for r in rc._entries() if not rc.link_quebrado(r)]

    assert len(todos) == len(vivos) <= len(catalogo)
    assert len({r["id"] for r in todos}) == len(todos)


def test_select_recursos_vazio_somente_com_catalogo_vazio(catalogo_vazio):
    assert load_catalog()["recursos"] == []
    assert select_recursos("Matemática", SERIE, [MAT], "frações") == []


@pytest.mark.parametrize("serie,faixa_esperada", [
    ("7º Ano", "anos_finais"),
    ("9 ano", "anos_finais"),
    ("6 ano", "anos_finais"),
    ("5º Ano do Ensino Fundamental", "anos_iniciais"),
    ("1º Ano", "anos_iniciais"),
    ("Ensino Fundamental - Anos Finais", "anos_finais"),
    ("Ensino Médio - 1ª Série", "ensino_medio"),
    ("1º-3º EM", "ensino_medio"),
])
def test_select_recursos_mapeia_serie_para_faixa(serie, faixa_esperada):
    assert faixa_esperada in rc._serie_faixas(serie)


# ============================================================================
# 2. resolve_ids: só IDs do catálogo, na ordem pedida
# ============================================================================

def test_resolve_ids_descarta_desconhecidos_e_preserva_ordem():
    pedidos = [
        "yt-matematica-media-moda-mediana",
        "id-que-nao-existe",
        "app-matematica-geogebra",
        "yt-matematica-media-moda-mediana",
        42,
    ]
    resolvidos = resolve_ids(pedidos)

    assert _ids(resolvidos) == [
        "yt-matematica-media-moda-mediana",
        "app-matematica-geogebra",
    ]
    for item in resolvidos:
        assert item["url"].startswith("https://") or item["url"] == ""


def test_resolve_ids_somente_desconhecidos_retorna_vazio():
    assert resolve_ids(["fantasma-1", "yt-tambem-nao-existe"]) == []
    assert resolve_ids(None) == []
    assert resolve_ids("yt-matematica-media-moda-mediana")


def test_resolve_ids_catalogo_vazio_descarta_tudo(catalogo_vazio):
    assert resolve_ids(["yt-matematica-media-moda-mediana"]) == []


# ============================================================================
# 3. build_prompt_block
# ============================================================================

def test_build_prompt_block_catalogo_vazio_retorna_vazio(catalogo_vazio):
    assert build_prompt_block("Matemática", SERIE, [MAT], "frações") == ""


def test_build_prompt_block_contem_ids_e_respeita_max_chars():
    candidatos = select_recursos("Matemática", SERIE, [MAT], "", limit=6)
    block = build_prompt_block("Matemática", SERIE, [MAT], "", max_chars=3000, max_items=6)

    assert block.startswith("### RECURSOS DIGITAIS DISPONÍVEIS")
    assert "NUNCA invente URLs" in block
    assert all(f"[{rid}]" in block for rid in _ids(candidatos))
    assert len(block) <= 3000
    assert len(block.splitlines()) <= 2 + len(candidatos)


def test_build_prompt_block_curto_e_apertado():
    block = build_prompt_block("Matemática", SERIE, [MAT], "", max_chars=400, max_items=12)
    assert block
    assert len(block) <= 400


def test_prompts_de_plano_incluem_bloco_e_campo_de_ids():
    skills = [REGISTROS[MAT]]
    full = ai_engine._build_lesson_plan_prompt(
        skills, SERIE, "1 aula (50 min)", "investigativa",
        custom_instructions="frações",
    )
    simples = ai_engine._build_lesson_plan_prompt_simple(
        skills, SERIE, "1 aula (50 min)", "investigativa",
        custom_instructions="frações",
    )

    for prompt in (full, simples):
        assert "### RECURSOS DIGITAIS DISPONÍVEIS" in prompt
        assert '"recursos_digitais_ids": ["id1", "id2", "id3"]' in prompt
        assert "NUNCA escreva URLs" in prompt
        assert "de 0 a 8 IDs" in prompt
        assert "OBRIGATÓRIO" in prompt
        assert "use [] em vez de forçar recomendação fraca" in prompt or "use []" in prompt
        assert '"recursos_digitais_ids" é opcional' not in prompt


# ============================================================================
# 4. _post_process_plan: IDs alucinados descartados, campo sempre presente
# ============================================================================

def test_post_process_plan_preenche_recursos_deterministicamente():
    """Sem IDs da IA, o seletor determinístico preenche a partir do plano."""
    plano = _plano_ia()
    resultado = ai_engine._post_process_plan(
        plano, [REGISTROS[MAT]], target_grade=SERIE
    )

    assert isinstance(resultado["recursos_digitais"], list)
    assert resultado["recursos_digitais"], "catálogo real não pode ficar vazio"
    ids = _ids(resultado["recursos_digitais"])
    assert set(ids) <= _catalogo_ids()
    assert len(ids) == len(set(ids))
    for item in resultado["recursos_digitais"]:
        assert item["url"].startswith("https://") or item["url"] == ""


def test_post_process_plan_descarta_ids_alucinados():
    """IDs fora do catálogo somem; só o ID válido sobrevive (URL vem do catálogo)."""
    valido = "yt-matematica-fracoes-introducao"
    plano = _plano_ia(
        recursos_digitais_ids=["id-alucinado-999", "yt-tambem-inventado"],
        estagio_3_plano_aprendizagem={
            "visao_geral": "Frações",
            "materiais_necessarios": [],
            "recursos_digitais_ids": ["outro-id-fantasma", valido],
            "atividades": [],
        },
    )
    resultado = ai_engine._post_process_plan(
        plano, [REGISTROS[MAT]], target_grade=SERIE
    )

    ids = _ids(resultado["recursos_digitais"])
    assert ids == [valido], f"esperado só o ID válido, veio {ids}"
    assert resultado["estagio_3_plano_aprendizagem"]["recursos_digitais_ids"] == ids
    assert resultado["recursos_digitais_ids"] == ids


def test_post_process_plan_reescreve_url_vinda_da_ia():
    """Objeto com URL alucinada vira o objeto canônico do catálogo."""
    rid = "app-matematica-geogebra"
    canonico = resolve_ids([rid])[0]
    plano = _plano_ia(recursos_digitais=[{
        "id": rid, "titulo": "inventado", "url": "https://exemplo-inventado.com/x",
    }])
    resultado = ai_engine._post_process_plan(
        plano, [REGISTROS[MAT]], target_grade=SERIE
    )

    assert _ids(resultado["recursos_digitais"]) == [rid]
    assert resultado["recursos_digitais"][0]["url"] == canonico["url"]


def test_post_process_plan_campo_existe_mesmo_vazio(catalogo_vazio):
    resultado = ai_engine._post_process_plan(
        _plano_ia(), [REGISTROS[MAT]], target_grade=SERIE
    )
    assert resultado["recursos_digitais"] == []


def test_fallback_deterministico_inclui_recursos():
    """_build_fallback_plan já nasce com recursos do catálogo."""
    skills = [REGISTROS[MAT]]
    plano = ai_engine._generate_pedagogical_lesson_plan(
        skills_data=skills,
        target_grade=SERIE,
        duration="1 aula (50 min)",
        methodology="investigativa",
        provider="fallback",
    )

    assert plano["_ai_engine"].startswith("fallback")
    ids = _ids(plano["recursos_digitais"])
    assert ids and set(ids) <= _catalogo_ids()
    assert len(ids) == len(set(ids))


# ============================================================================
# 5. POST /api/ai/generate-lesson-plan: resposta com só IDs do catálogo
# ============================================================================

def test_gerar_plano_retorna_recursos_apenas_do_catalogo(
    client, monkeypatch, clean_rate_limiter
):
    """IA devolve IDs válidos + alucinados + URL forjada: só o catálogo sobrevive."""
    validos = ["yt-ciencias-ciclo-da-agua", "app-ciencias-phet"]

    async def ia_com_recursos(prompt, system="", temperature=0.7,
                              provider="auto", **kwargs):
        payload = _plano_ia(
            habilidades_bncc_selecionadas=[CI],
            title="Propagação do calor",
            estagio_1_resultados_desejados={
                "competencias_gerais_bncc": ["CG3: Argumentar com evidências"],
                "habilidades_bncc": [f"{CI}: {REGISTROS[CI]['habilidade']}"],
                "objetivos_aprendizagem": ["Explicar a propagação do calor"],
                "questoes_essenciais": ["Como o calor se propaga?"],
            },
            estagio_3_plano_aprendizagem={
                "visao_geral": "Sequência didática sobre propagação do calor.",
                "materiais_necessarios": ["Folhas de registro"],
                "recursos_digitais_ids": validos + ["id-inventado-pela-ia"],
                "atividades": [
                    {"titulo": "Atividade 1", "momento_whereto": "Hook",
                     "duracao_estimada": "15 min", "visao_geral": "Sondagem",
                     "descricao": "Levantar hipóteses"}
                ],
            },
            recursos_digitais=[
                {"id": "id-inventado-pela-ia", "url": "https://site-falso.com/aula"},
            ],
        )
        return json.dumps(payload, ensure_ascii=False), "ia-teste"

    monkeypatch.setattr(ai_engine, "_aexecute_universal_ai", ia_com_recursos)

    resp = client.post("/api/ai/generate-lesson-plan", json={
        "skill_codes": [CI],
        "target_grade": SERIE,
        "theme": "Propagação do calor",
        "ai_provider": "auto",
    })

    assert resp.status_code == 200, resp.text
    plan = resp.json()["plan"]

    assert isinstance(plan.get("recursos_digitais"), list)
    assert plan["recursos_digitais"], "esperava recursos expandidos do catálogo"

    ids = _ids(plan["recursos_digitais"])
    assert ids == validos, f"IDs alucinados passaram: {ids}"

    urls_catalogo = _catalogo_urls()
    for item in plan["recursos_digitais"]:
        url = item.get("url", "")
        assert url == "" or url.startswith("https://"), url
        assert url in urls_catalogo, f"URL fora do catálogo: {url}"
    blob = json.dumps(plan, ensure_ascii=False)
    assert "https://site-falso.com/aula" not in blob
    assert "id-inventado-pela-ia" not in blob


def test_gerar_plano_offline_preenche_recursos_por_fallback(
    client, monkeypatch, clean_rate_limiter
):
    """IA indisponível -> plano fallback também traz recursos do catálogo."""

    async def ia_indisponivel(prompt, system="", temperature=0.7, provider="auto", **kwargs):
        return "", "nada"

    monkeypatch.setattr(ai_engine, "_aexecute_universal_ai", ia_indisponivel)

    resp = client.post("/api/ai/generate-lesson-plan", json={
        "skill_codes": [MAT],
        "target_grade": SERIE,
        "ai_provider": "auto",
    })

    assert resp.status_code == 200, resp.text
    plan = resp.json()["plan"]

    assert isinstance(plan.get("recursos_digitais"), list)
    ids = _ids(plan["recursos_digitais"])
    assert ids and set(ids) <= _catalogo_ids()
    for item in plan["recursos_digitais"]:
        url = item.get("url", "")
        assert url == "" or url.startswith("https://")
        assert url in _catalogo_urls()


# ============================================================================
# 6. Faixa 3-8, mix de tipos e desempate estável variável
# ============================================================================

@pytest.fixture
def catalogo_tres_tipos(monkeypatch, tmp_path):
    """Catálogo sintético: topo do ranking só com vídeos (apps e dicas abaixo)."""
    recursos = []
    for i in range(6):
        recursos.append({
            "id": f"vid-{i}", "tipo": "video", "titulo": f"Vídeo {i}",
            "descricao": "Vídeo de frações", "url": f"https://exemplo.com/v{i}",
            "disciplina": "Matemática", "serie_faixa": ["anos_finais"],
            "habilidades": [MAT], "tags": ["frações"],
        })
    for i in range(4):
        recursos.append({
            "id": f"app-{i}", "tipo": "app" if i % 2 == 0 else "ferramenta",
            "titulo": f"App {i}", "descricao": "App de frações",
            "url": f"https://exemplo.com/a{i}", "disciplina": "Matemática",
            "serie_faixa": ["anos_finais"], "habilidades": [], "tags": [],
        })
    for i in range(4):
        recursos.append({
            "id": f"dica-{i}", "tipo": "dica", "titulo": f"Dica {i}",
            "descricao": "Dica de estudo", "url": "",
            "disciplina": "Língua Portuguesa", "serie_faixa": ["anos_finais"],
            "habilidades": [], "tags": ["estudo"],
        })
    alvo = tmp_path / "recursos_catalog.json"
    alvo.write_text(json.dumps({"version": 1, "recursos": recursos}), encoding="utf-8")
    monkeypatch.setattr(rc, "CATALOG_PATH", alvo)
    reload_catalog()
    yield
    rc.CATALOG_PATH = ORIGINAL_CATALOG_PATH
    reload_catalog()


@pytest.fixture
def catalogo_sem_dicas(monkeypatch, tmp_path):
    """Catálogo real filtrado: nenhum item do tipo `dica` (mix não pode inventar)."""
    base = [r for r in load_catalog()["recursos"] if r.get("tipo") != "dica"]
    alvo = tmp_path / "recursos_catalog.json"
    alvo.write_text(json.dumps({"version": 1, "recursos": base}, ensure_ascii=False),
                    encoding="utf-8")
    monkeypatch.setattr(rc, "CATALOG_PATH", alvo)
    reload_catalog()
    yield
    rc.CATALOG_PATH = ORIGINAL_CATALOG_PATH
    reload_catalog()


def test_select_recursos_limit_8_devolve_ate_8_sem_repetir():
    """`limit=8` (novo teto dos fallbacks) devolve até 8, sem ID repetido."""
    selecao = select_recursos("Matemática", SERIE, [MAT], "frações", limit=8)
    ids = _ids(selecao)

    assert 0 < len(ids) <= 8
    assert len(ids) == len(set(ids)), f"IDs duplicados: {ids}"
    assert set(ids) <= _catalogo_ids()
    assert len(select_recursos("Matemática", SERIE, [MAT], "frações", limit=1)) <= 1

    maior = _ids(select_recursos("Matemática", SERIE, [MAT], "frações", limit=16))
    assert 0 < len(maior) <= 16
    assert len(maior) == len(set(maior))


def test_select_recursos_garante_mix_de_tipos(catalogo_tres_tipos):
    """Com candidatos dos 3 tipos: >=1 video, >=1 app/ferramenta e >=1 dica."""
    for limit in (3, 5, 8):
        selecao = select_recursos("Matemática", SERIE, [MAT], "frações", limit=limit)
        ids = _ids(selecao)
        tipos = {r["tipo"] for r in selecao}
        scores = [
            rc._score_recurso(r, disciplina_norm="matematica", faixas={"anos_finais"},
                              habilidades={MAT}, tema_words={"fracoes"})
            for r in selecao
        ]

        assert len(ids) == limit, f"limit={limit}: {ids}"
        assert len(ids) == len(set(ids)), f"IDs duplicados: {ids}"
        assert "video" in tipos, tipos
        assert tipos & {"app", "ferramenta"}, tipos
        assert "dica" in tipos, tipos
        assert ids[0].startswith("vid-"), f"item de maior score derrubado: {ids}"
        assert scores == sorted(scores, reverse=True), f"fora de ordem: {scores}"


def test_select_recursos_mix_nao_inventa_tipo_ausente(catalogo_sem_dicas):
    """Sem candidatos de um tipo, o mix não inventa nem encolhe o resultado."""
    selecao = select_recursos("Matemática", SERIE, [MAT], "frações", limit=5)
    tipos = {r["tipo"] for r in selecao}

    assert len(selecao) == 5, f"esperava 5 itens, veio {len(selecao)}"
    assert "video" in tipos, tipos
    assert tipos & {"app", "ferramenta"}, tipos
    assert "dica" not in tipos, tipos


def test_select_recursos_deterministico_e_varia_entre_consultas():
    """Mesma consulta -> mesma ordem; consulta diferente -> desempate diferente."""
    def consulta(tema):
        return _ids(select_recursos("Matemática", SERIE, [], tema, limit=1000))

    primeira = consulta("")
    segunda = consulta("")
    outra = consulta("zzzz")

    assert len(primeira) > 10, "esperava vários candidatos empatados"
    assert primeira == segunda, "mesma consulta deve devolver sempre a mesma ordem"
    assert primeira != outra, "consulta diferente deve variar o desempate dos empates"
    assert set(primeira) == set(outra), "a variação muda só a ordem, não o conjunto"


def test_header_do_bloco_pede_de_0_a_8_ids():
    block = build_prompt_block("Matemática", SERIE, [MAT], "", max_chars=4500,
                               max_items=16)

    assert "Selecione de 0 a 8 IDs" in block
    assert "0 a 5" not in block
    assert "NUNCA invente URLs" in block
    assert "APENAS estes IDs" in block
    assert block.startswith("### RECURSOS DIGITAIS DISPONÍVEIS")
