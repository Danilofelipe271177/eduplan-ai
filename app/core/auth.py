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
import urllib.request
from typing import Dict, Optional

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.core.environment import is_production as _is_production

logger = logging.getLogger("eduplan-ai.auth")

TOKEN_TTL_SECONDS = 12 * 3600
AUTH_SCHEME = HTTPBearer(auto_error=False)

DEV_DEFAULT_SECRET = "dev-only-insecure-secret-change-me"  # noqa: S105 -- default de dev; produção recusa boot com ele (fail-closed)

_dev_secret_warned = False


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


def _segredo_sessao_docenteia() -> str:
    """Segredo HMAC compartilhado com o script-ponte (Fase 2).

    O mesmo valor precisa estar nas Script Properties do Apps Script
    (SEGREDO_SESSAO) e na env DOCENTEIA_SESSAO_SECRET da API. Sem ele,
    o token da conta Sheets não é aceito aqui (só o login antigo).
    """
    return os.environ.get("DOCENTEIA_SESSAO_SECRET", "").strip()


def _payload_docenteia(token: str) -> Optional[Dict[str, object]]:
    segredo = _segredo_sessao_docenteia()
    if not segredo:
        return None
    try:
        corpo, sig = token.split(".")
        esperado = _b64url(
            hmac.new(segredo.encode(), corpo.encode(), hashlib.sha256).digest()
        )
        if not hmac.compare_digest(esperado, sig):
            return None
        data = json.loads(_b64url_decode(corpo))
        if int(data.get("exp", 0)) <= int(time.time() * 1000):
            return None
        if not str(data.get("uid") or ""):
            return None
        return data
    except Exception:
        return None


def verify_docenteia_token(token: str) -> Optional[str]:
    """Valida assinatura e expiração do token da ponte (sem revogação).

    A revogação (token_version atual) é conferida em require_auth via
    ponte v6, com cache curto — ver _sessao_revogada_na_ponte.
    """
    data = _payload_docenteia(token)
    return str(data.get("uid")) if data else None


# URL pública da ponte (a mesma do frontend; não é segredo).
_PONTE_URL_PADRAO = (
    "https://script.google.com/macros/s/"
    "AKfycbzM2x6pxSN39ZFBiMHCFEEDqVHU98n04ejCN1ow6kSsoMpfUBCIpjbfyicw2ClYgUaVgA/exec"
)
_cache_revogacao: Dict[str, tuple] = {}
_CACHE_REVOGACAO_TTL = 60  # segundos: janela máxima após sair/trocar senha


def _ponte_url() -> str:
    url = os.environ.get("DOCENTEIA_PONTE_URL", "").strip() or _PONTE_URL_PADRAO
    # Override só para o domínio oficial do Apps Script.
    if not url.startswith("https://script.google.com/macros/s/"):
        return _PONTE_URL_PADRAO
    return url


def _sessao_valida_na_ponte(token: str, uid: str) -> bool:
    """Confere token_version atual na ponte v6 (ação validar_sessao).

    Fail-closed quando a ponte responde sessão inválida. Se a ponte
    ainda não tem a ação (v5) ou está inacessível, mantém o
    comportamento anterior (assinatura+expiração) para não derrubar
    o piloto antes de Danilo publicar a v6 — a ordem do roteiro é
    publicar a ponte v6 antes de mergear esta PR, e aí a revogação
    passa a valer de verdade. Cache de 60s por hash do token.
    """
    chave = hashlib.sha256(token.encode()).hexdigest()
    agora = time.time()
    cached = _cache_revogacao.get(chave)
    if cached and cached[1] > agora:
        return bool(cached[0])
    resultado = True
    try:
        corpo = json.dumps({"acao": "validar_sessao", "token": token}).encode()
        req = urllib.request.Request(  # noqa: S310 - URL validada em _ponte_url
            _ponte_url(), data=corpo,
            headers={"Content-Type": "text/plain;charset=utf-8"}, method="POST",
        )
        with urllib.request.urlopen(req, timeout=10) as resp:  # noqa: S310
            data = json.loads(resp.read().decode("utf-8", "replace"))
        if isinstance(data, dict) and data.get("ok") is True:
            resultado = str(data.get("usuario_id") or "") == uid
        elif isinstance(data, dict) and data.get("erro") == "sessao_invalida":
            resultado = False
        # acao_desconhecida (ponte v5) ou resposta inesperada: não
        # derruba o piloto; revogação entra com a v6 publicada.
    except Exception:
        resultado = True  # ponte inacessível não derruba geração logada
    _cache_revogacao[chave] = (resultado, agora + _CACHE_REVOGACAO_TTL)
    if len(_cache_revogacao) > 2000:
        _cache_revogacao.clear()
    return resultado


async def require_auth(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(AUTH_SCHEME),
) -> str:
    """Dependência FastAPI: exige Bearer JWT válido quando há usuários
    configurados. Sem EDUPLAN_AUTH_USERS, nega com 403 em produção
    (fail-closed); em dev/local retorna 'anonymous' para compatibilidade."""
    if credentials is not None and credentials.scheme.lower() == "bearer":
        # Conta DocenteIA (ponte Sheets) tem preferência: é a
        # identidade real do professor.
        usuario_id = verify_docenteia_token(credentials.credentials)
        if usuario_id and _sessao_valida_na_ponte(
            credentials.credentials, usuario_id
        ):
            return usuario_id
        username = verify_token(credentials.credentials)
        if username:
            return username
    if not auth_configured() and not _segredo_sessao_docenteia():
        if _is_production():
            logger.error("[Auth] Nenhuma autenticação configurada em produção — negando acesso (fail-closed)")
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Autenticação exigida em produção")
        return "anonymous"
    raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Autenticação necessária")


if __name__ == "__main__":
    if len(sys.argv) == 3 and sys.argv[1] == "--create-user":
        import getpass
        user = sys.argv[2]
        pwd = getpass.getpass(f"Senha para '{user}': ")
        print(f"\nAdicione ao .env / variáveis da Vercel:\nEDUPLAN_AUTH_USERS={user}:{hash_password(pwd)}")
    else:
        print("Uso: python -m app.core.auth --create-user <username>")
