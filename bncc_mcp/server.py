# -*- coding: utf-8 -*-
"""Servidor MCP da BNCC.

Expõe as habilidades da Base Nacional Comum Curricular (Educação Infantil,
Ensino Fundamental e Ensino Médio) com unidade temática, objeto de
conhecimento e a camada de priorização do Mapa de Foco (Instituto Reúna),
além das habilidades de Computação do complemento à BNCC (anexo ao Parecer
CNE/CEB nº 2/2022), organizadas em eixos.

Dados públicos da BNCC — livre para compartilhar. Proveniência e licenças
dos demais dados em ATTRIBUTION.md.
"""
from __future__ import annotations

import csv
import logging
import os
import re
from typing import Any

logger = logging.getLogger("bncc-mcp")

try:
    from mcp.server.fastmcp import FastMCP
    mcp = FastMCP("bncc")
except (ImportError, ModuleNotFoundError, Exception):
    class DummyMCP:
        def tool(self, *args, **kwargs):
            def decorator(f):
                return f
            return decorator
        def resource(self, *args, **kwargs):
            def decorator(f):
                return f
            return decorator
        def prompt(self, *args, **kwargs):
            def decorator(f):
                return f
            return decorator
    mcp = DummyMCP()

DATA_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "data")
HAB_CSV = os.path.join(DATA_DIR, "bncc_habilidades.csv")
EM_CSV = os.path.join(DATA_DIR, "bncc_em.csv")
COMP_CSV = os.path.join(DATA_DIR, "bncc_comp.csv")
RN_JSON = os.path.join(DATA_DIR, "diretrizes_rn.json")
RN_INEDITAS_JSON = os.path.join(DATA_DIR, "diretrizes_rn_ineditas.json")

# Importa a função de normalização compartilhada
from app.core.text_utils import normalize_text as _norm  # noqa: E402 -- após constantes de caminho

# Mapa componente (normalizado) -> área BNCC (normalizada) para filtro cruzado
_AREA_CROSS_MAP = {
    "fisica": "ciencias da natureza e suas tecnologias",
    "quimica": "ciencias da natureza e suas tecnologias",
    "biologia": "ciencias da natureza e suas tecnologias",
    "ciencias da natureza": "ciencias da natureza e suas tecnologias",
    "ciencias": "ciencias da natureza e suas tecnologias",
    "historia": "ciencias humanas e sociais aplicadas",
    "geografia": "ciencias humanas e sociais aplicadas",
    "sociologia": "ciencias humanas e sociais aplicadas",
    "filosofia": "ciencias humanas e sociais aplicadas",
    "lingua portuguesa": "linguagens e suas tecnologias",
    "arte": "linguagens e suas tecnologias",
    "educacao fisica": "linguagens e suas tecnologias",
    "lingua inglesa": "linguagens e suas tecnologias",
    "lingua espanhola": "linguagens e suas tecnologias",
    "matematica": "matematica e suas tecnologias",
}

from bncc_mcp.source_guard import (  # noqa: E402 -- após mapa de áreas
    EXTERNAL_PROMPT_GUARD,
    citation_for,
    permalink_for,
    verify_bncc_codes,
)

# ----------------------------------------------------------------------------
# Mapa de Foco — garantia de proveniência (compat)
# ----------------------------------------------------------------------------

FONTES_MAPA_FOCO = ("reuna", "eduplan_complementar")


def _mf_tem_texto(mf: dict) -> bool:
    """True quando o mapa_foco traz texto pedagógico (objetivos/comentários)."""
    return bool(str(mf.get("objetivos_aprendizagem") or "").strip()
                or str(mf.get("comentarios") or "").strip())


def ensure_mapa_foco_fonte(rec: dict) -> dict:
    """Garante `mapa_foco.fonte` sempre que houver texto pedagógico.

    Proveniência nunca é inferida (EDU-07): texto sem `fonte` declarada é
    rotulado 'nao_informada', para a UI não atribuir ao Mapa de Foco Reúna
    um comentário cuja origem não está registrada. Fontes já preenchidas
    ('reuna' | 'eduplan_complementar') nunca são sobrescritas.

    Retorna o próprio registro; quando há texto, `mapa_foco` é reatribuído
    como um dict novo, para não mutar a cópia compartilhada do REGISTROS.
    """
    mf = rec.get("mapa_foco")
    if not isinstance(mf, dict) or str(mf.get("fonte") or "").strip():
        return rec
    if not _mf_tem_texto(mf):
        return rec
    rec["mapa_foco"] = {**mf, "fonte": "nao_informada"}
    return rec


