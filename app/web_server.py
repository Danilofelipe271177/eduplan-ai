# -*- coding: utf-8 -*-
"""
DocenteIA & BNCC Explorer — Entrypoint Principal do Backend FastAPI Modularizado.
"""
import logging
import os
import time
import uuid

from fastapi import Depends, FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.responses import FileResponse

from app.core.auth import require_auth
from app.core.rate_limiter import RateLimitMiddleware
from app.routes.ai import router as ai_router
from app.routes.auth import router as auth_router
from app.routes.contact import router as contact_router
from app.routes.curriculum import router as curriculum_router
from app.routes.documents import router as documents_router
from app.routes.export import router as export_router
from app.routes.pedagogical import router as pedagogical_router
from app.routes.rag import router as rag_router

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(name)s: %(message)s")
logger = logging.getLogger("eduplan-ai")

START_TIME = time.monotonic()

from app.core.environment import is_production as _is_production_env  # noqa: E402 -- após logging/START_TIME

# EDU-19: documentacao interativa fechada em producao.
app = FastAPI(
    title="DocenteIA — BNCC Explorer & AI Lesson Planner API",
    version="2.0.0",
    description="API Modularizada de Planejamento Curricular e Inteligência Artificial Pedagógica",
    docs_url=None if _is_production_env() else "/docs",
    redoc_url=None if _is_production_env() else "/redoc",
    openapi_url=None if _is_production_env() else "/openapi.json",
)

# 0. Global Error Handler — previne exception leakage
@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    logger.error(f"Unhandled exception: {exc}", exc_info=True)
    return JSONResponse(
        status_code=500,
        content={"error": "Erro interno do servidor", "detail": "Tente novamente mais tarde"}
    )

# 1. Middlewares
cors_origins = [o.strip() for o in os.getenv("CORS_ORIGINS", "http://localhost:3000,http://localhost:8000,https://bncccomputacao.vercel.app,https://bncc-computacao-mu.vercel.app,https://danilofelipe271177.github.io").split(",") if o.strip()]
# H4: nunca permitir '*' com credentials — falha fechada
if "*" in cors_origins:
    raise RuntimeError("CORS_ORIGINS não pode conter '*' com allow_credentials=True")
app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization", "X-Request-ID", "Idempotency-Key"],
)
app.add_middleware(RateLimitMiddleware)


class MaxBodyMiddleware(BaseHTTPMiddleware):
    """EDU-11: teto de corpo JSON nas rotas /api (upload multipart isento,
    tem limite próprio). Content-Length ausente/ilegível passa; o teto por
    campo dos modelos continua valendo."""

    async def dispatch(self, request: Request, call_next):
        if request.url.path.startswith("/api/") and request.method in ("POST", "PUT", "PATCH"):
            ctype = request.headers.get("content-type", "")
            if "multipart/form-data" not in ctype:
                try:
                    limit = int(os.environ.get("EDUPLAN_MAX_BODY_BYTES", "524288"))
                except ValueError:
                    limit = 524288
                length = request.headers.get("content-length")
                if length and length.isdigit() and int(length) > limit:
                    return JSONResponse(
                        status_code=413,
                        content={"detail": "Corpo da requisição acima do limite permitido"},
                    )
        return await call_next(request)


app.add_middleware(MaxBodyMiddleware)


class RequestIdMiddleware(BaseHTTPMiddleware):
    """Propaga/gera X-Request-ID via stdlib uuid (sem dependências novas)."""

    async def dispatch(self, request: Request, call_next):
        request_id = request.headers.get("x-request-id") or uuid.uuid4().hex
        response = await call_next(request)
        response.headers["X-Request-ID"] = request_id
        return response


app.add_middleware(RequestIdMiddleware)


class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    """M3: CSP + HSTS + anti-clickjacking + MIME-sniffing em todas as respostas."""

    async def dispatch(self, request: Request, call_next):
        response = await call_next(request)
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
        if request.url.scheme == "https":
            response.headers["Strict-Transport-Security"] = "max-age=63072000; includeSubDomains"
        # CSP (EDU-13): JSX pre-compilado e React local — sem unsafe-eval,
        # sem CDN de script alem do html2pdf pinado. unsafe-inline resta
        # para o registro do SW e estilos inline do tema.
        response.headers["Content-Security-Policy"] = (
            "default-src 'self'; "
            "script-src 'self' 'unsafe-inline' https://cdnjs.cloudflare.com; "
            "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://unpkg.com; "
            "font-src 'self' https://fonts.gstatic.com https://unpkg.com; "
            "img-src 'self' data: blob: https:; "
            "connect-src 'self'; "
            "worker-src 'self' blob:; "
            "frame-ancestors 'none'; "
            "base-uri 'self'; form-action 'self'"
        )
        return response


