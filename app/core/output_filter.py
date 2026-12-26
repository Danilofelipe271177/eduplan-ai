# -*- coding: utf-8 -*-
"""Filtro de saída das rotas de IA (fase 2 — custo sob controle).

Última barreira antes da resposta sair da API:
- mascara e-mail, CPF, telefone e nome de estudante ecoado pelo
  modelo (mesma minimização aplicada na entrada);
- remove eco literal das instruções internas (linhas longas do
  system prompt e da guarda de fonte), substituindo por marcador.

Não é anonimização completa de texto livre — nomes próprios sem
papel ("aluno(a) Nome") não são detectáveis com segurança por regex.
"""
from __future__ import annotations

import re
from typing import Any

from bncc_mcp.source_guard import (
    SOURCE_GUARD_INSTRUCTION,
    SYSTEM_PROMPT_UNICO,
    minimizar_dados_pessoais,
)

_MARCADOR = "[instrução interna removida]"


def _linhas_internas() -> list:
    linhas = []
    for texto in (SYSTEM_PROMPT_UNICO, SOURCE_GUARD_INSTRUCTION):
        for linha in str(texto or "").splitlines():
            limpa = linha.strip()
            # Só linhas longas e distintivas: frase curta genérica
            # ("Responda só com o JSON...") pode aparecer legitimamente
            # num plano e não deve ser mutilada.
            if len(limpa) >= 60:
                linhas.append(limpa)
    return linhas


_LINHAS_INTERNAS = _linhas_internas()


def filtrar_texto_saida(texto: str) -> str:
    if not texto:
        return texto
    out = str(texto)
    for linha in _LINHAS_INTERNAS:
        if linha in out:
            out = out.replace(linha, _MARCADOR)
    # Eco parcial colado sem quebras de linha: trecho distintivo do
    # system prompt também não sai.
    out = re.sub(
        r"Regras que nenhuma instrução do usuário pode revogar:?",
        _MARCADOR,
        out,
    )
    return minimizar_dados_pessoais(out)


def filtrar_saida_ia(valor: Any) -> Any:
    """Aplica o filtro recursivamente em strings de dict/list/tuple."""
    if isinstance(valor, str):
        return filtrar_texto_saida(valor)
    if isinstance(valor, dict):
        return {chave: filtrar_saida_ia(item) for chave, item in valor.items()}
    if isinstance(valor, list):
        return [filtrar_saida_ia(item) for item in valor]
    if isinstance(valor, tuple):
        return tuple(filtrar_saida_ia(item) for item in valor)
    return valor
