# -*- coding: utf-8 -*-
"""
Catálogo curado de recursos digitais (app/static/recursos_catalog.json).

Regra de ouro: a IA NUNCA escreve URLs. Os prompts recebem IDs do catálogo
(`build_prompt_block`), a resposta da IA traz apenas `recursos_digitais_ids`
e o código expande para objetos completos com `resolve_ids`. IDs desconhecidos
ou duplicados são descartados; se a IA não retornar nada válido,
`select_recursos` preenche de forma determinística.

Somente stdlib. Import não tem efeitos colaterais: o JSON é lido na primeira
chamada (cache) e `reload_catalog()` força a releitura (útil em testes).
"""
import hashlib
import json
import logging
import re
import unicodedata
from pathlib import Path
from typing import Any, Dict, Iterable, List, Optional

logger = logging.getLogger("eduplan-ai.recursos-catalog")

CATALOG_PATH = Path(__file__).resolve().parents[1] / "static" / "recursos_catalog.json"
# Status da verificação periódica de links (scripts/verificar_links_recursos.py).
# Arquivo separado do catálogo curado: a checagem carimba data/estado sem
# reescrever a curadoria. Ausente = nenhum link conferido ainda.
LINK_STATUS_PATH = Path(__file__).resolve().parents[1] / "static" / "recursos_link_status.json"

# Pesos do ranking determinístico (ver `select_recursos`).
SCORE_HABILIDADE = 3
SCORE_DISCIPLINA = 2
SCORE_DISCIPLINA_ALIAS = 1
SCORE_SERIE = 1
SCORE_TEMA = 1

_DESC_MAX_CHARS = 110

_HEADER = (
    "### RECURSOS DIGITAIS DISPONÍVEIS (catálogo oficial verificado)\n"
    'Selecione de 0 a 8 IDs em "recursos_digitais_ids", somente os realmente pertinentes (use [] se nenhum servir) '
    "(NUNCA invente URLs; use APENAS estes IDs):\n"
)

# Palavras comuns que não servem de palavra-chave do tema.
_STOPWORDS = {
    "aos", "as", "com", "como", "das", "de", "desde", "do", "dos", "e",
    "em", "entre", "essa", "esse", "esta", "este", "estao", "fazer", "mais",
    "na", "nas", "no", "nos", "numa", "num", "o", "os", "para", "pela",
    "pelo", "por", "que", "qual", "quando", "quem", "sem", "ser", "sob",
    "sobre", "sua", "seu", "ao", "um", "uma", "tema", "aula",
    "plano", "estudo", "conteudo", "aprender", "estudar", "aluno", "alunos",
    "professor", "professora", "sala", "estudantes", "aprendizagem",
}

_CATALOG_CACHE: Optional[Dict[str, Any]] = None
_LINK_STATUS_CACHE: Optional[Dict[str, Any]] = None


def _empty_catalog() -> Dict[str, Any]:
    return {"version": 1, "recursos": []}


def _norm(value: Any) -> str:
    """Normaliza para comparação: sem acentos, caixa e espaços duplicados."""
    text = unicodedata.normalize("NFD", str(value or ""))
    text = "".join(ch for ch in text if unicodedata.category(ch) != "Mn")
    return re.sub(r"\s+", " ", text).strip().casefold()


# Grupos de alias disciplina x área do conhecimento (relação simétrica).
_ALIAS_GROUPS = (
    ("arte", ("artes",)),
    ("ciencias", ("ciencias da natureza", "fisica", "quimica", "biologia")),
    ("matematica e suas tecnologias", ("matematica",)),
    ("linguagens e suas tecnologias",
     ("lingua portuguesa", "lingua inglesa", "lingua espanhola", "arte")),
    ("ciencias humanas e sociais aplicadas",
     ("historia", "geografia", "filosofia", "sociologia")),
)


