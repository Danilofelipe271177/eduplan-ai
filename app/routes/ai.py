# -*- coding: utf-8 -*-
"""
Rotas de Inteligencia Artificial e Planejamento Pedagogico.
"""
import uuid
from typing import Optional, List, Dict, Any
from pydantic import BaseModel, Field
from fastapi import APIRouter, HTTPException, Depends
from bncc_mcp.server import REGISTROS
from app.core.rate_limiter import rate_limit
from app.core.circuit_breaker import circuit_registry
from app.services.ai_engine import (
    _aexecute_universal_ai,
    _generate_pedagogical_lesson_plan_async,
    _generate_learning_objectives_async,
    _refine_single_field_async,
    DEFAULT_OLLAMA_URL,
    DEFAULT_OLLAMA_MODEL,
    DEFAULT_GEMINI_MODEL,
    DEFAULT_GROQ_MODEL
)

router = APIRouter(prefix="/api/ai", tags=["Inteligência Artificial"])


class GeneratePlanRequest(BaseModel):
    skill_codes: List[str] = Field(default_factory=list)
    skills: List[Dict[str, Any]] = Field(default_factory=list)
    target_grade: str = "Ensino Fundamental"
    duration: str = "2 Aulas (100 min)"
    methodology: str = "Investigativa"
    theme: Optional[str] = ""
    custom_instructions: Optional[str] = ""
    classroom_description: Optional[str] = ""
    curated_objectives: Optional[str] = ""
    rag_context: Optional[str] = ""
    provider: Optional[str] = "auto"
    ai_provider: Optional[str] = "auto"


class RefinePlanRequest(BaseModel):
    current_plan: Dict[str, Any]
    refinement_type: str = "pratico"
    custom_instruction: Optional[str] = ""
    provider: Optional[str] = "auto"


@router.get("/status", dependencies=[Depends(rate_limit(60, 60))])
def get_ai_status():
    return {
        "status": "online",
        "providers": {
            "gemini": {"default_model": DEFAULT_GEMINI_MODEL, "available": True},
            "groq": {"default_model": DEFAULT_GROQ_MODEL, "available": True},
            "ollama": {"url": DEFAULT_OLLAMA_URL, "default_model": DEFAULT_OLLAMA_MODEL},
            "fallback": {"name": "deterministic_bncc", "available": True}
        }
    }


@router.get("/circuit-breakers", dependencies=[Depends(rate_limit(60, 60))])
def get_circuit_breaker_status():
    return {
        "status": "success",
        "breakers": circuit_registry.get_all_status()
    }


@router.post("/generate-objectives", dependencies=[Depends(rate_limit(30, 60))])
async def generate_objectives(req: Dict[str, Any]):
    skill_codes = req.get("skill_codes", [])
    skills_data = [REGISTROS[c] for c in skill_codes if c in REGISTROS]
    if not skills_data:
        skills_data = list(REGISTROS.values())[:1]
    theme = req.get("theme", "")
    target_grade = req.get("target_grade", "Ensino Fundamental")
    subject = req.get("subject", "")
    provider = req.get("provider") or req.get("ai_provider") or "auto"
    objs = await _generate_learning_objectives_async(
        skills_data=skills_data,
        theme=theme,
        target_grade=target_grade,
        subject=subject,
        provider=provider
    )
    return {"status": "success", "objectives": objs}


@router.post("/generate-lesson-plan", dependencies=[Depends(rate_limit(20, 60))])
async def generate_lesson_plan(req: GeneratePlanRequest):
    skills_data = req.skills
    if not skills_data and req.skill_codes:
        skills_data = [REGISTROS[c] for c in req.skill_codes if c in REGISTROS]
    if not skills_data:
        skills_data = list(REGISTROS.values())[:1]

    provider = req.ai_provider or req.provider or "auto"
    plan = await _generate_pedagogical_lesson_plan_async(
        skills_data=skills_data,
        target_grade=req.target_grade,
        duration=req.duration,
        methodology=req.methodology,
        custom_instructions=req.custom_instructions or req.theme or "",
        classroom_description=req.classroom_description or "",
        curated_objectives=req.curated_objectives or "",
        rag_context=req.rag_context or "",
        provider=provider
    )
    plan["id"] = f"plan-{uuid.uuid4().hex[:8]}"
    return {"status": "success", "plan": plan}


@router.post("/refine-lesson-plan", dependencies=[Depends(rate_limit(20, 60))])
@router.post("/refine-plan", dependencies=[Depends(rate_limit(20, 60))])
def refine_lesson_plan(req: RefinePlanRequest):
    plan = dict(req.current_plan)
    ref_type = req.refinement_type.lower()

    if "pratico" in ref_type or "maker" in ref_type:
        plan["visao_geral"] = f"{plan.get('visao_geral', '')} [Foco Prático e Mão na Massa Reforçado]."
        for atv in plan.get("atividades", []):
            atv["descricao"] = f"{atv.get('descricao', '')} • Dinâmica Prática: Atividade em bancada com elaboração de protótipo tangível."
    elif "inclusao" in ref_type or "dua" in ref_type:
        for atv in plan.get("atividades", []):
            atv["diferenciacao"] = f"{atv.get('diferenciacao', '')} • Apoio DUA: Múltiplos meios de representação visual, leitura facilitada e suporte para AEE."
    elif "tempo" in ref_type or "duracao" in ref_type:
        plan["duration"] = "1 Aula (50 min)"
        plan["duracao"] = "1 Aula (50 min)"

    return {"status": "success", "plan": plan}


class RefineFieldRequest(BaseModel):
    field_key: str
    current_value: str
    instruction: str
    plan_context: Optional[Dict[str, Any]] = None
    provider: Optional[str] = "auto"


@router.post("/refine-field", dependencies=[Depends(rate_limit(20, 60))])
async def refine_field(req: RefineFieldRequest):
    result = await _refine_single_field_async(
        field_key=req.field_key,
        current_value=req.current_value,
        instruction=req.instruction,
        plan_context=req.plan_context or {},
        provider=req.provider or "auto"
    )
    return result
