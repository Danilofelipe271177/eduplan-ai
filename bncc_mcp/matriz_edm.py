# -*- coding: utf-8 -*-
"""Camada da Matriz EDM (MEC/SEB, dez/2026) para geração e exportação.

Fase 4 da adequação: quando a habilidade está nas 109 da matriz,
objetivos/avaliação usam a evidência esperada do descritor como
referência de "como observar" e as exportações ganham linha discreta
de alinhamento (objeto, eixo cognitivo, descritor). Complementos da
Resolução CNE/CEB nº 2/2025/guia EDM (sem código BNCC) entram como
sugestão transversal nomeada, com referência normativa — nunca como
habilidade. Fora das 109: nada é citado.

Tudo determinístico a partir do dado versionado (mesmo JSON do
frontend, gerado de data/matriz_edm_mec_2026.json): nenhuma chamada
extra de IA, quota de gerações pagas intacta.

Proibidos do documento: eixo cognitivo não é nível/escada,
complexidade não é proficiência, matriz não é currículo.
"""
from __future__ import annotations

import json
import re
from functools import lru_cache
from pathlib import Path
from typing import Any, Dict, List, Optional

FONTE_ROTULO = "Matriz EDM (MEC/SEB, dez/2026)"
_DESCRITOR_RE = re.compile(r"(?<![A-Z0-9])(?:AI|AF|EM)-[A-Z]{2}\d{2}(?![A-Z0-9])")