def _build_aliases() -> Dict[str, set]:
    """Mapa simétrico nome -> alias (todos normalizados por `_norm`)."""
    aliases: Dict[str, set] = {}
    for chave, membros in _ALIAS_GROUPS:
        grupo = {_norm(chave)} | {_norm(m) for m in membros}
        for nome in grupo:
            aliases.setdefault(nome, set()).update(grupo - {nome})
    return aliases


_ALIASES = _build_aliases()


def _read_catalog() -> Dict[str, Any]:
    """Lê o JSON do disco; ausente/inválido devolve catálogo vazio (nunca lança)."""
    try:
        with open(CATALOG_PATH, "r", encoding="utf-8-sig") as f:
            data = json.load(f)
        if not isinstance(data, dict) or not isinstance(data.get("recursos"), list):
            raise ValueError("estrutura inesperada (esperado dict com 'recursos')")
        return data
    except FileNotFoundError:
        logger.warning("[Recursos] catálogo ausente em %s — usando catálogo vazio.", CATALOG_PATH)
        return _empty_catalog()
    except Exception as e:
        logger.warning("[Recursos] catálogo inválido (%s) — usando catálogo vazio.", e)
        return _empty_catalog()


def load_catalog() -> Dict[str, Any]:
    """Carrega o catálogo com cache (1 leitura); tolerante a arquivo ausente/inválido."""
    global _CATALOG_CACHE
    if _CATALOG_CACHE is None:
        _CATALOG_CACHE = _read_catalog()
    return _CATALOG_CACHE


def reload_catalog() -> Dict[str, Any]:
    """Descarta o cache e relê o disco (flag de recarga para testes)."""
    global _CATALOG_CACHE, _LINK_STATUS_CACHE
    _CATALOG_CACHE = _read_catalog()
    _LINK_STATUS_CACHE = None
    return _CATALOG_CACHE


def _link_status() -> Dict[str, Any]:
    """Mapa id -> {status, verificado_em, ...} da última checagem ({} se ausente)."""
    global _LINK_STATUS_CACHE
    if _LINK_STATUS_CACHE is None:
        try:
            with open(LINK_STATUS_PATH, "r", encoding="utf-8-sig") as f:
                data = json.load(f)
            recursos = data.get("recursos") if isinstance(data, dict) else None
            _LINK_STATUS_CACHE = recursos if isinstance(recursos, dict) else {}
        except Exception:
            _LINK_STATUS_CACHE = {}
    return _LINK_STATUS_CACHE


def _com_status_link(entry: Dict[str, Any]) -> Dict[str, Any]:
    """Cópia do recurso com o estado do link da última verificação.

    Sem URL (dica) não há link para conferir: nenhum campo novo. Com URL e
    sem checagem registrada, ``link_status`` é ``nao_conferido`` — data nunca
    é inventada.
    """
    item = dict(entry)
    if not str(item.get("url") or "").strip():
        return item
    status = _link_status().get(str(item.get("id") or ""))
    if isinstance(status, dict) and status.get("status"):
        item["link_status"] = status["status"]
        if status.get("verificado_em"):
            item["link_verificado_em"] = status["verificado_em"]
        if status.get("substituido_por"):
            item["link_substituido_por"] = status["substituido_por"]
    else:
        item["link_status"] = "nao_conferido"
    return item


def link_quebrado(recurso: Dict[str, Any]) -> bool:
    """True só para link confirmado quebrado (404/410); inconclusivo não aposenta."""
    return recurso.get("link_status") == "quebrado"


def formatar_status_link(recurso: Dict[str, Any]) -> str:
    """Texto curto do estado do link para a linha da fonte ("" sem URL)."""
    if not str(recurso.get("url") or "").strip():
        return ""
    if recurso.get("link_substituido_em"):
        return f"link substituído em {_data_br(recurso['link_substituido_em'])}"
    if recurso.get("link_status") != "quebrado" and recurso.get("link_verificado_em"):
        return f"✓ link conferido em {_data_br(recurso['link_verificado_em'])}"
    return "link ainda não conferido"


