# -*- coding: utf-8 -*-
"""
Rotas de Exportação (.docx) e Gestão de Planos Salvos.
"""
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel, Field, model_validator

from app.core.auth import require_auth
from app.core.rate_limiter import rate_limit
from app.core.store import list_plans as store_list_plans
from app.core.store import save_plan as store_save_plan
from app.services.docx_generator import (
    generate_docx_plan,
    generate_material_docx,
    generate_student_worksheet_docx,
    generate_teacher_guide_docx,
)
from app.services.pdf_generator import generate_pdf_plan

router = APIRouter(tags=["Exportação & Planos"])

# NOTA (B2): o backend é stateless para planos/materiais — o frontend
# (IndexedDB + localStorage) é o source-of-truth. As listas abaixo existem
# apenas para compatibilidade e NÃO persistem entre restarts.
saved_plans: List[Dict[str, Any]] = []
saved_materials: List[Dict[str, Any]] = []


def _safe_filename(prefix: str, plan_id: str, ext: str = "docx") -> str:
    """L1: sanitiza filename do Content-Disposition (CRLF/strip de controles)."""
    import re
    clean = re.sub(r'[\r\n"\';\\\\/]+', "_", str(plan_id or "BNCC"))[:40] or "BNCC"
    return f"{prefix}_{clean}.{ext}"


def _bound_nested(value: Any, depth: int = 0) -> None:
    """Limita payloads gigantes (DoS via DOCX): strings, listas e dicts."""
    if depth > 6:
        raise ValueError("Plano aninhado muito profundo")
    if isinstance(value, str):
        if len(value) > 50000:
            raise ValueError("Campo de texto excede 50000 caracteres")
    elif isinstance(value, list):
        if len(value) > 500:
            raise ValueError("Lista excede 500 itens")
        for item in value:
            _bound_nested(item, depth + 1)
    elif isinstance(value, dict):
        if len(value) > 200:
            raise ValueError("Objeto excede 200 chaves")
        for item in value.values():
            _bound_nested(item, depth + 1)


class ExportPlanRequest(BaseModel):
    """Fase 1: modelo estrito p/ export DOCX (antes: Dict sem limite)."""

    model_config = {"extra": "allow"}

    id: Optional[str] = Field(default=None, max_length=100)
    title: Optional[str] = Field(default=None, max_length=500)
    tema: Optional[str] = Field(default=None, max_length=500)
    serie_componente: Optional[str] = Field(default=None, max_length=300)
    visao_geral: Optional[str] = Field(default=None, max_length=20000)
    duration: Optional[str] = Field(default=None, max_length=100)
    duracao: Optional[str] = Field(default=None, max_length=100)
    methodology: Optional[str] = Field(default=None, max_length=200)

    @model_validator(mode="after")
    def _bound_extra(self):
        _bound_nested(self.model_extra or {})
        return self

    def to_plan_dict(self) -> Dict[str, Any]:
        return self.model_dump(exclude_none=False)


class TeacherGuideRequest(BaseModel):
    """Fase 1: modelo estrito p/ teacher-guide (aceita {plan, rubric} ou plano direto)."""

    model_config = {"extra": "allow"}

    plan: Optional[Dict[str, Any]] = None
    rubric: Optional[Dict[str, Any]] = None
    id: Optional[str] = Field(default=None, max_length=100)
    title: Optional[str] = Field(default=None, max_length=500)

    @model_validator(mode="after")
    def _bound_all(self):
        _bound_nested(self.plan or {})
        _bound_nested(self.rubric or {})
        _bound_nested(self.model_extra or {})
        return self

    def to_plan_dict(self) -> Dict[str, Any]:
        if self.plan is not None:
            return self.plan
        data = self.model_dump(exclude={"plan", "rubric"})
        return data


class MaterialDocxRequest(BaseModel):
    """Modelo p/ export DOCX de materiais (dispatch pelos 4 tipos)."""

    model_config = {"extra": "allow"}

    material_type: Optional[str] = Field(default="exercises", max_length=50)
    material_data: Optional[Dict[str, Any]] = None
    filename: Optional[str] = Field(default=None, max_length=120)

    @model_validator(mode="after")
    def _bound_all(self):
        _bound_nested(self.material_data or {})
        return self


def _safe_material_filename(
    material_type: str, material_data: Dict[str, Any], filename_opt: Optional[str] = None
) -> str:
    """Gera filename sanitizado ex: material-exercises-EF06MA01.docx."""
    import re
    if filename_opt and str(filename_opt).strip():
        clean = re.sub(r'[\r\n"\';\\/]+', "_", str(filename_opt).strip())[:60].strip()
        clean = re.sub(r'[^A-Za-z0-9._-]+', "_", clean).strip("._-") or "material"
        if not clean.lower().endswith(".docx"):
            clean += ".docx"
        return clean
    safe_type = re.sub(r'[^A-Za-z0-9_-]+', "_", str(material_type or "exercises").strip().lower())[:30] or "exercises"
    code_raw = (
        (material_data or {}).get("bncc_code")
        or (material_data or {}).get("bncc")
        or (material_data or {}).get("codigo_bncc")
        or (material_data or {}).get("codigo")
        or "BNCC"
    )
    safe_code = re.sub(r'[^A-Za-z0-9_-]+', "_", str(code_raw).strip())[:20] or "BNCC"
    return f"material-{safe_type}-{safe_code}.docx"


