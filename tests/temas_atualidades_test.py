"""Trava dos boletins de atualidades (contrato do plano
bot-atualidades, página aprovada por Danilo em 2027-01-02).

Boletim versionado só entra se: esquema conhecido, status
editorial válido (revisão prévia), 3-5 temas, fonte com nome +
link https de domínio aprovado + data, expiração = data + 7
dias, sensibilidade marcada e todo código de habilidade
existindo no catálogo de 2.330. Código inventado reprova o
boletim inteiro no CI — nunca chega ao professor.
"""
import json
import re
from datetime import date, timedelta
from pathlib import Path
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parents[1]
PASTA = ROOT / "app/static/atualidades"
CATALOGO = json.loads(
    (ROOT / "app/static/bncc_all_skills.json").read_text("utf-8"))
CODIGOS = {item["codigo"] for item in CATALOGO}
INDICE = json.loads((PASTA / "indice.json").read_text("utf-8"))
BOLETINS = [
    json.loads((PASTA / nome).read_text("utf-8"))
    for nome in INDICE["boletins"]
]

STATUS_VALIDOS = {"aprovado", "aguardando-revisao"}
SENSIBILIDADES = {"livre", "ensino-medio", "revisao-obrigatoria"}
# Fontes oficiais/agências do plano (§5) já em uso nos boletins.
# Fonte nova entra aqui só com decisão editorial registrada.
DOMINIOS_APROVADOS = {
    "news.un.org",
    "www.unicef.org",
    "agenciadenoticias.ibge.gov.br",
    "www.unesco.org",
    "www.gov.br",
}


def test_indice_lista_boletins_existentes_sem_repetir():
    assert INDICE["versao_esquema"] == 1
    nomes = INDICE["boletins"]
    assert len(nomes) == len(set(nomes))
    for nome in nomes:
        assert re.fullmatch(r"boletim-\d{4}-\d{2}-\d{2}\.json", nome)
        assert (PASTA / nome).is_file()
    no_disco = {p.name for p in PASTA.glob("boletim-*.json")}
    assert set(nomes) == no_disco, "boletim fora do índice não é lido"


def test_contrato_e_status_de_cada_boletim():
    assert len(CATALOGO) == 2330
    ids = set()
    for boletim in BOLETINS:
        assert boletim["versao_esquema"] == 1
        assert boletim["status"] in STATUS_VALIDOS
        assert boletim["gerador"]
        data = date.fromisoformat(boletim["data"])
        assert date.fromisoformat(boletim["expira_em"]) == (
            data + timedelta(days=7)), "expiração é data + 7 dias"
        assert 3 <= len(boletim["temas"]) <= 5
        for tema in boletim["temas"]:
            assert tema["id"] not in ids, "id de tema repetido"
            ids.add(tema["id"])
            assert tema["id"].startswith(boletim["data"] + "-")
            assert tema["titulo"].strip()
            assert tema["resumo"].strip()
            assert tema["sensibilidade"] in SENSIBILIDADES
            assert isinstance(tema["idade_minima_sugerida"], int)


def test_fonte_com_nome_link_data_e_dominio_aprovado():
    for boletim in BOLETINS:
        for tema in boletim["temas"]:
            fonte = tema["fonte"]
            assert fonte["nome"].strip(), tema["id"]
            url = urlparse(fonte["url"])
            assert url.scheme == "https", tema["id"]
            assert url.netloc in DOMINIOS_APROVADOS, (
                f"{tema['id']}: domínio fora da lista aprovada "
                f"({url.netloc}) — decisão editorial antes de entrar")
            publicado = date.fromisoformat(fonte["publicado_em"])
            assert publicado <= date.fromisoformat(boletim["data"])


def test_habilidades_existem_no_catalogo_2330():
    for boletim in BOLETINS:
        for tema in boletim["temas"]:
            ligacao = tema["ligacao_curricular"]
            assert ligacao["componente"].strip()
            assert ligacao["anos"], tema["id"]
            assert all(isinstance(a, int) and 1 <= a <= 9
                       for a in ligacao["anos"])
            assert ligacao["justificativa"].strip()
            assert ligacao["habilidades"], tema["id"]
            for codigo in ligacao["habilidades"]:
                assert codigo in CODIGOS, (
                    f"{tema['id']}: código fora do catálogo: {codigo}")


def test_so_boletim_aprovado_e_visivel_e_sensivel_mantem_marca():
    aprovados = [b for b in BOLETINS if b["status"] == "aprovado"]
    aguardando = [b for b in BOLETINS
                  if b["status"] == "aguardando-revisao"]
    # Estado editorial de 2027-01-02: boletim 1 aprovado,
    # boletins 2-4 aguardando revisão prévia de Danilo.
    assert [b["data"] for b in aprovados] == ["2026-12-30"]
    assert [b["data"] for b in aguardando] == [
        "2026-12-31", "2027-01-01", "2027-01-02"]
    # Tema sensível do boletim aprovado mantém a marca: o selo
    # de revisão obrigatória continua na tela do professor.
    sensiveis = [t for b in aprovados for t in b["temas"]
                 if t["sensibilidade"] == "revisao-obrigatoria"]
    assert sensiveis, "boletim aprovado tem tema sensível marcado"