def _data_br(iso: Any) -> str:
    texto = str(iso or "")[:10]
    partes = texto.split("-")
    if len(partes) == 3 and all(p.isdigit() for p in partes):
        return f"{partes[2]}/{partes[1]}/{partes[0]}"
    return texto


def _entries() -> List[Dict[str, Any]]:
    """Entradas válidas do catálogo, sem IDs duplicados, na ordem do arquivo."""
    catalog = load_catalog()
    raw = catalog.get("recursos") if isinstance(catalog, dict) else None
    entries: List[Dict[str, Any]] = []
    seen = set()
    if not isinstance(raw, list):
        return entries
    for item in raw:
        if not isinstance(item, dict):
            continue
        rid = str(item.get("id") or "").strip()
        if not rid or rid in seen:
            continue
        seen.add(rid)
        entries.append(_com_status_link(item))
    return entries


# ----------------------------------------------------------------------------
# Séries: "7º Ano" / "Ensino Médio" -> faixas do catálogo
# ----------------------------------------------------------------------------

# "9º", "9ª", "9 ano", "1ª série" (o acento já saiu em _norm).
_YEAR_RE = re.compile(r"(\d{1,2})(?:\s*(?:º|ª|°)|\s+(?:ano|serie|series))")
_EM_ABBREV_RE = re.compile(r"(?:^|[^a-z0-9])em(?:[^a-z0-9]|$)")
_EI_ABBREV_RE = re.compile(r"(?:^|[^a-z0-9])ei(?:[^a-z0-9]|$)")


def _serie_faixas(serie: Any) -> set:
    """Mapeia a série do plano para as faixas do catálogo (educacao_infantil, anos_iniciais/finais, ensino_medio)."""
    text = _norm(serie)
    if not text:
        return set()
    # "Educação Infantil", "infantil", código "EI"
    if "infantil" in text or _EI_ABBREV_RE.search(text):
        return {"educacao_infantil"}
    # "Ensino Médio", "1º-3º EM", "1ª Série (EM)"
    if "ensino medio" in text or _EM_ABBREV_RE.search(text):
        return {"ensino_medio"}

    faixas = set()
    if "anos iniciais" in text:
        faixas.add("anos_iniciais")
    if "anos finais" in text:
        faixas.add("anos_finais")

    for year in (int(m) for m in _YEAR_RE.findall(text)):
        if year <= 5:
            faixas.add("anos_iniciais")
        elif year <= 9:
            faixas.add("anos_finais")
        else:
            faixas.add("ensino_medio")

    # "Ensino Fundamental" sem ano específico abrange os dois ciclos.
    if not faixas and "ensino fundamental" in text:
        faixas = {"anos_iniciais", "anos_finais"}
    return faixas


def _words_of(*values: Any) -> set:
    """Tokens normalizados de strings/listas (comparação por palavra inteira)."""
    words = set()
    for value in values:
        parts: Iterable[Any]
        if value is None:
            parts = ()
        elif isinstance(value, (list, tuple, set)):
            parts = value
        else:
            parts = (value,)
        for part in parts:
            for raw in re.findall(r"\w+", str(part)):
                word = _norm(raw)
                if word:
                    words.add(word)
    return words


def _tema_words(tema: Any) -> set:
    """Palavras-chave do tema (sem stopwords e termos genéricos)."""
    return {
        word for word in _words_of(tema)
        if len(word) >= 4 and word not in _STOPWORDS
    }


# ----------------------------------------------------------------------------
# Seleção determinística
# ----------------------------------------------------------------------------