def fonte_oficial_for(rec: dict) -> str:
    """Fonte oficial conforme a classificação explícita do registro (EDU-07).

    Não atribui BNCC/MEC a registro RN nem inventa proveniência: usa a
    `tag`/`componente` declarados no acervo.
    """
    tag = str(rec.get("tag") or "")
    if tag.startswith("RN") or tag == "Diretrizes do RN":
        return "Diretrizes Curriculares do RN (SEEC/RN); confira o enunciado letra por letra"
    if tag == "BNCC Computação" or rec.get("componente") == "Computação":
        return "BNCC Computação — Parecer CNE/CEB nº 2/2022; confira o enunciado letra por letra"
    return "BNCC (MEC); confira o enunciado letra por letra"


# ----------------------------------------------------------------------------
# Carga dos dados (em memória; ~1500 registros)
# ----------------------------------------------------------------------------


def _load() -> dict[str, dict[str, Any]]:
    registros: dict[str, dict[str, Any]] = {}
    import json

    # 1. Tenta carregar do catálogo completo e enriquecido
    json_path = os.path.join(os.path.dirname(__file__), "..", "app", "static", "bncc_all_skills.json")
    if not os.path.exists(json_path):
        json_path = os.path.join(os.path.dirname(__file__), "static", "bncc_all_skills.json")

    loaded_from_json = False
    if os.path.exists(json_path):
        try:
            with open(json_path, encoding="utf-8") as f:
                for rec in json.load(f):
                    cod = rec.get("codigo", "").strip()
                    if cod:
                        registros[cod] = rec
            loaded_from_json = len(registros) >= 1700
        except Exception as exc:
            logger.debug("catálogo JSON ilegível; tentando próxima fonte: %s", exc)

    # 2. Fallback de carregamento direto dos CSVs (se JSON nao disponivel)
    if not loaded_from_json:
        # Educação Infantil + Ensino Fundamental (CSV enriquecido)
        with open(HAB_CSV, encoding="utf-8-sig") as f:
            for r in csv.DictReader(f):
                cod = (r.get("código") or r.get("codigo") or "").strip()
                if not cod:
                    continue
                rec = {
                    "codigo": cod,
                    "etapa": r.get("etapa", "").strip(),
                    "componente": r.get("componente", "").strip(),
                    "ano_ou_faixa": r.get("ano_ou_faixa", "").strip(),
                    "campo_experiencia": (r.get("campo_experiência")
                                          or r.get("campo_experiencia") or "").strip(),
                    "unidade_tematica": r.get("unidade_tematica", "").strip(),
                    "objeto_conhecimento": r.get("objeto_conhecimento", "").strip(),
                    "habilidade": r.get("habilidade", "").strip(),
                    "em_foco": (r.get("em_foco", "").strip().lower() == "sim"),
                    "tag": "BNCC",
                }
                if rec["em_foco"]:
                    rec["mapa_foco"] = {
                        "classificacao": r.get("mf_classificacao", "").strip(),
                        "conhecimento_previo": r.get("mf_conhecimento_previo", "").strip(),
                        "objetivos_aprendizagem": r.get("mf_objetivos", "").strip(),
                        "competencias_relacionadas": r.get("mf_competencias", "").strip(),
                        "habilidades_relacionadas": r.get("mf_habilidades_relacionadas", "").strip(),
                        "comentarios": r.get("mf_comentarios", "").strip(),
                    }
                registros[cod] = rec

        # Ensino Médio
        with open(EM_CSV, encoding="utf-8") as f:
            for r in csv.DictReader(f):
                cod = (r.get("codigo") or "").strip()
                if not cod or cod in registros:
                    continue
                registros[cod] = {
                    "codigo": cod,
                    "etapa": "Ensino Médio",
                    # EM13LP* é o componente Língua Portuguesa da área de
                    # Linguagens (54 registros); demais EM são por área.
                    "componente": "Língua Portuguesa" if cod.startswith("EM13LP") else "",
                    "area": r.get("area", "").strip(),
                    "ano_ou_faixa": "",
                    "unidade_tematica": "",
                    "objeto_conhecimento": "",
                    "habilidade": r.get("habilidade", "").strip(),
                    "em_foco": False,
                    "tag": "BNCC",
                }

        # Computação (complemento à BNCC — anexo ao Parecer CNE/CEB nº 2/2022)
        with open(COMP_CSV, encoding="utf-8-sig") as f:
            for r in csv.DictReader(f):
                cod = (r.get("codigo") or "").strip()
                if not cod or cod in registros:
                    continue
                eixo = r.get("eixo", "").strip()
                registros[cod] = {
                    "codigo": cod,
                    "etapa": r.get("etapa", "").strip(),
                    "componente": r.get("componente", "").strip(),
                    "ano_ou_faixa": r.get("ano_ou_faixa", "").strip(),
                    "eixo": eixo,
                    "unidade_tematica": eixo,
                    "objeto_conhecimento": "",
                    "habilidade": r.get("habilidade", "").strip(),
                    "em_foco": False,
                    "tag": "BNCC Computação",
                }

    # 3. Sempre carrega e merge as Diretrizes RN (mesmo apos carregar bncc_all_skills.json)
    if os.path.exists(RN_JSON):
        with open(RN_JSON, encoding="utf-8") as f:
            for rec in json.load(f):
                cod = rec.get("codigo", "")
                if not cod:
                    continue
                registros[cod] = rec

    # 4. Diretrizes do RN — edições inéditas (merge inteligente: preserva dados preenchidos)
    if os.path.exists(RN_INEDITAS_JSON):
        with open(RN_INEDITAS_JSON, encoding="utf-8") as f:
            for rec in json.load(f):
                cod = rec.get("codigo", "")
                if not cod:
                    continue
                rec["tag"] = "Diretrizes do RN"
                rec["diretriz_rn"] = True
                if cod in registros:
                    existing = registros[cod]
                    existing_mf = existing.get("mapa_foco", {})
                    new_mf = rec.get("mapa_foco", {})
                    merged_mf = dict(existing_mf)
                    for key, val in new_mf.items():
                        if val and val.strip():
                            merged_mf[key] = val
                    rec["mapa_foco"] = merged_mf
                    for key, val in existing.items():
                        if key not in rec or not rec[key]:
                            rec[key] = val
                registros[cod] = rec

    # 5. Compat: todo mapa_foco com texto precisa carregar `fonte`
    #    (códigos vindos de diretrizes_rn.json entram sem proveniência).
    for rec in registros.values():
        ensure_mapa_foco_fonte(rec)

    return registros


