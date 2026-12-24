# -*- coding: utf-8 -*-
"""Módulo de extração e conversão de documentos PDF para Markdown estruturado.

Este módulo implementa o PDFDocumentLoader e estratégias resilientes para extrair
texto, metadados, cabeçalhos e tabelas estruturadas de arquivos PDF pedagógicos e
convertê-los em Markdown limpo (compatível com GitHub Flavored Markdown), pronto
para ser utilizado como contexto RAG em construtores de prompts para LLMs
(Gemini, Groq, Ollama).
"""
from __future__ import annotations

import io
import os
import re
from pathlib import Path
from typing import Any, BinaryIO, Dict, List, Optional, Union


class PDFExtractionResult:
    """Encapsula o resultado estruturado da extração de um documento PDF."""

    def __init__(
        self,
        success: bool = True,
        text: str = "",
        markdown: str = "",
        tables: Optional[List[List[List[str]]]] = None,
        metadata: Optional[Dict[str, Any]] = None,
        pages_count: int = 0,
        strategy_used: str = "default",
        fallback_occurred: bool = False,
        error: Optional[str] = None
    ):
        self.success = success
        self.text = text
        self.markdown = markdown or text
        self.tables = tables or []
        self.metadata = metadata or {}
        self.pages_count = pages_count
        self.strategy_used = strategy_used
        self.fallback_occurred = fallback_occurred
        self.error = error

    def to_markdown(self) -> str:
        """Retorna o texto em formato Markdown estruturado."""
        return self.markdown or self.text

    def to_dict(self) -> Dict[str, Any]:
        """Converte o resultado em dicionário serializável."""
        return {
            "status": "success" if self.success else "error",
            "sucesso": self.success,
            "estrategia_utilizada": self.strategy_used,
            "total_paginas": self.pages_count,
            "tabelas_encontradas": len(self.tables),
            "conteudo_markdown": self.to_markdown(),
            "metadados": self.metadata,
            "fallback_acionado": self.fallback_occurred,
            "erro": self.error
        }


class HeuristicMarkdownFormatter:
    """Formatador de texto e tabelas para GitHub Flavored Markdown."""

    @staticmethod
    def format_table_to_markdown(rows: List[List[Any]]) -> str:
        """Converte uma matriz de linhas/células em uma tabela Markdown formatada."""
        if not rows or not any(rows):
            return ""

        cleaned_rows: List[List[str]] = []
        for r in rows:
            if not r:
                continue
            cleaned_row = [
                re.sub(r"\s+", " ", str(cell or "").strip()).replace("|", "\\|")
                for cell in r
            ]
            if any(cleaned_row):
                cleaned_rows.append(cleaned_row)

        if not cleaned_rows:
            return ""

        max_cols = max(len(r) for r in cleaned_rows)
        if max_cols == 0:
            return ""

        for r in cleaned_rows:
            while len(r) < max_cols:
                r.append("")

        header = cleaned_rows[0]
        header_cells = [h if h else f"Coluna {i+1}" for i, h in enumerate(header)]
        separator = ["---"] * max_cols

        md_lines = [
            "| " + " | ".join(header_cells) + " |",
            "| " + " | ".join(separator) + " |"
        ]

        for r in cleaned_rows[1:]:
            md_lines.append("| " + " | ".join(r) + " |")

        return "\n".join(md_lines)

    @staticmethod
    def clean_and_format(text: str) -> str:
        """Limpa artefatos e normaliza quebras de linha e seções no Markdown."""
        if not text:
            return ""
        text = text.replace("\r\n", "\n").replace("\r", "\n")
        text = re.sub(r"[ \t]+", " ", text)
        lines = []
        for line in text.split("\n"):
            line_str = line.strip()
            if not line_str:
                lines.append("")
                continue
            if (
                len(line_str) >= 4
                and len(line_str) <= 80
                and line_str.isupper()
                and not line_str.startswith("#")
                and not line_str.startswith("|")
            ):
                lines.append(f"\n### {line_str.title()}\n")
            else:
                lines.append(line_str)

        res = "\n".join(lines)
        res = re.sub(r"\n{3,}", "\n\n", res)
        return res.strip()


