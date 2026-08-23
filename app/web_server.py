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
# CONFIGURAÇÃO DO MOTOR DE IA: Ollama (gemma3:4b)
# ============================================================
OLLAMA_BASE_URL = os.getenv("OLLAMA_BASE_URL", "http://localhost:11434")
OLLAMA_MODEL = os.getenv("OLLAMA_MODEL", "gemma3:4b")
OLLAMA_TIMEOUT = int(os.getenv("OLLAMA_TIMEOUT", "300"))  # 5 minutos - gemma3:4b pode demorar


def _call_ollama(prompt: str, system: str = "", temperature: float = 0.7) -> str:
    """
    Chama a API REST do Ollama localmente com o modelo configurado usando streaming linha a linha.
    O streaming evita timeout pois mantém a conexão ativa durante toda a geração.
    Faz fallback para geração estática caso o Ollama não esteja disponível.
    """
    import http.client
    import socket

    url_parsed = OLLAMA_BASE_URL.replace("http://", "").replace("https://", "")
    host = url_parsed.split(":")[0]
    port = int(url_parsed.split(":")[1]) if ":" in url_parsed else 80

    payload = {
        "model": OLLAMA_MODEL,
        "prompt": prompt,
        "system": system,
        "stream": True,  # Streaming para evitar timeout
        "options": {
            "temperature": temperature,
            "num_predict": 2048,
            "top_p": 0.9,
        }
    }
    body = json.dumps(payload, ensure_ascii=False).encode("utf-8")

    try:
        conn = http.client.HTTPConnection(host, port, timeout=OLLAMA_TIMEOUT)
        conn.request("POST", "/api/generate",
                     body=body,
                     headers={"Content-Type": "application/json"})
        resp = conn.getresponse()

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
        logger.info(f"[Ollama] Geração concluída: {len(result)} chars | modelo: {OLLAMA_MODEL}")
        return result

    except (socket.timeout, ConnectionRefusedError, OSError) as e:
        logger.warning(f"[Ollama] Conexão falhou: {e}. Usando fallback estático.")
        return ""
    except Exception as e:
        logger.error(f"[Ollama] Erro inesperado: {type(e).__name__}: {e}")
        return ""


def _warm_up_ollama() -> bool:
    """Pré-aquece o modelo enviando um prompt mínimo para carregá-lo na memória."""
    logger.info(f"[Ollama] Pré-aquecendo modelo {OLLAMA_MODEL}...")
    result = _call_ollama("Olá", system="Responda: OK", temperature=0.1)
    success = bool(result)
    logger.info(f"[Ollama] Pré-aquecimento: {'OK ✓' if success else 'falhou'}")
    return success


def _ollama_available() -> bool:
    """Verifica rapidamente se o Ollama está acessível e o modelo está instalado."""
    try:
        req = urllib.request.Request(f"{OLLAMA_BASE_URL}/api/tags", method="GET")
        with urllib.request.urlopen(req, timeout=5) as r:
            data = json.loads(r.read().decode())
            models = [m["name"] for m in data.get("models", [])]
            available = any(OLLAMA_MODEL in m for m in models)
            logger.info(f"[Ollama] Disponível: {available} | Modelos: {[m for m in models if 'gemma' in m]}")
            return available
    except Exception as e:
        logger.warning(f"[Ollama] Não disponível: {e}")
        return False


# Importa o módulo do bncc_mcp
from bncc_mcp.server import REGISTROS, _INDICE, _norm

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


class GeneratePlanRequest(BaseModel):
    skill_codes: List[str]
    target_grade: Optional[str] = "Ensino Fundamental"
    duration: Optional[str] = "2 aulas (100 min)"
    methodology: Optional[str] = "metodologias_ativas" # 'metodologias_ativas', 'investigativa', 'gamificada_maker', 'expositiva_dialogada'
    custom_instructions: Optional[str] = ""
    document_id: Optional[str] = None


class RefinePlanRequest(BaseModel):
    current_plan: Dict[str, Any]
    refinement_type: str # 'more_practical', 'inclusion_aee', 'adjust_time', 'formative_eval', 'custom'
    custom_prompt: Optional[str] = ""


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
    """Busca e filtra habilidades com paginação rápida e Edge Caching."""
    response.headers["Cache-Control"] = "public, max-age=1800, s-maxage=86400, stale-while-revalidate=86400"
    cands = _filtra_custom(REGISTROS.values(), etapa=etapa, componente=componente, ano=ano, apenas_foco=apenas_foco)
    
    if apenas_computacao:
        cands = [r for r in cands if "CO" in r.get("codigo", "") or r.get("componente") == "Computação"]
        
    if apenas_rn_comp:
        cands = [r for r in cands if "RN-COMP" in r.get("codigo", "") or r.get("tag") == "Diretrizes do RN"]

    nt = _norm(q)
    if nt:
        termos = nt.split()
        cands = [r for r in cands if all(t in _INDICE[r["codigo"]] for t in termos)]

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


