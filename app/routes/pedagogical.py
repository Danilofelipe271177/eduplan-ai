from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, Header, HTTPException
from pydantic import BaseModel, Field

from app.core.ai_quota import eh_geracao_real, reservar_quota_ia, token_bearer
from app.core.auth import require_auth
from app.core.output_filter import filtrar_saida_ia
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


def _gerar_com_quota(user, authorization, rota, gerar):
    """Reserva quota global, confirma só geração real e filtra a saída.

    As três rotas pedagógicas tinham só limite por minuto e não
    consumiam a quota diária (auditoria de segurança, pontos 5/10).
    """
    reserva = reservar_quota_ia(user, token_bearer(authorization), rota)
    try:
        resultado = gerar()
    except Exception:
        reserva.liberar()
        raise
    if eh_geracao_real(resultado):
        reserva.confirmar()
    else:
        reserva.liberar()
    return filtrar_saida_ia(resultado)


@router.post("/api/ai/generate-rubric", dependencies=[Depends(rate_limit(10, 60)), Depends(require_auth)])
def api_generate_rubric(req: GenerateRubricRequest, user: str = Depends(require_auth),
                        authorization: Optional[str] = Header(default=None)):
    try:
        skill_data = _resolve_skill_data(req.skill_codes)
        return _gerar_com_quota(user, authorization, "generate-rubric", lambda: generate_analytical_rubric(
            skill_data=skill_data,
            activity_description=req.activity_description,
            target_grade=req.target_grade,
            provider=req.provider
        ))
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(status_code=500, detail="Erro interno. Tente novamente.") from None


@router.post("/api/ai/generate-student-worksheet", dependencies=[Depends(rate_limit(10, 60)), Depends(require_auth)])
def api_generate_student_worksheet(req: GenerateStudentWorksheetRequest, user: str = Depends(require_auth),
                                   authorization: Optional[str] = Header(default=None)):
    try:
        return _gerar_com_quota(user, authorization, "generate-student-worksheet", lambda: generate_student_worksheet(
            plan_data=req.plan,
            provider=req.provider
        ))
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(status_code=500, detail="Erro interno. Tente novamente.") from None


@router.post("/api/ai/generate-teacher-guide", dependencies=[Depends(rate_limit(10, 60)), Depends(require_auth)])
def api_generate_teacher_guide(req: GenerateTeacherGuideRequest, user: str = Depends(require_auth),
                               authorization: Optional[str] = Header(default=None)):
    try:
        return _gerar_com_quota(user, authorization, "generate-teacher-guide", lambda: generate_teacher_guide(
            plan_data=req.plan,
            rubric_data=req.rubric,
            provider=req.provider
        ))
    except HTTPException:
        raise
    except Exception:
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
