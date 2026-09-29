# -*- coding: utf-8 -*-
"""
Módulo de Rate Limiting (Controle de Taxa de Requisições)
Implementa algoritmo Sliding Window em memória com suporte a proxies e headers RFC.
"""
import os
import time
import logging
from collections import defaultdict
from typing import Callable, Optional
from fastapi import Request, HTTPException, status
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.responses import JSONResponse, Response

logger = logging.getLogger("eduplan-ai.rate-limiter")

# Trusted proxy IPs — only trust X-Forwarded-For when request comes from these
TRUSTED_PROXIES = set(filter(None, os.getenv("TRUSTED_PROXIES", "127.0.0.1,::1").split(",")))

class SlidingWindowRateLimiter:
    def __init__(self, default_limit: int = 120, default_window: int = 60):
        self.default_limit = default_limit
        self.default_window = default_window
        self._records = defaultdict(list)

    def _get_client_ip(self, request: Request) -> str:
        # If behind a trusted proxy, use X-Forwarded-For / CF-Connecting-IP
        client_host = request.client.host if request.client else "127.0.0.1"
        if client_host in TRUSTED_PROXIES:
            forwarded = request.headers.get("x-forwarded-for")
            if forwarded:
                return forwarded.split(",")[0].strip()
            cf_ip = request.headers.get("cf-connecting-ip")
            if cf_ip:
                return cf_ip.strip()
            real_ip = request.headers.get("x-real-ip")
            if real_ip:
                return real_ip.strip()
        # Untrusted source — ignore spoofable headers
        return client_host

    def is_allowed(self, key: str, limit: int, window: int) -> tuple[bool, int, int, int]:
        now = time.time()
        
        # Prevenção de memory leak: limpa chaves antigas se o dicionário crescer muito
        if len(self._records) > 5000:
            cutoff_global = now - window
            keys_to_delete = [k for k, v in self._records.items() if not v or v[-1] <= cutoff_global]
            for k in keys_to_delete:
                del self._records[k]
                
        cutoff = now - window
        timestamps = [t for t in self._records[key] if t > cutoff]
        self._records[key] = timestamps
        count = len(timestamps)
        remaining = max(0, limit - count)
        reset_seconds = int(window - (now - timestamps[0])) if timestamps else window
        
        if count == 0:
            if key in self._records:
                del self._records[key]
                
        if count >= limit:
            return False, 0, limit, max(1, reset_seconds)
            
        self._records[key].append(now)
        return True, max(0, limit - (count + 1)), limit, max(1, reset_seconds)

limiter = SlidingWindowRateLimiter()

def rate_limit(max_requests: int = 60, window_seconds: int = 60):
    async def dependency(request: Request):
        client_ip = limiter._get_client_ip(request)
        route_key = f"{client_ip}:{request.url.path}"
        allowed, remaining, limit_val, reset_sec = limiter.is_allowed(route_key, max_requests, window_seconds)
        request.state.rate_limit_limit = limit_val
        request.state.rate_limit_remaining = remaining
        request.state.rate_limit_reset = reset_sec
        if not allowed:
            logger.warning(f"[RateLimit Excedido] IP={client_ip} Rota={request.url.path}")
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail={
                    "status": "error",
                    "message": "Limite de requisições excedido. Por favor, aguarde antes de tentar novamente.",
                    "retry_after_seconds": reset_sec,
                    "limit": limit_val
                },
                headers={
                    "Retry-After": str(reset_sec),
                    "X-RateLimit-Limit": str(limit_val),
                    "X-RateLimit-Remaining": "0",
                    "X-RateLimit-Reset": str(reset_sec)
                }
            )
        return True
    return dependency

class RateLimitMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next: Callable) -> Response:
        path = request.url.path
        if path.startswith("/static") or path in ["/api/health", "/docs", "/openapi.json", "/favicon.ico"]:
            return await call_next(request)
        client_ip = limiter._get_client_ip(request)
        global_key = f"global:{client_ip}"
        allowed, remaining, limit_val, reset_sec = limiter.is_allowed(global_key, limit=limiter.default_limit, window=limiter.default_window)
        if not allowed:
            return JSONResponse(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                content={
                    "status": "error",
                    "message": "Muitas requisições enviadas. Aguarde alguns instantes.",
                    "retry_after": reset_sec
                },
                headers={
                    "Retry-After": str(reset_sec),
                    "X-RateLimit-Limit": str(limit_val),
                    "X-RateLimit-Remaining": "0",
                    "X-RateLimit-Reset": str(reset_sec)
                }
            )
        response = await call_next(request)
        limit_h = getattr(request.state, "rate_limit_limit", limit_val)
        rem_h = getattr(request.state, "rate_limit_remaining", remaining)
        res_h = getattr(request.state, "rate_limit_reset", reset_sec)
        response.headers["X-RateLimit-Limit"] = str(limit_h)
        response.headers["X-RateLimit-Remaining"] = str(rem_h)
        response.headers["X-RateLimit-Reset"] = str(res_h)
        return response