def _build_lesson_plan_prompt(skills_data: List[dict], target_grade: str, duration: str,
                               methodology: str, custom_instructions: str = "",
                               rag_context: str = "") -> str:
    """Constrói o prompt pedagógico detalhado para o Ollama."""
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
        "metodologias_ativas": "Metodologias Ativas e Aprendizagem Colaborativa",
        "investigativa": "Ensino por Investigação e Resolução de Problemas",
        "gamificada_maker": "Abordagem Maker e Gamificação Educacional",
        "expositiva_dialogada": "Exposição Dialogada com Mediação e Prática Guiada"
    }
    method_name = methodology_map.get(methodology, methodology)

    skills_block = "\n".join(skill_lines)
    rag_block = f"\n\n### Contexto Adicional (Documento do Professor):\n{rag_context[:2000]}" if rag_context else ""

    prompt = f"""Você é um especialista em pedagogia brasileira e planejamento curricular alinhado à BNCC.
Gere um plano de aula COMPLETO e DETALHADO em JSON válido baseado nas seguintes especificações:

### Habilidades BNCC Selecionadas:
{skills_block}

### Parâmetros do Plano:
- Nível de Ensino: {target_grade}
- Duração Total: {duration}
- Abordagem Metodológica: {method_name}
- Instruções Personalizadas do Professor: {custom_instructions or "Nenhuma"}
{rag_block}

### Instruções para o JSON de saída:
Retorne SOMENTE um objeto JSON válido com esta estrutura exata:

{{
  "title": "Título criativo e contextualizado do plano",
  "tema_central": "Tema central da aula em uma frase",
  "objectives": ["objetivo 1", "objetivo 2", "objetivo 3", "objetivo 4"],
  "prerequisites": ["pré-requisito 1", "pré-requisito 2"],
  "resources": ["recurso 1", "recurso 2", "recurso 3"],
  "timeline": [
    {{"fase": "1. Nome da Fase", "tempo": "X min", "descricao": "Descrição detalhada e contextualizada"}},
    {{"fase": "2. Nome da Fase", "tempo": "X min", "descricao": "Descrição detalhada e contextualizada"}},
    {{"fase": "3. Nome da Fase", "tempo": "X min", "descricao": "Descrição detalhada e contextualizada"}}
  ],
  "evaluation": {{
    "tipo": "Tipo de avaliação",
    "criterios": ["critério 1", "critério 2", "critério 3"]
  }},
  "inclusion": {{
    "estrategias": ["estratégia 1", "estratégia 2", "estratégia 3"]
  }},
  "extension": "Atividade de extensão ou pesquisa",
  "pedagogical_notes": "Orientações pedagógicas específicas para o professor"
}}

IMPORTANTE: Retorne APENAS o JSON, sem texto adicional, sem markdown, sem comentários."""
    return prompt


def _parse_ollama_plan_json(raw: str, skills_data: List[dict], target_grade: str,
                             duration: str, methodology: str) -> dict:
    """Tenta extrair JSON válido da resposta do Ollama."""
    # Limpar marcadores de código
    text = raw.strip()
    for marker in ["```json", "```JSON", "```"]:
        text = text.replace(marker, "")
    text = text.strip()

    # Tentar parsear diretamente
    try:
        parsed = json.loads(text)
        return parsed
    except json.JSONDecodeError:
        pass

    # Tenta encontrar o bloco JSON via regex
    match = re.search(r'\{[\s\S]*\}', text)
    if match:
        try:
            parsed = json.loads(match.group())
            return parsed
        except json.JSONDecodeError:
            pass

    logger.warning("[Ollama] Não foi possível parsear o JSON da resposta. Usando fallback.")
    return {}


