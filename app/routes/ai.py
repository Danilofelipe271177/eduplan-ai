# -*- coding: utf-8 -*-
"""
Rotas de Inteligencia Artificial e Planejamento Pedagogico.
"""
import logging
import os
import uuid
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, Header, HTTPException
from pydantic import BaseModel, Field

from app.core.ai_quota import eh_geracao_real, reservar_quota_ia, token_bearer
from app.core.auth import require_auth
from app.core.circuit_breaker import circuit_registry
from app.core.output_filter import filtrar_saida_ia
from app.core.rate_limiter import rate_limit
from app.core.url_validator import SSRFError, get_safe_ollama_url
from app.services.ai_engine import (
    DEFAULT_OLLAMA_MODEL,
    _component_matches,
    _generate_learning_objectives_async,
    _generate_pedagogical_lesson_plan_async,
    _refine_single_field_async,
)
from app.services.material_engine import generate_material_async
from bncc_mcp.server import REGISTROS

router = APIRouter(prefix="/api/ai", tags=["Inteligência Artificial"])

logger = logging.getLogger("eduplan-ai.routes")



def _resolve_skills_by_code(codes) -> list:
    """EDU-08: habilidades só por código, sempre resolvidas no acervo."""
    seen, out = set(), []
    for raw in (codes or [])[:50]:
        cod = str(raw or "").strip().upper()[:50]
        if cod and cod in REGISTROS and cod not in seen:
            seen.add(cod)
            out.append(REGISTROS[cod])
    return out


class GeneratePlanRequest(BaseModel):
    # EDU-08/11: tetos em todos os campos; chaves de API fora do schema
    # (extra=ignore mantém cliente antigo que ainda as envie).
    model_config = {"extra": "ignore"}
    skill_codes: Optional[List[str]] = Field(default=None, max_length=50)
    skills: Optional[List[Dict[str, Any]]] = Field(default=None, max_length=50)
    target_grade: str = Field(default="Ensino Fundamental", max_length=200)
    duration: str = Field(default="2 Aulas (100 min)", max_length=200)
    methodology: str = Field(default="Investigativa", max_length=200)
    bloom_level: Optional[str] = Field(default="compreender", max_length=50)
    bloom_label: Optional[str] = Field(default="", max_length=200)
    # Toggle DUA plano a plano: desligado (padrão) = geração como hoje.
    dua_ativo: bool = False
    theme: Optional[str] = Field(default="", max_length=500)
    subject: Optional[str] = Field(default=None, max_length=200)
    custom_instructions: Optional[str] = Field(default="", max_length=2000)
    classroom_description: Optional[str] = Field(default="", max_length=2000)
    curated_objectives: Optional[str] = Field(default="", max_length=2000)
    rag_context: Optional[str] = Field(default="", max_length=8000)
    provider: Optional[str] = Field(default="auto", max_length=50)
    ai_provider: Optional[str] = Field(default="auto", max_length=50)
    ollama_url: Optional[str] = Field(default=None, max_length=500)
    ollama_model: Optional[str] = Field(default=None, max_length=100)


class GenerateObjectivesRequest(BaseModel):
    """Fase 1: modelo estrito p/ generate-objectives (antes: Dict sem limite)."""
    skill_codes: List[str] = Field(default_factory=list, max_length=50)
    theme: str = Field(default="", max_length=2000)
    target_grade: str = Field(default="Ensino Fundamental", max_length=200)
    subject: str = Field(default="", max_length=200)
    provider: str = Field(default="auto", max_length=50)
    ai_provider: Optional[str] = Field(default=None, max_length=50)
    bloom_level: str = Field(default="compreender", max_length=50)
    bloom_label: str = Field(default="", max_length=200)
    dua_ativo: bool = False


class TestConnectionRequest(BaseModel):
    """Fase 1: modelo estrito p/ test-connection (antes: Dict sem limite)."""
    ollama_url: Optional[str] = Field(default=None, max_length=500)
    ollama_model: Optional[str] = Field(default=None, max_length=100)
    provider: Optional[str] = Field(default=None, max_length=50)

    model_config = {"extra": "ignore"}


class RefinePlanRequest(BaseModel):
    current_plan: Dict[str, Any]
    refinement_type: str = Field(default="pratico", max_length=50)
    custom_instruction: Optional[str] = Field(default="", max_length=2000)
    custom_prompt: Optional[str] = Field(default="", max_length=2000)
    provider: Optional[str] = Field(default="auto", max_length=50)