REGISTROS = _load()
# índice de busca pré-computado (codigo -> texto normalizado)
_INDICE = {c: _norm(" ".join(str(v) for v in r.values() if isinstance(v, str)))
           for c, r in REGISTROS.items()}


def _ano_match(rec: dict, ano: str) -> bool:
    """Casa filtro de ano com o campo ano_ou_faixa. Convenção da BNCC:
    ano único vem com zero à esquerda ('06' = 6º ano); faixa vem sem zero e
    com 1º dígito < 2º ('69' = 6º-9º, '15' = 1º-5º, '12' = 1º-2º). Aceita
    entrada '6', '06' ou '6º'."""
    if not ano:
        return True
    alvo = re.sub(r"\D", "", str(ano))
    digitos = re.sub(r"\D", "", rec.get("ano_ou_faixa", ""))
    if not alvo or not digitos:
        return not alvo

    def _is_faixa(d: str) -> bool:
        return len(d) == 2 and d[0] != "0" and d[0] < d[1]

    # Faixa pedida (ex.: '69'): casa a faixa idêntica ou anos únicos contidos nela
    if _is_faixa(alvo):
        if digitos == alvo:
            return True
        if len(digitos) == 2 and digitos[0] == "0":
            try:
                return int(alvo[0]) <= int(digitos) <= int(alvo[1])
            except ValueError:
                return False
        return False
    # Ano único pedido ('6' ou '06' -> 6): casa ano único ou faixa que o contém
    try:
        alvo_int = int(alvo)
    except ValueError:
        return False
    if _is_faixa(digitos):
        return int(digitos[0]) <= alvo_int <= int(digitos[1])
    try:
        return int(digitos) == alvo_int
    except ValueError:
        return False


