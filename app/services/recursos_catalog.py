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
import json
import logging
import re
import unicodedata
from pathlib import Path
from typing import Any, Dict, Iterable, List, Optional

logger = logging.getLogger("eduplan-ai.recursos-catalog")

CATALOG_PATH = Path(__file__).resolve().parents[1] / "static" / "recursos_catalog.json"

# Pesos do ranking determinístico (ver `select_recursos`).
SCORE_HABILIDADE = 3
SCORE_DISCIPLINA = 2
SCORE_SERIE = 1
SCORE_TEMA = 1

_DESC_MAX_CHARS = 110

_HEADER = (
    "### RECURSOS DIGITAIS DISPONÍVEIS (catálogo oficial verificado)\n"
    'Selecione de 0 a 5 IDs em "recursos_digitais_ids" '
    "(NUNCA invente URLs; use APENAS estes IDs):\n"
)

# Palavras comuns que não servem de palavra-chave do tema.
_STOPWORDS = {
    "aos", "as", "com", "como", "das", "de", "desde", "do", "dos", "e",
    "em", "entre", "essa", "esse", "esta", "este", "estao", "fazer", "mais",
    "na", "nas", "no", "nos", "numa", "num", "o", "os", "para", "pela",
    "pelo", "por", "que", "qual", "quando", "quem", "sem", "ser", "sob",
    "sobre", "sua", "seu", "os", "ao", "as", "um", "uma", "tema", "aula",
    "plano", "estudo", "conteudo", "aprender", "estudar", "aluno", "alunos",
    "professor", "professora", "sala", "estudantes", "aprendizagem",
}

_CATALOG_CACHE: Optional[Dict[str, Any]] = None


def _empty_catalog() -> Dict[str, Any]:
    return {"version": 1, "recursos": []}


def _norm(value: Any) -> str:
    """Normaliza para comparação: sem acentos, caixa e espaços duplicados."""
    text = unicodedata.normalize("NFD", str(value or ""))
    text = "".join(ch for ch in text if unicodedata.category(ch) != "Mn")
    return re.sub(r"\s+", " ", text).strip().casefold()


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
    global _CATALOG_CACHE
    _CATALOG_CACHE = _read_catalog()
    return _CATALOG_CACHE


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
        entries.append(item)
    return entries


# ----------------------------------------------------------------------------
# Séries: "7º Ano" / "Ensino Médio" -> faixas do catálogo
# ----------------------------------------------------------------------------

# "9º", "9ª", "9 ano", "1ª série" (o acento já saiu em _norm).
_YEAR_RE = re.compile(r"(\d{1,2})(?:\s*(?:º|ª|°)|\s+(?:ano|serie|series))")
_EM_ABBREV_RE = re.compile(r"(?:^|[^a-z0-9])em(?:[^a-z0-9]|$)")


def _serie_faixas(serie: Any) -> set:
    """Mapeia a série do plano para as faixas do catálogo (anos_iniciais/finais, ensino_medio)."""
    text = _norm(serie)
    if not text:
        return set()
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

def _disciplina_match(value: Any, disciplina_norm: str) -> bool:
    """Disciplina do plano x do recurso (caixa/acentos insensitive).

    Aceita variações comuns do componente: "Matemática e suas Tecnologias"
    casa com "Matemática" (substring em fronteira de palavra, mínimo 5 chars).
    """
    got = _norm(value)
    if not got or not disciplina_norm:
        return False
    if got == disciplina_norm:
        return True
    menor, maior = sorted((got, disciplina_norm), key=len)
    if len(menor) < 5:
        return False
    return re.search(r"(?<!\w)" + re.escape(menor) + r"(?!\w)", maior) is not None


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

    if disciplina_norm and _disciplina_match(recurso.get("disciplina"), disciplina_norm):
        score += SCORE_DISCIPLINA

    if faixas and faixas & set(recurso.get("serie_faixa") or []):
        score += SCORE_SERIE

    if tema_words:
        alvo = _words_of(recurso.get("tags"), recurso.get("titulo"), recurso.get("descricao"))
        score += SCORE_TEMA * len(tema_words & alvo)

    return score


def select_recursos(disciplina: Any = "", serie: Any = "",
                    habilidades: Any = None, tema: Any = "",
                    limit: int = 6) -> List[Dict[str, Any]]:
    """Ranking determinístico de recursos para o plano (score desc, id asc).

    +3 por habilidade do plano presente no recurso; +2 se a disciplina casa
    (caixa/acentos insensitive); +1 se a série cai na `serie_faixa`; +1 por
    palavra-chave do tema em tags/título/descrição. Score 0 só é descartado
    quando existem candidatos com score > 0 (nunca retorna vazio se há itens).
    """
    entries = _entries()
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
    scored.sort(key=lambda item: (-item[0], item[1]))

    # Descarta neutros só quando há positivos; sempre há algo se o catálogo tem itens.
    chosen = [item for item in scored if item[0] > 0] or scored
    return [dict(item[2]) for item in chosen[: int(limit)]]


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
    for raw in ids or []:
        if not isinstance(raw, str):
            continue
        rid = raw.strip()
        entry = by_id.get(rid)
        if entry is None or rid in seen:
            continue
        seen.add(rid)
        resolved.append(dict(entry))
    return resolved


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
                       max_chars: int = 3000, max_items: int = 12) -> str:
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