@lru_cache(maxsize=1)
def carregar_matriz() -> Dict[str, Any]:
    """Dado da camada (109 habilidades + complementos), ou {} se ausente."""
    candidatos = [
        Path(__file__).resolve().parent.parent / "app" / "static" / "matriz-edm-mec-2026.json",
        Path(__file__).resolve().parent.parent / "public" / "static" / "matriz-edm-mec-2026.json",
    ]
    for caminho in candidatos:
        try:
            dados = json.loads(caminho.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            continue
        if isinstance(dados, dict) and dados.get("habilidades"):
            return dados
    return {}


def _codigos_de(skills_data: Any) -> List[str]:
    codigos: List[str] = []
    for item in skills_data or []:
        bruto = item.get("codigo") if isinstance(item, dict) else item
        codigo = str(bruto or "").strip().upper()
        if codigo and codigo not in codigos:
            codigos.append(codigo)
    return codigos


def alinhamento_para_habilidades(
    skills_data: Any, dados: Optional[Dict[str, Any]] = None
) -> List[Dict[str, Any]]:
    """Alinhamento determinístico só das habilidades que estão nas 109.

    Cada entrada: código, etapa, células (objeto/eixo cognitivo),
    descritores com evidência esperada e até 2 complementos
    transversais da mesma etapa (sugestão nomeada, não habilidade).
    """
    fonte = dados if dados is not None else carregar_matriz()
    habilidades = (fonte or {}).get("habilidades") or {}
    complementos = (fonte or {}).get("complementos") or []
    alinhamento: List[Dict[str, Any]] = []
    for codigo in _codigos_de(skills_data):
        entrada = habilidades.get(codigo)
        if not entrada:
            continue
        transversais = [
            {
                "codigo": c.get("codigo"),
                "objeto": c.get("objeto"),
                "eixo_cognitivo": c.get("eixo_cognitivo"),
                "enunciado": c.get("enunciado"),
                "evidencia_esperada": c.get("evidencia_esperada"),
                "tipo": "complemento",
                "referencia_normativa": c.get("referencia_normativa"),
                "rotulo": "Sugestão transversal (complemento — não é habilidade BNCC)",
            }
            for c in complementos
            if c.get("etapa") == entrada.get("etapa")
        ][:2]
        alinhamento.append({
            "codigo": codigo,
            "etapa": entrada.get("etapa"),
            "celulas": entrada.get("celulas") or [],
            "descritores": entrada.get("descritores") or [],
            "complementos_transversais": transversais,
            "fonte": FONTE_ROTULO,
        })
    return alinhamento


def build_matriz_edm_block(skills_data: Any) -> str:
    """Bloco de prompt com a evidência esperada, só p/ habilidades nas 109.

    Vazio quando nenhuma habilidade selecionada está na matriz — plano
    fora da matriz não cita nada. Não aumenta chamadas: é texto a mais
    no mesmo prompt da geração já autorizada.
    """
    alinhamento = alinhamento_para_habilidades(skills_data)
    if not alinhamento:
        return ""
    linhas = [
        "ALINHAMENTO — MATRIZ DE COMPETÊNCIAS DIGITAIS E MIDIÁTICAS "
        "(MEC/SEB, dez/2026; recorte avaliativo sobre 109 habilidades de "
        "Computação, não currículo):",
        "Para as habilidades abaixo, use a evidência esperada do descritor "
        "como referência de COMO OBSERVAR a aprendizagem nos objetivos, nos "
        "critérios de sucesso e no instrumento avaliativo (ticket de saída). "
        "O eixo cognitivo é a operação predominante da célula — conversa com "
        "o Bloom escolhido, não é nível nem escada; complexidade do descritor "
        "não é proficiência do estudante. Cite código de descritor SOMENTE "
        "desta lista; qualquer outro será rejeitado pela validação automática.",
    ]
    for item in alinhamento:
        for celula in item["celulas"]:
            linhas.append(
                f"- [{item['codigo']}] objeto: {celula.get('objeto')} | "
                f"eixo cognitivo: {celula.get('eixo_cognitivo')} | "
                f"enunciado: {celula.get('enunciado')}"
            )
            if celula.get("referencia_normativa"):
                linhas.append(
                    f"  (enunciado {celula.get('tipo')} — referência: "
                    f"{celula.get('referencia_normativa')})"
                )
        for descritor in item["descritores"]:
            if not descritor.get("codigo"):
                continue
            linhas.append(
                f"  descritor {descritor['codigo']} "
                f"({descritor.get('eixo_cognitivo')}): "
                f"{descritor.get('descritor')} "
                f"O que se observa: {descritor.get('evidencia_esperada')}"
            )
        for comp in item["complementos_transversais"]:
            linhas.append(
                f"  {comp['rotulo']} [{comp['codigo']}] "
                f"({comp.get('referencia_normativa')}): {comp.get('enunciado')} "
                "Pode aparecer como sugestão transversal nomeada assim, com a "
                "referência — nunca como habilidade BNCC nem com código de "
                "habilidade."
            )
    return "\n".join(linhas)


def extract_descritor_codes(text: str) -> List[str]:
    """Códigos de descritor citados (AI-PA04 etc.), deduplicados."""
    encontrados: List[str] = []
    for codigo in _DESCRITOR_RE.findall(str(text or "").upper()):
        if codigo not in encontrados:
            encontrados.append(codigo)
    return sorted(encontrados)


def validate_descritores(
    plan: Dict[str, Any], skills_data: Any,
    dados: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    """Anti-invenção de descritor, igual à de código BNCC.

    Descritor citado precisa existir na camada E estar ligado a uma
    habilidade selecionada (ou ser complemento transversal da etapa
    dela). Inventado ou de outra habilidade reprova e é sinalizado.
    """
    import json as _json

    fonte = dados if dados is not None else carregar_matriz()
    alinhamento = alinhamento_para_habilidades(skills_data, fonte)
    autorizados = set()
    for item in alinhamento:
        for descritor in item["descritores"]:
            if descritor.get("codigo"):
                autorizados.add(str(descritor["codigo"]).upper())
        for comp in item["complementos_transversais"]:
            if comp.get("codigo"):
                autorizados.add(str(comp["codigo"]).upper())
    existentes = set()
    for entrada in ((fonte or {}).get("habilidades") or {}).values():
        for descritor in entrada.get("descritores") or []:
            if descritor.get("codigo"):
                existentes.add(str(descritor["codigo"]).upper())
    for comp in (fonte or {}).get("complementos") or []:
        if comp.get("codigo"):
            existentes.add(str(comp["codigo"]).upper())

    _EXCLUDED = {
        "skills", "habilidades", "_alignment_report", "_source_guard",
        "_alignment_warnings", "_missing_skills", "alinhamento_matriz_edm",
    }
    narrative = {k: v for k, v in (plan or {}).items() if k not in _EXCLUDED}
    citados = extract_descritor_codes(
        _json.dumps(narrative, ensure_ascii=False) if narrative else ""
    )
    inventados = [c for c in citados if c not in existentes]
    nao_autorizados = [c for c in citados if c in existentes and c not in autorizados]
    warnings = [
        f"Descritor {c} NÃO existe na Matriz EDM (MEC/SEB, dez/2026) e foi "
        "sinalizado. Não cite descritor fora da lista do alinhamento."
        for c in inventados
    ] + [
        f"Descritor {c} existe na Matriz EDM, mas não está ligado às "
        "habilidades selecionadas deste plano. Confirme se a citação foi "
        "intencional."
        for c in nao_autorizados
    ]
    return {
        "descritores_citados": citados,
        "descritores_autorizados": sorted(autorizados),
        "descritores_inventados": inventados,
        "descritores_nao_autorizados": nao_autorizados,
        "warnings": warnings,
        "aprovado": not inventados and not nao_autorizados,
    }


def linhas_alinhamento_exportacao(
    skills_data: Any, dados: Optional[Dict[str, Any]] = None
) -> List[str]:
    """Linhas discretas de alinhamento p/ A4/PDF/DOCX (recalculadas da
    camada, nunca confiando em campo salvo do plano). Vazio fora das 109."""
    linhas: List[str] = []
    for item in alinhamento_para_habilidades(skills_data, dados):
        objetos = []
        eixos = []
        for celula in item["celulas"]:
            if celula.get("objeto") and celula["objeto"] not in objetos:
                objetos.append(celula["objeto"])
            if celula.get("eixo_cognitivo") and celula["eixo_cognitivo"] not in eixos:
                eixos.append(celula["eixo_cognitivo"])
        descritores = [d for d in item["descritores"] if d.get("codigo")]
        codigos_desc = ", ".join(d["codigo"] for d in descritores)
        linha = (
            f"{item['codigo']} — objeto: {'; '.join(objetos)} · "
            f"eixo cognitivo: {', '.join(eixos)}"
        )
        if codigos_desc:
            linha += f" · descritor(es): {codigos_desc}"
        linhas.append(linha)
        for descritor in descritores:
            if descritor.get("evidencia_esperada"):
                linhas.append(
                    f"O que se observa ({descritor['codigo']}): "
                    f"{descritor['evidencia_esperada']}"
                )
        for comp in item["complementos_transversais"]:
            linhas.append(
                f"{comp['rotulo']} [{comp['codigo']}] "
                f"({comp.get('referencia_normativa')}): {comp.get('enunciado')}"
            )
    if linhas:
        linhas.insert(
            0,
            "Alinhamento — Matriz de Competências Digitais e Midiáticas "
            "(MEC/SEB, dez/2026; recorte avaliativo, não currículo; eixo "
            "cognitivo é operação predominante, não nível):",
        )
    return linhas
