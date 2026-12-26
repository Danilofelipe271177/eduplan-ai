# -*- coding: utf-8 -*-
"""Rotas de autenticação (login JWT)."""
import logging
from typing import Any, Dict

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from app.core.auth import auth_configured, authenticate, create_token, require_auth
from app.core.rate_limiter import rate_limit

logger = logging.getLogger("eduplan-ai.routes")
router = APIRouter(prefix="/api/auth", tags=["Autenticação"])


class LoginRequest(BaseModel):
    username: str = Field(max_length=100)
    password: str = Field(max_length=256)


@router.post("/login", dependencies=[Depends(rate_limit(10, 60))])
def login(req: LoginRequest):
    if not auth_configured():
        raise HTTPException(status_code=503, detail="Login indisponível no momento.")
    if not authenticate(req.username.strip(), req.password):
        logger.warning(f"[Auth] Login falhou para usuário: {req.username.strip()[:40]}")
        raise HTTPException(status_code=401, detail="Usuário ou senha inválidos")
    return {"status": "success", "token": create_token(req.username.strip()), "username": req.username.strip()}


@router.post("/logout")
def logout(username: str = Depends(require_auth)):
    """Logout: conta DocenteIA revoga na ponte (ação sair, v6);
    token legado é stateless e expira em 12h — cliente descarta."""
    return {"status": "success", "username": username}


@router.get("/me")
def me(username: str = Depends(require_auth)) -> Dict[str, Any]:
    return {"status": "success", "username": username}


@router.get("/config")
def config() -> Dict[str, Any]:
    """Indica ao frontend se o login está exigido (sem vazar usuários)."""
    return {"status": "success", "login_required": auth_configured()}