def _filtra(recs, etapa="", componente="", ano="", apenas_foco=False):
    ne, nc = _norm(etapa), _norm(componente)
    target_area = _AREA_CROSS_MAP.get(nc) if nc else None
    out = []
    for r in recs:
        if apenas_foco and not r.get("em_foco"):
            continue
        if ne and ne not in _norm(r.get("etapa", "")):
            continue
        if nc and nc not in _norm(r.get("componente", "") + " " + r.get("area", "")):
            if not (target_area and _norm(r.get("area", "")) == target_area):
                continue
        if not _ano_match(r, ano):
            continue
        out.append(r)
    return out

# ----------------------------------------------------------------------------
# Tools
# ----------------------------------------------------------------------------

@mcp.tool()
def bncc_lookup(codigo: str) -> dict:
    """Retorna o registro completo de uma habilidade da BNCC pelo código
    (ex.: 'EF06MA01', 'EF01LP01', 'EM13LGG101', 'EF06CO01').

    Inclui enunciado, etapa, componente, ano, unidade temática, objeto de
    conhecimento e — quando a habilidade está no Mapa de Foco — toda a camada
    de priorização (classificação, conhecimento prévio, objetivos de
    aprendizagem, competências e habilidades relacionadas, comentários).

    Anti-alucinação (estilo bncc.dev): inclui `permalink` estável
    (`/api/skills/{CODIGO}`), `citacao` pronta para colar no plano/PEI e
    `fonte_oficial` para conferência letra por letra.
    """
    cod = codigo.strip().upper()
    rec = REGISTROS.get(cod)
    if not rec:
        return {"erro": f"código '{cod}' não encontrado",
                "dica": "use bncc_buscar para localizar por palavra-chave",
                "valido": False,
                "permalink": permalink_for(cod)}
    out = dict(rec)
    out["valido"] = True
    out["permalink"] = permalink_for(cod)
    out["citacao"] = citation_for(cod, rec)
    out["fonte_oficial"] = fonte_oficial_for(rec)
    return out


@mcp.tool()
def bncc_buscar(texto: str = "", etapa: str = "", componente: str = "",
                ano: str = "", apenas_em_foco: bool = False,
                limite: int = 30) -> dict:
    """Busca habilidades por palavra-chave no enunciado (acento-insensível),
    com filtros opcionais por etapa, componente, ano e Mapa de Foco.

    Args:
        texto: termo(s) a buscar no enunciado/objeto/unidade (vazio = só filtros).
        etapa: 'Ensino Fundamental', 'Educação Infantil', 'Ensino Médio'.
        componente: ex. 'Matemática', 'Língua Portuguesa', 'Ciências',
            'Computação' (complemento à BNCC, códigos 'CO').
        ano: ex. '6' ou '06'; casa também intervalos ('69' = 6º ao 9º).
        apenas_em_foco: se True, restringe às habilidades do Mapa de Foco.
        limite: máximo de resultados (padrão 30).
    """
    cands = _filtra(REGISTROS.values(), etapa, componente, ano, apenas_em_foco)
    nt = _norm(texto)
    if nt:
        termos = nt.split()
        cands = [r for r in cands
                 if all(t in _INDICE[r["codigo"]] for t in termos)]
    cands.sort(key=lambda r: r["codigo"])
    total = len(cands)
    res = [{"codigo": r["codigo"], "etapa": r["etapa"],
            "componente": r.get("componente") or r.get("area", ""),
            "ano": r.get("ano_ou_faixa", ""), "em_foco": r.get("em_foco", False),
            "habilidade": r["habilidade"]}
           for r in cands[:limite]]
    return {"total": total, "exibindo": len(res), "resultados": res}