class PDFLoaderStrategy:
    """Interface base para estratégias de extração de PDF."""

    def is_available(self) -> bool:
        """Indica se as dependências da estratégia estão disponíveis no ambiente."""
        return True

    def extract(self, bytes_data: bytes, max_chars: int = 25000) -> Optional[PDFExtractionResult]:
        raise NotImplementedError


class OpenDataLoaderStrategy(PDFLoaderStrategy):
    """Estratégia de extração com pdfplumber / opendataloader-pdf (detecção avançada de tabelas e layout)."""

    def is_available(self) -> bool:
        try:
            import pdfplumber  # noqa: F401
            return True
        except ImportError:
            try:
                import opendataloader_pdf  # noqa: F401
                return True
            except ImportError:
                return False

    def extract(self, bytes_data: bytes, max_chars: int = 25000) -> Optional[PDFExtractionResult]:
        if not self.is_available():
            return PDFExtractionResult(
                success=False,
                strategy_used="OpenDataLoader/pdfplumber",
                fallback_occurred=True,
                error="opendataloader-pdf ou pdfplumber não está instalado no ambiente."
            )
        try:
            import pdfplumber
        except ImportError:
            return None

        try:
            pages_md: List[str] = []
            extracted_tables: List[List[List[str]]] = []
            metadata: Dict[str, Any] = {}

            with pdfplumber.open(io.BytesIO(bytes_data)) as pdf:
                metadata = {
                    "total_pages": len(pdf.pages),
                    **(pdf.metadata or {})
                }
                for idx, page in enumerate(pdf.pages):
                    page_num = idx + 1
                    page_content: List[str] = [f"## Página {page_num}"]

                    # Tabelas
                    tables = page.extract_tables() or []
                    for tbl in tables:
                        if tbl and any(tbl):
                            extracted_tables.append(tbl)
                            tbl_md = HeuristicMarkdownFormatter.format_table_to_markdown(tbl)
                            if tbl_md:
                                page_content.append(f"\n**[Tabela {len(extracted_tables)}]**\n{tbl_md}\n")

                    # Texto
                    text = page.extract_text(layout=False) or ""
                    cleaned = HeuristicMarkdownFormatter.clean_and_format(text)
                    if cleaned:
                        page_content.append(cleaned)

                    pages_md.append("\n\n".join(page_content))

            full_md = "\n\n---\n\n".join(pages_md)
            if len(full_md) > max_chars:
                full_md = full_md[:max_chars] + f"\n\n... [Truncado aos {max_chars} caracteres]"

            return PDFExtractionResult(
                success=True,
                text=full_md,
                markdown=full_md,
                tables=extracted_tables,
                metadata=metadata,
                pages_count=len(pages_md),
                strategy_used="OpenDataLoader/pdfplumber",
                fallback_occurred=False
            )
        except Exception as e:
            return PDFExtractionResult(
                success=False,
                strategy_used="OpenDataLoader/pdfplumber",
                fallback_occurred=True,
                error=str(e)
            )


