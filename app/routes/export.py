# -*- coding: utf-8 -*-
"""
Rotas de Exportação (.docx) e Gestão de Planos Salvos.
"""
from typing import Dict, Any, List
from fastapi import APIRouter, Response, HTTPException, Depends
from app.services.docx_generator import (
    generate_docx_plan,
    generate_student_worksheet_docx,
    generate_teacher_guide_docx
)
from app.core.rate_limiter import rate_limit

router = APIRouter(tags=["Exportação & Planos"])

saved_plans = []
saved_materials = []


@router.post("/api/export/docx", dependencies=[Depends(rate_limit(30, 60))])
def export_docx(plan: Dict[str, Any]):
    try:
        buffer = generate_docx_plan(plan)
        filename = f"Plano_de_Aula_{plan.get('id', 'BNCC')}.docx"
        return Response(
            content=buffer.getvalue(),
            media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            headers={"Content-Disposition": f'attachment; filename="{filename}"'}
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Erro ao gerar DOCX: {e}")

@router.post("/api/export/docx/student-worksheet", dependencies=[Depends(rate_limit(30, 60))])
def export_student_worksheet(plan: Dict[str, Any]):
    try:
        buffer = generate_student_worksheet_docx(plan)
        filename = f"Ficha_Aluno_{plan.get('id', 'BNCC')}.docx"
        return Response(
            content=buffer.getvalue(),
            media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            headers={"Content-Disposition": f'attachment; filename="{filename}"'}
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Erro ao gerar DOCX: {e}")

@router.post("/api/export/docx/teacher-guide", dependencies=[Depends(rate_limit(30, 60))])
def export_teacher_guide(data: Dict[str, Any]):
    try:
        plan = data.get('plan', data)
        rubric = data.get('rubric')
        buffer = generate_teacher_guide_docx(plan, rubric)
        filename = f"Guia_Professor_{plan.get('id', 'BNCC')}.docx"
        return Response(
            content=buffer.getvalue(),
            media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            headers={"Content-Disposition": f'attachment; filename="{filename}"'}
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Erro ao gerar DOCX: {e}")

@router.get("/api/plans", dependencies=[Depends(rate_limit(60, 60))])
def list_plans():
    return {"status": "success", "plans": saved_plans}


@router.get("/api/materials", dependencies=[Depends(rate_limit(60, 60))])
def list_materials():
    return {"status": "success", "materials": saved_materials}