@router.get("/status", dependencies=[Depends(rate_limit(60, 60))])
def get_ai_status():
    # L4: não expor a URL interna do Ollama — apenas se está configurada
    custom = bool(os.environ.get("OLLAMA_URL"))
    return {
        "status": "online",
        "providers": {
            "ollama": {"custom_url_configured": custom, "default_model": DEFAULT_OLLAMA_MODEL},
            "fallback": {"name": "deterministic_bncc", "available": True}
        },
        "anti_hallucination": {
            "enabled": True,
            "strategy": "bncc.dev-style source guard",
            "verify_endpoint": "/api/skills/verify",
            "prompt_guard_endpoint": "/api/bncc/prompt-guard",
            "permalink_pattern": "/api/skills/{CODIGO}",
        }
    }


@router.post("/test-connection", dependencies=[Depends(rate_limit(30, 60)), Depends(require_auth)])
async def test_connection(req: TestConnectionRequest):
    """Testa conectividade com Ollama local (único provedor ativo)."""
    try:
        ollama_url = req.ollama_url or os.environ.get("OLLAMA_URL", "http://localhost:11434")
        ollama_model = req.ollama_model or os.environ.get("OLLAMA_MODEL", "gemma3:4b")

        results = {}

        # Testar apenas Ollama (provedores cloud desabilitados)
        try:
            import httpx

            # Validar URL do Ollama para prevenir SSRF
            target_url = get_safe_ollama_url(ollama_url)

            async with httpx.AsyncClient(timeout=5.0) as client:
                resp = await client.get(f"{target_url}/api/tags")
                ollama_result = {"available": resp.status_code == 200, "url": target_url}
                if resp.status_code == 200:
                    try:
                        tags_data = resp.json()
                        models = tags_data.get("models", [])
                        model_names = [m.get("name", "") for m in models]
                        ollama_result["model_available"] = any(ollama_model in name for name in model_names)
                        ollama_result["available_models"] = model_names[:10]
                    except Exception as exc:
                        logger.debug("sonda do Ollama falhou; seguindo sem o resultado: %s", exc)
                results["ollama"] = ollama_result
        except SSRFError as e:
            logger.warning(f"[SSRF] test-connection bloqueado: {e}")
            results["ollama"] = {"available": False, "error": f"URL bloqueada por segurança: {e!s}"}
        except Exception:
            results["ollama"] = {"available": False, "error": "indisponível"}

        # Provedores cloud server-side: reportar disponibilidade sem expor chaves
        for _name, _env in (("gemini", "GEMINI_API_KEY"), ("groq", "GROQ_API_KEY")):
            _has_key = bool(os.environ.get(_env))
            results[_name] = {"available": _has_key, "server_managed": True,
                              **({} if _has_key else {"reason": f"{_env} não configurado no servidor"})}

        return {
            "success": True,
            "provider": req.provider or "auto",
            "cloud_providers_server_managed": True,
            "results": results
        }
    except Exception:
        raise HTTPException(status_code=500, detail="Erro ao testar conexão.") from None


@router.get("/circuit-breakers", dependencies=[Depends(rate_limit(60, 60)), Depends(require_auth)])
def get_circuit_breaker_status():
    return {
        "status": "success",
        "breakers": circuit_registry.get_all_status()
    }


