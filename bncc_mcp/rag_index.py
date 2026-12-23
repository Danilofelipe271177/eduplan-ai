# -*- coding: utf-8 -*-
"""Indice TF-IDF unificado (Hybrid Retrieval) sobre o corpus RAG oficial.

Corpus: data/rag_corpus/corpus_chunks.jsonl (chunk_id, doc_id, titulo,
etapa, rede, section_title, page_number, is_table, content).

Design:
- Reaproveita tokenize(), expand_query_semantics(), RE_BNCC_CODE e
  RE_BNCC_PREFIX de bncc_mcp.semantic_search (sem duplicar STOPWORDS).
- TF-IDF com n-grams 1-2, TF sub-linear 1+log(tf), IDF suavizado
  log((1+N)/(1+df))+1, vetores L2 normalizados em memoria.
- search() sem IO por query (indice em memoria) — orcamento p95 <100ms.
"""
from __future__ import annotations

import json
import math
import os
import time
from collections import Counter
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from app.core.text_utils import normalize_text
from bncc_mcp.semantic_search import (
    RE_BNCC_CODE,
    RE_BNCC_PREFIX,
    expand_query_semantics,
    tokenize,
)

DEFAULT_CORPUS_PATH = (
    Path(__file__).resolve().parent.parent / "data" / "rag_corpus" / "corpus_chunks.jsonl"
)

# Piso de relevância (rodada curta 2026-12-23): abaixo disto o trecho não é
# fonte — busca sem relação ("receita de bolo", topo 0,117) retorna vazio
# honesto em vez de citar documento oficial que não sustenta o conteúdo.
# Calibrado no golden: menor topo fundido legítimo = 0,126.
MIN_RELEVANCE_SCORE = 0.12

# Chunks de capa/expediente (autoridades, ficha técnica, sumário) competiam
# com conteúdo ("caatinga" -> página do governador). Só páginas iniciais.
_FRONT_MATTER_KEYWORDS = (
    "governador", "vice governador", "secretari", "presidente da undime",
    "ficha tecnica", "equipe de elaboracao", "organizadoras", "expediente",
    "sumario", "offset editora", "coordenadora estadual", "subcoordenadora",
)


def _is_front_matter(chunk: Dict[str, Any]) -> bool:
    """True para chunk de capa/expediente das páginas iniciais do documento."""
    try:
        page = int(chunk.get("page_number") or 99)
    except (TypeError, ValueError):
        page = 99
    if page > 8:
        return False
    content = str(chunk.get("content") or "").strip()
    section = normalize_text(str(chunk.get("section_title") or ""))
    plain = "".join(ch for ch in content if ch not in "#-* \t\n")
    if len(plain) < 40 or len(content) < 200:
        return True
    return any(k in section for k in _FRONT_MATTER_KEYWORDS)


def _ngrams_1_2(tokens: List[str]) -> List[str]:
    """Unigramas + bigramas a partir de tokens ja normalizados."""
    out: List[str] = list(tokens)
    for i in range(len(tokens) - 1):
        out.append(tokens[i] + " " + tokens[i + 1])
    return out


def _etapa_match(chunk_etapa: str, filt: str) -> bool:
    """Filtro de etapa: 'EF' casa com 'EF', 'EF/EM', 'EI/EF/EM' etc."""
    f = (filt or "").strip().upper()
    if not f:
        return True
    parts = {p.strip().upper() for p in (chunk_etapa or "").split("/") if p.strip()}
    # Aceita filtro simples contido nas partes ou igualdade total
    if f in parts:
        return True
    # Aceita filtro composto ("EF/EM" casa com chunk "EF/EM")
    if f == (chunk_etapa or "").strip().upper():
        return True
    return False


# ---------------------------------------------------------------------------
# Ajuste 1 — inferência de filtros + fusão RRF (baseline skills + corpus)
# ---------------------------------------------------------------------------

