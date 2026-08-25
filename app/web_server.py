# -*- coding: utf-8 -*-
"""Servidor Web FastAPI para a aplicação BNCC Explorer & Dashboard com IA Pedagógica.
Integrado com a base de dados do bncc-mcp e motor de Engenharia de Prompts e RAG Curricular.
Motor de IA: Ollama (gemma3:4b) rodando localmente via API REST.
"""
from __future__ import annotations

import collections
import json
import logging
import os
import re
import time
import urllib.request
import urllib.error
from typing import Any, Optional, List, Dict
from fastapi import FastAPI, Query, HTTPException, Body, UploadFile, File, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse, JSONResponse
from pydantic import BaseModel

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("eduplan-ai")

# ============================================================
# CONFIGURAÇÃO DO MOTOR DE IA MULTI-PROVEDOR UNIVERSAL
# Suporta: Ollama (Local/Túnel/Ngrok), Google Gemini (Cloud), Hugging Face e Fallback BNCC
# ============================================================
DEFAULT_OLLAMA_URL = os.getenv("OLLAMA_BASE_URL", "http://localhost:11434")
DEFAULT_OLLAMA_MODEL = os.getenv("OLLAMA_MODEL", "gemma3:4b")
DEFAULT_GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-3.5-flash")
OLLAMA_TIMEOUT = int(os.getenv("OLLAMA_TIMEOUT", "300"))  # 5 minutos


def _call_ollama(
    prompt: str,
    system: str = "",
    temperature: float = 0.7,
    base_url: Optional[str] = None,
    model: Optional[str] = None
) -> str:
    """
    Chama a API REST do Ollama (local ou via túnel/remoto) com streaming HTTP.
    O streaming evita timeouts em proxies e conexões lentas.
    """
    import http.client
    import socket

    target_url = (base_url or DEFAULT_OLLAMA_URL).rstrip("/")
    target_model = model or DEFAULT_OLLAMA_MODEL

    # Tratamento de http / https
    is_https = target_url.startswith("https://")
    clean_host = target_url.replace("https://", "").replace("http://", "")
    
    if ":" in clean_host:
        host = clean_host.split(":")[0]
        port = int(clean_host.split(":")[1].split("/")[0])
    else:
        host = clean_host.split("/")[0]
        port = 443 if is_https else 80

    payload = {
        "model": target_model,
        "prompt": prompt,
        "system": system,
        "stream": True,
        "options": {
            "temperature": temperature,
            "num_predict": 2048,
            "top_p": 0.9,
        }
    }
    body = json.dumps(payload, ensure_ascii=False).encode("utf-8")

    try:
        if is_https:
            import ssl
            context = ssl.create_default_context()
            conn = http.client.HTTPSConnection(host, port, context=context, timeout=OLLAMA_TIMEOUT)
        else:
            conn = http.client.HTTPConnection(host, port, timeout=OLLAMA_TIMEOUT)

        conn.request(
            "POST",
            "/api/generate",
            body=body,
            headers={"Content-Type": "application/json", "Accept": "application/json"}
        )
        resp = conn.getresponse()

        if resp.status != 200:
            logger.warning(f"[Ollama] Status HTTP {resp.status}: {resp.reason}")
            conn.close()
            return ""

        full_text = []
        for line in resp:
            if not line.strip():
                continue
            try:
                chunk = json.loads(line.decode("utf-8"))
                if chunk.get("response"):
                    full_text.append(chunk["response"])
                if chunk.get("done"):
                    break
            except json.JSONDecodeError:
                continue

        conn.close()
        result = "".join(full_text).strip()
        logger.info(f"[Ollama] Geração com sucesso ({len(result)} chars) via {target_url} [{target_model}]")
        return result

    except (socket.timeout, ConnectionRefusedError, OSError) as e:
        logger.warning(f"[Ollama] Falha de conexão com {target_url}: {e}")
        return ""
    except Exception as e:
        logger.error(f"[Ollama] Erro inesperado: {type(e).__name__}: {e}")
        return ""


def _call_gemini(
    prompt: str,
    system: str = "",
    temperature: float = 0.7,
    api_key: Optional[str] = None,
    model: Optional[str] = None
) -> str:
    """
    Chama a API do Google Gemini Cloud (Gemma / Gemini 1.5 / 2.0).
    Funciona 100% em produção no Hugging Face Space ou Vercel.
    """
    key = api_key or os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY")
    if not key:
        return ""

    target_model = model or DEFAULT_GEMINI_MODEL
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{target_model}:generateContent?key={key}"

    contents = []
    if system:
        contents.append({"role": "user", "parts": [{"text": f"[Instruções Pedagógicas do Sistema]:\n{system}"}]})
        contents.append({"role": "model", "parts": [{"text": "Entendido. Atuarei com excelência pedagógica alinhada à BNCC."}]})
    contents.append({"role": "user", "parts": [{"text": prompt}]})

    payload = {
        "contents": contents,
        "generationConfig": {
            "temperature": temperature,
            "maxOutputTokens": 2048
        }
    }
    body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=body,
        headers={"Content-Type": "application/json"},
        method="POST"
    )

    try:
        with urllib.request.urlopen(req, timeout=40) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            candidates = data.get("candidates", [])
            if candidates:
                parts = candidates[0].get("content", {}).get("parts", [])
                if parts:
                    text = parts[0].get("text", "").strip()
                    logger.info(f"[Gemini Cloud] Geração concluída ({len(text)} chars) com modelo {target_model}")
                    return text
            return ""
    except Exception as e:
        logger.warning(f"[Gemini Cloud] Erro na requisição: {e}")
        return ""


def _call_groq(
    prompt: str,
    system: str = "",
    temperature: float = 0.7,
    api_key: Optional[str] = None,
    model: str = "llama-3.3-70b-versatile"
) -> str:
    """
    Chama a API Groq.
    """
    key = api_key or os.getenv("GROQ_API_KEY")
    if not key:
        return ""

    url = "https://api.groq.com/openai/v1/chat/completions"
    messages = []
    if system:
        messages.append({"role": "system", "content": system})
    messages.append({"role": "user", "content": prompt})

    payload = {
        "model": model,
        "messages": messages,
        "max_completion_tokens": 2048,
        "temperature": temperature
    }
    body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=body,
        headers={
            "Content-Type": "application/json",
            "Authorization": f"Bearer {key}"
        },
        method="POST"
    )

    try:
        with urllib.request.urlopen(req, timeout=45) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            text = data.get("choices", [{}])[0].get("message", {}).get("content", "").strip()
            logger.info(f"[Groq API] Geração concluída ({len(text)} chars)")
            return text
    except Exception as e:
        logger.warning(f"[Groq API] Erro: {e}")
        return ""


def _execute_universal_ai(
    prompt: str,
    system: str = "",
    temperature: float = 0.7,
    provider: str = "auto",
    gemini_key: Optional[str] = None,
    groq_key: Optional[str] = None
) -> tuple[str, str]:
    """
    Orquestrador de IA Fixo:
    1. Tenta SEMPRE o Gemini Cloud (Principal)
    2. Se falhar, faz fallback automático para o Groq (Llama 3.3)
    Retorna (texto_gerado, nome_do_motor_usado).
    """
    # 1. Tenta Gemini Cloud primeiro
    res = _call_gemini(prompt, system, temperature, api_key=gemini_key)
    if res:
        return res, f"gemini/{DEFAULT_GEMINI_MODEL}"

    # 2. Fallback para Groq se o Gemini falhou ou não retornou nada
    logger.info("[Orquestrador] Gemini falhou. Fazendo fallback para Groq.")
    res = _call_groq(prompt, system, temperature, api_key=groq_key)
    if res:
        return res, "groq/llama-3.3-70b-versatile"

    return "", "fallback/deterministic_bncc"


def _ollama_available(base_url: Optional[str] = None, model: Optional[str] = None) -> tuple[bool, list[str]]:
    """Verifica rapidamente se o Ollama está acessível e lista os modelos."""
    target_url = str(base_url).rstrip("/") if isinstance(base_url, str) and base_url else DEFAULT_OLLAMA_URL.rstrip("/")
    target_model = str(model) if isinstance(model, str) and model else DEFAULT_OLLAMA_MODEL
    try:
        req = urllib.request.Request(f"{target_url}/api/tags", method="GET")
        with urllib.request.urlopen(req, timeout=4) as r:
            data = json.loads(r.read().decode())
            models = [m["name"] for m in data.get("models", [])]
            available = any(target_model in m for m in models) or len(models) > 0
            return available, models
    except Exception as e:
        logger.warning(f"[Ollama] _ollama_available falhou em {target_url}: {type(e).__name__} - {e}")
        return False, []


# Importa o módulo do bncc_mcp e motor de busca semântica
from bncc_mcp.server import REGISTROS, _INDICE, _norm
from bncc_mcp.semantic_search import get_semantic_engine, BNCCSemanticEngine, normalize_text, expand_query_semantics

app = FastAPI(title="BNCC Explorer & AI Lesson Planner API", version="1.1.0")

# CORS Middleware para suporte a todos os domínios de preview/prod na Vercel
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/api/health")
def health_check():
    """Health check rápido para Vercel Serverless Function."""
    return {
        "status": "healthy",
        "app": "EduPlan AI",
        "total_skills": len(REGISTROS),
        "environment": "vercel" if os.getenv("VERCEL") else "local"
    }

STATIC_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "static")
os.makedirs(STATIC_DIR, exist_ok=True)


class GenerateObjectivesRequest(BaseModel):
    skill_codes: List[str]
    theme: Optional[str] = ""
    target_grade: Optional[str] = "Ensino Fundamental"
    subject: Optional[str] = ""
    ai_provider: Optional[str] = "auto"
    ollama_url: Optional[str] = None
    ollama_model: Optional[str] = None
    gemini_key: Optional[str] = None
    hf_token: Optional[str] = None
    document_id: Optional[str] = None
    document_text: Optional[str] = None
    filename: Optional[str] = None


class GeneratePlanRequest(BaseModel):
    skill_codes: List[str]
    target_grade: Optional[str] = "Ensino Fundamental"
    duration: Optional[str] = "2 aulas (100 min)"
    methodology: Optional[str] = "metodologias_ativas" # 'metodologias_ativas', 'investigativa', 'gamificada_maker', 'expositiva_dialogada'
    custom_instructions: Optional[str] = ""
    classroom_description: Optional[str] = ""
    curated_objectives: Optional[str] = ""
    document_id: Optional[str] = None
    document_text: Optional[str] = None
    filename: Optional[str] = None
    ai_provider: Optional[str] = "auto" # 'auto', 'ollama', 'gemini', 'huggingface'
    ollama_url: Optional[str] = None
    ollama_model: Optional[str] = None
    gemini_key: Optional[str] = None
    hf_token: Optional[str] = None


class RefinePlanRequest(BaseModel):
    current_plan: Dict[str, Any]
    refinement_type: str # 'more_practical', 'inclusion_aee', 'adjust_time', 'formative_eval', 'custom'
    custom_prompt: Optional[str] = ""
    ai_provider: Optional[str] = "auto"
    ollama_url: Optional[str] = None
    ollama_model: Optional[str] = None
    gemini_key: Optional[str] = None
    hf_token: Optional[str] = None


class TestAIConnectionRequest(BaseModel):
    provider: str = "gemini" # 'gemini', 'groq'
    gemini_key: Optional[str] = None
    groq_key: Optional[str] = None


def _match_ano_custom(rec: dict, ano_filtro: str) -> bool:
    """Valida se o registro da BNCC corresponde ao filtro de ano/faixa selecionado."""
    if not ano_filtro:
        return True

    rec_etapa = rec.get("etapa", "")
    rec_ano = str(rec.get("ano_ou_faixa", "")).strip()
    norm_rec_ano = _norm(rec_ano)

    if ano_filtro == "EI_BEBES":
        return rec_etapa == "Educação Infantil" and "bebe" in norm_rec_ano
    if ano_filtro == "EI_BEM_PEQUENAS":
        return rec_etapa == "Educação Infantil" and "bem pequena" in norm_rec_ano
    if ano_filtro == "EI_PEQUENAS":
        return rec_etapa == "Educação Infantil" and "pequena" in norm_rec_ano and "bem pequena" not in norm_rec_ano

    if ano_filtro in ("EM_TODOS", "EM01", "EM02", "EM03"):
        return rec_etapa == "Ensino Médio"

    if ano_filtro == "EF_INICIAIS":
        if rec_etapa != "Ensino Fundamental":
            return False
        return rec_ano in ("01", "02", "03", "04", "05", "12", "35", "15", "1-5", "1-5 (Anos Iniciais)")

    if ano_filtro == "EF_FINAIS":
        if rec_etapa != "Ensino Fundamental":
            return False
        return rec_ano in ("06", "07", "08", "09", "67", "89", "69", "6-9", "6-9 (Anos Finais)")

    if ano_filtro.startswith("EF") and len(ano_filtro) == 4 and ano_filtro[2:].isdigit():
        if rec_etapa != "Ensino Fundamental":
            return False
        alvo = int(ano_filtro[2:])
        digitos = re.sub(r"\D", "", rec_ano)
        if not digitos:
            return False
        if len(digitos) == 2 and digitos[0] != "0" and int(digitos[0]) < int(digitos[1]):
            return int(digitos[0]) <= alvo <= int(digitos[1])
        return int(digitos) == alvo

    if ano_filtro in ("12", "35", "67", "89", "15", "69"):
        return rec_ano == ano_filtro or ano_filtro in rec_ano

    alvo_num = re.sub(r"\D", "", str(ano_filtro))
    digitos_rec = re.sub(r"\D", "", rec_ano)
    if not alvo_num or not digitos_rec:
        return ano_filtro in rec_ano
    alvo = int(alvo_num)
    if len(digitos_rec) == 2 and digitos_rec[0] != "0" and int(digitos_rec[0]) < int(digitos_rec[1]):
        return int(digitos_rec[0]) <= alvo <= int(digitos_rec[1])
    return int(digitos_rec) == alvo