class PyPDFStrategy(PDFLoaderStrategy):
    """Estratégia de extração com pypdf ou PyPDF2 com heurística de tabelas."""

    def is_available(self) -> bool:
        try:
            import pypdf  # noqa: F401
            return True
        except ImportError:
            try:
                import PyPDF2  # noqa: F401
                return True
            except ImportError:
                return False

    def extract(self, bytes_data: bytes, max_chars: int = 25000) -> Optional[PDFExtractionResult]:
        if not self.is_available():
            return PDFExtractionResult(
                success=False,
                strategy_used="PyPDFStrategy",
                fallback_occurred=True,
                error="pypdf ou PyPDF2 não está instalado no ambiente."
            )
        pdf_module = None
        try:
            import pypdf
            pdf_module = pypdf
        except ImportError:
            try:
                import PyPDF2
                pdf_module = PyPDF2
            except ImportError:
                return None

        try:
            reader = pdf_module.PdfReader(io.BytesIO(bytes_data))
            metadata = {
                "total_pages": len(reader.pages),
                "title": getattr(reader.metadata, "title", None) if reader.metadata else None,
                "author": getattr(reader.metadata, "author", None) if reader.metadata else None,
            }
            pages_md: List[str] = []
            extracted_tables: List[List[List[str]]] = []

            for idx, page in enumerate(reader.pages):
                page_num = idx + 1
                text = page.extract_text() or ""
                lines = text.split("\n")
                formatted_lines = []
                table_buffer = []

                for linha in lines:
                    cols = [c.strip() for c in re.split(r" {2,}|\t", linha.strip()) if c.strip()]
                    if len(cols) >= 2:
                        table_buffer.append(cols)
                    else:
                        if len(table_buffer) >= 2:
                            extracted_tables.append(table_buffer)
                            tbl_md = HeuristicMarkdownFormatter.format_table_to_markdown(table_buffer)
                            if tbl_md:
                                formatted_lines.append(f"\n**[Tabela {len(extracted_tables)}]**\n{tbl_md}\n")
                        elif table_buffer:
                            formatted_lines.append(" | ".join(table_buffer[0]))
                        table_buffer = []
                        formatted_lines.append(linha)

                if len(table_buffer) >= 2:
                    extracted_tables.append(table_buffer)
                    tbl_md = HeuristicMarkdownFormatter.format_table_to_markdown(table_buffer)
                    if tbl_md:
                        formatted_lines.append(f"\n**[Tabela {len(extracted_tables)}]**\n{tbl_md}\n")
                elif table_buffer:
                    formatted_lines.append(" | ".join(table_buffer[0]))

                page_text = HeuristicMarkdownFormatter.clean_and_format("\n".join(formatted_lines))
                pages_md.append(f"## Página {page_num}\n\n{page_text}")

            full_md = "\n\n---\n\n".join(pages_md)
            if len(full_md) > max_chars:
                full_md = full_md[:max_chars] + f"\n\n... [Truncado aos {max_chars} caracteres]"

            return PDFExtractionResult(
                success=True,
                text=full_md,
                markdown=full_md,
                tables=extracted_tables,
                metadata=metadata,
                pages_count=len(reader.pages),
                strategy_used=f"PyPDFStrategy/{pdf_module.__name__}",
                fallback_occurred=False
            )
        except Exception as e:
            return PDFExtractionResult(
                success=False,
                strategy_used="PyPDFStrategy",
                fallback_occurred=True,
                error=str(e)
            )


class ResilientPDFLoader:
    """Orquestrador em cascata com fallback transparente de extração de PDF."""

    def __init__(self, strategies: Optional[List[PDFLoaderStrategy]] = None):
        self.strategies = strategies or [
            OpenDataLoaderStrategy(),
            PyPDFStrategy(),
        ]

    def load_bytes(self, bytes_data: bytes, max_chars: int = 25000) -> PDFExtractionResult:
        errors = []
        for idx, strategy in enumerate(self.strategies):
            res = strategy.extract(bytes_data, max_chars=max_chars)
            if res and res.success and (res.markdown or res.text):
                if idx > 0:
                    res.fallback_occurred = True
                return res
            if res and res.error:
                errors.append(f"{strategy.__class__.__name__}: {res.error}")

        # Fallback de emergência (extração de streams de texto bruto)
        try:
            raw_text = bytes_data.decode("latin-1", errors="ignore")
            bt_et_blocks = re.findall(r"BT[\s\S]*?ET", raw_text)
            extracted = []
            if bt_et_blocks:
                for block in bt_et_blocks:
                    strings = re.findall(r"\((.*?)\)", block)
                    if strings:
                        extracted.append(" ".join(strings))
            if not extracted:
                words = re.findall(r"[A-Za-z0-9À-ÿ,.:;!?\-]{3,}", raw_text)
                extracted = [" ".join(words[:500])]

            clean_text = HeuristicMarkdownFormatter.clean_and_format("\n".join(extracted))
            md_text = f"## Conteúdo Extraído (Fallback)\n\n{clean_text}"
            return PDFExtractionResult(
                success=True,
                text=md_text,
                markdown=md_text,
                tables=[],
                metadata={"info": "raw_stream_fallback"},
                pages_count=1,
                strategy_used="RawStreamFallback",
                fallback_occurred=True
            )
        except Exception as e:
            return PDFExtractionResult(
                success=False,
                text="",
                markdown="",
                strategy_used="None",
                fallback_occurred=True,
                error=f"Falha em todas as estratégias de extração: {'; '.join(errors)} | Emergência: {e}"
            )


