from typing import Dict, Any, Optional, List
from pydantic import BaseModel, Field
from fastapi import APIRouter, HTTPException, Depends
from bncc_mcp.server import REGISTROS
from app.core.rate_limiter import rate_limit
from app.services.rubrics_generator import (
    generate_analytical_rubric,
    generate_student_worksheet,
    generate_teacher_guide
)

router = APIRouter(tags=["Pedagogical AI"])

class GenerateRubricRequest(BaseModel):
    skill_codes: List[str]
    activity_description: str
    target_grade: str
    provider: str
    gemini_key: Optional[str] = None
    groq_key: Optional[str] = None

class GenerateStudentWorksheetRequest(BaseModel):
    plan: Dict[str, Any]
    provider: str
    gemini_key: Optional[str] = None
    groq_key: Optional[str] = None

class GenerateTeacherGuideRequest(BaseModel):
    plan: Dict[str, Any]
    rubric: Optional[Dict[str, Any]] = None
    provider: str
    gemini_key: Optional[str] = None
    groq_key: Optional[str] = None

@router.post("/api/ai/generate-rubric", dependencies=[Depends(rate_limit(10, 60))])
def api_generate_rubric(req: GenerateRubricRequest):
    try:
        return generate_analytical_rubric(
            skill_codes=req.skill_codes,
            activity_description=req.activity_description,
            target_grade=req.target_grade,
            provider=req.provider,
            gemini_key=req.gemini_key,
            groq_key=req.groq_key
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/api/ai/generate-student-worksheet", dependencies=[Depends(rate_limit(10, 60))])
def api_generate_student_worksheet(req: GenerateStudentWorksheetRequest):
    try:
        return generate_student_worksheet(
            plan=req.plan,
            provider=req.provider,
            gemini_key=req.gemini_key,
            groq_key=req.groq_key
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/api/ai/generate-teacher-guide", dependencies=[Depends(rate_limit(10, 60))])
def api_generate_teacher_guide(req: GenerateTeacherGuideRequest):
    try:
        return generate_teacher_guide(
            plan=req.plan,
            rubric=req.rubric,
            provider=req.provider,
            gemini_key=req.gemini_key,
            groq_key=req.groq_key
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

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