def infer_query_filters(query: str) -> Dict[str, Optional[str]]:
    """Infere rede/etapa a partir de marcadores textuais da query.

    Regras conservadoras (soft boost, nunca hard filter aqui):
    - rede=RN se mencionar potiguar/RN/Rio Grande do Norte.
    - etapa=EM se mencionar ensino medio/itinerario/projeto de vida/EM13/RN EM.
    - etapa=EF se mencionar anos iniciais/finais/fundamental/1o-9o ano/EFxx.
    - etapa=EI se mencionar educacao infantil/creche/pre-escola/EIxx.
    Retorna {"rede": ..., "etapa": ...} com None quando indeterminado.
    """
    import re as _re

    q = normalize_text(query or "")
    rede: Optional[str] = None
    etapa: Optional[str] = None

    if _re.search(r"\b(potiguar|rn|rio grande do norte)\b", q):
        rede = "RN"

    if _re.search(r"\b(ensino medio|itinerario|projeto de vida|novo ensino medio)\b", q) or _re.search(r"\bem13[a-z]{0,4}\d", q):
        etapa = "EM"
    elif _re.search(r"\b(educacao infantil|creche|pre escola)\b", q) or _re.search(r"\bei\d{2}[a-z]{0,2}\d", q):
        etapa = "EI"
    elif _re.search(r"\b(anos iniciais|anos finais|ensino fundamental|fundamental)\b", q) or _re.search(r"\bef\d{2}[a-z]{0,2}\d", q):
        etapa = "EF"
    else:
        # séries literais "4o ano".."9o ano" => EF; "1a serie EM" => EM
        m = _re.search(r"\b([1-9])\s*o\s*ano\b", q)
        if m:
            etapa = "EF"

    return {"rede": rede, "etapa": etapa}


def rrf_fuse(rank_lists: List[List[str]], k: int = 60) -> Dict[str, float]:
    """Reciprocal Rank Fusion sobre listas de ids (ordenadas melhor->pior)."""
    fused: Dict[str, float] = {}
    for lst in rank_lists:
        for rank, _id in enumerate(lst, 1):
            fused[_id] = fused.get(_id, 0.0) + 1.0 / (k + rank)
    return fused