class PDFDocumentLoader:
    """Carregador e parser principal de documentos PDF para Markdown estruturado."""

    def __init__(
        self,
        source: Union[str, Path, bytes, BinaryIO],
        filename: Optional[str] = None,
        max_chars: int = 500000
    ):
        self.max_chars = max_chars
        self.filename = filename or "documento.pdf"
        self.file_path: Optional[str] = None
        self._bytes_data: Optional[bytes] = None

        if isinstance(source, (str, Path)):
            self.file_path = str(source)
            self.filename = filename or os.path.basename(self.file_path)
            if not os.path.exists(self.file_path):
                raise FileNotFoundError(f"Arquivo PDF não encontrado: {self.file_path}")
            with open(self.file_path, "rb") as f:
                self._bytes_data = f.read()
        elif isinstance(source, bytes):
            self._bytes_data = source
            if filename:
                self.filename = filename
        elif hasattr(source, "read"):
            self._bytes_data = source.read()
            if hasattr(source, "name") and not filename:
                self.filename = os.path.basename(source.name)
        else:
            raise TypeError("Fonte de dados inválida. Deve ser caminho, bytes ou buffer.")

        self._resilient_loader = ResilientPDFLoader()

    def extract_structured(self) -> Dict[str, Any]:
        """Executa a extração estruturada e retorna dicionário padronizado."""
        if not self._bytes_data:
            return {
                "status": "error",
                "sucesso": False,
                "caminho_arquivo": self.file_path or self.filename,
                "nome_arquivo": self.filename,
                "num_paginas": 0,
                "total_caracteres": 0,
                "tabelas_detectadas": 0,
                "conteudo_markdown": "",
                "metadados": {},
                "erro": "Dados binários vazios."
            }

        res = self._resilient_loader.load_bytes(self._bytes_data, max_chars=self.max_chars)
        md = res.to_markdown()

        return {
            "status": "success" if res.success else "error",
            "sucesso": res.success,
            "caminho_arquivo": self.file_path or self.filename,
            "nome_arquivo": self.filename,
            "num_paginas": res.pages_count,
            "total_caracteres": len(md),
            "tabelas_detectadas": len(res.tables),
            "conteudo_markdown": md,
            "metadados": res.metadata,
            "estrategia_utilizada": res.strategy_used,
            "fallback_acionado": res.fallback_occurred,
            "erro": res.error
        }

    def load(self) -> str:
        """Retorna o Markdown estruturado extraído."""
        result = self.extract_structured()
        return result.get("conteudo_markdown", "")


# -----------------------------------------------------------------------------
# Funções utilitárias e compatibilidade
# -----------------------------------------------------------------------------


def load_pdf(
    source: Union[str, Path, bytes, BinaryIO],
    max_chars: int = 500000,
    filename: Optional[str] = None
) -> PDFExtractionResult:
    """Função utilitária para extração rápida de PDF retornando PDFExtractionResult."""
    if isinstance(source, (str, Path)):
        if not os.path.exists(str(source)):
            return PDFExtractionResult(
                success=False,
                strategy_used="None",
                error=f"Arquivo não encontrado: {source}"
            )
        with open(str(source), "rb") as f:
            data = f.read()
    elif isinstance(source, bytes):
        data = source
    elif hasattr(source, "read"):
        data = source.read()
    else:
        return PDFExtractionResult(
            success=False,
            strategy_used="None",
            error=f"Fonte de dados inválida: {type(source)}"
        )

    loader = ResilientPDFLoader()
    return loader.load_bytes(data, max_chars=max_chars)


def extract_text_and_tables(
    source: Union[str, Path, bytes, BinaryIO]
) -> tuple[str, List[List[List[str]]]]:
    """Extrai simultaneamente texto Markdown e tabelas brutas."""
    res = load_pdf(source)
    return res.to_markdown(), res.tables


