from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from app.core.auth import require_auth
from app.core.rate_limiter import rate_limit
from app.services.rubrics_generator import (
    generate_analytical_rubric,
    generate_student_worksheet,
    generate_teacher_guide,
)
from bncc_mcp.server import REGISTROS

router = APIRouter(tags=["Pedagogical AI"])

class GenerateRubricRequest(BaseModel):
    skill_codes: List[str] = Field(max_length=50)
    activity_description: str = Field(max_length=2000)
    target_grade: str = Field(max_length=200)
    provider: str = Field(default="auto", max_length=50)

class GenerateStudentWorksheetRequest(BaseModel):
    plan: Dict[str, Any]
    provider: str = Field(default="auto", max_length=50)

class GenerateTeacherGuideRequest(BaseModel):
    plan: Dict[str, Any]
    rubric: Optional[Dict[str, Any]] = None
    provider: str = Field(default="auto", max_length=50)


def _resolve_skill_data(skill_codes: List[str]) -> str:
    """Resolve skill codes to descriptive text for the AI prompt."""
    parts = []
    for code in skill_codes:
        reg = REGISTROS.get(code.upper())
        if reg:
            parts.append(f"[{reg.get('codigo', code)}] {reg.get('habilidade', '')} — {reg.get('componente', '')}")
        else:
            parts.append(f"[{code}] Habilidade não encontrada no catálogo")
    return "; ".join(parts) if parts else "Geral"


@router.post("/api/ai/generate-rubric", dependencies=[Depends(rate_limit(10, 60)), Depends(require_auth)])
def api_generate_rubric(req: GenerateRubricRequest):
    try:
        skill_data = _resolve_skill_data(req.skill_codes)
        return generate_analytical_rubric(
            skill_data=skill_data,
            activity_description=req.activity_description,
            target_grade=req.target_grade,
            provider=req.provider
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail="Erro interno. Tente novamente.") from None


@router.post("/api/ai/generate-student-worksheet", dependencies=[Depends(rate_limit(10, 60)), Depends(require_auth)])
def api_generate_student_worksheet(req: GenerateStudentWorksheetRequest):
    try:
        return generate_student_worksheet(
            plan_data=req.plan,
            provider=req.provider
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail="Erro interno. Tente novamente.") from None


@router.post("/api/ai/generate-teacher-guide", dependencies=[Depends(rate_limit(10, 60)), Depends(require_auth)])
def api_generate_teacher_guide(req: GenerateTeacherGuideRequest):
    try:
        return generate_teacher_guide(
            plan_data=req.plan,
            rubric_data=req.rubric,
            provider=req.provider
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail="Erro interno. Tente novamente.") from None


@router.get("/api/curriculum/prerequisites/{codigo}", dependencies=[Depends(rate_limit(30, 60))])
def get_prerequisites(codigo: str):
    codigo = codigo.upper()
    habilidade = REGISTROS.get(codigo)
    if not habilidade:
        raise HTTPException(status_code=404, detail="Habilidade não encontrada na BNCC")

    conhecimentos_previos = habilidade.get("conhecimentos_previos", [])
    habilidades_relacionadas = habilidade.get("habilidades_relacionadas", [])

    return {
        "status": "success",
        "codigo": codigo,
        "habilidade": habilidade,
        "conhecimentos_previos": conhecimentos_previos,
        "habilidades_relacionadas": habilidades_relacionadas
    }