def _filtra_custom(recs, etapa="", componente="", ano="", apenas_foco=False):
    ne, nc = _norm(etapa), _norm(componente)
    out = []
    for r in recs:
        if apenas_foco and not r.get("em_foco"):
            continue
        if ne and ne not in _norm(r.get("etapa", "")):
            continue
        if nc and nc not in _norm(r.get("componente", "") + " " + r.get("area", "")):
            continue
        if not _match_ano_custom(r, ano):
            continue
        out.append(r)
    return out


@app.get("/api/stats")
def get_stats():
    """Retorna estatísticas do acervo da BNCC."""
    por_etapa = collections.Counter(r.get("etapa", "Outros") for r in REGISTROS.values())
    por_componente = collections.Counter(
        r.get("componente") or r.get("area") or "Outros" for r in REGISTROS.values()
    )
    foco_total = sum(1 for r in REGISTROS.values() if r.get("em_foco"))
    foco_por_componente = collections.Counter(
        r.get("componente", "Outros") for r in REGISTROS.values() if r.get("em_foco")
    )
    computacao_total = sum(1 for r in REGISTROS.values() if r.get("codigo", "").startswith("EF") and "CO" in r.get("codigo", ""))

    return {
        "total_habilidades": len(REGISTROS),
        "por_etapa": dict(por_etapa),
        "por_componente": dict(por_componente),
        "em_foco_total": foco_total,
        "em_foco_por_componente": dict(foco_por_componente),
        "computacao_total": computacao_total
    }


@app.get("/api/filters")
def get_filters(response: Response):
    """Retorna opções dinâmicas para os filtros de busca com Edge Cache."""
    response.headers["Cache-Control"] = "public, max-age=3600, s-maxage=86400, stale-while-revalidate=86400"
    etapas = sorted(list({r.get("etapa") for r in REGISTROS.values() if r.get("etapa")}))
    componentes = sorted(list({
        (r.get("componente") or r.get("area") or "").strip()
        for r in REGISTROS.values()
        if (r.get("componente") or r.get("area"))
    }))

    anos_grupos = [
        {
            "grupo": "Ensino Fundamental - Anos Iniciais",
            "opcoes": [
                {"valor": "EF01", "label": "1º Ano do Ensino Fundamental"},
                {"valor": "EF02", "label": "2º Ano do Ensino Fundamental"},
                {"valor": "EF03", "label": "3º Ano do Ensino Fundamental"},
                {"valor": "EF04", "label": "4º Ano do Ensino Fundamental"},
                {"valor": "EF05", "label": "5º Ano do Ensino Fundamental"},
                {"valor": "EF_INICIAIS", "label": "1º ao 5º Ano (Todos os Anos Iniciais)"},
                {"valor": "12", "label": "1º e 2º Anos (Bloco de Alfabetização)"},
                {"valor": "35", "label": "3º ao 5º Ano"}
            ]
        },
        {
            "grupo": "Ensino Fundamental - Anos Finais",
            "opcoes": [
                {"valor": "EF06", "label": "6º Ano do Ensino Fundamental"},
                {"valor": "EF07", "label": "7º Ano do Ensino Fundamental"},
                {"valor": "EF08", "label": "8º Ano do Ensino Fundamental"},
                {"valor": "EF09", "label": "9º Ano do Ensino Fundamental"},
                {"valor": "EF_FINAIS", "label": "6º ao 9º Ano (Todos os Anos Finais)"},
                {"valor": "67", "label": "6º e 7º Anos"},
                {"valor": "89", "label": "8º e 9º Anos"}
            ]
        },
        {
            "grupo": "Ensino Médio",
            "opcoes": [
                {"valor": "EM_TODOS", "label": "Ensino Médio - 1º ao 3º Ano (Geral / Itinerários)"},
                {"valor": "EM01", "label": "1º Ano do Ensino Médio"},
                {"valor": "EM02", "label": "2º Ano do Ensino Médio"},
                {"valor": "EM03", "label": "3º Ano do Ensino Médio"}
            ]
        },
        {
            "grupo": "Educação Infantil",
            "opcoes": [
                {"valor": "EI_BEBES", "label": "Bebês (0 a 1 ano e 6 meses)"},
                {"valor": "EI_BEM_PEQUENAS", "label": "Crianças bem pequenas (1 ano e 7m a 3 anos e 11m)"},
                {"valor": "EI_PEQUENAS", "label": "Crianças pequenas (4 anos a 5 anos e 11m)"}
            ]
        }
    ]

    return {
        "etapas": etapas,
        "componentes": componentes,
        "anos_grupos": anos_grupos
    }


@app.get("/api/semantic-search")
def semantic_search_endpoint(
    response: Response,
    q: str = Query(..., min_length=1, description="Consulta semântica, tema pedagógico ou código BNCC"),
    etapa: str = Query("", description="Filtro por etapa"),
    componente: str = Query("", description="Filtro por componente"),
    ano: str = Query("", description="Filtro por ano"),
    apenas_foco: bool = Query(False, description="Apenas Mapa de Foco"),
    apenas_computacao: bool = Query(False, description="Apenas Computação"),
    apenas_rn_comp: bool = Query(False, description="Apenas RN-COMP"),
    limit: int = Query(20, ge=1, le=100, description="Limite máximo de resultados"),
    min_score: float = Query(0.05, ge=0.0, le=1.0, description="Pontuação mínima de relevância")
):
    """Busca semântica pedagógica de alta velocidade com indexação vetorial TF-IDF n-grams e similaridade de cosseno."""
    response.headers["Cache-Control"] = "public, max-age=1800, s-maxage=86400, stale-while-revalidate=86400"
    
    cands = _filtra_custom(REGISTROS.values(), etapa=etapa, componente=componente, ano=ano, apenas_foco=apenas_foco)
    if apenas_computacao:
        cands = [r for r in cands if "CO" in r.get("codigo", "") or r.get("componente") == "Computação"]
    if apenas_rn_comp:
        cands = [r for r in cands if "RN-COMP" in r.get("codigo", "") or r.get("tag") == "Diretrizes do RN"]

    engine = get_semantic_engine(REGISTROS)
    search_res = engine.search(
        query=q,
        candidates=cands,
        limit=limit,
        min_score=min_score,
        boost_exact_code=True
    )
    return search_res


@app.get("/api/skills")
def search_skills(
    response: Response,
    q: str = Query("", description="Termo de busca"),
    etapa: str = Query("", description="Filtro por etapa"),
    componente: str = Query("", description="Filtro por componente"),
    ano: str = Query("", description="Filtro por ano"),
    apenas_foco: bool = Query(False, description="Apenas Mapa de Foco"),
    apenas_computacao: bool = Query(False, description="Apenas Computação"),
    apenas_rn_comp: bool = Query(False, description="Apenas RN-COMP"),
    page: int = Query(1, ge=1, description="Número da página"),
    page_size: int = Query(18, ge=1, le=100, description="Itens por página")
):
    """Busca e filtra habilidades com ranking semântico vetorial, paginação rápida e Edge Caching."""
    response.headers["Cache-Control"] = "public, max-age=1800, s-maxage=86400, stale-while-revalidate=86400"
    cands = _filtra_custom(REGISTROS.values(), etapa=etapa, componente=componente, ano=ano, apenas_foco=apenas_foco)
    
    if apenas_computacao:
        cands = [r for r in cands if "CO" in r.get("codigo", "") or r.get("componente") == "Computação"]
        
    if apenas_rn_comp:
        cands = [r for r in cands if "RN-COMP" in r.get("codigo", "") or r.get("tag") == "Diretrizes do RN"]

    if q and q.strip():
        engine = get_semantic_engine(REGISTROS)
        search_res = engine.search(
            query=q.strip(),
            candidates=cands,
            limit=0,  # Retorna todos os candidatos ordenados por relevância para paginação
            min_score=0.01,
            boost_exact_code=True
        )
        cands = search_res.get("results", [])
    else:
        cands = [dict(r, semantic_score=1.0) for r in cands]
        cands.sort(key=lambda r: r["codigo"])

    total = len(cands)
    total_pages = (total + page_size - 1) // page_size if total > 0 else 1
    
    start = (page - 1) * page_size
    end = start + page_size
    paginated = cands[start:end]

    return {
        "total": total,
        "page": page,
        "page_size": page_size,
        "total_pages": total_pages,
        "items": paginated
    }


@app.get("/api/skill/{codigo}")
@app.get("/api/skills/{codigo}")
def get_skill(codigo: str, response: Response):
    """Retorna detalhes completos de uma habilidade com Edge Cache."""
    response.headers["Cache-Control"] = "public, max-age=3600, s-maxage=86400, stale-while-revalidate=86400"
    cod = codigo.strip()
    # Busca direta
    rec = REGISTROS.get(cod) or REGISTROS.get(cod.upper())
    if not rec:
        # Busca case-insensitive
        cod_upper = cod.upper()
        for k, v in REGISTROS.items():
            if k.upper() == cod_upper:
                return v
        raise HTTPException(status_code=404, detail=f"Habilidade '{cod}' não encontrada.")
    return rec


# Dicionário de Expansão Semântica Pedagógica
_CONCEPT_GRAPH = {
    "sustentabilidade": ["meio ambiente", "reciclagem", "ecologia", "biodiversidade", "recursos naturais", "poluição", "desenvolvimento sustentavel", "clima", "consumo consciente", "pegada de carbono", "preservacao", "energia limpa", "ecossistema"],
    "fake news": ["desinformacao", "noticias falsas", "checagem de fatos", "midias digitais", "fontes confiaveis", "pensamento critico", "discurso de odio", "veracidade", "critica textual", "leitura critica", "jornalismo", "propaganda"],
    "pensamento computacional": ["algoritmo", "programacao", "decomposicao", "reconhecimento de padroes", "abstracao", "automacao", "logica", "computacao", "fluxograma", "codigo", "robotica", "resolucao de problemas"],
    "educacao financeira": ["dinheiro", "orcamento", "poupanca", "consumo", "juros", "porcentagem", "planejamento financeiro", "economia", "investimento", "despesas", "educacao para o consumo", "lucro", "preco"],
    "fracoes": ["fracao", "numeros racionais", "partes do todo", "equivalencia", "simplificacao", "denominador", "numerador", "razao", "proporcao", "divisao", "porcentagem", "decimal"],
    "inteligencia artificial": ["ia", "aprendizado de maquina", "algoritmos", "automacao", "dados", "redes neurais", "etica digital", "processamento de dados", "transformacao digital", "modelos", "reconhecimento"],
    "mudancas climaticas": ["aquecimento global", "efeito estufa", "emissoes de carbono", "clima", "temperatura global", "desmatamento", "fenomenos meteorologicos", "sustentabilidade", "acordo de paris", "energia renovavel"],
    "argumentacao": ["debate", "tese", "ponto de vista", "contra-argumento", "retorica", "discurso", "opiniao", "persuasao", "artigo de opiniao", "fundamentacao", "dialogo", "etica"],
    "geometria": ["formas geometricas", "angulos", "poligonos", "area", "perimetro", "volume", "tridimensional", "plano cartesiano", "espacial", "simetria", "congruencia", "triangulos"],
    "genetica": ["dna", "rna", "hereditariedade", "genes", "evolucao", "celula", "mutacao", "selecao natural", "biologia molecular", "cromossomos", "biotecnologia", "organismos"],
    "democracia": ["cidadania", "direitos humanos", "constituicao", "voto", "sociedade", "participacao social", "leis", "igualdade", "pluralismo", "politica", "estado de direito", "etica"],
    "inclusao": ["acessibilidade", "diversidade", "empatia", "direitos humanos", "diferencas", "respeito", "equidade", "necessidades especiais", "integracao", "convivencia"],
    "probabilidade": ["estatistica", "amostragem", "chances", "eventos aleatorios", "frequencia", "graficos e tabelas", "media", "mediana", "analise de dados", "incerteza"],
    "poesia": ["rimas", "metrica", "versos", "estrofes", "figuras de linguagem", "sonoridade", "expressao poetica", "literatura", "musicalidade", "leitura expressiva"]
}