def extract_pdf_markdown(
    source: Union[str, Path, bytes, BinaryIO],
    filename: Optional[str] = None,
    max_chars: int = 500000
) -> Dict[str, Any]:
    """Helper de compatibilidade que extrai Markdown e metadados estruturados."""
    loader = PDFDocumentLoader(source, filename=filename, max_chars=max_chars)
    struct = loader.extract_structured()
    return {
        "text": struct.get("conteudo_markdown", ""),
        "pages": struct.get("num_paginas", 1),
        "engine": struct.get("estrategia_utilizada", "pypdf_fallback"),
        "tables_detected": struct.get("tabelas_detectadas", 0),
        "word_count": len(struct.get("conteudo_markdown", "").split()),
        "status": struct.get("status", "success")
    }


def get_available_strategies() -> List[str]:
    """Lista as bibliotecas de processamento de PDF disponíveis no ambiente."""
    available = []
    try:
        import pdfplumber  # noqa: F401 -- sonda de disponibilidade
        available.append("pdfplumber")
    except ImportError:
        pass
    try:
        import pypdf  # noqa: F401 -- sonda de disponibilidade
        available.append("pypdf")
    except ImportError:
        pass
    try:
        import PyPDF2  # noqa: F401 -- sonda de disponibilidade
        available.append("PyPDF2")
    except ImportError:
        pass
    return available or ["raw_fallback"]




# ============================================================================
# CHUNKING SEMÂNTICO HIERÁRQUICO & OTIMIZADOR DE CONTEXTO RAG
# ============================================================================

class SemanticChunk:
    """Representa um bloco semântico coerente extraído do Markdown."""
    def __init__(
        self,
        index: int,
        content: str,
        section_title: str = "Geral",
        page_number: int = 1,
        is_table: bool = False
    ):
        self.index = index
        self.content = content.strip()
        self.section_title = section_title
        self.page_number = page_number
        self.is_table = is_table
        self.char_count = len(self.content)
        self.score: float = 0.0


