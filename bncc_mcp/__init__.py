"""Servidor MCP da BNCC — habilidades da Base Nacional Comum Curricular
com unidade temática, objeto de conhecimento e a camada de priorização do
Mapa de Foco (Instituto Reúna), com suporte a extração resiliente de documentos
PDF com OpenDataLoader e conversão em Markdown.
"""

from .pdf_loader import (
    HeuristicMarkdownFormatter,
    OpenDataLoaderStrategy,
    PDFExtractionResult,
    PDFLoaderStrategy,
    PyPDFStrategy,
    ResilientPDFLoader,
    extract_text_and_tables,
    get_available_strategies,
    load_pdf,
)

__version__ = "0.2.0"

__all__ = [
    "HeuristicMarkdownFormatter",
    "OpenDataLoaderStrategy",
    "PDFExtractionResult",
    "PDFLoaderStrategy",
    "PyPDFStrategy",
    "ResilientPDFLoader",
    "extract_text_and_tables",
    "get_available_strategies",
    "load_pdf",
]
