# -*- coding: utf-8 -*-
"""
Autenticação JWT (HMAC-SHA256, stdlib — sem dependências novas).

- Usuários via env EDUPLAN_AUTH_USERS: "alice:<salt_hex>$<pbkdf2_hex>,bob:..."
  Gere entradas com: python -m app.core.auth --create-user alice
- Segredo via env EDUPLAN_JWT_SECRET (obrigatório em produção).
- Tokens com expiração de 12h. Uso: Depends(require_auth) nas rotas de custo (IA/export).
"""
import base64
import hashlib
import hmac
import json
import logging
import os
import secrets
import sys
import time
from typing import Dict, Optional

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

logger = logging.getLogger("eduplan-ai.auth")

TOKEN_TTL_SECONDS = 12 * 3600
AUTH_SCHEME = HTTPBearer(auto_error=False)

DEV_DEFAULT_SECRET = "dev-only-insecure-secret-change-me"

_dev_secret_warned = False


def _is_production() -> bool:
    """Detecta ambiente de produção (fail-closed).

    Produção = EDUPLAN_ENV=production/prod OU presença de FLY_APP_NAME
    (mantém compat: VERCEL / AWS_LAMBDA_FUNCTION_NAME também contam).
    """
    env = os.environ.get("EDUPLAN_ENV", "").strip().lower()
    if env in ("production", "prod"):
        return True
    if os.environ.get("FLY_APP_NAME"):
        return True
    if os.environ.get("VERCEL") or os.environ.get("AWS_LAMBDA_FUNCTION_NAME"):
        return True
    return False


def _jwt_secret() -> str:
    global _dev_secret_warned
    secret = os.environ.get("EDUPLAN_JWT_SECRET", "")
    if _is_production():
        # Fail-closed: segredo ausente ou igual ao default de dev = boot proibido
        if not secret or secret == DEV_DEFAULT_SECRET:
            raise RuntimeError(
                "EDUPLAN_JWT_SECRET ausente ou inseguro (default dev) em produção. "
                "Configure um segredo forte via env EDUPLAN_JWT_SECRET "
                "(Vercel: Project Settings > Environment Variables). "
                "Gere um com: python -c \"import secrets; print(secrets.token_hex(32))\". "
                "Boot abortado (fail-closed) para não servir auth insegura."
            )
        return secret
    if not secret:
        if not _dev_secret_warned:
            logger.warning("[Auth] EDUPLAN_JWT_SECRET ausente — usando segredo de desenvolvimento (NÃO usar em produção)")
            _dev_secret_warned = True
        secret = DEV_DEFAULT_SECRET
    return secret


# Fail-closed no boot: se o processo sobe já em produção com segredo
# ausente/default, falha no import em vez de servir inseguro.
if _is_production():
    _jwt_secret()


def _b64url(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode()


def _b64url_decode(data: str) -> bytes:
    return base64.urlsafe_b64decode(data + "=" * (-len(data) % 4))


def create_token(username: str, ttl: int = TOKEN_TTL_SECONDS) -> str:
    header = _b64url(json.dumps({"alg": "HS256", "typ": "JWT"}).encode())
    now = int(time.time())
    payload = _b64url(json.dumps({"sub": username, "iat": now, "exp": now + ttl}).encode())
    sig = _b64url(hmac.new(_jwt_secret().encode(), f"{header}.{payload}".encode(), hashlib.sha256).digest())
    return f"{header}.{payload}.{sig}"


def verify_token(token: str) -> Optional[str]:
    """Retorna o username se o token for válido, senão None."""
    try:
        header, payload, sig = token.split(".")
        expected = _b64url(hmac.new(_jwt_secret().encode(), f"{header}.{payload}".encode(), hashlib.sha256).digest())
        if not hmac.compare_digest(expected, sig):
            return None
        data = json.loads(_b64url_decode(payload))
        if int(data.get("exp", 0)) <= int(time.time()):
            return None
        return str(data.get("sub") or "") or None
    except Exception:
        return None


def hash_password(password: str, salt_hex: Optional[str] = None) -> str:
    salt = bytes.fromhex(salt_hex) if salt_hex else secrets.token_bytes(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode(), salt, 210_000)
    return f"{salt.hex()}${dk.hex()}"


def _load_users() -> Dict[str, str]:
    """Mapa username -> 'salt$hash' a partir de EDUPLAN_AUTH_USERS."""
    raw = os.environ.get("EDUPLAN_AUTH_USERS", "")
    users: Dict[str, str] = {}
    for entry in raw.split(","):
        entry = entry.strip()
        if not entry or ":" not in entry:
            continue
        name, cred = entry.split(":", 1)
        name = name.strip()
        if name and "$" in cred:
            users[name] = cred.strip()
    return users


def authenticate(username: str, password: str) -> bool:
    users = _load_users()
    cred = users.get(username)
    if not cred:
        # Tempo constante aproximado p/ não vazar existência do usuário
        hash_password(password)
        return False
    try:
        salt_hex, expected = cred.split("$", 1)
        return hmac.compare_digest(hash_password(password, salt_hex).split("$", 1)[1], expected)
    except Exception:
        return False


def auth_configured() -> bool:
    return bool(os.environ.get("EDUPLAN_AUTH_USERS", "").strip())


async def require_auth(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(AUTH_SCHEME),
) -> str:
    """Dependência FastAPI: exige Bearer JWT válido quando há usuários
    configurados. Sem EDUPLAN_AUTH_USERS, nega com 403 em produção
    (fail-closed); em dev/local retorna 'anonymous' para compatibilidade."""
    if not auth_configured():
        if _is_production():
            logger.error("[Auth] EDUPLAN_AUTH_USERS vazio em produção — negando acesso (fail-closed)")
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Autenticação exigida em produção")
        return "anonymous"
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Autenticação necessária")
    username = verify_token(credentials.credentials)
    if not username:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Token inválido ou expirado")
    return username
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Autenticação necessária")
    username = verify_token(credentials.credentials)
    if not username:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Token inválido ou expirado")
    return username


if __name__ == "__main__":
    if len(sys.argv) == 3 and sys.argv[1] == "--create-user":
        import getpass
        user = sys.argv[2]
        pwd = getpass.getpass(f"Senha para '{user}': ")
        print(f"\nAdicione ao .env / variáveis da Vercel:\nEDUPLAN_AUTH_USERS={user}:{hash_password(pwd)}")
    else:
        print("Uso: python -m app.core.auth --create-user <username>")