class SemanticChunker:
    """Segmentador semântico hierárquico para documentos extensos."""

    def __init__(
        self,
        target_chunk_size: int = 900,
        max_chunk_size: int = 1800,
        overlap: int = 150,
    ):
        self.target_chunk_size = target_chunk_size
        self.max_chunk_size = max_chunk_size
        self.overlap = overlap

    def _overlap_seed(self, content: str) -> str:
        """Retorna ~overlap chars finais por palavra (sem cortar tabela).

        Usado para semear o próximo buffer após um flush, garantindo
        continuidade de contexto entre chunks adjacentes.
        """
        if not content or self.overlap <= 0:
            return ""
        content = content.strip()
        if len(content) <= self.overlap:
            return content
        words = content.split()
        tail: List[str] = []
        total = 0
        for w in reversed(words):
            total += len(w) + 1
            tail.append(w)
            if total >= self.overlap:
                break
        return " ".join(reversed(tail))

    def _emit_chunk(
        self,
        chunks: List[SemanticChunk],
        chunk_idx: int,
        content: str,
        section_title: str,
        page_number: int,
        is_table: bool,
    ) -> int:
        """Emite 1 chunk (ou N sub-chunks se tabela > max*1.5). Retorna próximo idx."""
        content = (content or "").strip()
        if not content:
            return chunk_idx
        ceiling = int(self.max_chunk_size * 1.5)
        # Tabela atômica: 1 chunk mesmo se > target; só divide se estourar o teto.
        if is_table and len(content) > ceiling:
            lines = content.split("\n")
            header = lines[:2] if len(lines) >= 2 else lines[:1]
            body = lines[2:] if len(lines) >= 2 else []
            buf: List[str] = list(header)
            buf_len = sum(len(linha) for linha in buf)
            for ln in body:
                if buf_len + len(ln) + 1 > ceiling and buf_len > 0:
                    chunks.append(
                        SemanticChunk(
                            index=chunk_idx,
                            content="\n".join(buf).strip(),
                            section_title=section_title,
                            page_number=page_number,
                            is_table=True,
                        )
                    )
                    chunk_idx += 1
                    buf = [*header, ln]
                    buf_len = sum(len(linha) for linha in buf)
                else:
                    buf.append(ln)
                    buf_len += len(ln) + 1
            if buf and any(b.strip() for b in buf):
                chunks.append(
                    SemanticChunk(
                        index=chunk_idx,
                        content="\n".join(buf).strip(),
                        section_title=section_title,
                        page_number=page_number,
                        is_table=True,
                    )
                )
                chunk_idx += 1
            return chunk_idx
        chunks.append(
            SemanticChunk(
                index=chunk_idx,
                content=content,
                section_title=section_title,
                page_number=page_number,
                is_table=is_table,
            )
        )
        return chunk_idx + 1

    def chunk_markdown(self, markdown_text: str) -> List[SemanticChunk]:
        """Divide o Markdown em blocos semânticos respeitando seções, títulos e tabelas."""
        if not markdown_text:
            return []

        chunks: List[SemanticChunk] = []
        lines = markdown_text.splitlines()

        current_section = "Introdução"
        current_page = 1
        current_buffer: List[str] = []
        in_table = False
        chunk_idx = 0

        def flush_buffer(is_tbl: bool = False, seed_overlap: bool = True):
            nonlocal chunk_idx, current_buffer
            if not current_buffer:
                return
            content = "\n".join(current_buffer).strip()
            if content:
                # Tabela nunca é partida aqui: _emit_chunk garante atomicidade
                # (só subdivide se > max*1.5) e marca is_table=True.
                chunk_idx = self._emit_chunk(
                    chunks, chunk_idx, content, current_section, current_page, is_tbl
                )
                # Overlap real: semeia o próximo buffer com ~150 chars finais
                # por palavra; tabelas não geram/consomem overlap (evita cortar
                # tabela e mantém o chunk de tabela puro).
                if not is_tbl and seed_overlap:
                    seed = self._overlap_seed(content)
                    current_buffer = [seed] if seed else []
                else:
                    current_buffer = []
            else:
                current_buffer = []

        for line in lines:
            page_match = re.match(r"^##\s*Página\s*(\d+)", line, re.IGNORECASE)
            if page_match:
                current_page = int(page_match.group(1))

            header_match = re.match(r"^(#{1,4})\s+(.+)$", line)
            if header_match:
                flush_buffer()
                current_section = header_match.group(2).strip()
                current_buffer.append(line)
                continue

            if line.strip().startswith("|") and line.strip().endswith("|"):
                if not in_table:
                    flush_buffer(seed_overlap=False)
                    in_table = True
                current_buffer.append(line)
                continue
            elif in_table:
                in_table = False
                flush_buffer(is_tbl=True)

            current_buffer.append(line)

            current_len = sum(len(linha) for linha in current_buffer)
            if current_len >= self.max_chunk_size and not in_table:
                flush_buffer()
            elif current_len >= self.target_chunk_size and not in_table:
                flush_buffer()

        flush_buffer(is_tbl=in_table)
        return chunks

    def rank_chunks(self, chunks: List[SemanticChunk], query_or_terms: str) -> List[SemanticChunk]:
        """Calcula relevância via BM25-lite (TF sublinear * IDF) + bônus.

        - TF sublinear: 1 + log(tf) por termo no corpo do chunk.
        - IDF suave sobre os chunks: log((1+N)/(1+df)) + 1.
        - Bônus: título peso 2.0, tabela +0.5, código BNCC/RN exato +2.0.
        - Normalização min-max para score em 0..1, ordenação desc.
        """
        import math

        if not query_or_terms or not chunks:
            return chunks

        terms = [t.lower() for t in re.findall(r"\w{3,}", query_or_terms.lower())]
        if not terms:
            return chunks

        uniq_terms = set(terms)
        n = len(chunks)
        lowered = [(c.content.lower(), c.section_title.lower()) for c in chunks]
        df: Dict[str, int] = {}
        for t in uniq_terms:
            df[t] = sum(1 for body, title in lowered if t in body or t in title)
        idf: Dict[str, float] = {
            t: math.log((1 + n) / (1 + df[t])) + 1.0 for t in uniq_terms
        }

        # Códigos BNCC/RN exatos mencionados na query (ex.: EF15CO02, EI03CO01,
        # EM13MAT101, RN-COMP-...). Cada chunk que contém o código ganha +2.0.
        code_pat = re.compile(
            r"\b(?:EI\d{2}[A-Z]{0,4}\d{2,4}|EF\d{2}[A-Z]{0,4}\d{2,4}|"
            r"EM\d{2}[A-Z]{0,4}\d{2,4}|RN-?[A-Z0-9]{2,}(?:-[A-Z0-9]+)*)\b",
            re.IGNORECASE,
        )
        query_codes = {m.group(0).lower() for m in code_pat.finditer(query_or_terms)}

        raw_scores: List[float] = []
        for chunk, (text_lower, title_lower) in zip(chunks, lowered, strict=True):
            score = 0.0
            for t in terms:
                tf = text_lower.count(t)
                if tf > 0:
                    score += (1.0 + math.log(tf)) * idf[t]
                if t in title_lower:
                    # bônus de título com peso 2.0 ponderado pelo IDF do termo
                    score += 2.0 * idf[t]
            if chunk.is_table:
                score += 0.5
            if query_codes and any(code in text_lower for code in query_codes):
                score += 2.0
            raw_scores.append(score)

        lo, hi = min(raw_scores), max(raw_scores)
        if hi > lo:
            for chunk, raw in zip(chunks, raw_scores, strict=True):
                chunk.score = (raw - lo) / (hi - lo)
        else:
            fill = 1.0 if hi > 0 else 0.0
            for chunk in chunks:
                chunk.score = fill

        return sorted(chunks, key=lambda c: (c.score, -c.index), reverse=True)