@router.get("/ollama-diagnostic", dependencies=[Depends(rate_limit(10, 60)), Depends(require_auth)])
async def ollama_diagnostic():
    """Diagnóstico completo da conexão Ollama local."""
    import time

    import httpx

    ollama_url = os.environ.get("OLLAMA_URL", "http://localhost:11434")
    ollama_model = os.environ.get("OLLAMA_MODEL", "gemma3:4b")

    # C1: validar a URL do servidor antes de qualquer fetch (localhost só fora de produção)
    try:
        target_url = get_safe_ollama_url(ollama_url)
    except SSRFError as e:
        logger.warning(f"[SSRF] ollama-diagnostic bloqueado: {e}")
        return {
            "status": "success",
            "overall": "unhealthy",
            "model": ollama_model,
            "cloud_providers_disabled": True,
            "tests": {
                "connectivity": {"status": "fail", "latency_ms": 0, "error": f"URL bloqueada por segurança: {e}"},
            },
        }

    results = {
        "connectivity": {"status": "fail", "latency_ms": 0, "error": None},
        "model_list": {"status": "fail", "models_count": 0, "models": [], "error": None},
        "model_exists": {"status": "fail", "model": ollama_model, "error": None},
        "generation": {"status": "fail", "response": None, "latency_ms": 0, "error": None}
    }

    # Teste 1: Conectividade (usa URL sanitizada anti-SSRF)
    try:
        start = time.time()
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.get(f"{target_url}/api/tags")
        latency = int((time.time() - start) * 1000)

        if resp.status_code == 200:
            results["connectivity"] = {"status": "pass", "latency_ms": latency, "error": None}
            tags_data = resp.json()
            models = tags_data.get("models", [])

            # Teste 2: Lista de modelos
            model_names = [m.get("name", "") for m in models]
            results["model_list"] = {"status": "pass", "models_count": len(model_names), "models": model_names[:15], "error": None}

            # Teste 3: Modelo existe
            model_found = any(ollama_model in name for name in model_names)
            results["model_exists"] = {"status": "pass" if model_found else "fail", "model": ollama_model, "error": None if model_found else f"Modelo '{ollama_model}' nao encontrado. Disponiveis: {', '.join(model_names[:5])}"}
        else:
            results["connectivity"] = {"status": "fail", "latency_ms": latency, "error": f"HTTP {resp.status_code}"}
    except httpx.ConnectError:
        results["connectivity"] = {"status": "fail", "latency_ms": 0, "error": "Ollama nao esta rodando. Execute: ollama serve"}
    except Exception:
        results["connectivity"] = {"status": "fail", "latency_ms": 0, "error": "indisponível"}

    # Teste 4: Geração de resposta
    if results["connectivity"]["status"] == "pass" and results["model_exists"]["status"] == "pass":
        try:
            start = time.time()
            async with httpx.AsyncClient(timeout=60.0) as client:
                gen_resp = await client.post(
                    f"{target_url}/api/generate",
                    json={
                        "model": ollama_model,
                        "prompt": "Responda apenas com a palavra: OK",
                        "stream": False,
                        "options": {"temperature": 0.1}
                    },
                    headers={"Content-Type": "application/json"}
                )
            latency = int((time.time() - start) * 1000)

            if gen_resp.status_code == 200:
                gen_data = gen_resp.json()
                response_text = gen_data.get("response", "").strip()
                if response_text:
                    results["generation"] = {"status": "pass", "response": response_text[:100], "latency_ms": latency, "error": None}
                else:
                    results["generation"] = {"status": "fail", "response": None, "latency_ms": latency, "error": "Resposta vazia do modelo"}
            else:
                results["generation"] = {"status": "fail", "response": None, "latency_ms": latency, "error": f"HTTP {gen_resp.status_code}"}
        except Exception:
            results["generation"] = {"status": "fail", "response": None, "latency_ms": 0, "error": "indisponível"}

    # Status geral
    all_pass = all(r["status"] == "pass" for r in results.values())
    some_pass = any(r["status"] == "pass" for r in results.values())
    overall = "healthy" if all_pass else ("degraded" if some_pass else "unhealthy")

    return {
        "status": "success",
        "overall": overall,
        "ollama_url": target_url,
        "model": ollama_model,
        "cloud_providers_disabled": True,
        "tests": results
    }


@router.post("/generate-objectives", dependencies=[Depends(rate_limit(30, 60)), Depends(require_auth)])
async def generate_objectives(req: GenerateObjectivesRequest, user: str = Depends(require_auth),
                              authorization: Optional[str] = Header(default=None)):
    reserva = None
    try:
        # Limita tamanho/casing dos códigos p/ evitar abuso (DoS via lista gigante)
        skills_data = _resolve_skills_by_code(req.skill_codes)
        if not skills_data:
            raise HTTPException(status_code=404, detail="Nenhum código de habilidade válido fornecido")
        reserva = reservar_quota_ia(user, token_bearer(authorization), "generate-objectives")
        theme = req.theme or ""
        target_grade = req.target_grade or "Ensino Fundamental"
        subject = req.subject or ""
        provider = req.provider or req.ai_provider or "auto"
        bloom_level = req.bloom_level or "compreender"
        bloom_label = req.bloom_label or ""
        objs = await _generate_learning_objectives_async(
            skills_data=skills_data,
            theme=theme,
            target_grade=target_grade,
            subject=subject,
            provider=provider,
            bloom_level=bloom_level,
            bloom_label=bloom_label,
            dua_ativo=bool(req.dua_ativo)
        )
        if eh_geracao_real(objs):
            reserva.confirmar()
        else:
            reserva.liberar()
        return {"status": "success", "objectives": filtrar_saida_ia(objs)}
    except HTTPException:
        if reserva is not None:
            reserva.liberar()
        raise
    except Exception:
        if reserva is not None:
            reserva.liberar()
        raise HTTPException(status_code=500, detail="Erro ao gerar objetivos. Tente novamente.") from None