def _calc_semantic_match(query: str, skill: dict) -> float:
    """Calcula a similaridade semântica de uma habilidade em relação à busca (0.0 a 1.0)."""
    norm_q = _norm(query)
    if not norm_q:
        return 0.0
    
    # Busca exata de código
    cod_norm = _norm(skill.get("codigo", ""))
    if norm_q in cod_norm:
        return 0.99
    
    # Expansão semântica
    expanded_terms = set(norm_q.split())
    for concept, syns in _CONCEPT_GRAPH.items():
        if concept in norm_q or any(s in norm_q for s in syns):
            expanded_terms.add(concept)
            for s in syns:
                expanded_terms.add(s)
                
    hab_norm = _norm(skill.get("habilidade", ""))
    obj_norm = _norm(skill.get("objeto_conhecimento", ""))
    und_norm = _norm(skill.get("unidade_tematica", ""))
    cmp_norm = _norm(skill.get("componente", ""))
    eix_norm = _norm(skill.get("eixo", ""))
    full_text = f"{cod_norm} {hab_norm} {obj_norm} {und_norm} {cmp_norm} {eix_norm}"
    
    raw_terms = norm_q.split()
    matched_raw = sum(1 for t in raw_terms if t in full_text)
    raw_ratio = matched_raw / max(1, len(raw_terms))
    
    matched_exp = sum(1 for t in expanded_terms if t in full_text)
    exp_ratio = matched_exp / max(1, len(expanded_terms))
    
    # Bônus por posição e campo
    field_bonus = 0.0
    if any(t in hab_norm for t in raw_terms):
        field_bonus += 0.20
    if any(t in obj_norm for t in raw_terms):
        field_bonus += 0.15
    if any(t in und_norm for t in raw_terms):
        field_bonus += 0.10
    if any(t in cmp_norm for t in raw_terms):
        field_bonus += 0.10
        
    score = (raw_ratio * 0.55) + (exp_ratio * 0.25) + field_bonus
    # Normaliza entre 0.60 e 0.98 quando há match relevante
    if score > 0.15:
        scaled = min(0.98, 0.65 + (score * 0.33))
        return round(scaled, 4)
    elif score > 0:
        return round(min(0.64, 0.50 + score), 4)
    return 0.0


@app.get("/api/semantic-search")
@app.post("/api/semantic-search")
def semantic_search(
    response: Response,
    q: str = Query("", description="Termo ou conceito pedagógico"),
    etapa: str = Query("", description="Filtro por etapa"),
    componente: str = Query("", description="Filtro por componente"),
    ano: str = Query("", description="Filtro por ano"),
    apenas_foco: bool = Query(False, description="Apenas Mapa de Foco"),
    apenas_computacao: bool = Query(False, description="Apenas Computação"),
    apenas_rn_comp: bool = Query(False, description="Apenas RN-COMP"),
    page: int = Query(1, ge=1, description="Número da página"),
    page_size: int = Query(18, ge=1, le=100, description="Itens por página")
):
    """Busca semântica inteligente de habilidades da BNCC com IA Pedagógica e pontuação de similaridade."""
    response.headers["Cache-Control"] = "public, max-age=1800, s-maxage=86400, stale-while-revalidate=86400"
    cands = _filtra_custom(REGISTROS.values(), etapa=etapa, componente=componente, ano=ano, apenas_foco=apenas_foco)
    
    if apenas_computacao:
        cands = [r for r in cands if "CO" in r.get("codigo", "") or r.get("componente") == "Computação"]
    if apenas_rn_comp:
        cands = [r for r in cands if "RN-COMP" in r.get("codigo", "") or r.get("tag") == "Diretrizes do RN"]

    query_str = (q or "").strip()
    if query_str:
        scored = []
        for r in cands:
            score = _calc_semantic_match(query_str, r)
            if score > 0:
                item_copy = dict(r)
                item_copy["semantic_score"] = score
                item_copy["semanticMatch"] = int(score * 100)
                scored.append(item_copy)
        # Ordenar por maior pontuação semântica
        scored.sort(key=lambda x: (x["semantic_score"], x["codigo"]), reverse=True)
        cands = scored
    else:
        cands = [dict(r, semantic_score=0.0, semanticMatch=0) for r in cands]
        cands.sort(key=lambda r: r["codigo"])

    total = len(cands)
    total_pages = (total + page_size - 1) // page_size if total > 0 else 1
    start = (page - 1) * page_size
    end = start + page_size
    paginated = cands[start:end]

    return {
        "total": total,
        "page": page,
        "page_size": page_size,
        "total_pages": total_pages,
        "query": query_str,
        "semantic_active": bool(query_str),
        "items": paginated
    }


# ----------------------------------------------------------------------------
# AI Pedagogical Engine — Motor de Geração de Planos com Ollama (gemma3:4b)
# ----------------------------------------------------------------------------

import uuid
import io

try:
    import PyPDF2
except ImportError:
    PyPDF2 = None

rag_documents = {}


def _generate_learning_objectives(
    skills_data: List[dict],
    theme: str = "",
    target_grade: str = "Ensino Fundamental",
    subject: str = "",
    provider: str = "auto",
    ollama_url: Optional[str] = None,
    ollama_model: Optional[str] = None,
    gemini_key: Optional[str] = None,
    hf_token: Optional[str] = None
) -> List[str]:
    """Gera objetivos de aprendizagem claros e contextuais para a aula."""
    skill_lines = []
    for s in skills_data:
        skill_lines.append(f"- [{s.get('codigo','')}] {s.get('habilidade','')}")
    skills_block = "\n".join(skill_lines)

    prompt = f"""Você é um especialista em pedagogia e currículo escolar brasileiro alinhado à BNCC.
Com base nos dados a seguir:
- Tema da Aula: {theme or "Geral"}
- Componente Curricular: {subject or "Geral"}
- Etapa/Ano: {target_grade or "Ensino Fundamental"}
- Habilidades BNCC:
{skills_block}

Gere exatamente 2 a 3 Objetivos de Aprendizagem claros, mensuráveis e específicos para os estudantes, usando o padrão:
- Os estudantes serão capazes de [verbo/ação cognitiva]...
- Os estudantes conseguirão [análise/compreensão/aplicação]...

Retorne APENAS um JSON válido com esta chave:
{{"objectives": ["- Os estudantes serão capazes de ...", "- Os estudantes conseguirão ..."]}}
Sem texto introdutório e sem markdown externo."""

    raw_response, engine = _execute_universal_ai(
        prompt=prompt,
        system="Você é um especialista em objetivos pedagógicos da BNCC. Retorne apenas JSON válido.",
        temperature=0.6,
        provider=provider,
        ollama_url=ollama_url,
        ollama_model=ollama_model,
        gemini_key=gemini_key,
        hf_token=hf_token
    )

    if raw_response:
        try:
            cleaned = raw_response.strip().replace("```json", "").replace("```JSON", "").replace("```", "").strip()
            parsed = json.loads(cleaned)
            if isinstance(parsed, dict) and "objectives" in parsed and isinstance(parsed["objectives"], list):
                return parsed["objectives"]
            elif isinstance(parsed, list):
                return parsed
        except Exception:
            pass

    # Fallback contextual de alta fidelidade
    primary = skills_data[0] if skills_data else {}
    hab = primary.get("habilidade", "")
    obj_conhecimento = primary.get("objeto_conhecimento", theme or "o tema da aula")
    
    return [
        f"- Os estudantes serão capazes de identificar as principais características e conceitos fundamentais de {theme or obj_conhecimento}, compreendendo suas relações e desdobramentos práticos.",
        f"- Os estudantes conseguirão analisar criticamente as causas, impactos e aplicações de {theme or obj_conhecimento}, relacionando os conhecimentos prévios ao contexto curricular."
    ]


def _build_lesson_plan_prompt(skills_data: List[dict], target_grade: str, duration: str,
                               methodology: str, custom_instructions: str = "",
                               classroom_description: str = "", curated_objectives: str = "",
                               rag_context: str = "") -> str:
    """Constrói o prompt pedagógico com a nova estrutura aprofundada de plano de aula."""
    primary_skill = skills_data[0] if skills_data else {}
    skill_lines = []
    for s in skills_data:
        skill_lines.append(
            f"- [{s.get('codigo','')}] {s.get('habilidade','')} "
            f"(Componente: {s.get('componente') or s.get('area','')}, "
            f"Eixo/UT: {s.get('unidade_tematica') or s.get('eixo','')}, "
            f"Objeto: {s.get('objeto_conhecimento','')})"
        )

    methodology_map = {
        "investigativa": "Investigativa (Investigação científica, descoberta guiada, experimentação e formulação de hipóteses)",
        "problematizadora": "Problematizadora (PBL - Aprendizagem Baseada em Problemas, situações-problema e estudos de caso)",
        "ativa": "Ativa (Sala de aula invertida, rotação por estações e aprendizagem entre pares)",
        "gamificada": "Gamificada (Gamificação educacional, desafios progressivos, missões e narrativas engajadoras)",
        "maker": "Maker (Cultura Maker, prototipagem prática, construção de artefatos e programação)",
        "colaborativa": "Colaborativa (Aprendizagem cooperativa, método Jigsaw, peer instruction e equipes com papéis definidos)",
        "hibrida_digital": "Híbrida e Digital (Ensino híbrido integrado, percursos multimodais e tecnologias digitais interativas)",
        "inclusiva_personalizada": "Inclusiva e Personalizada (DUA - Desenho Universal para a Aprendizagem, diferenciação pedagógica e trilhas personalizadas)",
        # Compatibilidade com chaves legadas
        "metodologias_ativas": "Ativa (Sala invertida, rotação e aprendizagem entre pares)",
        "gamificada_maker": "Maker e Gamificada",
        "expositiva_dialogada": "Expositiva-Dialogada com Mediação e Investigação"
    }
    method_name = methodology_map.get(methodology, methodology)

    skills_block = "\n".join(skill_lines)
    rag_block = ""
    if rag_context:
        rag_block = (
            f"\n\n### MATERIAL COMPLEMENTAR ANEXADO (RAG PEDAGÓGICO):\n"
            f"----------------------------------------\n"
            f"{rag_context[:8000]}\n"
            f"----------------------------------------\n"
            f"DIRETIVA MANDATÓRIA DE CONTEXTO: O professor forneceu o material anexo acima. Você DEVE obrigatoriamente "
            f"incorporar os experimentos, terminologias, dados e conceitos desse documento na 'visao_geral', nos 'materiais_necessarios' "
            f"e nas etapas detalhadas das 'atividades'!"
        )
    turma_block = f"\n- Características da Turma: {classroom_description}" if classroom_description else ""
    obj_block = f"\n- Objetivos Aprovados pelo Professor:\n{curated_objectives}" if curated_objectives else ""

    prompt = f"""Você é um especialista em planejamento pedagógico brasileiro, BNCC e didática inovadora.
Gere um PLANO DE AULA COMPLETO, PROFUNDO e EXTREMAMENTE DETALHADO em JSON válido alinhado às seguintes diretrizes:

### Habilidades BNCC:
{skills_block}

### Parâmetros da Aula:
- Nível de Ensino: {target_grade}
- Duração: {duration}
- Abordagem Metodológica: {method_name}
- Tema e Instruções: {custom_instructions or "Aprofundamento Curricular"}{turma_block}{obj_block}{rag_block}

### Estrutura Obrigatória do JSON de Saída:
Retorne APENAS um objeto JSON válido com a seguinte estrutura:

{{
  "serie_componente": "{target_grade}: {primary_skill.get('componente') or 'Componente Curricular'}",
  "title": "Título instigante e contextualizado (Ex: De Súditos a Cidadãos? A Transição para a República e seus Conflitos)",
  "visao_geral": "Parágrafo aprofundado explicando o que os alunos investigarão, fontes analisadas, tensões conceituais e conexão com o contexto social.",
  "materiais_necessarios": [
    "Item de material 1 com detalhes (ex: Cópias de charges da época retratando a Proclamação)",
    "Item de material 2 com fontes primárias ou secundárias",
    "Item de material 3 (cartões de estudo de caso, papel pardo, marcadores)"
  ],
  "preparacao_necessaria": [
    "Ação 1 de preparação (ex: Organizar a sala em grupos de quatro a cinco alunos para promover a colaboração)",
    "Ação 2 (ex: Selecionar e imprimir os documentos de fontes primárias que evidenciem os critérios de análise)",
    "Ação 3 (ex: Preparar um quadro comparativo coletivo para preenchimento na síntese)"
  ],
  "equivocos_comuns": [
    {{
      "equivoco": "Descrição da concepção errônea ou senso comum prévio dos alunos",
      "onde_abordar": "Atividade 1",
      "estrategias": "Estratégia e pergunta de facilitação para o professor intervir e desconstruir o equívoco"
    }},
    {{
      "equivoco": "Outro equívoco comum sobre o tema",
      "onde_abordar": "Atividade 2 ou 3",
      "estrategias": "Estratégia e dados para demonstrar a complexidade do assunto"
    }}
  ],
  "atividades": [
    {{
      "titulo": "Atividade 1: Nome da Atividade",
      "visao_geral": "Os alunos compreenderão que...",
      "descricao": "Passo a passo com 4 momentos: Apresente aos grupos..., Instrua os alunos a..., Facilite uma breve discussão com a pergunta..., Sintetize as respostas focando...",
      "equivoco_comum": "Equívoco específico a ser abordado e a intervenção do professor.",
      "diferenciacao": "Estratégia de diferenciação (ex: fornecer glossários, suporte visual, múltiplos formatos)."
    }},
    {{
      "titulo": "Atividade 2: Nome da Atividade",
      "visao_geral": "Os alunos analisarão...",
      "descricao": "Passo a passo com entrega de esquemas/documentos, criação em grupo, pergunta de aprofundamento e fechamento reflexivo.",
      "equivoco_comum": "Intervenção pedagógica para equívoco conceitual.",
      "diferenciacao": "Adaptação (ex: papéis atribuídos, trabalho em duplas)."
    }},
    {{
      "titulo": "Atividade 3: Nome da Atividade",
      "visao_geral": "Os estudantes conectarão...",
      "descricao": "Estudos de caso, criação de manchete ou produto pelos grupos, debate mediado e conexão final.",
      "equivoco_comum": "Intervenção para visão simplista do tema.",
      "diferenciacao": "Suporte multimodal e níveis variados de complexidade textual."
    }}
  ],
  "avaliacao": {{
    "tarefa": "Tarefa do Ticket de Saída: Os alunos devem escrever um breve parágrafo (5 a 8 linhas) respondendo à seguinte pergunta central...",
    "resposta_exemplar": "O aluno deve argumentar que... Deve citar mecanismos como... Além disso, deve mencionar..."
  }}
}}

IMPORTANTE: Retorne SOMENTE o JSON puro, sem comentários, sem blocos de texto externos."""
    return prompt