app.add_middleware(SecurityHeadersMiddleware)

# 2. Inclusão dos Routers Modulares
app.include_router(curriculum_router)
app.include_router(ai_router)
app.include_router(auth_router)
app.include_router(documents_router)
app.include_router(export_router)
app.include_router(pedagogical_router)
app.include_router(contact_router)
app.include_router(rag_router)

# 3. Health Check
@app.get("/api/health")
def health_check():
    """Saúde real (EDU-05): acervo, banco e corpus — não só "processo vivo".

    - acervo < 1700 habilidades = carga parcial/fallback => 503
    - banco inacessível => 503
    - corpus RAG/rubrica ausentes fora da Vercel (ex.: Fly) => 503
    """
    from bncc_mcp.server import REGISTROS
    checks = {"skills": len(REGISTROS)}
    ok = len(REGISTROS) >= 1700
    try:
        from app.core.store import init_db
        init_db()
        checks["database"] = "ok"
    except Exception as e:
        checks["database"] = f"error: {type(e).__name__}"
        ok = False
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    corpus = os.path.join(root, "data", "rag_corpus", "corpus_chunks.jsonl")
    rubric = os.path.join(root, "data", "instructional_design_rubrica.json")
    checks["rag_corpus"] = "ok" if os.path.exists(corpus) else "missing"
    checks["rubric"] = "ok" if os.path.exists(rubric) else "missing"
    # Na Vercel os dados de RAG podem não ir no bundle serverless; no Fly
    # (imagem Docker) a ausência é defeito de deploy e deve reprovar.
    if os.environ.get("FLY_APP_NAME") and "missing" in (checks["rag_corpus"], checks["rubric"]):
        ok = False
    body = {
        "status": "healthy" if ok else "unhealthy",
        "app": "DocenteIA",
        "version": "2.0.0-modular",
        "total_skills": len(REGISTROS),
        "checks": checks,
    }
    return body if ok else JSONResponse(status_code=503, content=body)


@app.get("/api/metrics")
def api_metrics(_user: str = Depends(require_auth)):
    """Métricas mínimas sem dependências novas: uptime + total de skills."""
    from bncc_mcp.server import REGISTROS
    return {
        "uptime_s": round(time.monotonic() - START_TIME, 2),
        "total_skills": len(REGISTROS),
    }

# 4. Arquivos Estáticos & SPA Fallback
# EDU-12/13: serve o build gerado (public/) quando presente; a fonte
# app/static so e fallback de desenvolvimento sem build.
_built_static = os.path.join(os.path.dirname(__file__), "..", "public", "static")
static_dir = (_built_static if os.path.isdir(_built_static)
              else os.path.join(os.path.dirname(__file__), "static"))
_built_index = os.path.join(os.path.dirname(__file__), "..", "public", "index.html")
if os.path.exists(static_dir):
    app.mount("/static", StaticFiles(directory=static_dir), name="static")

@app.get("/")
def serve_index():
    if os.path.exists(_built_index):
        return FileResponse(_built_index)
    index_path = os.path.join(os.path.dirname(__file__), "static", "index.html")
    if os.path.exists(index_path):
        return FileResponse(index_path)
    root_index = os.path.join(os.path.dirname(__file__), "..", "index.html")
    if os.path.exists(root_index):
        return FileResponse(root_index)
    return {"message": "DocenteIA Backend Modularizado"}


@app.get("/{full_path:path}")
def spa_fallback(full_path: str):
    """SPA fallback: deep-links (/explorer, /dashboard) servem index.html; /api passa."""
    if full_path.startswith("api/"):
        return JSONResponse(status_code=404, content={"detail": "Not Found"})
    # Arquivos servidos na raiz (PWA/manifest/ícones): /sw.js, /manifest.json, /icon-192.png, /icons/*
    if full_path:
        root_dir = os.path.realpath(static_dir)
        candidate = os.path.realpath(os.path.join(root_dir, full_path))
        if candidate.startswith(root_dir + os.sep) and os.path.isfile(candidate):
            return FileResponse(candidate)
    if os.path.exists(_built_index):
        return FileResponse(_built_index)
    index_path = os.path.join(os.path.dirname(__file__), "static", "index.html")
    if os.path.exists(index_path):
        return FileResponse(index_path)
    return {"message": "DocenteIA Backend Modularizado"}
