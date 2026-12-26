# -*- coding: utf-8 -*-
"""Quota global persistente de IA (fase 2 — custo sob controle).

Desenho (decisões de Danilo em 2026-12-26):
- teto global inicial de 100 gerações/dia (America/Fortaleza),
  sem valor em reais;
- alerta administrativo ao chegar perto (80) e ao atingir (100).
  WhatsApp direto exigiria integração nova que não existe: a ponte
  v7 envia e-mail ao administrador e o Painel do piloto mostra a
  quota do dia. Nenhum envio de WhatsApp é afirmado.

Como conta, sem cobrar contingência:
1. `reservar_quota_ia` antes da chamada paga — a ponte v7 (planilha
   privada, único lugar persistente e compartilhado entre
   instâncias) incrementa usuário + global sob trava, ou recusa
   com 429 honesto ao professor;
2. geração real com sucesso -> `confirmar()` (dispara alerta se
   cruzou 80/100);
3. contingência, recusa fora de escopo ou erro -> `liberar()`
   estorna a reserva. Fallback/recusa nunca contam como geração
   paga.

Nano local (Gemini Nano no navegador) não passa por aqui: é
gratuito e local, fora do teto pago por desenho; a medição do
piloto (registrar_uso_ia) continua contando o uso real dele no BI,
separada desta quota.

Reserva local: sessão que não é da ponte (login antigo/dev) ou
ponte ainda sem a ação (v6) ou inacessível cai no contador SQLite
local (usuário + global, dia de Fortaleza) para não derrubar o
piloto antes de Danilo publicar a v7. Declarado: esse contador é
por instância/efêmero em serverless — a persistência compartilhada
só vale com a ponte v7 no ar, e o log registra cada queda para o
caminho local.
"""
from __future__ import annotations

import json
import logging
import os
import urllib.request
from typing import Any, Optional

from fastapi import HTTPException

logger = logging.getLogger("eduplan-ai.ai-quota")

TETO_GLOBAL_PADRAO = 100
TETO_USUARIO_PADRAO = 100

ROTAS_IA = {
    "generate-objectives",
    "generate-lesson-plan",
    "refine-field",
    "generate-material",
    "generate-rubric",
    "generate-student-worksheet",
    "generate-teacher-guide",
}


def _teto(env: str, padrao: int) -> int:
    try:
        valor = int(os.environ.get(env, str(padrao)))
    except ValueError:
        return padrao
    return valor if valor > 0 else padrao


def teto_global() -> int:
    return _teto("EDUPLAN_AI_GLOBAL_DAILY_QUOTA", TETO_GLOBAL_PADRAO)


def teto_usuario() -> int:
    return _teto("EDUPLAN_AI_DAILY_QUOTA", TETO_USUARIO_PADRAO)


def _chamar_ponte(payload: dict) -> Optional[dict]:
    """POST à ponte; None se inacessível/resposta inesperada.

    Separado para teste sem rede real (monkeypatch desta função).
    """
    from app.core.auth import _ponte_url

    try:
        corpo = json.dumps(payload).encode()
        req = urllib.request.Request(  # noqa: S310 - URL validada em _ponte_url
            _ponte_url(),
            data=corpo,
            headers={"Content-Type": "text/plain;charset=utf-8"},
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=10) as resp:  # noqa: S310
            data = json.loads(resp.read().decode("utf-8", "replace"))
        return data if isinstance(data, dict) else None
    except Exception:
        return None


def eh_geracao_real(resultado: Any) -> bool:
    """True só para geração real: contingência/recusa/fallback fora."""
    if isinstance(resultado, list):
        if not resultado:
            return False
        return not any(
            isinstance(linha, str) and "conting" in linha.lower()
            for linha in resultado
        )
    if not isinstance(resultado, dict):
        return False
    if str(resultado.get("erro") or "") == "fora_de_escopo":
        return False
    if resultado.get("_contingencia") is True or resultado.get("contingencia") is True:
        return False
    engine = str(resultado.get("ai_engine") or resultado.get("_ai_engine") or "")
    if engine.startswith("fallback"):
        return False
    for chave in ("plan", "material"):
        interno = resultado.get(chave)
        if isinstance(interno, dict) and not eh_geracao_real(interno):
            return False
    return True


class ReservaQuota:
    """Reserva de 1 geração; confirmar ou liberar exatamente uma vez."""

    def __init__(self, user: str, token: Optional[str], reserva_id: Optional[str]):
        self.user = user
        self.token = token
        self.reserva_id = reserva_id  # None = caminho local
        self._fechada = False

    @property
    def via_ponte(self) -> bool:
        return self.reserva_id is not None

    def confirmar(self) -> None:
        if self._fechada:
            return
        self._fechada = True
        if self.via_ponte:
            # Alerta 80/100 dispara na ponte ao confirmar; falha aqui
            # não derruba a geração já entregue ao professor.
            _chamar_ponte(
                {
                    "acao": "confirmar_quota_ia",
                    "token": self.token,
                    "reserva_id": self.reserva_id,
                }
            )

    def liberar(self) -> None:
        if self._fechada:
            return
        self._fechada = True
        if self.via_ponte:
            _chamar_ponte(
                {
                    "acao": "liberar_quota_ia",
                    "token": self.token,
                    "reserva_id": self.reserva_id,
                }
            )
        else:
            from app.core.store import liberar_quota_local

            liberar_quota_local(self.user)


def _erro_quota(codigo: str) -> HTTPException:
    if codigo == "quota_usuario_atingida":
        detalhe = (
            f"Você atingiu o limite de {teto_usuario()} gerações de IA "
            "de hoje. Tente amanhã."
        )
    else:
        detalhe = (
            f"O limite de {teto_global()} gerações de IA de hoje da "
            "DocenteIA foi atingido. Tente amanhã."
        )
    return HTTPException(status_code=429, detail=detalhe)


def reservar_quota_ia(user: str, token: Optional[str], rota: str) -> ReservaQuota:
    """Reserva 1 geração ou levanta 429 honesto ao professor."""
    from app.core.auth import verify_docenteia_token

    if token and verify_docenteia_token(token) == user:
        resposta = _chamar_ponte(
            {"acao": "reservar_quota_ia", "token": token, "rota": rota}
        )
        if resposta is not None and resposta.get("ok") is True:
            return ReservaQuota(user, token, str(resposta.get("reserva_id") or ""))
        if resposta is not None and resposta.get("erro") in (
            "quota_global_atingida",
            "quota_usuario_atingida",
        ):
            raise _erro_quota(str(resposta["erro"]))
        # acao_desconhecida (ponte v6), sessão não reconhecida ou
        # ponte inacessível: reserva local declarada, sem derrubar
        # o piloto antes da v7 publicada.
        logger.warning(
            "[quota] ponte sem reserva persistente (%s); usando contador "
            "local por instância até a ponte v7",
            (resposta or {}).get("erro", "inacessível"),
        )
    from app.core.store import reservar_quota_local

    if not reservar_quota_local(user, teto_usuario(), teto_global()):
        raise _erro_quota("quota_global_atingida")
    return ReservaQuota(user, None, None)


def token_bearer(authorization: Optional[str]) -> Optional[str]:
    if authorization and authorization.lower().startswith("bearer "):
        return authorization[7:].strip() or None
    return None