def _parse_ollama_plan_json(raw: str, skills_data: List[dict], target_grade: str,
                             duration: str, methodology: str) -> dict:
    """Tenta extrair JSON válido da resposta da IA."""
    text = raw.strip()
    for marker in ["```json", "```JSON", "```"]:
        text = text.replace(marker, "")
    text = text.strip()

    try:
        parsed = json.loads(text)
        return parsed
    except json.JSONDecodeError:
        pass

    match = re.search(r'\{[\s\S]*\}', text)
    if match:
        try:
            parsed = json.loads(match.group())
            return parsed
        except json.JSONDecodeError:
            pass

    logger.warning("[AI Engine] Falha no parse de JSON. Recorrendo ao motor determinístico.")
    return {}


def _generate_pedagogical_lesson_plan(
    skills_data: List[dict],
    target_grade: str,
    duration: str,
    methodology: str,
    custom_instructions: str = "",
    classroom_description: str = "",
    curated_objectives: str = "",
    rag_context: str = "",
    provider: str = "auto",
    ollama_url: Optional[str] = None,
    ollama_model: Optional[str] = None,
    gemini_key: Optional[str] = None,
    hf_token: Optional[str] = None
) -> dict:
    """
    Motor Pedagógico Universal: Gera planos no novo padrão curricular
    (Visão Geral, Materiais, Preparação, Equívocos Comuns, Atividades 1-2-3 com Diferenciação e Ticket de Saída).
    """
    primary_skill = skills_data[0] if skills_data else {}
    component = primary_skill.get("componente") or primary_skill.get("area") or "História / Geral"
    thematic_unit = primary_skill.get("unidade_tematica") or "Desenvolvimento Curricular"
    knowledge_obj = primary_skill.get("objeto_conhecimento") or "Conceitos Fundamentais"

    ai_generated = {}
    ai_engine = "fallback/deterministic_bncc"

    system_prompt = (
        "Você é um especialista em educação brasileira, BNCC e planejamento didático aprofundado. "
        "Responda estritamente em português do Brasil com um JSON válido."
    )
    prompt = _build_lesson_plan_prompt(
        skills_data=skills_data,
        target_grade=target_grade,
        duration=duration,
        methodology=methodology,
        custom_instructions=custom_instructions,
        classroom_description=classroom_description,
        curated_objectives=curated_objectives,
        rag_context=rag_context
    )

    raw_response, engine_name = _execute_universal_ai(
        prompt=prompt,
        system=system_prompt,
        temperature=0.72,
        provider=provider,
        ollama_url=ollama_url,
        ollama_model=ollama_model,
        gemini_key=gemini_key,
        hf_token=hf_token
    )

    if raw_response:
        ai_generated = _parse_ollama_plan_json(raw_response, skills_data, target_grade, duration, methodology)
        if ai_generated:
            ai_engine = engine_name

    # Identificação do plano
    header_ident = ai_generated.get("serie_componente") or f"{target_grade}: {component}"
    title = ai_generated.get("title") or f"{thematic_unit}: {knowledge_obj}"

    # Visão Geral
    visao_geral = (
        ai_generated.get("visao_geral")
        or f"Esta aula orienta os estudantes na investigação crítica e reflexão sobre {knowledge_obj or thematic_unit}, articulando os conceitos curriculares da habilidade {primary_skill.get('codigo', '')} a desafios práticos contemporâneos. Os alunos analisarão fontes e evidências para compreender as tensões, causas e consequências do tema, desenvolvendo autonomia e pensamento analítico."
    )

    # Materiais Necessários
    materiais = ai_generated.get("materiais_necessarios") or [
        f"Cópias de textos e fontes ilustrativas sobre {knowledge_obj or thematic_unit}.",
        "Cartões de estudo de caso e questões-guia para análise em pequenos grupos.",
        "Papel pardo, cartolinas, marcadores e folhas de anotação colaborativa."
    ]

    # Preparação Necessária
    preparacao = ai_generated.get("preparacao_necessaria") or [
        "Organizar a sala em grupos de quatro a cinco alunos para promover a colaboração ativa.",
        f"Selecionar previamente os documentos e fontes que evidenciem os pontos centrais de {knowledge_obj}.",
        "Preparar um quadro comparativo ou mural coletivo que será preenchido durante a síntese das atividades."
    ]

    # Equívocos Comuns
    equivocos = ai_generated.get("equivocos_comuns") or [
        {
            "equivoco": f"A ideia simplista de que {knowledge_obj} ocorreu de forma isolada ou sem tensões sociais.",
            "onde_abordar": "Atividade 1",
            "estrategias": "Pedir que os alunos identifiquem os múltiplos atores envolvidos e questionar: quais interesses estavam em jogo neste processo?"
        },
        {
            "equivoco": f"A crença de que as consequências de {thematic_unit} foram imediatas e homogêneas para toda a população.",
            "onde_abordar": "Atividade 3",
            "estrategias": "Apresentar dados e relatos de diferentes segmentos sociais, mediando a reflexão sobre continuidades e rupturas."
        }
    ]

    # Atividades Sequenciais Detalhadas
    atividades = ai_generated.get("atividades") or [
        {
            "titulo": f"Atividade 1: Investigação Inicial e Levantamento de Hipóteses",
            "visao_geral": f"Os alunos compreenderão os conceitos fundamentais de {knowledge_obj}, analisando documentos e fontes iniciais.",
            "descricao": "Apresente aos grupos uma fonte disparadora sobre o tema. Instrua os alunos a listar as características principais e identificar os protagonistas. Facilite uma breve discussão mediada com uma pergunta provocadora. Sintetize as respostas focando na estrutura conceitual.",
            "equivoco_comum": "Achar que o processo foi uniforme. O professor intervém apresentando critérios de exclusão ou contradições do período.",
            "diferenciacao": "Fornecer glossários com termos-chave e permitir registros visuais ou em tópicos."
        },
        {
            "titulo": f"Atividade 2: Mecanismos e Análise de Relações",
            "visao_geral": "Os alunos analisarão as relações de causa e efeito, compreendendo as estruturas e mecanismos em funcionamento.",
            "descricao": "Entregue esquemas ou infográficos aos grupos. Peça que desenhem um fluxograma ou mapa conceitual indicando as conexões. Aprofunde com a pergunta de facilitação sobre as causas estruturais. Finalize pedindo que identifiquem o impacto dessas dinâmicas.",
            "equivoco_comum": "Confundir causas secundárias com fatores determinantes. O professor destaca o papel das instituições e dos acordos.",
            "diferenciacao": "Utilizar a estratégia de papéis atribuídos no grupo e apoios gráficos organizadores."
        },
        {
            "titulo": f"Atividade 3: Conflitos, Resistências e Conexões Práticas",
            "visao_geral": "Os estudantes conectarão os conceitos teóricos às reações sociais e aplicações no mundo real.",
            "descricao": "Distribua estudos de caso específicos com breves dossiês. Desafie os alunos a criar uma manchete, síntese ou tomada de posição. Promova um debate rápido mediado. Conclua solicitando que cada grupo formule uma frase-síntese.",
            "equivoco_comum": "Ver os desdobramentos como fatos isolados. O professor questiona o que os diferentes casos tinham em comum.",
            "diferenciacao": "Oferecer materiais em múltiplos formatos (textos breves, tabelas e recursos visuais)."
        }
    ]

    # Avaliação / Ticket de Saída
    avaliacao = ai_generated.get("avaliacao") or {
        "tarefa": f"Os alunos devem escrever um breve parágrafo (5 a 8 linhas) respondendo: 'Como os conceitos estudados sobre {knowledge_obj} explicam os desafios e transformações observados? Justifique citando um mecanismo institucional e uma evidência prática.'",
        "resposta_exemplar": f"O aluno deve argumentar demonstrando domínio conceitual sobre {knowledge_obj}, citando os fatores determinantes e demonstrando como os diferentes grupos sociais foram impactados, justificando com evidências apresentadas durante as atividades."
    }

    return {
        "serie_componente": header_ident,
        "title": title,
        "tema": title,
        "disciplina": component,
        "serie": target_grade,
        "duration": duration,
        "duracao": duration,
        "methodology": methodology,
        "visao_geral": visao_geral,
        "materiais_necessarios": materiais,
        "preparacao_necessaria": preparacao,
        "equivocos_comuns": equivocos,
        "atividades": atividades,
        "avaliacao": avaliacao,
        "skills": skills_data,
        "habilidades": skills_data,
        "_ai_engine": ai_engine
    }