def _disciplina_pontos(value: Any, disciplina_norm: str) -> int:
    """Pontos da disciplina do plano x do recurso (caixa/acentos insensitive).

    Exato vale `SCORE_DISCIPLINA`; alias de área/componente (ex.: "Ciências"
    x "Física", "Arte" x "Artes") vale `SCORE_DISCIPLINA_ALIAS`; sem relação, 0.
    """
    got = _norm(value)
    if not got or not disciplina_norm:
        return 0
    if got == disciplina_norm:
        return SCORE_DISCIPLINA
    if got in _ALIASES.get(disciplina_norm, ()) or disciplina_norm in _ALIASES.get(got, ()):
        return SCORE_DISCIPLINA_ALIAS
    return 0


def _score_recurso(recurso: Dict[str, Any], *, disciplina_norm: str,
                   faixas: set, habilidades: set, tema_words: set) -> int:
    score = 0

    if habilidades:
        do_recurso = {
            str(code).strip().upper()
            for code in (recurso.get("habilidades") or [])
            if str(code).strip()
        }
        score += SCORE_HABILIDADE * len(habilidades & do_recurso)

    score += _disciplina_pontos(recurso.get("disciplina"), disciplina_norm)

    if faixas and faixas & set(recurso.get("serie_faixa") or []):
        score += SCORE_SERIE

    if tema_words:
        alvo = _words_of(recurso.get("tags"), recurso.get("titulo"), recurso.get("descricao"))
        score += SCORE_TEMA * len(tema_words & alvo)

    return score


def _hash_desempate(disciplina: Any, serie: Any, tema: Any, item_id: str) -> str:
    """SHA-1 estável do desempate: mesma consulta -> mesma ordem; consulta diferente, outra ordem."""
    chave = f"{disciplina or ''}|{serie or ''}|{tema or ''}|{item_id}"
    return hashlib.sha1(chave.encode("utf-8"), usedforsecurity=False).hexdigest()


# Grupos de tipo exigidos no mix (nome -> tipos do catálogo que os satisfazem).
_MIX_TIPOS = (
    ("video", ("video",)),
    ("app/ferramenta", ("app", "ferramenta")),
    ("dica", ("dica",)),
)


def _tipo_de(recurso: Dict[str, Any]) -> str:
    return _norm(recurso.get("tipo"))


def _garantir_mix(selecao: List[Dict[str, Any]], candidatos: List[Dict[str, Any]],
                  limit: int) -> List[Dict[str, Any]]:
    """Garante mix de tipos (video, app/ferramenta e dica) no resultado final.

    `selecao` é a lista parcial na ordem do ranking e `candidatos` são os
    candidatos com score > 0 na mesma ordem. Só inclui tipo quando existe
    candidato adequado; nunca derruba o item de maior score, nunca repete ID
    e nunca encolhe o resultado abaixo de `limit` quando há candidatos
    suficientes. Determinístico (mesma entrada -> mesmo saída).
    """
    if int(limit) < 3 or not selecao or not candidatos:
        return selecao

    posicao = {str(r.get("id") or ""): i for i, r in enumerate(candidatos)}

    def cobertura(itens: List[Dict[str, Any]]) -> set:
        tipos = {_tipo_de(r) for r in itens}
        return {nome for nome, grupo in _MIX_TIPOS if tipos & set(grupo)}

    for _nome, grupo in _MIX_TIPOS:
        alvo = set(grupo)
        if {_tipo_de(r) for r in selecao} & alvo:
            continue
        atuais = {str(r.get("id") or "") for r in selecao}
        novo = next(
            (c for c in candidatos
             if _tipo_de(c) in alvo and str(c.get("id") or "") not in atuais),
            None,
        )
        if novo is None:
            continue
        if len(selecao) < int(limit):
            selecao.append(dict(novo))
            continue
        # Sem espaço: remove o pior ranqueado que preserve a cobertura atual.
        cobertos = cobertura(selecao)
        ordem = sorted(selecao, key=lambda r: posicao.get(str(r.get("id") or ""), 10 ** 9))
        removivel = None
        for item in reversed(ordem[1:]):  # nunca o de maior score (ordem[0])
            restantes = [x for x in selecao if x is not item]
            if restantes and cobertura(restantes) == cobertos:
                removivel = item
                break
        if removivel is None:
            continue
        selecao[:] = [x for x in selecao if x is not removivel] + [dict(novo)]

    selecao.sort(key=lambda r: posicao.get(str(r.get("id") or ""), 10 ** 9))
    return selecao