@router.post("/generate-lesson-plan", dependencies=[Depends(rate_limit(20, 60)), Depends(require_auth)])
async def generate_lesson_plan(req: GeneratePlanRequest, user: str = Depends(require_auth),
                               idempotency_key: Optional[str] = Header(default=None, max_length=200),
                               authorization: Optional[str] = Header(default=None)):
    reserva = None
    try:
        # EDU-08: `skills` do cliente nunca é fonte — só os códigos são
        # lidos e o enunciado vem sempre do acervo (REGISTROS).
        codes = list(req.skill_codes or [])
        for item in (req.skills or []):
            if isinstance(item, dict):
                codes.append(item.get("codigo") or item.get("code") or "")
        if not [c for c in codes if str(c).strip()]:
            raise HTTPException(status_code=400, detail="Nenhuma habilidade fornecida")
        skills_data = _resolve_skills_by_code(codes)
        if not skills_data:
            raise HTTPException(status_code=404, detail="Nenhum código de habilidade válido fornecido")

        # EDU-11: idempotência — retry com a mesma chave devolve a mesma
        # resposta sem nova chamada paga nem consumo de quota.
        if idempotency_key:
            from app.core.store import get_idempotent_response
            cached = get_idempotent_response(user, idempotency_key)
            if cached is not None:
                return cached
        reserva = reservar_quota_ia(user, token_bearer(authorization), "generate-lesson-plan")

        # subject do cliente é apenas sugestão: o componente da skill prevalece.
        primary = skills_data[0] if skills_data else {}
        skill_component = str(primary.get("componente") or primary.get("area") or "").strip()
        subject = (req.subject or "").strip()
        if subject and skill_component and not _component_matches(subject, skill_component):
            logger.warning(
                "[component-guard] subject '%s' do cliente tratado como sugestão; "
                "componente da skill '%s' prevalece (skill %s)",
                subject, skill_component, primary.get("codigo", "?"),
            )

        provider = req.ai_provider or req.provider or "auto"
        # H3: chaves de API nunca vêm do cliente — somente env do servidor.
        plan = await _generate_pedagogical_lesson_plan_async(
            skills_data=skills_data,
            target_grade=req.target_grade,
            duration=req.duration,
            methodology=req.methodology,
            bloom_level=req.bloom_level or "compreender",
            bloom_label=req.bloom_label or "",
            dua_ativo=bool(req.dua_ativo),
            custom_instructions=req.custom_instructions or req.theme or "",
            classroom_description=req.classroom_description or "",
            curated_objectives=req.curated_objectives or "",
            rag_context=req.rag_context or "",
            provider=provider,
            gemini_key=os.environ.get("GEMINI_API_KEY"),
            groq_key=os.environ.get("GROQ_API_KEY"),
            ollama_url=req.ollama_url,
            ollama_model=req.ollama_model
        )
        plan["id"] = f"plan-{uuid.uuid4().hex}"

        # Flatten key fields to top level for frontend compatibility
        ai_engine = plan.pop("_ai_engine", "unknown")
        e3 = plan.get("estagio_3_plano_aprendizagem", {})
        if e3:
            if "visao_geral" not in plan:
                plan["visao_geral"] = e3.get("visao_geral", "")
            if "materiais" not in plan:
                plan["materiais"] = e3.get("materiais_necessarios", [])
            if "preparacao_professor" not in plan:
                plan["preparacao_professor"] = e3.get("preparacao_necessaria", [])
            if "timeline" not in plan:
                plan["timeline"] = e3.get("atividades", [])
            if "diferenciacao" not in plan:
                plan["diferenciacao"] = {"estrategias": ["Aplicação de DUA: Múltiplos meios de representação, expressão e engajamento"]}

        e2 = plan.get("estagio_2_evidencias", {})
        if e2 and "avaliacao" not in plan:
            plan["avaliacao"] = e2.get("instrumento_avaliativo", {})

        # Recursos digitais já é top-level (garantido em _post_process_plan);
        # sobrevive ao flatten e é sempre um array (possivelmente vazio).
        if not isinstance(plan.get("recursos_digitais"), list):
            plan["recursos_digitais"] = []

        # Contingência não conta como geração paga: estorna a reserva.
        if eh_geracao_real({"ai_engine": ai_engine, "plan": plan}):
            reserva.confirmar()
        else:
            reserva.liberar()
        response = {
            "status": "success",
            "ai_engine": ai_engine,
            "plan": filtrar_saida_ia(plan),
            "source_guard": plan.get("_source_guard", {}),
        }
        if idempotency_key:
            from app.core.store import save_idempotent_response
            save_idempotent_response(user, idempotency_key, response)
        return response
    except HTTPException:
        if reserva is not None:
            reserva.liberar()
        raise
    except ValueError as e:
        if reserva is not None:
            reserva.liberar()
        if str(e).startswith("fora_de_escopo"):
            raise HTTPException(status_code=422, detail=str(e)) from None
        raise HTTPException(status_code=500, detail="Erro ao gerar plano de aula. Tente novamente.") from None
    except Exception:
        if reserva is not None:
            reserva.liberar()
        raise HTTPException(status_code=500, detail="Erro ao gerar plano de aula. Tente novamente.") from None