@router.post("/api/export/docx", dependencies=[Depends(rate_limit(30, 60)), Depends(require_auth)])
def export_docx(plan: ExportPlanRequest):
    try:
        plan_dict = plan.to_plan_dict()
        buffer = generate_docx_plan(plan_dict)
        filename = _safe_filename("Plano_de_Aula", plan_dict.get('id', 'BNCC'))
        return Response(
            content=buffer.getvalue(),
            media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            headers={"Content-Disposition": f'attachment; filename="{filename}"'}
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail="Erro ao gerar DOCX. Tente novamente.") from None

@router.post("/api/export/pdf", dependencies=[Depends(rate_limit(30, 60)), Depends(require_auth)])
def export_pdf(plan: ExportPlanRequest):
    """PDF A4 vetorial do plano de aula (reportlab) — substitui o html2pdf."""
    try:
        plan_dict = plan.to_plan_dict()
        buffer = generate_pdf_plan(plan_dict)
        filename = _safe_filename("Plano_de_Aula", plan_dict.get('id', 'BNCC'), ext="pdf")
        return Response(
            content=buffer.getvalue(),
            media_type="application/pdf",
            headers={"Content-Disposition": f'attachment; filename="{filename}"'}
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail="Erro ao gerar PDF. Tente novamente.") from None


@router.post("/api/export/docx/student-worksheet", dependencies=[Depends(rate_limit(30, 60)), Depends(require_auth)])
def export_student_worksheet(plan: ExportPlanRequest):
    try:
        plan_dict = plan.to_plan_dict()
        buffer = generate_student_worksheet_docx(plan_dict)
        filename = _safe_filename("Ficha_Aluno", plan_dict.get('id', 'BNCC'))
        return Response(
            content=buffer.getvalue(),
            media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            headers={"Content-Disposition": f'attachment; filename="{filename}"'}
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail="Erro ao gerar DOCX. Tente novamente.") from None

@router.post("/api/export/docx/teacher-guide", dependencies=[Depends(rate_limit(30, 60)), Depends(require_auth)])
def export_teacher_guide(data: TeacherGuideRequest):
    try:
        plan = data.to_plan_dict()
        rubric = data.rubric
        buffer = generate_teacher_guide_docx(plan, rubric)
        filename = _safe_filename("Guia_Professor", plan.get('id', 'BNCC'))
        return Response(
            content=buffer.getvalue(),
            media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            headers={"Content-Disposition": f'attachment; filename="{filename}"'}
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail="Erro ao gerar DOCX. Tente novamente.") from None

@router.post("/api/export/material-docx", dependencies=[Depends(rate_limit(30, 60)), Depends(require_auth)])
def export_material_docx(body: MaterialDocxRequest):
    try:
        material_type = (body.material_type or "exercises").strip() or "exercises"
        material_data = body.material_data
        if not isinstance(material_data, dict):
            raise HTTPException(status_code=400, detail="material_data deve ser um objeto (dict)")
        _bound_nested(material_data)
        if not material_data.get("type"):
            material_data["type"] = material_type
        buffer = generate_material_docx(material_data)
        filename = _safe_material_filename(material_type, material_data, body.filename)
        return Response(
            content=buffer.getvalue(),
            media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            headers={"Content-Disposition": f'attachment; filename="{filename}"'}
        )
    except HTTPException:
        raise
    except ValueError as e:
        raise HTTPException(status_code=400, detail="Payload inválido.") from None
    except Exception as e:
        raise HTTPException(status_code=500, detail="Erro ao gerar DOCX. Tente novamente.") from None

class SavePlanRequest(BaseModel):
    """Plano a persistir no backend, vinculado ao owner autenticado (EDU-03)."""

    model_config = {"extra": "allow"}

    id: Optional[str] = Field(default=None, max_length=100)
    data: Optional[Dict[str, Any]] = None


@router.post("/api/plans", dependencies=[Depends(rate_limit(60, 60)), Depends(require_auth)])
def save_plan(body: SavePlanRequest, user: str = Depends(require_auth)):
    owner = (user or "anonymous").strip() or "anonymous"
    payload = body.data if isinstance(body.data, dict) else body.model_dump(exclude_none=True)
    plan_id = (body.id or str(payload.get("id") or "")).strip()
    if not plan_id:
        import uuid as _uuid
        plan_id = f"plan-{_uuid.uuid4().hex}"
        payload["id"] = plan_id
    _bound_nested(payload)
    try:
        store_save_plan(plan_id, owner, payload)
    except PermissionError:
        raise HTTPException(status_code=403, detail="Plano pertence a outro usuário") from None
    return {"status": "success", "plan": {"id": plan_id, "owner": owner, "data": payload}}


@router.get("/api/plans", dependencies=[Depends(rate_limit(60, 60)), Depends(require_auth)])
def list_plans(user: str = Depends(require_auth)):
    owner = (user or "anonymous").strip() or "anonymous"
    plans = store_list_plans(owner=owner, limit=200)
    return {"status": "success", "plans": plans}


@router.delete("/api/plans/{plan_id}", dependencies=[Depends(rate_limit(10, 60)), Depends(require_auth)])
def delete_plan(plan_id: str, user: str = Depends(require_auth)):
    owner = (user or "anonymous").strip() or "anonymous"
    from app.core.store import delete_plan as _delete_plan
    # Idempotente: sempre sucesso — o frontend já remove otimisticamente + tombstone
    _delete_plan(plan_id, owner)
    return {"success": True}


@router.get("/api/materials", dependencies=[Depends(rate_limit(60, 60)), Depends(require_auth)])
def list_materials(user: str = Depends(require_auth)):
    return {"status": "success", "materials": saved_materials}