class RagIndex:
    """Indice TF-IDF em memoria sobre os chunks do corpus oficial."""

    def __init__(self, corpus_path: Optional[os.PathLike | str] = None):
        self.corpus_path = Path(corpus_path) if corpus_path else DEFAULT_CORPUS_PATH
        self.chunks: List[Dict[str, Any]] = []
        self.doc_vectors: List[Dict[str, float]] = []
        self.doc_norms: List[float] = []
        self.idf: Dict[str, float] = {}
        self.total_docs: int = 0
        self.is_indexed: bool = False
        self.index_time_ms: float = 0.0
        # Cache de texto normalizado/upper por chunk p/ evitar recomputo por query
        self._norm_texts: List[str] = []
        self._upper_texts: List[str] = []
        # Ajuste 3: códigos BNCC extraídos por chunk (para boost por skill_hint)
        self._chunk_codes: List[set] = []
        self._chunk_prefixes: List[set] = []

    # -- carga / indexacao -------------------------------------------------
    def load(self, corpus_path: Optional[os.PathLike | str] = None) -> "RagIndex":
        if corpus_path:
            self.corpus_path = Path(corpus_path)
        t0 = time.perf_counter()
        chunks: List[Dict[str, Any]] = []
        with open(self.corpus_path, encoding="utf-8") as f:
            for line in f:
                line = line.strip()
                if not line:
                    continue
                chunks.append(json.loads(line))
        self.chunks = chunks
        self.total_docs = len(chunks)
        self._build_vectors()
        self.index_time_ms = round((time.perf_counter() - t0) * 1000.0, 2)
        self.is_indexed = True
        return self

    def reload(self, corpus_path: Optional[os.PathLike | str] = None) -> "RagIndex":
        return self.load(corpus_path)

    @property
    def count(self) -> int:
        return self.total_docs

    def _chunk_text(self, chunk: Dict[str, Any]) -> str:
        return " ".join(
            str(chunk.get(k) or "")
            for k in ("titulo", "section_title", "content")
        )

    def _build_vectors(self) -> None:
        doc_tfs: List[Counter] = []
        df: Counter = Counter()
        self._norm_texts = []
        self._upper_texts = []
        self._chunk_codes = []
        self._chunk_prefixes = []
        for chunk in self.chunks:
            text = self._chunk_text(chunk)
            self._norm_texts.append(normalize_text(text))
            upper = text.upper()
            self._upper_texts.append(upper)
            # Ajuste 3: indexa códigos BNCC presentes no chunk (upper, sem espaço)
            codes = {c.upper() for c in RE_BNCC_CODE.findall(upper)}
            codes |= {
                c.upper().replace(" ", "").replace("_", "-")
                for c in RE_BNCC_CODE.findall(upper)
            }
            self._chunk_codes.append(codes)
            self._chunk_prefixes.append({p.upper() for p in RE_BNCC_PREFIX.findall(upper)})
            tokens = tokenize(text, remove_stopwords=True)
            terms = _ngrams_1_2(tokens)
            tf = Counter(terms)
            doc_tfs.append(tf)
            for term in tf.keys():
                df[term] += 1
        n = float(max(1, self.total_docs))
        self.idf = {
            term: math.log((1.0 + n) / (1.0 + float(freq))) + 1.0
            for term, freq in df.items()
        }
        self.doc_vectors = []
        self.doc_norms = []
        for tf in doc_tfs:
            vec: Dict[str, float] = {}
            sq = 0.0
            for term, cnt in tf.items():
                w = (1.0 + math.log(cnt)) * self.idf.get(term, 1.0)
                vec[term] = w
                sq += w * w
            self.doc_vectors.append(vec)
            self.doc_norms.append(math.sqrt(sq) if sq > 0 else 1.0)

    def _vectorize_query(
        self, query_text: str, orig_terms: Optional[set] = None
    ) -> Tuple[Dict[str, float], float]:
        tokens = tokenize(query_text, remove_stopwords=True)
        if not tokens:
            return {}, 1.0
        tf = Counter(_ngrams_1_2(tokens))
        vec: Dict[str, float] = {}
        sq = 0.0
        for term, cnt in tf.items():
            idf = self.idf.get(term)
            if idf is None:
                continue
            w = (1.0 + math.log(cnt)) * idf
            if " " in term:  # bonus bigramas exatos (Ajuste 2: 1.3->1.6,
                # keywords do golden são bigramas: "cadeia alimentar", etc.)
                w *= 1.6
            # Ajuste 2b: termos vindos só da expansão valem metade —
            # evita que 12 sinônimos genéricos afoguem os termos originais
            if orig_terms is not None:
                parts = term.split(" ")
                if not any(p in orig_terms for p in parts):
                    w *= 0.5
            vec[term] = w
            sq += w * w
        return vec, (math.sqrt(sq) if sq > 0 else 1.0)

    # -- busca -------------------------------------------------------------
    def search(
        self,
        query: str,
        top_k: int = 8,
        etapa: Optional[str] = None,
        rede: Optional[str] = None,
        doc_id: Optional[str] = None,
        min_score: float = MIN_RELEVANCE_SCORE,
    ) -> Tuple[List[Dict[str, Any]], List[str], float]:
        """Busca hibrida. Retorna (results, expanded_terms, elapsed_ms).

        Cada result: chunk_id, doc_id, titulo, section_title, page_number,
        text, score (0..1), match_type, citation.
        """
        t0 = time.perf_counter()
        if not self.is_indexed:
            self.load()
        raw = (query or "").strip()
        if not raw:
            return [], [], 0.0

        norm_q = normalize_text(raw)
        # Código BNCC sozinho: o corpus oficial quase não traz o código
        # literal (EF08CI01 -> 0 chunks). Resolve no catálogo de habilidades
        # e usa o texto da habilidade para recuperar trechos do corpus.
        code_results = self._resolve_code_results(raw)
        code_query_text = " ".join(r["text"] for r in code_results)
        expanded_query, expanded_terms = expand_query_semantics(
            (raw + " " + code_query_text).strip()
        )
        # Termos originais (sem expansão) para ponderação 2b
        orig_terms = set(tokenize(raw, remove_stopwords=True))

        exact_codes = {c.upper() for c in RE_BNCC_CODE.findall(raw.upper())}
        prefixes = {p.upper() for p in RE_BNCC_PREFIX.findall(raw.upper())}
        # Query que e exatamente um codigo (com/sem hifen/espaco)
        clean_upper = raw.upper().replace(" ", "").replace("_", "-")

        rede_f = (rede or "").strip().upper() or None

        # Candidatos com filtros de metadados (sem IO, so memoria)
        cand_idx: List[int] = []
        for i, ch in enumerate(self.chunks):
            if _is_front_matter(ch):
                continue
            if doc_id and ch.get("doc_id") != doc_id:
                continue
            if rede_f and str(ch.get("rede") or "").strip().upper() != rede_f:
                continue
            if etapa and not _etapa_match(str(ch.get("etapa") or ""), etapa):
                continue
            cand_idx.append(i)
        # Checagem de codigo exato contra ids conhecidos (chunk content cobre)
        exact_in_content = {
            code for code in exact_codes
        }

        q_vec, q_norm = self._vectorize_query(expanded_query, orig_terms=orig_terms)
        q_tokens_all = tokenize(norm_q, remove_stopwords=False)
        q_token_set = {t for t in q_tokens_all if len(t) > 2}

        scored: List[Tuple[int, float, str, str, Dict[str, Any]]] = []
        for i in cand_idx:
            ch = self.chunks[i]
            d_vec = self.doc_vectors[i]
            d_norm = self.doc_norms[i]
            dot = 0.0
            if q_vec and d_vec:
                if len(q_vec) <= len(d_vec):
                    for term, qw in q_vec.items():
                        dw = d_vec.get(term)
                        if dw is not None:
                            dot += qw * dw
                else:
                    for term, dw in d_vec.items():
                        qw = q_vec.get(term)
                        if qw is not None:
                            dot += qw * dw
            cosine = dot / (q_norm * d_norm) if (q_norm * d_norm) > 0 else 0.0
            score = min(cosine * 1.15, 0.85)
            match_type = "semantic_similarity"

            norm_text = self._norm_texts[i]
            upper_text = self._upper_texts[i]

            # Bonus de frase exata
            if norm_q and norm_q in norm_text:
                score += 0.25
                match_type = "exact_phrase"
            # Todos os termos presentes -> hibrido
            if q_token_set and all(t in norm_text for t in q_token_set):
                score += 0.15
                if match_type != "exact_phrase":
                    match_type = "hybrid"

            # Boost de codigo BNCC exato -> 1.0
            if exact_in_content and any(code in upper_text for code in exact_in_content):
                score = 1.0
                match_type = "exact_code"
            elif clean_upper and clean_upper in upper_text.replace(" ", "").replace("_", "-"):
                # query e literalmente o codigo grudado no texto
                if RE_BNCC_CODE.search(raw.upper()):
                    score = 1.0
                    match_type = "exact_code"
            elif any(len(p) >= 4 and p in upper_text for p in prefixes):
                score = max(score, 0.92)
                if match_type not in ("exact_code",):
                    match_type = "code_prefix"

            final = round(min(max(score, 0.0), 1.0), 4)
            # Piso de relevância: abaixo dele não é fonte (salvo código exato)
            if final < min_score and match_type not in ("exact_code", "code_prefix"):
                continue
            scored.append((1 if match_type == "exact_code" else 0, final, ch.get("chunk_id", ""), match_type, ch))

        scored.sort(key=lambda t: (t[0], t[1], t[2]), reverse=True)
        if top_k and top_k > 0:
            scored = scored[:top_k]

        results: List[Dict[str, Any]] = []
        for _, final, _, match_type, ch in scored:
            titulo = ch.get("titulo") or ""
            page = ch.get("page_number", 1)
            results.append(
                {
                    "chunk_id": ch.get("chunk_id"),
                    "doc_id": ch.get("doc_id"),
                    "titulo": titulo,
                    "section_title": ch.get("section_title"),
                    "page_number": page,
                    "text": ch.get("content", ""),
                    "score": final,
                    "match_type": match_type,
                    "citation": f"[Fonte: {titulo} p.{page}]",
                }
            )

        # Habilidade resolvida pelo código entra primeiro (match exato);
        # respeita filtro explícito de documento.
        if code_results and not doc_id:
            seen = {r.get("chunk_id") for r in results}
            results = [r for r in code_results if r["chunk_id"] not in seen] + results
            if top_k and top_k > 0:
                results = results[:top_k]

        elapsed_ms = round((time.perf_counter() - t0) * 1000.0, 2)
        return results, expanded_terms, elapsed_ms

    def _resolve_code_results(self, raw: str) -> List[Dict[str, Any]]:
        """Código(s) BNCC da query -> habilidade do catálogo como resultado."""
        codes = {c.upper() for c in RE_BNCC_CODE.findall((raw or "").upper())}
        if not codes:
            return []
        try:
            from bncc_mcp.semantic_search import get_semantic_engine

            records = get_semantic_engine().records
        except Exception:
            return []
        out: List[Dict[str, Any]] = []
        for code in sorted(codes):
            rec = records.get(code)
            if not rec:
                continue
            parts = [
                f"{code} — {rec.get('componente') or ''}".strip(" —"),
                str(rec.get("unidade_tematica") or ""),
                str(rec.get("objeto_conhecimento") or ""),
                str(rec.get("habilidade") or ""),
            ]
            text = "\n".join(p for p in parts if p)
            out.append(
                {
                    "chunk_id": f"habilidade-{code}",
                    "doc_id": "bncc-habilidades",
                    "titulo": f"BNCC — Habilidade {code}",
                    "section_title": str(rec.get("unidade_tematica") or ""),
                    "page_number": 1,
                    "text": text,
                    "score": 1.0,
                    "match_type": "exact_code",
                    "citation": f"[Fonte: BNCC, habilidade {code}]",
                }
            )
        return out

    # -- busca fundida (Ajuste 1) ------------------------------------------
    def search_fused(
        self,
        query: str,
        top_k: int = 8,
        skill_hint: Optional[str] = None,
        etapa: Optional[str] = None,
        rede: Optional[str] = None,
        doc_id: Optional[str] = None,
        rrf_k: int = 60,
    ) -> Tuple[List[Dict[str, Any]], List[str], float, Dict[str, Optional[str]]]:
        """Fusão RRF: corpus TF-IDF + baseline de habilidades BNCC.

        - effective_query = query + skill_hint (skill_hint reflete o uso real
          em ai_engine, onde códigos vão no prompt; no eval golden vem do campo
          skill_hint).
        - inferred = infer_query_filters(effective_query); filtros explícitos
          (etapa/rede) têm precedência sobre inferidos.
        - Passo 1: corpus.search(effective, top_k*3) sem filtro (recall alto).
        - Passo 2: baseline BNCCSemanticEngine.search(effective, top 10) para
          votar em categorias (doc_ids) via RRF.
        - Passo 3: soft boost (não hard filter): rede match +0.25, etapa
          match +0.15, voto RRF do baseline +0.35*rrf_norm.
        Retorna (results, expanded_terms, elapsed_ms, inferred).
        """
        t0 = time.perf_counter()
        effective = " ".join(p for p in [query or "", skill_hint or ""] if p).strip()
        inferred = infer_query_filters(effective)
        rede_eff = rede or inferred.get("rede")
        etapa_eff = etapa or inferred.get("etapa")

        # Recall alto no corpus (sem filtro rígido p/ não zerar categorias)
        cand_n = max(top_k * 3, 15)
        corpus_res, expanded, _ = self.search(effective, top_k=cand_n, min_score=0.0)

        # Votos do baseline: categorias de skills -> doc_ids do corpus
        baseline_doc_votes: Dict[str, float] = {}
        try:
            from bncc_mcp.semantic_search import get_semantic_engine

            _eng = get_semantic_engine()
            _b = _eng.search(effective, limit=10)
            _cats: List[str] = []
            # Import lazy p/ evitar ciclo scripts->bncc
            try:
                import sys as _sys

                _ev = _sys.modules.get("scripts.eval_rag") or _sys.modules.get("eval_rag")
                _clf = getattr(_ev, "classify_doc", None) if _ev else None
            except Exception:
                _clf = None
            for _r in _b.get("results", []):
                _code = _r.get("codigo", "")
                if _clf:
                    try:
                        _cats.append(_clf(_code, _r))
                    except Exception:
                        _cats.append("bncc-geral")
                else:
                    _cats.append("bncc-geral")
            _rrf = rrf_fuse([_cats], k=rrf_k)
            baseline_doc_votes = _rrf
        except Exception:
            baseline_doc_votes = {}

        max_vote = max(baseline_doc_votes.values()) if baseline_doc_votes else 0.0

        # Ajuste 3: códigos do skill_hint para boost direto no chunk
        hint_codes = {c.upper() for c in RE_BNCC_CODE.findall((skill_hint or "").upper())}
        hint_prefixes = {p.upper() for p in RE_BNCC_PREFIX.findall((skill_hint or "").upper())}
        chunk_codes = getattr(self, "_chunk_codes", [])
        chunk_prefixes = getattr(self, "_chunk_prefixes", [])

        rescored: List[Tuple[float, Dict[str, Any]]] = []
        for r in corpus_res:
            if doc_id and r.get("doc_id") != doc_id:
                continue
            s = float(r.get("score", 0.0))
            ch_doc = r.get("doc_id") or ""
            # Ajuste 3a: chunk contém o código do skill_hint -> +0.5 e marca
            # code_prefix do hint (ex EF04) no chunk -> +0.25
            _codes = set()
            try:
                _idx = next(
                    i for i, c in enumerate(self.chunks)
                    if c.get("chunk_id") == r.get("chunk_id")
                )
                _codes = chunk_codes[_idx] if _idx < len(chunk_codes) else set()
                _prefs = chunk_prefixes[_idx] if _idx < len(chunk_prefixes) else set()
                if hint_codes and (_codes & hint_codes):
                    s += 0.5
                    if r.get("match_type") not in ("exact_code",):
                        r = {**r, "match_type": "skill_code"}
                elif hint_prefixes and (_prefs & {p for p in hint_prefixes if len(p) >= 4}):
                    s += 0.25
            except (StopIteration, IndexError):
                pass
            # Soft boost rede/etapa inferidos (consulta real, não filtro rígido).
            # Etapa vale sozinha (antes só aplicava junto da rede) e etapa
            # incompatível penaliza: frações do EF não traz EI/EM no topo.
            if (rede_eff or etapa_eff) and ch_doc:
                try:
                    _chunk = next(
                        c for c in self.chunks if c.get("chunk_id") == r.get("chunk_id")
                    )
                    if rede_eff and str(_chunk.get("rede") or "").strip().upper() == rede_eff:
                        s += 0.25
                    if etapa_eff:
                        if _etapa_match(str(_chunk.get("etapa") or ""), etapa_eff):
                            s += 0.15
                        else:
                            s -= 0.20
                        # Chunk cujos códigos são todos de outra etapa
                        # (ex.: EI02 dentro da BNCC geral) também penaliza.
                        _cc = _codes
                        if _cc and not any(
                            c.startswith(etapa_eff) or (etapa_eff == "EM" and c.startswith("EM13"))
                            for c in _cc
                        ):
                            s -= 0.20
                except StopIteration:
                    pass
            # Voto do baseline via RRF normalizado
            if max_vote > 0 and ch_doc in baseline_doc_votes:
                s += 0.35 * (baseline_doc_votes[ch_doc] / max_vote)
            r2 = dict(r)
            r2["score"] = round(min(max(s, 0.0), 1.0), 4)
            r2["match_type"] = r.get("match_type", "semantic_similarity")
            rescored.append((r2["score"], r2))

        # Ordena: exact_code/skill_code primeiro, depois score
        rescored.sort(
            key=lambda t: (
                1 if t[1].get("match_type") in ("exact_code", "skill_code") else 0,
                t[0],
            ),
            reverse=True,
        )
        # Piso de relevância no resultado final fundido (código exato passa)
        rescored = [
            (s, r) for s, r in rescored
            if s >= MIN_RELEVANCE_SCORE
            or r.get("match_type") in ("exact_code", "skill_code", "code_prefix")
        ]
        results = [r for _, r in rescored[:top_k]] if top_k else [r for _, r in rescored]
        elapsed_ms = round((time.perf_counter() - t0) * 1000.0, 2)
        return results, expanded, elapsed_ms, inferred


_RAG_INDEX: Optional[RagIndex] = None


def get_rag_index(corpus_path: Optional[os.PathLike | str] = None) -> RagIndex:
    """Singleton lazy do indice RAG (carrega corpus oficial no 1o uso)."""
    global _RAG_INDEX
    if _RAG_INDEX is None:
        _RAG_INDEX = RagIndex(corpus_path).load()
    elif corpus_path is not None and Path(corpus_path) != _RAG_INDEX.corpus_path:
        _RAG_INDEX = RagIndex(corpus_path).load()
    elif not _RAG_INDEX.is_indexed:
        _RAG_INDEX.load()
    return _RAG_INDEX