@router.post("/refine-lesson-plan", dependencies=[Depends(rate_limit(20, 60)), Depends(require_auth)])
@router.post("/refine-plan", dependencies=[Depends(rate_limit(20, 60)), Depends(require_auth)])
def refine_lesson_plan(req: RefinePlanRequest):
    try:
        plan = dict(req.current_plan)
        ref_type = req.refinement_type.lower()
        custom = req.custom_prompt or req.custom_instruction or ""

        # English aliases
        type_map = {
            "inclusion_aee": "inclusao",
            "more_practical": "pratico",
            "adjust_time": "tempo",
            "formative_eval": "avaliacao",
        }
        ref_type_resolved = type_map.get(ref_type, ref_type)

        if "pratico" in ref_type_resolved or "maker" in ref_type_resolved:
            plan["visao_geral"] = f"{plan.get('visao_geral', '')} [Foco Prático e Mão na Massa Reforçado]."
            for atv in plan.get("atividades", []):
                atv["descricao"] = f"{atv.get('descricao', '')} • Dinâmica Prática: Atividade em bancada com elaboração de protótipo tangível."
            if "timeline" in plan:
                for t in plan["timeline"]:
                    t["descricao"] = f"{t.get('descricao', '')} • Dinâmica Prática: Atividade em bancada com elaboração de protótipo tangível."
        elif "inclusao" in ref_type_resolved or "dua" in ref_type_resolved:
            inclusion_strategies = [
                "Tecnologia assistiva para acessibilidade",
                "Recursos visuais e infográficos acessíveis",
                "Adaptações para AEE (Atendimento Educacional Especializado)",
                "Múltiplos meios de representação visual e leitura facilitada"
            ]
            plan["inclusion"] = {"estrategias": inclusion_strategies}
            for atv in plan.get("atividades", []):
                atv["diferenciacao"] = f"{atv.get('diferenciacao', '')} • Apoio DUA: Múltiplos meios de representação visual, leitura facilitada e suporte para AEE."
        elif "tempo" in ref_type_resolved or "duracao" in ref_type_resolved:
            plan["duration"] = "1 Aula (50 min)"
            plan["duracao"] = "1 Aula (50 min)"
        elif "avaliacao" in ref_type_resolved or "formative" in ref_type_resolved:
            eval_obj = plan.get("evaluation", plan.get("avaliacao", {}))
            if not isinstance(eval_obj, dict):
                eval_obj = {}
            criterios = eval_obj.get("criterios", [])
            if not criterios:
                criterios = [
                    "Avaliação formativa contínua durante as atividades",
                    "Rubrica analítica com 3 dimensões (Compreensão Conceitual, Aplicação Prática, Comunicação e Registro)",
                    "Ticket de Saída com questão reflexiva sobre o tema abordado"
                ]
            eval_obj["criterios"] = criterios
            plan["evaluation"] = eval_obj
        elif "custom" in ref_type_resolved:
            plan["pedagogical_notes"] = f"{plan.get('pedagogical_notes', '')}\n{custom}".strip()

        if custom and "custom" not in ref_type_resolved:
            plan["pedagogical_notes"] = f"{plan.get('pedagogical_notes', '')}\n{custom}".strip()

        return {"status": "success", "plan": filtrar_saida_ia(plan)}
    except Exception:
        raise HTTPException(status_code=500, detail="Erro ao refinar plano. Tente novamente.") from None