@app.get("/api/ai/status")
def ai_status(
    ollama_url: Optional[str] = Query(None, description="URL opcional do Ollama para testar"),
    ollama_model: Optional[str] = Query(None, description="Modelo opcional do Ollama")
):
    """Verifica o status dos múltiplos motores de IA disponíveis (Ollama Local/Túnel, Gemini Cloud, HF)."""
    target_url = str(ollama_url) if isinstance(ollama_url, str) and ollama_url else DEFAULT_OLLAMA_URL
    target_model = str(ollama_model) if isinstance(ollama_model, str) and ollama_model else DEFAULT_OLLAMA_MODEL

    available, models = _ollama_available(base_url=target_url, model=target_model)
    has_gemini = bool(os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY"))
    has_hf = bool(os.getenv("HF_TOKEN") or os.getenv("HUGGINGFACE_TOKEN"))

    return {
        "ollama_available": available,
        "ollama_url": target_url,
        "ollama_model": target_model,
        "models_installed": models,
        "gemini_cloud_available": has_gemini,
        "huggingface_available": has_hf,
        "recommended_provider": "ollama" if available else ("gemini" if has_gemini else "auto"),
        "status": "ready"
    }


@app.post("/api/ai/test-connection")
def test_ai_connection(req: TestAIConnectionRequest):
    """Testa em tempo real a conectividade com o motor de IA selecionado (Ollama, Gemini ou HF)."""
    start_time = time.time()
    
    if req.provider == "gemini":
        key = req.gemini_key or os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY")
        if not key:
            return {
                "success": False,
                "provider": "gemini",
                "message": "Nenhuma chave de API do Google Gemini fornecida."
            }
        test_res = _call_gemini("Responda apenas: OK", system="Teste de conectividade.", api_key=key)
        latency = round((time.time() - start_time) * 1000, 1)
        if test_res:
            return {
                "success": True,
                "provider": "gemini",
                "model": DEFAULT_GEMINI_MODEL,
                "latency_ms": latency,
                "message": "Conexão com Google Gemini Cloud estabelecida com sucesso!"
            }
        else:
            return {
                "success": False,
                "provider": "gemini",
                "message": "Falha ao autenticar com a Google Gemini API. Verifique sua chave."
            }

    elif req.provider == "groq":
        key = req.groq_key or os.getenv("GROQ_API_KEY")
        if not key:
            return {
                "success": False,
                "provider": "groq",
                "message": "Nenhuma chave de API da Groq fornecida."
            }
        test_res = _call_groq("Diga OK", system="Teste", api_key=key)
        latency = round((time.time() - start_time) * 1000, 1)
        if test_res:
            return {
                "success": True,
                "provider": "groq",
                "model": "llama-3.3-70b-versatile",
                "latency_ms": latency,
                "message": "Conexão com Groq estabelecida com sucesso!"
            }
        else:
            return {
                "success": False,
                "provider": "groq",
                "message": "Falha ao consultar a Groq API. Verifique seu Token."
            }

    return {
        "success": True,
        "provider": "auto",
        "message": "Modo Automático Multi-Provedor pronto."
    }


@app.post("/api/ai/upload-context")
async def upload_context(file: UploadFile = File(...)):
    doc_id = str(uuid.uuid4())
    content_text = ""
    try:
        content_bytes = await file.read()
        if file.filename.lower().endswith(".pdf"):
            if PyPDF2:
                pdf_reader = PyPDF2.PdfReader(io.BytesIO(content_bytes))
                for page in pdf_reader.pages:
                    content_text += (page.extract_text() or "") + "\n"
            else:
                content_text = "PyPDF2 não instalado. Arquivo: " + file.filename
        else:
            content_text = content_bytes.decode("utf-8", errors="ignore")
        
        extracted_snippet = content_text[:8000]
        rag_documents[doc_id] = {
            "filename": file.filename,
            "text": extracted_snippet
        }
        return {
            "status": "success",
            "doc_id": doc_id,
            "filename": file.filename,
            "chars": len(content_text),
            "text": extracted_snippet
        }
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.post("/api/ai/generate-objectives")
def generate_ai_objectives(req: GenerateObjectivesRequest):
    """Endpoint para geração prévia de Objetivos de Aprendizagem com IA."""
    if not req.skill_codes:
        raise HTTPException(status_code=400, detail="Selecione ao menos uma habilidade.")

    skills_data = []
    for cod in req.skill_codes:
        rec = REGISTROS.get(cod.strip().upper())
        if rec:
            skills_data.append(rec)

    if not skills_data:
        raise HTTPException(status_code=404, detail="Habilidades selecionadas não foram encontradas.")

    objectives = _generate_learning_objectives(
        skills_data=skills_data,
        theme=req.theme or "",
        target_grade=req.target_grade or "Ensino Fundamental",
        subject=req.subject or "",
        provider=req.ai_provider or "auto",
        ollama_url=req.ollama_url,
        ollama_model=req.ollama_model,
        gemini_key=req.gemini_key,
        hf_token=req.hf_token
    )

    return {
        "status": "success",
        "objectives": objectives,
        "raw_text": "\n".join(objectives)
    }


@app.post("/api/ai/generate-lesson-plan")
def generate_ai_lesson_plan(req: GeneratePlanRequest):
    """Endpoint universal que orquestra a geração via Ollama, Gemini, Hugging Face ou Fallback."""
    if not req.skill_codes:
        raise HTTPException(status_code=400, detail="Selecione ao menos uma habilidade para gerar o plano.")

    skills_data = []
    for cod in req.skill_codes:
        rec = REGISTROS.get(cod.strip().upper())
        if rec:
            skills_data.append(rec)

    if not skills_data:
        raise HTTPException(status_code=404, detail="Habilidades selecionadas não foram encontradas.")

    # Injeção RAG Stateless Resiliente
    rag_context = ""
    if getattr(req, "document_text", None):
        fname = getattr(req, "filename", None) or "documento_anexo"
        rag_context = f"[Documento Anexo: {fname}]\n{req.document_text[:8000]}"
    else:
        doc_id = getattr(req, "document_id", None)
        if doc_id and doc_id in rag_documents:
            doc = rag_documents[doc_id]
            rag_context = f"[Documento Anexo: {doc['filename']}]\n{doc['text']}"

    plan = _generate_pedagogical_lesson_plan(
        skills_data=skills_data,
        target_grade=req.target_grade or "Ensino Fundamental",
        duration=req.duration or "2 aulas (100 min)",
        methodology=req.methodology or "metodologias_ativas",
        custom_instructions=req.custom_instructions or "",
        classroom_description=req.classroom_description or "",
        curated_objectives=req.curated_objectives or "",
        rag_context=rag_context,
        provider=req.ai_provider or "auto",
        ollama_url=req.ollama_url,
        ollama_model=req.ollama_model,
        gemini_key=req.gemini_key,
        hf_token=req.hf_token
    )

    return {"status": "success", "plan": plan, "ai_engine": plan.get("_ai_engine", "unknown")}


@app.post("/api/ai/refine-lesson-plan")
@app.post("/api/ai/refine-plan")
def refine_ai_lesson_plan(req: RefinePlanRequest):
    """Aplica refinamento iterativo no plano de aula existente via loop de prompt."""
    plan = req.current_plan
    refinement = req.refinement_type
    prompt = (req.custom_prompt or "").strip()

    if refinement == "more_practical":
        plan["timeline"][1]["descricao"] = (
            "Dinâmica prática e mão na massa: os estudantes realizam um desafio gamificado ou experimento prático com materiais táteis/digitais, aplicando os conceitos de forma autônoma e registrando evidências em grupo."
        )
        plan["resources"].append("Materiais manipuláveis de apoio e fichas de desafios práticos gamificados")

    elif refinement == "inclusion_aee":
        plan["inclusion"]["estrategias"].extend([
            "Uso de tecnologia assistiva, fontes ampliadas e alto contraste nos materiais impressos.",
            "Instruções visuais estruturadas com rotina clara passo a passo.",
            "Adaptação curricular com foco nas aprendizagens essenciais sem sobrecarga cognitiva."
        ])

    elif refinement == "adjust_time":
        plan["duration"] = "1 aula (50 min)"
        plan["timeline"] = [
            {"fase": "1. Abertura e Sondagem", "tempo": "10 min", "descricao": "Problematização rápida e ativação de conhecimentos prévios com questão-chave."},
            {"fase": "2. Atividade Prática Focal", "tempo": "25 min", "descricao": "Atividade em duplas direcionada diretamente à habilidade prioritária."},
            {"fase": "3. Fechamento e Síntese", "tempo": "15 min", "descricao": "Sistematização no caderno e checagem formativa de aprendizagem."}
        ]

    elif refinement == "formative_eval":
        plan["evaluation"]["criterios"].extend([
            "Uso de rubrica formativa com autoavaliação guiada ao término da aula.",
            "Verificação rápida com 'bilhete de saída' (uma coisa que aprendi / uma dúvida que restou)."
        ])

    elif prompt:
        plan["pedagogical_notes"] = f"Ajuste solicitado pelo professor: {prompt}. " + plan.get("pedagogical_notes", "")

    return {"status": "success", "plan": plan}


class GenerateMaterialRequest(BaseModel):
    material_type: str = "exercises"  # 'exercises', 'summary', 'lesson_plan', 'presentation'
    theme: str
    education_level: Optional[str] = "Ensino Fundamental"
    bncc_code: Optional[str] = ""
    objectives: Optional[str] = ""
    tone: Optional[str] = "ludico"  # 'ludico', 'simplificado', 'academico'


def _generate_educational_material(req: GenerateMaterialRequest) -> Dict[str, Any]:
    """Gera material didático estruturado em formato profissional A4 alinhado à BNCC."""
    theme = req.theme.strip() if req.theme else "Tema Curricular"
    m_type = req.material_type or "exercises"
    tone = req.tone or "ludico"
    level = req.education_level or "Ensino Fundamental"
    bncc = req.bncc_code.strip() if req.bncc_code else ""

    # Se forneceu código BNCC válido, tenta enriquecer com dados oficiais
    skill_desc = ""
    if bncc:
        rec = REGISTROS.get(bncc.upper())
        if rec:
            skill_desc = rec.get("habilidade", "")
            if not level or level == "Ensino Fundamental":
                level = rec.get("etapa", level)

    tone_label = {
        "ludico": "Lúdico e Engajador",
        "simplificado": "Simplificado e Direto",
        "academico": "Acadêmico e Formal"
    }.get(tone, "Lúdico e Engajador")

    material_id = f"mat-{uuid.uuid4().hex[:8]}"
    created_at = datetime.now().strftime("%d/%m/%Y")

    if m_type == "exercises":
        return {
            "id": material_id,
            "type": "exercises",
            "type_label": "Lista de Exercícios",
            "title": f"Lista de Exercícios: {theme}",
            "theme": theme,
            "level": level,
            "bncc_code": bncc,
            "bncc_description": skill_desc,
            "tone": tone_label,
            "objectives": req.objectives or f"Fixar e avaliar a compreensão dos conceitos essenciais sobre {theme}.",
            "created_at": created_at,
            "instructions": "Leia atentamente cada uma das questões a seguir antes de responder. Utilize caneta azul ou preta para as respostas finais.",
            "questions": [
                {
                    "number": 1,
                    "type": "multiple_choice",
                    "statement": f"Considerando os princípios fundamentais de {theme}, assinale a alternativa que apresenta a correta aplicação desse conceito no cotidiano:",
                    "options": [
                        {"letter": "A", "text": f"O conceito de {theme} aplica-se exclusivamente em contextos teóricos sem relação prática."},
                        {"letter": "B", "text": f"Promove a investigação reflexiva, permitindo resolver desafios reais e compreender fenômenos associados a {theme}."},
                        {"letter": "C", "text": f"Substitui a necessidade de observação empírica e raciocínio crítico."},
                        {"letter": "D", "text": f"Limita-se à memorização de dados históricos sem aplicabilidade."}
                    ],
                    "correct_answer": "B",
                    "explanation": f"A alternativa B está correta pois {theme} desenvolve o pensamento analítico e a capacidade de conectar teoria à prática."
                },
                {
                    "number": 2,
                    "type": "multiple_choice",
                    "statement": f"Qual das seguintes etapas é prioritária ao analisar um problema relacionado a {theme}?",
                    "options": [
                        {"letter": "A", "text": "Ignorar variáveis contextuais para acelerar o resultado."},
                        {"letter": "B", "text": f"Identificar os padrões essenciais e mapear as causas e consequências envolvidas em {theme}."},
                        {"letter": "C", "text": "Aceitar a primeira hipótese sem testagem ou validação."},
                        {"letter": "D", "text": "Desconsiderar o impacto sociocultural e ambiental."}
                    ],
                    "correct_answer": "B",
                    "explanation": "O mapeamento rigoroso de padrões e relações de causa e efeito é indispensável para uma compreensão integral."
                },
                {
                    "number": 3,
                    "type": "multiple_choice",
                    "statement": f"Em relação ao desenvolvimento de competências alinhadas à BNCC em {theme}, é correto afirmar que:",
                    "options": [
                        {"letter": "A", "text": "Estimula o protagonismo discente e a resolução colaborativa de problemas complexos."},
                        {"letter": "B", "text": "Foca unicamente em avaliações somativas individuais padronizadas."},
                        {"letter": "C", "text": "Reduz o espaço para o debate crítico e a criatividade."},
                        {"letter": "D", "text": "Dispensa a mediação pedagógica do professor."}
                    ],
                    "correct_answer": "A",
                    "explanation": "A BNCC preconiza a formação integral e o protagonismo ativo do estudante na construção do saber."
                },
                {
                    "number": 4,
                    "type": "discursive",
                    "statement": f"Explique com suas palavras como o estudo de '{theme}' contribui para a tomada de decisões conscientes e responsáveis na sociedade contemporânea.",
                    "lines_to_write": 5,
                    "expected_criteria": f"O aluno deve articular conceitos de {theme}, citar ao menos um exemplo prático do cotidiano e demonstrar reflexão crítica."
                },
                {
                    "number": 5,
                    "type": "discursive",
                    "statement": f"Proponha uma solução ou ação prática para um desafio comum associado a {theme}, justificando seus argumentos com base nos conteúdos trabalhados.",
                    "lines_to_write": 6,
                    "expected_criteria": "Apresentação de proposta viável, coerência lógica e uso adequado de vocabulário da área."
                }
            ]
        }

    elif m_type == "summary":
        return {
            "id": material_id,
            "type": "summary",
            "type_label": "Resumo de Conteúdo",
            "title": f"Guia de Estudo & Resumo: {theme}",
            "theme": theme,
            "level": level,
            "bncc_code": bncc,
            "bncc_description": skill_desc,
            "tone": tone_label,
            "created_at": created_at,
            "overview": f"Este material sintetiza os pilares conceituais essenciais de {theme}, estruturado para facilitar a memorização ativa, a revisão pré-avaliação e o aprofundamento investigativo.",
            "core_concepts": [
                {
                    "topic": f"1. Fundamentos e Definição de {theme}",
                    "content": f"{theme} representa um conjunto estruturado de conhecimentos e práticas que permitem interpretar o mundo, estabelecer conexões lógicas e desenvolver soluções inovadoras para demandas sociais e científicas."
                },
                {
                    "topic": "2. Elementos-Chave e Dinâmica",
                    "content": f"Os principais componentes envolvem a análise diagnóstica, a identificação de variáveis intervenientes, a formulação de hipóteses e a validação contínua por meio de evidências concretas."
                },
                {
                    "topic": "3. Conexões Interdisciplinares",
                    "content": f"A abordagem de {theme} dialoga diretamente com outras áreas do conhecimento, promovendo uma visão holística e integrada do currículo."
                }
            ],
            "mind_map_structure": [
                f"🌟 Conceito Central: {theme}",
                "  ├── 🔍 Pilares: Teoria Estrutural, Aplicação Prática, Análise Crítica",
                "  ├── ⚙️ Mecanismos: Coleta de Dados, Formulação de Hipóteses, Prototipagem/Resolução",
                "  └── 🎯 Impacto Social: Tomada de Decisão, Sustentabilidade e Ética"
            ],
            "quick_tips": [
                f"Lembre-se de associar {theme} a situações práticas do seu dia a dia para facilitar a retenção.",
                "Destaque com marca-texto os conceitos-chave antes de resolver exercícios de fixação.",
                "Crie pequenas analogias mentais para explicar o conteúdo a um colega."
            ],
            "glossary": [
                {"term": "Conceito Central", "meaning": f"Núcleo teórico que fundamenta a aplicação de {theme}."},
                {"term": "Metodologia Ativa", "meaning": "Abordagem pedagógica que coloca o estudante no centro do processo de aprendizagem."},
                {"term": "Competência BNCC", "meaning": "Mobilização de conhecimentos, habilidades, atitudes e valores para resolver demandas complexas."}
            ]
        }

    elif m_type == "presentation":
        return {
            "id": material_id,
            "type": "presentation",
            "type_label": "Estrutura de Apresentação",
            "title": f"Apresentação de Slides: {theme}",
            "theme": theme,
            "level": level,
            "bncc_code": bncc,
            "bncc_description": skill_desc,
            "tone": tone_label,
            "created_at": created_at,
            "slides_count": 6,
            "slides": [
                {
                    "slide_number": 1,
                    "title": f"Descobrindo {theme}",
                    "subtitle": f"Uma jornada interativa de aprendizagem | {level}",
                    "bullets": [
                        "Pergunta disparadora: Como isso impacta o nosso mundo hoje?",
                        "Objetivos da aula e competências a serem desenvolvidas",
                        "Roteiro dinâmico do nosso encontro"
                    ],
                    "speaker_notes": f"Cumprimentar a turma com entusiasmo, apresentar a questão norteadora e incentivar os estudantes a compartilharem o que já ouviram sobre {theme}."
                },
                {
                    "slide_number": 2,
                    "title": "Por que este tema é relevante?",
                    "subtitle": "Contexto histórico e contemporâneo",
                    "bullets": [
                        "Exemplos visíveis em nosso cotidiano",
                        "Desafios reais enfrentados por profissionais e pesquisadores",
                        "A importância de uma postura crítica e fundamentada"
                    ],
                    "speaker_notes": "Exibir imagens ou provocar a turma com um caso prático instigante para gerar curiosidade."
                },
                {
                    "slide_number": 3,
                    "title": "Conceitos Fundamentais em Ação",
                    "subtitle": "Desvendando a engrenagem principal",
                    "bullets": [
                        f"Definição clara e sem jargões de {theme}",
                        "Os 3 pilares essenciais para dominar a matéria",
                        "Diferença entre hipóteses comuns e evidências comprovadas"
                    ],
                    "speaker_notes": "Utilizar esquema visual na lousa/slide. Fazer pausas para checagem rápida de entendimento."
                },
                {
                    "slide_number": 4,
                    "title": "Estudo de Caso & Aplicação Prática",
                    "subtitle": "Colocando a teoria à prova",
                    "bullets": [
                        "Cenário-problema do mundo real",
                        "Análise em duplas: Qual caminho escolher?",
                        "Discussão mediada das possíveis soluções"
                    ],
                    "speaker_notes": "Dar 3 minutos para os alunos conversarem com quem está ao lado antes de abrir para a sala."
                },
                {
                    "slide_number": 5,
                    "title": "Mão na Massa: Desafio Rápido",
                    "subtitle": "Construindo a solução em equipe",
                    "bullets": [
                        "Comando da atividade prática (15 min)",
                        "Critérios de sucesso e entrega esperada",
                        "Espaço para dúvidas e suporte imediato"
                    ],
                    "speaker_notes": "Circular entre os grupos oferecendo feedbacks pontuais e estimulando a colaboração."
                },
                {
                    "slide_number": 6,
                    "title": "Síntese & Próximos Passos",
                    "subtitle": "O que levamos da aula de hoje?",
                    "bullets": [
                        f"Resumo em 3 frases do que aprendemos sobre {theme}",
                        "Desafio de fixação para casa",
                        "Tema do nosso próximo encontro"
                    ],
                    "speaker_notes": "Fazer o 'Bilhete de Saída' pedindo que cada aluno cite uma descoberta importante da aula."
                }
            ]
        }

    else:  # 'lesson_plan' ou fallback
        return {
            "id": material_id,
            "type": "lesson_plan",
            "type_label": "Roteiro de Aula Prático",
            "title": f"Roteiro de Aula: {theme}",
            "theme": theme,
            "level": level,
            "bncc_code": bncc,
            "bncc_description": skill_desc,
            "tone": tone_label,
            "created_at": created_at,
            "duration": "2 aulas (100 min)",
            "objectives": req.objectives or f"Proporcionar aos estudantes uma vivência investigativa e colaborativa sobre {theme}.",
            "materials": [
                "Projetor multimídia ou lousa ilustrada",
                f"Folhas de atividades impressas com desafios de {theme}",
                "Papel kraft / post-its para ideação em equipe"
            ],
            "timeline": [
                {
                    "step": "1. Acolhimento & Pergunta Disparadora",
                    "time": "15 min",
                    "teacher_actions": "Apresenta o tema através de uma questão provocativa e anota as respostas da turma na lousa para mapeamento prévio.",
                    "student_actions": "Levantam hipóteses, compartilham vivências e ativam conhecimentos prévios."
                },
                {
                    "step": "2. Contextualização & Mini-Exposição Dialogada",
                    "time": "25 min",
                    "teacher_actions": f"Explica os conceitos-chave de {theme} conectando com o código BNCC {bncc}.",
                    "student_actions": "Registram pontos essenciais no caderno e tiram dúvidas pontuais."
                },
                {
                    "step": "3. Atividade em Grupos (Mão na Massa)",
                    "time": "40 min",
                    "teacher_actions": "Atua como mediador e facilitador, circulando entre as mesas e orientando os grupos no desafio prático.",
                    "student_actions": "Debatem, estruturam a resolução do problema e montam um produto/painel explicativo."
                },
                {
                    "step": "4. Socialização & Fechamento Formativo",
                    "time": "20 min",
                    "teacher_actions": "Coordena a partilha dos resultados e consolida os aprendizados principais.",
                    "student_actions": "Apresentam suas conclusões e preenchem autoavaliação rápida."
                }
            ],
            "assessment": "Avaliação processual formativa através do engajamento em grupo, qualidade da argumentação e autoavaliação final."
        }


saved_materials = []

@app.post("/api/ai/generate-material")
def generate_ai_material(req: GenerateMaterialRequest):
    """Gera material didático de alta qualidade para impressão em formato A4."""
    if not req.theme.strip():
        raise HTTPException(status_code=400, detail="Por favor, informe o tema da aula.")
    
    material = _generate_educational_material(req)
    saved_materials.insert(0, material)
    return {"status": "success", "material": material}

@app.get("/api/materials")
def list_materials():
    return {"status": "success", "materials": saved_materials}

@app.post("/api/materials")
def save_material(mat_data: dict = Body(...)):
    mat_id = str(uuid.uuid4())
    new_mat = {
        "id": mat_id,
        "created_at": datetime.now().isoformat(),
        "data": mat_data
    }
    saved_materials.insert(0, new_mat)
    return {"status": "success", "id": mat_id}


from datetime import datetime

saved_plans = []

@app.get("/api/plans")
def list_plans():
    return {"status": "success", "plans": saved_plans}

# ============================================================================
# EXPORTAÇÃO DOCX NATIVO OPENXML PROFISSIONAL (python-docx)
# ============================================================================
import io
from docx import Document
from docx.shared import Inches, Pt, RGBColor, Cm
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_ALIGN_VERTICAL
from docx.oxml import parse_xml
from docx.oxml.ns import nsdecls


def generate_docx_plan(plan_data: Dict[str, Any]) -> io.BytesIO:
    """
    Gera um arquivo Microsoft Word (.docx) profissional e nativo (OpenXML),
    com layout diagramado, paleta institucional Navy/Indigo, tabelas estilizadas,
    caixas de destaque para equívocos e diferenciação, cabeçalho oficial e rodapé paginado.
    """
    doc = Document()

    # 1. Configuração da Página A4 e Margens Elegantes (2.0 cm)
    section = doc.sections[0]
    section.page_width = Cm(21.0)
    section.page_height = Cm(29.7)
    section.top_margin = Cm(2.0)
    section.bottom_margin = Cm(2.0)
    section.left_margin = Cm(2.0)
    section.right_margin = Cm(2.0)

    # 2. Definição do Estilo Normal
    normal_style = doc.styles['Normal']
    normal_style.font.name = 'Calibri'
    normal_style.font.size = Pt(10.5)
    normal_style.font.color.rgb = RGBColor(30, 41, 59)
    normal_style.paragraph_format.line_spacing = 1.15
    normal_style.paragraph_format.space_after = Pt(4)

    # Helpers internos para manipulação OpenXML avançada
    def _set_cell_bg(cell, hex_color: str):
        tcPr = cell._tc.get_or_add_tcPr()
        for child in list(tcPr):
            if child.tag.endswith('shd'):
                tcPr.remove(child)
        tcPr.append(parse_xml(f'<w:shd {nsdecls("w")} w:fill="{hex_color}"/>'))

    def _set_cell_margins(cell, top=140, bottom=140, left=180, right=180):
        tcPr = cell._tc.get_or_add_tcPr()
        for child in list(tcPr):
            if child.tag.endswith('tcMar'):
                tcPr.remove(child)
        tcPr.append(parse_xml(
            f'<w:tcMar {nsdecls("w")}>'
            f'<w:top w:w="{top}" w:type="dxa"/>'
            f'<w:left w:w="{left}" w:type="dxa"/>'
            f'<w:bottom w:w="{bottom}" w:type="dxa"/>'
            f'<w:right w:w="{right}" w:type="dxa"/>'
            f'</w:tcMar>'
        ))

    def _set_cell_borders(cell, top=None, bottom=None, left=None, right=None):
        tcPr = cell._tc.get_or_add_tcPr()
        for child in list(tcPr):
            if child.tag.endswith('tcBorders'):
                tcPr.remove(child)
        tcBorders = parse_xml(f'<w:tcBorders {nsdecls("w")}/>')
        specs = {"top": top, "bottom": bottom, "left": left, "right": right}
        for b_name, b_val in specs.items():
            if b_val:
                val = b_val.get("val", "single")
                sz = b_val.get("sz", "4")
                space = b_val.get("space", "0")
                color = b_val.get("color", "CBD5E1")
                tcBorders.append(parse_xml(f'<w:{b_name} {nsdecls("w")} w:val="{val}" w:sz="{sz}" w:space="{space}" w:color="{color}"/>'))
            else:
                tcBorders.append(parse_xml(f'<w:{b_name} {nsdecls("w")} w:val="none"/>'))
        tcPr.append(tcBorders)

    def _set_table_borders(table, color="CBD5E1", sz="4", val="single"):
        tblPr = table._tbl.tblPr
        for child in list(tblPr):
            if child.tag.endswith('tblBorders'):
                tblPr.remove(child)
        tblBorders = parse_xml(
            f'<w:tblBorders {nsdecls("w")}>'
            f'<w:top w:val="{val}" w:sz="{sz}" w:space="0" w:color="{color}"/>'
            f'<w:bottom w:val="{val}" w:sz="{sz}" w:space="0" w:color="{color}"/>'
            f'<w:left w:val="{val}" w:sz="{sz}" w:space="0" w:color="{color}"/>'
            f'<w:right w:val="{val}" w:sz="{sz}" w:space="0" w:color="{color}"/>'
            f'<w:insideH w:val="{val}" w:sz="{sz}" w:space="0" w:color="{color}"/>'
            f'<w:insideV w:val="{val}" w:sz="{sz}" w:space="0" w:color="{color}"/>'
            f'</w:tblBorders>'
        )
        tblPr.append(tblBorders)

    def _clear_table_borders(table):
        tblPr = table._tbl.tblPr
        for child in list(tblPr):
            if child.tag.endswith('tblBorders'):
                tblPr.remove(child)
        tblBorders = parse_xml(
            f'<w:tblBorders {nsdecls("w")}>'
            f'<w:top w:val="none"/>'
            f'<w:left w:val="none"/>'
            f'<w:bottom w:val="none"/>'
            f'<w:right w:val="none"/>'
            f'<w:insideH w:val="none"/>'
            f'<w:insideV w:val="none"/>'
            f'</w:tblBorders>'
        )
        tblPr.append(tblBorders)

    def _cant_split(row):
        trPr = row._tr.get_or_add_trPr()
        trPr.append(parse_xml(f'<w:cantSplit {nsdecls("w")}/>'))

    # 3. Extração e Normalização de Dados
    tema = plan_data.get("tema") or plan_data.get("title") or "Plano de Aula Curricular"
    serie = plan_data.get("serie") or plan_data.get("target_grade") or ""
    disciplina = plan_data.get("disciplina") or plan_data.get("componente") or ""
    serie_comp = plan_data.get("serie_componente") or (f"{serie}: {disciplina}" if (serie or disciplina) else "Planejamento Curricular Integrado")
    duracao = plan_data.get("duracao") or plan_data.get("duration") or "2 aulas (100 min)"
    metodologia = plan_data.get("metodologia") or plan_data.get("methodology") or "Metodologias Ativas"
    ai_engine = plan_data.get("ai_engine") or plan_data.get("_ai_engine") or "EduPlan AI Engine"
    visao_geral = plan_data.get("visao_geral") or plan_data.get("overview") or ""

    habilidades = plan_data.get("habilidades") or plan_data.get("skills") or []
    materiais = plan_data.get("materiais_necessarios") or plan_data.get("materiais") or []
    preparacao = plan_data.get("preparacao_necessaria") or plan_data.get("preparacao") or []
    equivocos = plan_data.get("equivocos_comuns") or plan_data.get("equivocos") or []
    atividades = plan_data.get("atividades") or plan_data.get("timeline") or []
    avaliacao = plan_data.get("avaliacao") or plan_data.get("evaluation") or {}

    # 4. Cabeçalho e Rodapé Oficial com Paginação
    header = section.header
    header_p = header.paragraphs[0]
    header_p.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    h_run = header_p.add_run(f"EduPlan AI • {serie_comp} • {tema[:50]}")
    h_run.font.size = Pt(8.5)
    h_run.font.color.rgb = RGBColor(148, 163, 184)

    footer = section.footer
    footer_p = footer.paragraphs[0]
    footer_p.text = ""
    footer_tbl = footer.add_table(rows=1, cols=2, width=Cm(17.0))
    footer_tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    _clear_table_borders(footer_tbl)

    f_left = footer_tbl.cell(0, 0)
    f_left.width = Cm(11.5)
    p_fleft = f_left.paragraphs[0]
    p_fleft.paragraph_format.space_after = Pt(0)
    p_fleft.paragraph_format.line_spacing = 1.0
    r_fl = p_fleft.add_run("EduPlan AI — Planejador Curricular Alinhado à BNCC & Diretrizes do RN")
    r_fl.font.size = Pt(8.0)
    r_fl.font.color.rgb = RGBColor(100, 116, 139)

    f_right = footer_tbl.cell(0, 1)
    f_right.width = Cm(5.5)
    p_fright = f_right.paragraphs[0]
    p_fright.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    p_fright.paragraph_format.space_after = Pt(0)
    p_fright.paragraph_format.line_spacing = 1.0
    r_pr1 = p_fright.add_run("Página ")
    r_pr1.font.size = Pt(8.0)
    r_pr1.font.color.rgb = RGBColor(100, 116, 139)

    fld_page = parse_xml(r'<w:fldSimple %s w:instr="PAGE"><w:r><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/><w:sz w:val="16"/><w:color w:val="64748B"/></w:rPr><w:t>1</w:t></w:r></w:fldSimple>' % nsdecls('w'))
    p_fright._p.append(fld_page)

    r_pr2 = p_fright.add_run(" de ")
    r_pr2.font.size = Pt(8.0)
    r_pr2.font.color.rgb = RGBColor(100, 116, 139)

    fld_numpages = parse_xml(r'<w:fldSimple %s w:instr="NUMPAGES"><w:r><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/><w:sz w:val="16"/><w:color w:val="64748B"/></w:rPr><w:t>1</w:t></w:r></w:fldSimple>' % nsdecls('w'))
    p_fright._p.append(fld_numpages)

    # 5. Topo do Documento: Faixa Superior de Identificação
    top_tbl = doc.add_table(rows=1, cols=2)
    top_tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    _clear_table_borders(top_tbl)

    cell_top_l = top_tbl.cell(0, 0)
    cell_top_l.width = Cm(10.5)
    p_tl = cell_top_l.paragraphs[0]
    p_tl.paragraph_format.space_after = Pt(0)
    r_serie = p_tl.add_run(serie_comp.upper())
    r_serie.font.bold = True
    r_serie.font.size = Pt(9.5)
    r_serie.font.color.rgb = RGBColor(49, 46, 129)

    cell_top_r = top_tbl.cell(0, 1)
    cell_top_r.width = Cm(6.5)
    p_tr = cell_top_r.paragraphs[0]
    p_tr.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    p_tr.paragraph_format.space_after = Pt(0)
    r_badge = p_tr.add_run("★ ALINHADO À BNCC & DIRETRIZES DO RN")
    r_badge.font.bold = True
    r_badge.font.size = Pt(8.5)
    r_badge.font.color.rgb = RGBColor(55, 48, 163)

    p_title = doc.add_paragraph()
    p_title.paragraph_format.space_before = Pt(6)
    p_title.paragraph_format.space_after = Pt(6)
    p_title.paragraph_format.line_spacing = 1.15
    r_title = p_title.add_run(tema)
    r_title.font.bold = True
    r_title.font.size = Pt(17.0)
    r_title.font.color.rgb = RGBColor(15, 23, 42)

    meta_tbl = doc.add_table(rows=1, cols=3)
    meta_tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    _set_table_borders(meta_tbl, color="CBD5E1", sz="4")
    _cant_split(meta_tbl.rows[0])

    cols_data = [
        ("DURAÇÃO", duracao, Cm(5.6)),
        ("METODOLOGIA", metodologia, Cm(5.7)),
        ("MOTOR IA", ai_engine, Cm(5.7))
    ]

    for idx, (label, val, width) in enumerate(cols_data):
        c = meta_tbl.cell(0, idx)
        c.width = width
        _set_cell_bg(c, "F8FAFC")
        _set_cell_margins(c, top=120, bottom=120, left=140, right=140)
        p = c.paragraphs[0]
        p.paragraph_format.space_after = Pt(0)
        r_lbl = p.add_run(f"{label}: ")
        r_lbl.font.bold = True
        r_lbl.font.size = Pt(8.5)
        r_lbl.font.color.rgb = RGBColor(71, 85, 105)
        r_val = p.add_run(str(val))
        r_val.font.size = Pt(9.0)
        r_val.font.color.rgb = RGBColor(15, 23, 42)

    def _add_section_header(title_text: str):
        p = doc.add_paragraph()
        p.paragraph_format.space_before = Pt(14)
        p.paragraph_format.space_after = Pt(5)
        p.paragraph_format.keep_with_next = True
        run = p.add_run(title_text.upper())
        run.font.bold = True
        run.font.size = Pt(11.5)
        run.font.color.rgb = RGBColor(30, 27, 75)

        pPr = p._p.get_or_add_pPr()
        pBdr = parse_xml(f'<w:pBdr {nsdecls("w")}><w:bottom w:val="single" w:sz="8" w:space="4" w:color="CBD5E1"/></w:pBdr>')
        pPr.append(pBdr)

    # 1. VISÃO GERAL
    _add_section_header("1. Visão Geral da Aula")
    if visao_geral:
        p_vg = doc.add_paragraph()
        p_vg.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
        p_vg.paragraph_format.space_after = Pt(8)
        p_vg.paragraph_format.line_spacing = 1.2
        r_vg = p_vg.add_run(visao_geral)
        r_vg.font.size = Pt(10.0)

    # 2. HABILIDADES
    _add_section_header("2. Habilidades da BNCC & Diretrizes do RN")
    if habilidades:
        for hab in habilidades:
            if isinstance(hab, dict):
                cod = hab.get("codigo") or hab.get("code") or "BNCC"
                desc = hab.get("descricao") or hab.get("habilidade") or hab.get("description") or ""
                ut = hab.get("unidade_tematica") or hab.get("eixo") or ""
                obj = hab.get("objeto_conhecimento") or ""
            else:
                cod = "HABILIDADE"
                desc = str(hab)
                ut, obj = "", ""

            hab_tbl = doc.add_table(rows=1, cols=2)
            hab_tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
            _set_table_borders(hab_tbl, color="CBD5E1", sz="4")
            _cant_split(hab_tbl.rows[0])

            c_cod = hab_tbl.cell(0, 0)
            c_cod.width = Cm(3.2)
            c_cod.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
            _set_cell_bg(c_cod, "1E1B4B")
            _set_cell_margins(c_cod, top=140, bottom=140, left=120, right=120)

            p_c = c_cod.paragraphs[0]
            p_c.alignment = WD_ALIGN_PARAGRAPH.CENTER
            p_c.paragraph_format.space_after = Pt(0)
            r_c = p_c.add_run(cod)
            r_c.font.bold = True
            r_c.font.size = Pt(10.0)
            r_c.font.color.rgb = RGBColor(255, 255, 255)

            c_desc = hab_tbl.cell(0, 1)
            c_desc.width = Cm(13.8)
            _set_cell_bg(c_desc, "F8FAFC")
            _set_cell_margins(c_desc, top=120, bottom=120, left=160, right=160)

            p_d = c_desc.paragraphs[0]
            p_d.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
            p_d.paragraph_format.space_after = Pt(2)
            r_d = p_d.add_run(desc)
            r_d.font.size = Pt(9.5)
            r_d.font.color.rgb = RGBColor(30, 41, 59)

            if ut or obj:
                p_meta = c_desc.add_paragraph()
                p_meta.paragraph_format.space_after = Pt(0)
                meta_parts = []
                if ut: meta_parts.append(f"Unidade Temática: {ut}")
                if obj: meta_parts.append(f"Objeto de Conhecimento: {obj}")
                r_m = p_meta.add_run(" | ".join(meta_parts))
                r_m.font.italic = True
                r_m.font.size = Pt(8.5)
                r_m.font.color.rgb = RGBColor(100, 116, 139)

            p_sp = doc.add_paragraph()
            p_sp.paragraph_format.space_after = Pt(3)

    # 3. MATERIAIS & PREPARAÇÃO
    _add_section_header("3. Materiais Necessários & Preparação Prévia")
    mat_prep_tbl = doc.add_table(rows=1, cols=2)
    mat_prep_tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    _clear_table_borders(mat_prep_tbl)
    _cant_split(mat_prep_tbl.rows[0])

    c_mat = mat_prep_tbl.cell(0, 0)
    c_mat.width = Cm(8.3)
    _set_cell_bg(c_mat, "F8FAFC")
    _set_cell_borders(c_mat, top={"val": "single", "sz": "4", "color": "E2E8F0"},
                            bottom={"val": "single", "sz": "4", "color": "E2E8F0"},
                            left={"val": "single", "sz": "16", "color": "312E81"},
                            right={"val": "single", "sz": "4", "color": "E2E8F0"})
    _set_cell_margins(c_mat, top=140, bottom=140, left=160, right=140)

    p_mh = c_mat.paragraphs[0]
    p_mh.paragraph_format.space_after = Pt(6)
    r_mh = p_mh.add_run("📦 Materiais Necessários:")
    r_mh.font.bold = True
    r_mh.font.size = Pt(9.5)
    r_mh.font.color.rgb = RGBColor(49, 46, 129)

    if isinstance(materiais, str):
        materiais = [materiais]
    for item in (materiais or ["Recursos didáticos padrão da sala de aula."]):
        p_mi = c_mat.add_paragraph()
        p_mi.paragraph_format.space_after = Pt(3)
        p_mi.paragraph_format.left_indent = Cm(0.3)
        r_bullet = p_mi.add_run("• ")
        r_bullet.font.bold = True
        r_bullet.font.color.rgb = RGBColor(79, 70, 229)
        r_txt = p_mi.add_run(str(item))
        r_txt.font.size = Pt(9.0)

    c_prep = mat_prep_tbl.cell(0, 1)
    c_prep.width = Cm(8.3)
    _set_cell_bg(c_prep, "F8FAFC")
    _set_cell_borders(c_prep, top={"val": "single", "sz": "4", "color": "E2E8F0"},
                             bottom={"val": "single", "sz": "4", "color": "E2E8F0"},
                             left={"val": "single", "sz": "16", "color": "0284C7"},
                             right={"val": "single", "sz": "4", "color": "E2E8F0"})
    _set_cell_margins(c_prep, top=140, bottom=140, left=160, right=140)

    p_ph = c_prep.paragraphs[0]
    p_ph.paragraph_format.space_after = Pt(6)
    r_ph = p_ph.add_run("📋 Preparação Prévia:")
    r_ph.font.bold = True
    r_ph.font.size = Pt(9.5)
    r_ph.font.color.rgb = RGBColor(3, 105, 161)

    if isinstance(preparacao, str):
        preparacao = [preparacao]
    for item in (preparacao or ["Organização do ambiente e alinhamento dos materiais."]):
        p_pi = c_prep.add_paragraph()
        p_pi.paragraph_format.space_after = Pt(3)
        p_pi.paragraph_format.left_indent = Cm(0.3)
        r_bullet = p_pi.add_run("• ")
        r_bullet.font.bold = True
        r_bullet.font.color.rgb = RGBColor(14, 165, 233)
        r_txt = p_pi.add_run(str(item))
        r_txt.font.size = Pt(9.0)

    p_sp = doc.add_paragraph()
    p_sp.paragraph_format.space_after = Pt(4)

    # 4. EQUÍVOCOS COMUNS
    if equivocos:
        _add_section_header("4. Equívocos Comuns & Estratégias Pedagógicas")
        for eq in equivocos:
            if isinstance(eq, dict):
                eq_text = eq.get("equivoco") or ""
                onde = eq.get("onde_abordar") or ""
                strat = eq.get("estrategias") or eq.get("estrategia") or ""
            else:
                eq_text = str(eq)
                onde, strat = "", ""

            eq_tbl = doc.add_table(rows=1, cols=1)
            eq_tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
            _cant_split(eq_tbl.rows[0])
            c_eq = eq_tbl.cell(0, 0)
            c_eq.width = Cm(17.0)
            _set_cell_bg(c_eq, "FFFDF5")
            _set_cell_borders(c_eq,
                              top={"val": "single", "sz": "4", "color": "FEF3C7"},
                              bottom={"val": "single", "sz": "4", "color": "FEF3C7"},
                              right={"val": "single", "sz": "4", "color": "FEF3C7"},
                              left={"val": "single", "sz": "24", "color": "D97706"})
            _set_cell_margins(c_eq, top=120, bottom=120, left=160, right=160)

            p_eq = c_eq.paragraphs[0]
            p_eq.paragraph_format.space_after = Pt(3)
            r_warn = p_eq.add_run("⚠ Equívoco Conceitual: ")
            r_warn.font.bold = True
            r_warn.font.size = Pt(9.5)
            r_warn.font.color.rgb = RGBColor(180, 83, 9)

            r_eqt = p_eq.add_run(eq_text)
            r_eqt.font.size = Pt(9.5)
            r_eqt.font.color.rgb = RGBColor(146, 64, 14)

            if onde:
                r_onde = p_eq.add_run(f"  (Onde abordar: {onde})")
                r_onde.font.italic = True
                r_onde.font.size = Pt(8.5)
                r_onde.font.color.rgb = RGBColor(180, 83, 9)

            if strat:
                p_st = c_eq.add_paragraph()
                p_st.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
                p_st.paragraph_format.space_after = Pt(0)
                r_sth = p_st.add_run("💡 Estratégia de Mediação: ")
                r_sth.font.bold = True
                r_sth.font.size = Pt(9.0)
                r_sth.font.color.rgb = RGBColor(120, 53, 15)
                r_stt = p_st.add_run(strat)
                r_stt.font.size = Pt(9.0)
                r_stt.font.color.rgb = RGBColor(120, 53, 15)

            p_sp = doc.add_paragraph()
            p_sp.paragraph_format.space_after = Pt(3)

    # 5. SEQUÊNCIA DIDÁTICA
    _add_section_header("5. Sequência Didática (Desenvolvimento das Atividades)")
    if atividades:
        for idx, atv in enumerate(atividades):
            titulo = atv.get("titulo") or atv.get("fase") or f"Atividade {idx + 1}"
            visao = atv.get("visao_geral") or ""
            desc = atv.get("descricao") or atv.get("description") or ""
            equivoco_atv = atv.get("equivoco_comum") or ""
            dif = atv.get("diferenciacao") or ""

            atv_tbl = doc.add_table(rows=1, cols=1)
            atv_tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
            _cant_split(atv_tbl.rows[0])

            c_atv = atv_tbl.cell(0, 0)
            c_atv.width = Cm(17.0)
            _set_cell_bg(c_atv, "FFFFFF")
            _set_cell_borders(c_atv,
                              top={"val": "single", "sz": "20", "color": "312E81"},
                              bottom={"val": "single", "sz": "6", "color": "CBD5E1"},
                              left={"val": "single", "sz": "6", "color": "CBD5E1"},
                              right={"val": "single", "sz": "6", "color": "CBD5E1"})
            _set_cell_margins(c_atv, top=140, bottom=140, left=180, right=180)

            p_ath = c_atv.paragraphs[0]
            p_ath.paragraph_format.space_after = Pt(4)
            r_ath = p_ath.add_run(f"📌 {titulo}")
            r_ath.font.bold = True
            r_ath.font.size = Pt(11.0)
            r_ath.font.color.rgb = RGBColor(30, 27, 75)

            if visao:
                p_av = c_atv.add_paragraph()
                p_av.paragraph_format.space_after = Pt(4)
                r_avh = p_av.add_run("🎯 Visão Geral: ")
                r_avh.font.bold = True
                r_avh.font.size = Pt(9.5)
                r_avh.font.color.rgb = RGBColor(51, 65, 85)
                r_avt = p_av.add_run(visao)
                r_avt.font.size = Pt(9.5)
                r_avt.font.color.rgb = RGBColor(51, 65, 85)

            if desc:
                p_ad = c_atv.add_paragraph()
                p_ad.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
                p_ad.paragraph_format.space_after = Pt(6)
                p_ad.paragraph_format.line_spacing = 1.18
                r_adh = p_ad.add_run("📝 Desenvolvimento Prático:\n")
                r_adh.font.bold = True
                r_adh.font.size = Pt(9.5)
                r_adh.font.color.rgb = RGBColor(15, 23, 42)
                r_adt = p_ad.add_run(desc)
                r_adt.font.size = Pt(9.5)
                r_adt.font.color.rgb = RGBColor(30, 41, 59)

            if equivoco_atv:
                p_ae = c_atv.add_paragraph()
                p_ae.paragraph_format.space_before = Pt(2)
                p_ae.paragraph_format.space_after = Pt(4)
                r_aeh = p_ae.add_run("⚡ Intervenção para Equívocos: ")
                r_aeh.font.bold = True
                r_aeh.font.size = Pt(9.0)
                r_aeh.font.color.rgb = RGBColor(180, 83, 9)
                r_aet = p_ae.add_run(equivoco_atv)
                r_aet.font.size = Pt(9.0)
                r_aet.font.color.rgb = RGBColor(120, 53, 15)

            if dif:
                p_af = c_atv.add_paragraph()
                p_af.paragraph_format.space_before = Pt(2)
                p_af.paragraph_format.space_after = Pt(2)
                r_afh = p_af.add_run("🌱 Diferenciação (Apoio & Extensão): ")
                r_afh.font.bold = True
                r_afh.font.size = Pt(9.0)
                r_afh.font.color.rgb = RGBColor(6, 95, 70)
                r_aft = p_af.add_run(dif)
                r_aft.font.size = Pt(9.0)
                r_aft.font.color.rgb = RGBColor(6, 95, 70)

            p_sp = doc.add_paragraph()
            p_sp.paragraph_format.space_after = Pt(4)

    # 6. AVALIAÇÃO FORMATIVA
    _add_section_header("6. Avaliação da Aprendizagem & Ticket de Saída")
    if isinstance(avaliacao, dict):
        tarefa = avaliacao.get("tarefa") or avaliacao.get("ticket_saida") or "Síntese reflexiva dos conceitos trabalhados."
        exemplar = avaliacao.get("resposta_exemplar") or avaliacao.get("criterios") or "Demonstração de pensamento crítico e domínio dos objetivos da aula."
        if isinstance(exemplar, list):
            exemplar = " | ".join(exemplar)
    else:
        tarefa = str(avaliacao)
        exemplar = "Compreensão conceitual e aplicação prática."

    eval_tbl = doc.add_table(rows=1, cols=1)
    eval_tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    _cant_split(eval_tbl.rows[0])
    c_eval = eval_tbl.cell(0, 0)
    c_eval.width = Cm(17.0)
    _set_cell_bg(c_eval, "F5F3FF")
    _set_cell_borders(c_eval,
                      top={"val": "single", "sz": "8", "color": "C4B5FD"},
                      bottom={"val": "single", "sz": "8", "color": "C4B5FD"},
                      left={"val": "single", "sz": "16", "color": "6D28D9"},
                      right={"val": "single", "sz": "8", "color": "C4B5FD"})
    _set_cell_margins(c_eval, top=140, bottom=140, left=180, right=180)

    p_ev1 = c_eval.paragraphs[0]
    p_ev1.paragraph_format.space_after = Pt(3)
    r_ev1h = p_ev1.add_run("🎯 Tarefa / Ticket de Saída:")
    r_ev1h.font.bold = True
    r_ev1h.font.size = Pt(9.5)
    r_ev1h.font.color.rgb = RGBColor(76, 29, 149)

    p_ev1_body = c_eval.add_paragraph()
    p_ev1_body.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    p_ev1_body.paragraph_format.space_after = Pt(8)
    r_ev1t = p_ev1_body.add_run(tarefa)
    r_ev1t.font.size = Pt(9.5)
    r_ev1t.font.color.rgb = RGBColor(30, 41, 59)

    p_ev2 = c_eval.add_paragraph()
    p_ev2.paragraph_format.space_after = Pt(3)
    r_ev2h = p_ev2.add_run("🌟 Resposta Exemplar Esperada & Critérios:")
    r_ev2h.font.bold = True
    r_ev2h.font.size = Pt(9.5)
    r_ev2h.font.color.rgb = RGBColor(76, 29, 149)

    p_ev2_body = c_eval.add_paragraph()
    p_ev2_body.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    p_ev2_body.paragraph_format.space_after = Pt(0)
    r_ev2t = p_ev2_body.add_run(exemplar)
    r_ev2t.font.size = Pt(9.5)
    r_ev2t.font.color.rgb = RGBColor(30, 41, 59)

    p_sp = doc.add_paragraph()
    p_sp.paragraph_format.space_after = Pt(8)

    # 7. ASSINATURAS
    _add_section_header("7. Registro e Validação Pedagógica")

    p_pre_sig = doc.add_paragraph()
    p_pre_sig.paragraph_format.space_after = Pt(18)

    sig_tbl = doc.add_table(rows=1, cols=2)
    sig_tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    _clear_table_borders(sig_tbl)
    _cant_split(sig_tbl.rows[0])

    c_sig1 = sig_tbl.cell(0, 0)
    c_sig1.width = Cm(8.2)
    p_s1 = c_sig1.paragraphs[0]
    p_s1.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_s1.paragraph_format.space_after = Pt(2)
    r_line1 = p_s1.add_run("_____________________________________________\n")
    r_line1.font.color.rgb = RGBColor(100, 116, 139)
    r_s1_t = p_s1.add_run("Docente Responsável\n")
    r_s1_t.font.bold = True
    r_s1_t.font.size = Pt(9.5)
    r_s1_t.font.color.rgb = RGBColor(15, 23, 42)
    r_s1_sub = p_s1.add_run("Data: ____ / ____ / ________")
    r_s1_sub.font.size = Pt(8.5)
    r_s1_sub.font.color.rgb = RGBColor(100, 116, 139)

    c_sig2 = sig_tbl.cell(0, 1)
    c_sig2.width = Cm(8.2)
    p_s2 = c_sig2.paragraphs[0]
    p_s2.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_s2.paragraph_format.space_after = Pt(2)
    r_line2 = p_s2.add_run("_____________________________________________\n")
    r_line2.font.color.rgb = RGBColor(100, 116, 139)
    r_s2_t = p_s2.add_run("Coordenação Pedagógica / Direção\n")
    r_s2_t.font.bold = True
    r_s2_t.font.size = Pt(9.5)
    r_s2_t.font.color.rgb = RGBColor(15, 23, 42)
    r_s2_sub = p_s2.add_run("Validação Curricular • Data: ____ / ____ / ________")
    r_s2_sub.font.size = Pt(8.5)
    r_s2_sub.font.color.rgb = RGBColor(100, 116, 139)

    docx_io = io.BytesIO()
    doc.save(docx_io)
    docx_io.seek(0)
    return docx_io


@app.post("/api/export/docx")
def export_plan_docx_endpoint(plan_data: Dict[str, Any] = Body(...)):
    """Exporta o plano de aula para arquivo Microsoft Word (.docx) nativo em formato OpenXML binário real."""
    try:
        docx_io = generate_docx_plan(plan_data)
        tema = plan_data.get("tema") or plan_data.get("title") or "plano_de_aula"
        clean_tema = re.sub(r'[/\\?%*:|"<> ]+', '_', str(tema)).strip('_').lower()
        filename = f"plano_aula_{clean_tema[:40]}.docx"

        return Response(
            content=docx_io.getvalue(),
            media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            headers={
                "Content-Disposition": f'attachment; filename="{filename}"',
                "Access-Control-Expose-Headers": "Content-Disposition"
            }
        )
    except Exception as e:
        logger.error(f"[DOCX Export] Erro ao gerar documento DOCX: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Erro ao gerar documento Word (.docx): {str(e)}")


# Monta os arquivos estáticos
app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")


@app.get("/")
def serve_index():
    return FileResponse(os.path.join(STATIC_DIR, "index.html"))


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="127.0.0.1", port=8000)