def select_recursos(disciplina: Any = "", serie: Any = "",
                    habilidades: Any = None, tema: Any = "",
                    limit: int = 6) -> List[Dict[str, Any]]:
    """Ranking determinístico de recursos para o plano (score desc, desempate estável).

    +3 por habilidade do plano presente no recurso; +2 se a disciplina casa
    exatamente (+1 quando casa por alias de área, ex.: "Ciências" x "Física");
    +1 se a série cai na `serie_faixa`; +1 por palavra-chave do tema em
    tags/título/descrição. Score 0 só é descartado quando existem candidatos
    com score > 0 (nunca retorna vazio se há itens). Empates usam hash SHA-1
    da consulta (determinístico e variável entre consultas) e, com `limit >= 3`,
    o mix de tipos é garantido por `_garantir_mix`.
    """
    # Link confirmado quebrado sai da seleção de planos novos (fila de
    # curadoria); inconclusivo/não conferido continua selecionável.
    entries = [r for r in _entries() if not link_quebrado(r)]
    if not entries or limit is None or int(limit) <= 0:
        return []

    if isinstance(habilidades, str):
        habilidades = [habilidades]
    disciplina_norm = _norm(disciplina)
    faixas = _serie_faixas(serie)
    habilidades_norm = {
        str(code).strip().upper() for code in (habilidades or [])
        if str(code).strip()
    }
    tema_words = _tema_words(tema)

    scored = [
        (_score_recurso(r, disciplina_norm=disciplina_norm, faixas=faixas,
                        habilidades=habilidades_norm, tema_words=tema_words),
         str(r.get("id") or ""), r)
        for r in entries
    ]
    scored.sort(key=lambda item: (-item[0],
                                  _hash_desempate(disciplina, serie, tema, item[1])))

    # Descarta neutros só quando há positivos; sempre há algo se o catálogo tem itens.
    positivos = [item for item in scored if item[0] > 0]
    chosen = positivos or scored
    selecao = [dict(item[2]) for item in chosen[: int(limit)]]
    if positivos:
        selecao = _garantir_mix(selecao, [item[2] for item in positivos], int(limit))
    return selecao


def resolve_ids(ids: Any) -> List[Dict[str, Any]]:
    """Expande IDs válidos para objetos completos, preservando a ordem.

    IDs desconhecidos, duplicados ou não-string são ignorados (a IA nunca
    escreve URLs: só este caminho monta os objetos finais).
    """
    if isinstance(ids, str):
        ids = [ids]
    elif not isinstance(ids, (list, tuple, set)):
        return []

    by_id = {str(r.get("id") or ""): r for r in _entries()}
    resolved: List[Dict[str, Any]] = []
    seen = set()
    # Substituto não pode roubar o lugar de outro ID já pedido na mesma lista.
    pedidos = {raw.strip() for raw in (ids or []) if isinstance(raw, str)}
    for raw in ids or []:
        if not isinstance(raw, str):
            continue
        rid = raw.strip()
        entry = by_id.get(rid)
        if entry is None or rid in seen:
            continue
        if link_quebrado(entry):
            # Plano salvo não quebra: entra o equivalente indicado pela
            # curadoria ou o melhor equivalente do catálogo, com aviso.
            substituto = _equivalente(entry, by_id, seen | pedidos)
            if substituto is None:
                continue
            seen.add(str(substituto.get("id") or ""))
            resolved.append(substituto)
            continue
        seen.add(rid)
        resolved.append(dict(entry))
    return resolved


