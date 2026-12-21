# -*- coding: utf-8 -*-
"""Detecção única de ambiente de produção (fail-closed).

Fonte única da verdade: auth, validação de URL (anti-SSRF) e qualquer
outro módulo devem importar daqui. Antes cada módulo detectava produção
do seu jeito e o url_validator não reconhecia o Fly (FLY_APP_NAME),
reabrindo SSRF em produção (EDU-01).
"""
import os


def is_production() -> bool:
    """Produção = EDUPLAN_ENV=production/prod OU presença de variável de
    plataforma conhecida (Fly, Vercel, AWS Lambda)."""
    env = os.environ.get("EDUPLAN_ENV", "").strip().lower()
    if env in ("production", "prod"):
        return True
    if os.environ.get("FLY_APP_NAME"):
        return True
    if os.environ.get("VERCEL") or os.environ.get("AWS_LAMBDA_FUNCTION_NAME"):
        return True
    return False