def _generate_pedagogical_lesson_plan(skills_data: List[dict], target_grade: str, duration: str,
                                       methodology: str, custom_instructions: str = "",
                                       rag_context: str = "") -> dict:
    """
    Motor Principal: tenta gerar via Ollama (gemma3:4b).
    Se o Ollama não estiver disponível, usa o gerador estruturado de fallback.
    """
    primary_skill = skills_data[0] if skills_data else {}
    component = primary_skill.get("componente") or primary_skill.get("area") or "Interdisciplinar"
    thematic_unit = primary_skill.get("unidade_tematica") or "Desenvolvimento Curricular"
    knowledge_obj = primary_skill.get("objeto_conhecimento") or "Conceitos Fundamentais"

    methodology_titles = {
        "metodologias_ativas": "Metodologias Ativas e Aprendizagem Colaborativa",
        "investigativa": "Ensino por Investigação e Resolução de Problemas",
        "gamificada_maker": "Abordagem Maker, Prática e Gamificação Educacional",
        "expositiva_dialogada": "Exposição Dialogada com Mediação e Prática Guiada"
    }
    method_name = methodology_titles.get(methodology, "Metodologia Ativa e Prática Guiada")

    # Extrai dados do Mapa de Foco (para contexto)
    reuna_goals, reuna_prereqs, reuna_tips = [], [], []
    for s in skills_data:
        if s.get("mapa_foco"):
            mf = s["mapa_foco"]
            if mf.get("objetivos_aprendizagem"):
                reuna_goals.append(mf["objetivos_aprendizagem"])
            if mf.get("conhecimento_previo"):
                reuna_prereqs.append(f"{s['codigo']}: requer {mf['conhecimento_previo']}")
            if mf.get("comentarios"):
                reuna_tips.append(mf["comentarios"])

    # === TENTATIVA VIA OLLAMA ===
    ai_generated = {}
    if _ollama_available():
        logger.info(f"[Ollama] Gerando plano com {OLLAMA_MODEL} para {[s.get('codigo') for s in skills_data]}")
        system_prompt = (
            "Você é um especialista em educação brasileira, BNCC e didática. "
            "Responda sempre em português do Brasil. "
            "Retorne APENAS JSON válido, sem nenhum texto adicional."
        )
        prompt = _build_lesson_plan_prompt(
            skills_data, target_grade, duration, methodology,
            custom_instructions, rag_context
        )
        raw_response = _call_ollama(prompt, system=system_prompt, temperature=0.72)
        if raw_response:
            ai_generated = _parse_ollama_plan_json(raw_response, skills_data, target_grade, duration, methodology)

    # === CONSTRUÇÃO DO PLANO FINAL ===
    # Prioriza dados do Ollama, preenche lacunas com fallback estruturado
    title = (
        ai_generated.get("title")
        or (f"{thematic_unit}: {knowledge_obj}" if thematic_unit and knowledge_obj else f"Plano de Aula: {component}")
    )
    if custom_instructions and len(custom_instructions) < 60 and not ai_generated.get("title"):
        title = f"{custom_instructions} — {title}"

    objectives = ai_generated.get("objectives") or [
        f"Compreender e aplicar o conceito de {knowledge_obj or thematic_unit} em situações contextualizadas.",
        f"Desenvolver a habilidade {primary_skill.get('codigo', '')} por meio de atividades práticas e reflexão crítica.",
        "Mobilizar o pensamento autônomo e a colaboração entre pares durante a resolução de desafios propostos."
    ]
    if reuna_goals and len(objectives) < 5:
        objectives.extend([g.replace("•", "").strip() for g in reuna_goals[0].split("\n") if g.strip()][:2])

    timeline = ai_generated.get("timeline") or [
        {"fase": "1. Acolhimento e Problematização Inicial", "tempo": "15 a 20 min",
         "descricao": f"Abertura com levantamento de conhecimentos prévios e questão disparadora: como o conceito de {knowledge_obj or 'tema'} se manifesta no cotidiano dos estudantes?"},
        {"fase": "2. Desenvolvimento e Atividade Prática", "tempo": "45 a 55 min",
         "descricao": f"Aplicação da metodologia ({method_name}). Os estudantes recebem desafios contextualizados para mobilização da habilidade {primary_skill.get('codigo', '')}."},
        {"fase": "3. Sistematização e Fechamento", "tempo": "20 a 25 min",
         "descricao": "Socialização das soluções, consolidação dos conceitos-chave e autoavaliação reflexiva da turma."}
    ]

    resources = ai_generated.get("resources") or [
        "Quadro, projetor multimídia ou cartazes ilustrativos",
        f"Materiais impressos com desafios contextualizados de {component}",
        "Caderno de registro do estudante"
    ]
    if any("CO" in s.get("codigo", "") for s in skills_data):
        resources.append("Dispositivos digitais ou kits de computação desplugada")

    evaluation = ai_generated.get("evaluation") or {
        "tipo": "Formativa, Contínua e Processual",
        "criterios": [
            f"Articulação dos conceitos de {knowledge_obj or 'tema'} nas atividades.",
            "Engajamento e cooperação no trabalho coletivo.",
            "Clareza no registro e justificativa das soluções."
        ]
    }

    inclusion = ai_generated.get("inclusion") or {
        "estrategias": [
            "Apoios visuais, esquemas gráficos e comandos verbais fragmentados.",
            "Pareamento pedagógico estratégico com colegas.",
            "Flexibilização do tempo e múltiplas formas de registro."
        ]
    }

    extension = (
        ai_generated.get("extension")
        or f"Pesquisa investigativa sobre como {knowledge_obj or 'este conteúdo'} está presente no cotidiano familiar ou comunitário."
    )

    pedagogical_notes = (
        ai_generated.get("pedagogical_notes")
        or (reuna_tips[0] if reuna_tips else "Estimular o protagonismo discente e valorizar os diferentes caminhos de raciocínio.")
    )

    ai_engine = f"ollama/{OLLAMA_MODEL}" if ai_generated else "fallback/static"
    logger.info(f"[EduPlan] Plano gerado via: {ai_engine}")

    return {
        "title": title,
        "tema_central": ai_generated.get("tema_central", f"{thematic_unit} — {knowledge_obj}"),
        "target_grade": target_grade,
        "component": component,
        "duration": duration,
        "methodology": method_name,
        "skills": skills_data,
        "objectives": objectives,
        "prerequisites": ai_generated.get("prerequisites") or reuna_prereqs or [f"Revisão diagnóstica de {component}."],
        "resources": resources,
        "timeline": timeline,
        "evaluation": evaluation,
        "inclusion": inclusion,
        "extension": extension,
        "pedagogical_notes": pedagogical_notes,
        "_ai_engine": ai_engine,
    }


