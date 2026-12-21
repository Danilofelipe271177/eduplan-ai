# -*- coding: utf-8 -*-
"""Minimização LGPD de texto livre antes de ir a provedor de IA (EDU-09).

Remove identificadores diretos óbvios (CPF, e-mail, telefone, sequências
longas de dígitos) da descrição da turma. Não é anonimização completa —
nomes próprios em texto livre não são detectáveis com segurança por regex;
por isso a UI orienta descrever necessidades de forma agregada, sem nomes
nem diagnósticos identificados. Ver docs/PRIVACIDADE-LGPD.md.
"""
import re

_PATTERNS = [
    (re.compile(r"\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b"), "[CPF REMOVIDO]"),
    (re.compile(r"\b[\w.+-]+@[\w-]+\.[\w.]+\b"), "[E-MAIL REMOVIDO]"),
    (re.compile(r"\(?\d{2}\)?\s?9?\d{4}[- ]?\d{4}\b"), "[TELEFONE REMOVIDO]"),
    (re.compile(r"\b\d{8,}\b"), "[NÚMERO REMOVIDO]"),
]


def minimize_personal_data(text: str) -> str:
    if not text:
        return ""
    out = text
    for pattern, replacement in _PATTERNS:
        out = pattern.sub(replacement, out)
    return out
