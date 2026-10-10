# -*- coding: utf-8 -*-
"""
Módulo de manipulação de erros para rotas FastAPI.
Centraliza o pattern try/except usado em todas as rotas, garantindo
respostas de erro consistentes e reduzindo código duplicado.
"""
import logging
from fastapi import HTTPException, Request
from fastapi.responses import JSONResponse
from starlette.responses import Response

logger = logging.getLogger("eduplan-ai.error-handler")


def handle_route_errors(
    detail_prefix: str = "Erro interno do servidor",
    status_code: int = 500,
    log_level: str = "error",
):
    """
    Decorator que envolve uma rota FastAPI com try/except padronizado.

    Padrão aplicado:
    - Tenta executar a função da rota
    - Se HTTPException for levantada, relança normalmente
    - Se qualquer outra exceção ocorrer, lança HTTPException com status_code definido
    - Loga o erro antes de relançar

    Usage:
    @router.post("/meu-endpoint")
    @handle_route_errors(detail_prefix="Erro ao processar solicitação")
    async def meu_endpoint(req: MeuSchema):
        # lógica da rota - retorna dict que será embalado pelo wrapper
        return {"status": "success", "dados": ...}
    """

    def decorator(func):
        async def wrapper(*args, **kwargs):
            try:
                result = await func(*args, **kwargs)
                # Se a rota retornar um dict com "status" key, passa como está.
                # Caso contrário, embala em status "success".
                if isinstance(result, dict) and result.get("status") == "success":
                    return result
                # Embrulha resultado bem-sucedido padrão
                return {"status": "success", "data": result}
            except HTTPException:
                # Relança HTTPException como está (status já definido)
                raise
            except Exception as e:
                logger.log(
                    getattr(logging, log_level.upper(), logging.error),
                    f"[RouteError] {func.__name__}: {type(e).__name__}: {str(e)}",
                    exc_info=True,
                )
                raise HTTPException(
                    status_code=status_code,
                    detail={"status": "error", "message": f"{detail_prefix}: {str(e)}"},
                )
        return wrapper
    return decorator