class RefineFieldRequest(BaseModel):
    field_key: str = Field(max_length=100)
    current_value: str = Field(max_length=8000)
    instruction: str = Field(max_length=2000)
    plan_context: Optional[Dict[str, Any]] = None
    provider: Optional[str] = Field(default="auto", max_length=50)


@router.post("/refine-field", dependencies=[Depends(rate_limit(20, 60)), Depends(require_auth)])
async def refine_field(req: RefineFieldRequest, user: str = Depends(require_auth),
                       authorization: Optional[str] = Header(default=None)):
    reserva = reservar_quota_ia(user, token_bearer(authorization), "refine-field")
    try:
        result = await _refine_single_field_async(
            field_key=req.field_key,
            current_value=req.current_value,
            instruction=req.instruction,
            plan_context=req.plan_context or {},
            provider=req.provider or "auto"
        )
    except Exception:
        reserva.liberar()
        raise
    if eh_geracao_real(result):
        reserva.confirmar()
    else:
        reserva.liberar()
    return filtrar_saida_ia(result)


class GenerateMaterialRequest(BaseModel):
    material_type: str = Field(default="exercises", max_length=50)
    theme: str = Field(default="", max_length=500)
    education_level: str = Field(default="", max_length=200)
    bncc_code: str = Field(default="", max_length=50)
    tone: str = Field(default="neutro", max_length=100)
    bloom_level: str = Field(default="compreender", max_length=50)
    # Material de apoio de plano com DUA ligado segue a mesma diretiva.
    dua_ativo: bool = False
    num_questions: int = Field(default=5, ge=1, le=20)
    num_slides: int = Field(default=6, ge=3, le=15)
    num_options: int = Field(default=4, ge=4, le=5)
    custom_prompt: str = Field(default="", max_length=2000)
    duration: str = Field(default="1 Aula (50 min)", max_length=200)
    methodology: str = Field(default="Investigativa", max_length=200)
    rag_context: str = Field(default="", max_length=8000)
    provider: str = Field(default="auto", max_length=50)
    ai_provider: Optional[str] = Field(default=None, max_length=50)


@router.post("/generate-material", dependencies=[Depends(rate_limit(20, 60)), Depends(require_auth)])
async def generate_material(req: GenerateMaterialRequest, user: str = Depends(require_auth),
                            authorization: Optional[str] = Header(default=None)):
    reserva = reservar_quota_ia(user, token_bearer(authorization), "generate-material")
    try:
        skills_data = [REGISTROS[c] for c in [req.bncc_code.upper()] if c in REGISTROS] if req.bncc_code else []
        provider = req.ai_provider or req.provider or "auto"
        material, engine = await generate_material_async(
            material_type=req.material_type,
            skills_data=skills_data,
            theme=req.theme,
            education_level=req.education_level,
            tone=req.tone,
            bloom_level=req.bloom_level,
            dua_ativo=bool(req.dua_ativo),
            num_questions=req.num_questions,
            num_slides=req.num_slides,
            num_options=req.num_options,
            custom_prompt=(req.custom_prompt or "")[:2000],
            duration=req.duration,
            methodology=req.methodology,
            rag_context=(req.rag_context or "")[:4000],
            provider=provider,
        )
        if eh_geracao_real({**material, "ai_engine": engine}):
            reserva.confirmar()
        else:
            reserva.liberar()
        return filtrar_saida_ia({**material, "ai_engine": engine})
    except HTTPException:
        reserva.liberar()
        raise
    except Exception:
        reserva.liberar()
        raise HTTPException(status_code=500, detail="Erro ao gerar material. Tente novamente.") from None