def extract_relevant_rag_context(
    markdown_text: str,
    query_or_skills: str = "",
    max_chars: int = 8000
) -> str:
    """
    Segmenta documentos extensos e seleciona os blocos mais relevantes para a janela de contexto do LLM.
    """
    # Piso de relevância do upload: pergunta sem nenhuma relação com o
    # documento não devolve texto com diretiva de usar — devolve vazio.
    if query_or_skills:
        _terms = {
            t for t in re.findall(r"\w{4,}", query_or_skills.lower())
        }
        _codes = {
            m.group(0).lower()
            for m in re.finditer(
                r"\b(?:EI|EF|EM)\d{2}[A-Z]{0,4}\d{2,4}\b",
                query_or_skills, re.IGNORECASE,
            )
        }
        _doc = markdown_text.lower()
        if _terms and not any(t in _doc for t in _terms) and not any(
            c in _doc for c in _codes
        ):
            return ""

    if len(markdown_text) <= max_chars:
        return markdown_text

    chunker = SemanticChunker(target_chunk_size=900)
    chunks = chunker.chunk_markdown(markdown_text)


    if not chunks:
        return markdown_text[:max_chars]

    # A query/habilidades alimenta o rank BM25-lite (título 2.0, tabela 0.5,
    # código BNCC exato +2.0, scores normalizados 0..1).
    ranked = chunker.rank_chunks(chunks, query_or_skills)

    selected_chunks: List[SemanticChunk] = []
    current_chars = 0

    def _header(c) -> str:
        return f"<!-- CHUNK {c.index + 1} | Seção: {c.section_title} | Pág: {c.page_number} -->\n"

    # Orçamento real inclui cabeçalhos + separadores; prioriza relevância (ranked-first)
    # para não descartar o chunk da query sob orçamento apertado; nunca excede max_chars.
    sep = "\n\n---\n\n"
    ordered = list(ranked) if ranked else list(chunks)
    for chunk in ordered:
        if chunk in selected_chunks:
            continue
        entry = _header(chunk) + chunk.content
        extra = len(entry) if not selected_chunks else len(sep) + len(entry)
        if current_chars + extra <= max_chars:
            selected_chunks.append(chunk)
            current_chars += extra
        else:
            # Tenta encaixar ao menos um prefixo do chunk mais relevante restante
            remaining = max_chars - current_chars - (len(sep) if selected_chunks else 0) - len(_header(chunk))
            if not selected_chunks and remaining > 0:
                truncated = chunk.content[:remaining]
                chunk.content = truncated
                chunk.char_count = len(truncated)
                selected_chunks.append(chunk)
                current_chars = max_chars
            continue
        if current_chars >= max_chars:
            break

    selected_chunks.sort(key=lambda c: c.index)

    parts = [_header(c) + c.content for c in selected_chunks]
    out = sep.join(parts)
    return out[:max_chars]
