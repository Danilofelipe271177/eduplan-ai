# -*- coding: utf-8 -*-
"""
Funções utilitárias de normalização de texto para busca e indexação.
"""
import unicodedata
import re


def normalize_text(text: str) -> str:
    """Normaliza texto para busca: remove acentos, converte para minúsculas e limpa espaços.
    
    Esta é a versão padrão de normalização para todo o projeto.
    Remove apenas acentos/diacríticos e converte para minúsculas.
    NÃO remove caracteres especiais como (), /, :, etc., pois estes
    podem conter significado em campos estruturados da BNCC.
    
    Args:
        text: Texto a ser normalizado
        
    Returns:
        Texto normalizado (minúsculo, sem acentos, espaços consolidados)
    """
    if not text:
        return ""
    text = unicodedata.normalize("NFKD", str(text))
    text = "".join(c for c in text if not unicodedata.combining(c))
    text = text.lower()
    return re.sub(r"\s+", " ", text).strip()


# Alias para compatibilidade com código existente
_norm = normalize_text