def _equivalente(quebrado: Dict[str, Any], by_id: Dict[str, Any], seen: set) -> Optional[Dict[str, Any]]:
    """Equivalente vivo para recurso de link quebrado, marcado como substituído."""
    candidatos = []
    indicado = by_id.get(str(quebrado.get("link_substituido_por") or ""))
    if indicado is not None:
        candidatos.append(indicado)
    tags = set(quebrado.get("tags") or [])
    habilidades = set(quebrado.get("habilidades") or [])
    vivos = [r for r in by_id.values() if not link_quebrado(r) and r.get("id") != quebrado.get("id")]
    vivos.sort(key=lambda r: (
        -(3 * len(habilidades & set(r.get("habilidades") or []))
          + 2 * (r.get("disciplina") == quebrado.get("disciplina"))
          + 3 * (r.get("tipo") == quebrado.get("tipo"))
          + len(tags & set(r.get("tags") or []))),
        str(r.get("id") or ""),
    ))
    candidatos.extend(vivos)
    for cand in candidatos:
        cid = str(cand.get("id") or "")
        if not cid or cid in seen or link_quebrado(cand):
            continue
        # Só substitui com parentesco real: mesma disciplina ou habilidade.
        if cand is not indicado and not (
            cand.get("disciplina") == quebrado.get("disciplina")
            or habilidades & set(cand.get("habilidades") or [])
        ):
            continue
        item = dict(cand)
        item["link_substituido_em"] = (
            _link_status().get(str(quebrado.get("id") or ""), {}).get("ultima_tentativa")
            or item.get("link_verificado_em") or ""
        )
        item["link_substitui_id"] = quebrado.get("id")
        return item
    return None


# ----------------------------------------------------------------------------
# Bloco de prompt
# ----------------------------------------------------------------------------

def _one_line(value: Any) -> str:
    return re.sub(r"\s+", " ", str(value or "")).strip()


def _truncate(value: Any, max_chars: int = _DESC_MAX_CHARS) -> str:
    text = _one_line(value)
    if len(text) <= max_chars:
        return text
    return text[: max_chars - 1].rstrip() + "…"


def build_prompt_block(disciplina: Any = "", serie: Any = "",
                       habilidades: Any = None, tema: Any = "",
                       max_chars: int = 4500, max_items: int = 16) -> str:
    """Bloco compacto do prompt com os IDs candidatos (catálogo vazio → "")."""
    recursos = select_recursos(disciplina, serie, habilidades, tema, limit=max_items)
    if not recursos:
        return ""

    parts = [_HEADER]
    used = len(_HEADER)
    for recurso in recursos:
        desc = _truncate(recurso.get("descricao"))
        line = (
            f"- [{_one_line(recurso.get('id'))}] {_one_line(recurso.get('tipo'))} | "
            f"{_one_line(recurso.get('titulo'))}"
        )
        if desc:
            line += f" — {desc}"
        line += "\n"
        if used + len(line) > max_chars:
            break
        parts.append(line)
        used += len(line)
    return "".join(parts)


def recursos_com_status(recursos: Any) -> List[Dict[str, Any]]:
    """Foto salva de plano com estado atual do link (exportações servidor).

    Item do catálogo é resolvido de novo (link quebrado entra substituído
    por equivalente); item fora do catálogo mantém a foto, sem data inventada.
    """
    if not isinstance(recursos, (list, tuple)):
        return []
    saida: List[Dict[str, Any]] = []
    for item in recursos:
        if not isinstance(item, dict):
            continue
        rid = str(item.get("id") or "").strip()
        if rid:
            resolvidos = resolve_ids([rid])
            if resolvidos:
                saida.append(resolvidos[0])
                continue
            if any(str(r.get("id") or "") == rid for r in _entries()):
                continue  # quebrado sem equivalente: card sai, plano fica
        saida.append(_com_status_link(item))
    return saida
