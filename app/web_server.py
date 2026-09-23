# -*- coding: utf-8 -*-
"""
EduPlan AI & BNCC Explorer — Entrypoint Principal do Backend FastAPI Modularizado.
"""
import os
import logging
from fastapi import FastAPI, Request
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from starlette.responses import FileResponse

from app.core.rate_limiter import RateLimitMiddleware
from app.routes.curriculum import router as curriculum_router
from app.routes.ai import router as ai_router
from app.routes.documents import router as documents_router
from app.routes.export import router as export_router
from app.routes.pedagogical import router as pedagogical_router

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(name)s: %(message)s")
logger = logging.getLogger("eduplan-ai")

app = FastAPI(
    title="BNCC Explorer & AI Lesson Planner API",
    version="2.0.0",
    description="API Modularizada de Planejamento Curricular e Inteligência Artificial Pedagógica"
)

# 1. Middlewares
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://localhost:8000", "https://bncc-mcp.vercel.app"],
    allow_credentials=True,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization"],
)
app.add_middleware(RateLimitMiddleware)

# 2. Inclusão dos Routers Modulares
app.include_router(curriculum_router)
app.include_router(ai_router)
app.include_router(documents_router)
app.include_router(export_router)
app.include_router(pedagogical_router)

# 3. Health Check
@app.get("/api/health")
def health_check():
    return {
        "status": "healthy",
        "version": "2.0.0-modular",
        "architecture": "FastAPI APIRouter + Sliding Window Rate Limiting"
    }

# 4. Arquivos Estáticos & SPA Fallback
static_dir = os.path.join(os.path.dirname(__file__), "static")
if os.path.exists(static_dir):
    app.mount("/static", StaticFiles(directory=static_dir), name="static")

@app.get("/")
def serve_index():
    index_path = os.path.join(os.path.dirname(__file__), "static", "index.html")
    if os.path.exists(index_path):
        return FileResponse(index_path)
    root_index = os.path.join(os.path.dirname(__file__), "..", "index.html")
    if os.path.exists(root_index):
        return FileResponse(root_index)
    return {"message": "EduPlan AI Backend Modularizado"}