@mcp.tool()
def bncc_listar(componente: str, ano: str = "", etapa: str = "",
                limite: int = 100) -> dict:
    """Lista as habilidades de um recorte (componente + ano), com a unidade
    temática e o objeto de conhecimento de cada uma.

    Args:
        componente: ex. 'Matemática' (obrigatório).
        ano: ex. '6'; vazio = todos os anos do componente.
        etapa: opcional, para desambiguar.
        limite: máximo de resultados (padrão 100).
    """
    cands = _filtra(REGISTROS.values(), etapa, componente, ano)
    cands.sort(key=lambda r: r["codigo"])
    res = [{"codigo": r["codigo"], "ano": r.get("ano_ou_faixa", ""),
            "unidade_tematica": r.get("unidade_tematica", ""),
            "objeto_conhecimento": r.get("objeto_conhecimento", ""),
            "em_foco": r.get("em_foco", False),
            "habilidade": r["habilidade"]}
           for r in cands[:limite]]
    return {"componente": componente, "ano": ano or "todos",
            "total": len(cands), "exibindo": len(res), "resultados": res}


@mcp.tool()
def bncc_busca_semantica(texto: str, etapa: str = "", componente: str = "",
                         ano: str = "", apenas_em_foco: bool = False,
                         limite: int = 20, min_score: float = 0.05) -> dict:
    """Busca semântica curricular com indexação vetorial TF-IDF n-grams e cosseno.

    Suporta expansão de temas transversais (sustentabilidade, letramento digital,
    educação financeira, fake news, pensamento computacional, etc.) e priorização
    instantânea de códigos BNCC.

    Args:
        texto: consulta semântica, tema pedagógico ou código BNCC.
        etapa: 'Ensino Fundamental', 'Educação Infantil', 'Ensino Médio'.
        componente: ex. 'Matemática', 'Língua Portuguesa', 'Ciências', 'Computação'.
        ano: ex. '6' ou '06'.
        apenas_em_foco: se True, restringe às habilidades do Mapa de Foco.
        limite: máximo de resultados (padrão 20).
        min_score: pontuação mínima de relevância (padrão 0.05).
    """
    from bncc_mcp.semantic_search import get_semantic_engine
    cands = _filtra(REGISTROS.values(), etapa, componente, ano, apenas_em_foco)
    engine = get_semantic_engine(REGISTROS)
    return engine.search(
        query=texto,
        candidates=cands,
        limit=limite,
        min_score=min_score,
        boost_exact_code=True
    )


@mcp.tool()
def bncc_mapa_de_foco(componente: str = "", ano: str = "",
                      limite: int = 100) -> dict:
    """Retorna as habilidades priorizadas no Mapa de Foco da BNCC (Instituto
    Reúna), com toda a camada pedagógica: classificação, conhecimento prévio,
    objetivos de aprendizagem, competências e habilidades relacionadas e
    comentários.

    O Mapa de Foco cobre Língua Portuguesa, Matemática, Ciências, História e
    Geografia (Ensino Fundamental). Não há Mapa de Foco para Arte, Educação
    Física, Língua Inglesa, Ensino Religioso, Computação, Educação Infantil
    ou Ensino Médio.

    Args:
        componente: ex. 'Matemática'; vazio = todos os componentes cobertos.
        ano: ex. '6'; vazio = todos os anos.
        limite: máximo de resultados (padrão 100).
    """
    cands = _filtra(REGISTROS.values(), "", componente, ano, apenas_foco=True)
    cands.sort(key=lambda r: r["codigo"])
    res = [{"codigo": r["codigo"], "componente": r.get("componente", ""),
            "ano": r.get("ano_ou_faixa", ""),
            "unidade_tematica": r.get("unidade_tematica", ""),
            "objeto_conhecimento": r.get("objeto_conhecimento", ""),
            "habilidade": r["habilidade"],
            "mapa_foco": r.get("mapa_foco", {})}
           for r in cands[:limite]]
    return {"componente": componente or "todos", "ano": ano or "todos",
            "total": len(cands), "exibindo": len(res), "resultados": res}