@app.get("/api/ai/status")
def ai_status():
    """Verifica o status do motor de IA (Ollama) e retorna os modelos disponíveis."""
    available = _ollama_available()
    try:
        req = urllib.request.Request(f"{OLLAMA_BASE_URL}/api/tags", method="GET")
        with urllib.request.urlopen(req, timeout=5) as r:
            data = json.loads(r.read().decode())
            models = [{"name": m["name"], "size": m.get("details", {}).get("parameter_size", "?")}
                      for m in data.get("models", [])]
    except Exception:
        models = []
    return {
        "ollama_available": available,
        "model": OLLAMA_MODEL,
        "ollama_url": OLLAMA_BASE_URL,
        "models_installed": models,
        "status": "ready" if available else "unavailable"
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
                    content_text += page.extract_text() + "\n"
            else:
                content_text = "PyPDF2 não instalado. Arquivo: " + file.filename
        else:
            content_text = content_bytes.decode("utf-8", errors="ignore")
        rag_documents[doc_id] = {
            "filename": file.filename,
            "text": content_text[:8000]
        }
        return {"status": "success", "doc_id": doc_id, "filename": file.filename, "chars": len(content_text)}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.post("/api/ai/generate-lesson-plan")
def generate_ai_lesson_plan(req: GeneratePlanRequest):
    """Endpoint que orquestra a geração via Ollama (gemma3:4b) com fallback estruturado."""
    if not req.skill_codes:
        raise HTTPException(status_code=400, detail="Selecione ao menos uma habilidade para gerar o plano.")

    skills_data = []
    for cod in req.skill_codes:
        rec = REGISTROS.get(cod.strip().upper())
        if rec:
            skills_data.append(rec)

    if not skills_data:
        raise HTTPException(status_code=404, detail="Habilidades selecionadas não foram encontradas.")

    # Injeção RAG
    rag_context = ""
    doc_id = getattr(req, "document_id", None)
    if doc_id and doc_id in rag_documents:
        doc = rag_documents[doc_id]
        rag_context = f"[Documento: {doc['filename']}]\n{doc['text']}"

    plan = _generate_pedagogical_lesson_plan(
        skills_data=skills_data,
        target_grade=req.target_grade or "Ensino Fundamental",
        duration=req.duration or "2 aulas (100 min)",
        methodology=req.methodology or "metodologias_ativas",
        custom_instructions=req.custom_instructions or "",
        rag_context=rag_context
    )

    return {"status": "success", "plan": plan, "ai_engine": plan.get("_ai_engine", "unknown")}



@app.post("/api/ai/refine-lesson-plan")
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

@app.post("/api/plans")
def save_plan(plan_data: dict = Body(...)):
    plan_id = str(uuid.uuid4())
    new_plan = {
        "id": plan_id,
        "created_at": datetime.now().isoformat(),
        "data": plan_data
    }
    # Adicionando no começo da lista para os mais recentes aparecerem primeiro
    saved_plans.insert(0, new_plan)
    return {"status": "success", "id": plan_id}

# Monta os arquivos estáticos
app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")


@app.get("/")
def serve_index():
    return FileResponse(os.path.join(STATIC_DIR, "index.html"))


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="127.0.0.1", port=8000)