@mcp.tool()
def bncc_estatisticas() -> dict:
    """Resumo do acervo: contagem de habilidades por etapa e por componente,
    e quantas estão no Mapa de Foco."""
    import collections
    por_etapa = collections.Counter(r["etapa"] for r in REGISTROS.values())
    foco = collections.Counter(r["componente"] for r in REGISTROS.values()
                               if r.get("em_foco"))
    return {"total_habilidades": len(REGISTROS),
            "por_etapa": dict(por_etapa),
            "em_foco_total": sum(foco.values()),
            "em_foco_por_componente": dict(foco)}


@mcp.tool()
def bncc_extrair_documento_pdf(caminho_arquivo: str) -> dict:
    """Extrai o conteúdo estruturado em Markdown de um documento PDF pedagógico,
    incluindo cabeçalhos, seções, tabelas e metadados com alta fidelidade visual,
    utilizando o PDFDocumentLoader para enriquecimento de contexto RAG em prompts de IA.

    Args:
        caminho_arquivo: Caminho absoluto ou relativo para o arquivo PDF no sistema de arquivos.
    """
    from bncc_mcp.pdf_loader import PDFDocumentLoader
    try:
        loader = PDFDocumentLoader(caminho_arquivo)
        return loader.extract_structured()
    except Exception as e:
        return {
            "status": "error",
            "sucesso": False,
            "caminho_arquivo": caminho_arquivo,
            "num_paginas": 0,
            "total_caracteres": 0,
            "tabelas_detectadas": 0,
            "conteudo_markdown": "",
            "metadados": {},
            "erro": str(e)
        }


@mcp.tool()
def bncc_extrair_pdf(caminho_ou_texto: str, limite_caracteres: int = 8000) -> dict:
    """Extrai conteúdo e tabelas de um documento PDF para Markdown com alta fidelidade.

    Utiliza arquitetura Adapter/Strategy com OpenDataLoader PDF (para detecção avançada
    e conversão de tabelas em Markdown) e fallback transparente para pypdf/PyPDF2.

    Args:
        caminho_ou_texto: Caminho do arquivo PDF no sistema ou string de dados.
        limite_caracteres: Limite de caracteres para extração RAG (padrão: 8000).
    """
    from .pdf_loader import load_pdf
    res = load_pdf(caminho_ou_texto, max_chars=limite_caracteres)
    return {
        "sucesso": res.success,
        "estrategia_utilizada": res.strategy_used,
        "total_paginas": res.pages_count,
        "tabelas_encontradas": len(res.tables),
        "conteudo_markdown": res.to_markdown(),
        "metadados": res.metadata,
        "fallback_acionado": res.fallback_occurred,
        "erro": res.error
    }


@mcp.tool()
def bncc_verificar_codigos(codigos: list) -> dict:
    """Verifica se códigos BNCC existem no acervo oficial (anti-alucinação).

    Args:
        codigos: lista de códigos (ex. ['EF06MA01', 'EF99XX99']).
    Retorna {total_checado, validos, invalidados, detalhes, taxa_valida}.
    Cada detalhe válido inclui enunciado oficial + permalink + citacao pronta.
    """
    return verify_bncc_codes(list(codigos or []), REGISTROS)


@mcp.tool()
def bncc_prompt_guarda() -> dict:
    """Retorna o texto de guarda anti-alucinação (equivale ao prompt.txt do bncc.dev).

    Cole no início da conversa com ChatGPT/Claude/Gemini para forçar o modelo
    a usar apenas habilidades reais do acervo.
    """
    return {
        "prompt_guard": EXTERNAL_PROMPT_GUARD,
        "como_usar": [
            "1. Copie o texto de 'prompt_guard'.",
            "2. Cole no início da conversa com a IA.",
            "3. Peça planos/atividades; confira cada código com bncc_lookup ou /api/skills/{CODIGO}.",
        ],
        "permalink_pattern": "/api/skills/{CODIGO}",
    }


def main() -> None:
    """Ponto de entrada do servidor MCP (usado pelo console script)."""
    mcp.run()


if __name__ == "__main__":
    main()
