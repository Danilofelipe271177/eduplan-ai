# -*- coding: utf-8 -*-
"""QA amostral do Mapa de Foco — Agente 4 (QA & Attribution).

Sorteia 60 habilidades com seed fixa e verifica o contrato editorial de cada
texto (objetivos e comentários), independentemente da fonte:

  lote 1  - 20 com fonte=reuna                 (textos do Mapa de Foco Reúna)
  lote 2  - 20 com fonte=eduplan_complementar  (textos gerados pelo projeto)
  lote 3  - 20 RN: EF01CO08RN, RN-GEO-08 e RN-HIST-08 (obrigatórios) + 17
            complementares regionais estratificados (LP, MAT, História, Arte,
            Ensino Médio)

Checagens por registro:
  C1 objetivos startswith '•'
  C2 objetivos com 3 a 6 linhas (não vazias)
  C3 comentários com mais de 100 caracteres
  C4 comentários sem marcadores de placeholder
     (None | undefined | lorem | placeholder — como palavras inteiras)
  C5 comentários citam a etapa OU o componente da habilidade

Classificação das falhas:
  BLOQUEANTE - texto com fonte=eduplan_complementar (gerado pelo projeto);
               defeito real, exige correção no gerador/dados.
  PRESERVADO - texto com fonte=reuna, preservado sem alteração por obrigação
               de atribuição (Instituto Reúna); reportado como desvio conhecido
               do material de origem, nunca alterado por este projeto.

Código de saída:
  0  nenhuma falha BLOQUEANTE
  1  ao menos uma falha BLOQUEANTE (ou qualquer falha com --strict)

Uso:
  python scripts/qa_sample_mapa_foco.py [--seed 20260928] [--strict] [--full]
"""
import argparse
import io
import json
import random
import re
import sys
import unicodedata

ROOT = __import__("os").path.dirname(__import__("os").path.dirname(
    __import__("os").path.abspath(__file__)))
CANONICAL = __import__("os").path.join(ROOT, "app", "static", "bncc_all_skills.json")
RN_INEDITAS = __import__("os").path.join(ROOT, "bncc_mcp", "data",
                                         "diretrizes_rn_ineditas.json")

SEED_PADRAO = 20260928
N_POR_LOTE = 20
PLACEHOLDER = re.compile(r"\b(?:none|undefined|lorem(?:\s+ipsum)?|placeholder)s?\b",
                         re.IGNORECASE)

OBRIGATORIOS_RN = ("EF01CO08RN", "RN-GEO-08", "RN-HIST-08")

# Estratos do lote RN: (rótulo, predicado, cota)
ESTRATOS_RN = (
    ("RN Língua Portuguesa", lambda r: r.get("componente") == "Língua Portuguesa", 4),
    ("RN Matemática", lambda r: r.get("componente") == "Matemática", 4),
    ("RN História", lambda r: r.get("componente") == "História", 3),
    ("RN Arte", lambda r: r.get("componente") == "Arte", 3),
    ("RN Ensino Médio", lambda r: r.get("etapa") == "Ensino Médio", 3),
)

CHECAGENS = ("C1•", "C2 linhas", "C3 >100", "C4 placeholder", "C5 cita etapa/comp")


# ----------------------------------------------------------------------------
# Carga e utilidades
# ----------------------------------------------------------------------------

def _load(path):
    with open(path, "r", encoding="utf-8") as f:
        data = json.load(f)
    if isinstance(data, list):
        return data
    return data.get("habilidades", data.get("registros", []))


def _norm(s):
    s = unicodedata.normalize("NFD", str(s or "").lower())
    s = "".join(c for c in s if unicodedata.category(c) != "Mn")
    return " ".join(s.split())


def _mf(skill):
    mf = skill.get("mapa_foco")
    return mf if isinstance(mf, dict) else {}


def _linhas(texto):
    return [linha.strip() for linha in str(texto or "").split("\n") if linha.strip()]


def _is_rn(skill):
    cod = str(skill.get("codigo") or "")
    return ("RN" in str(skill.get("origem") or "")
            or "RN" in str(skill.get("tag") or "")
            or cod.startswith("RN-")
            or cod.endswith("RN"))


# ----------------------------------------------------------------------------
# Checagens
# ----------------------------------------------------------------------------

def checar(skill):
    """Retorna (falhas, detalhes) — falhas é lista de códigos C1..C5."""
    mf = _mf(skill)
    obj = str(mf.get("objetivos_aprendizagem") or "")
    com = str(mf.get("comentarios") or "")
    falhas, det = [], {}

    linhas = _linhas(obj)
    if not obj.lstrip().startswith("•"):
        falhas.append("C1")
    if not 3 <= len(linhas) <= 6:
        falhas.append("C2")
        det["linhas"] = len(linhas)
    if len(com.strip()) <= 100:
        falhas.append("C3")
        det["com_chars"] = len(com.strip())
    ph = sorted({m.group(0).lower() for m in PLACEHOLDER.finditer(com)})
    if ph:
        falhas.append("C4")
        det["placeholder"] = ",".join(ph)
    alvo = (_norm(skill.get("etapa")), _norm(skill.get("componente") or skill.get("area")))
    com_n = _norm(com)
    if not any(a and a in com_n for a in alvo):
        falhas.append("C5")
        det["esperado"] = " / ".join(a for a in alvo if a)
    return falhas, det


# ----------------------------------------------------------------------------
# Amostragem
# ----------------------------------------------------------------------------

def sortear(regs, seed=SEED_PADRAO):
    rng = random.Random(seed)  # noqa: S311 -- amostragem de QA reproduzível por seed
    reuna = [s for s in regs if _mf(s).get("fonte") == "reuna"]
    compl = [s for s in regs if _mf(s).get("fonte") == "eduplan_complementar"]
    if len(reuna) < N_POR_LOTE or len(compl) < N_POR_LOTE:
        raise SystemExit("pools insuficientes: reuna=%d compl=%d" % (len(reuna), len(compl)))

    por_codigo = {str(s.get("codigo")): s for s in regs}
    usados, lote_rn = set(), []
    for cod in OBRIGATORIOS_RN:
        s = por_codigo.get(cod)
        if s is None:
            raise SystemExit("registro obrigatório ausente: %s" % cod)
        lote_rn.append(s)
        usados.add(cod)

    pool_rn = [s for s in regs if _is_rn(s) and str(s.get("codigo")) not in usados]
    for _rotulo, pred, cota in ESTRATOS_RN:
        elegiveis = [s for s in pool_rn
                     if pred(s) and str(s.get("codigo")) not in usados]
        rng.shuffle(elegiveis)
        for s in elegiveis[:cota]:
            lote_rn.append(s)
            usados.add(str(s.get("codigo")))
    resto = [s for s in pool_rn if str(s.get("codigo")) not in usados]
    rng.shuffle(resto)
    for s in resto[:N_POR_LOTE - len(lote_rn)]:
        lote_rn.append(s)
        usados.add(str(s.get("codigo")))

    amostra_reuna = rng.sample(reuna, N_POR_LOTE)
    amostra_compl = rng.sample(compl, N_POR_LOTE)
    return (
        ("reuna (Mapa de Foco)", amostra_reuna),
        ("eduplan_complementar (gerado)", amostra_compl),
        ("RN (regionais)", lote_rn),
    )


# ----------------------------------------------------------------------------
# Relatório
# ----------------------------------------------------------------------------

def executar(seed=SEED_PADRAO, full=False):
    regs = _load(CANONICAL)
    regs_rn = _load(RN_INEDITAS)
    assert len(regs) >= 1700, "canônico=%d" % len(regs)

    print("=" * 100)
    print("QA AMOSTRAL — Mapa de Foco | seed=%d | amostra=%d | base=%d (+%d rn_ineditas)"
          % (seed, N_POR_LOTE * 3, len(regs), len(regs_rn)))
    print("=" * 100)

    total_ok = total_falhas = 0
    bloqueantes, preservados, linhas_relatorio = [], [], []

    for rotulo, lote in sortear(regs, seed):
        print("\n### LOTE: %s (%d registros)" % (rotulo, len(lote)))
        print("-" * 100)
        print("%-14s %-24s %-22s %-16s %-6s %s"
              % ("codigo", "etapa", "componente", "fonte", "status", "falhas"))
        ok_lote = 0
        for s in sorted(lote, key=lambda x: str(x.get("codigo"))):
            falhas, det = checar(s)
            fonte = str(_mf(s).get("fonte") or "?")
            status = "OK" if not falhas else ("BLOQ" if fonte == "eduplan_complementar"
                                              else "PRESERV")
            if falhas:
                total_falhas += 1
                item = (fonte, s.get("codigo"), falhas, det)
                (bloqueantes if fonte == "eduplan_complementar" else preservados).append(item)
                detalhe = "; ".join("%s=%s" % (k, v) for k, v in det.items())
                linha = "%-14s %-24s %-22s %-16s %-6s %s %s" % (
                    s.get("codigo"), str(s.get("etapa"))[:24],
                    str(s.get("componente") or s.get("area"))[:22],
                    fonte[:16], status, ",".join(falhas), detalhe)
            else:
                ok_lote += 1
                total_ok += 1
                linha = "%-14s %-24s %-22s %-16s %-6s" % (
                    s.get("codigo"), str(s.get("etapa"))[:24],
                    str(s.get("componente") or s.get("area"))[:22], fonte[:16], status)
            if falhas or full:
                print(linha)
        print("lote OK: %d/%d" % (ok_lote, len(lote)))
        linhas_relatorio.append((rotulo, ok_lote, len(lote)))

    print("\n" + "=" * 100)
    print("RESUMO")
    print("=" * 100)
    for rotulo, ok, tot in linhas_relatorio:
        print("  %-34s %2d/%2d OK" % (rotulo, ok, tot))
    print("  %-34s %2d/%2d OK" % ("TOTAL AMOSTRA", total_ok, total_ok + total_falhas))
    print("  falhas BLOQUEANTES (fonte=eduplan_complementar): %d" % len(bloqueantes))
    print("  falhas PRESERVADAS (fonte=reuna, texto original): %d" % len(preservados))

    if bloqueantes:
        print("\nFALHAS BLOQUEANTES (geradas pelo projeto — exigem correção):")
        for fonte, cod, falhas, det in bloqueantes:
            print("  - %s: %s | %s | %s" % (cod, ",".join(falhas), det, fonte))
    if preservados:
        print("\nDESVIOS PRESERVADOS (textos Reúna originais, não alteráveis):")
        for _fonte, cod, falhas, det in preservados:
            print("  - %s: %s | %s" % (cod, ",".join(falhas), det))
        print("  (política: textos do Mapa de Foco Reúna são preservados sem")
        print("   alteração — ATTRIBUTION.md; nenhum texto foi modificado.)")

    return len(bloqueantes), len(preservados)


def main(argv=None):
    if sys.stdout.encoding and sys.stdout.encoding.lower() != "utf-8":
        sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")
    ap = argparse.ArgumentParser(description="QA amostral do Mapa de Foco (60 habilidades)")
    ap.add_argument("--seed", type=int, default=SEED_PADRAO)
    ap.add_argument("--strict", action="store_true",
                    help="código 1 também quando houver apenas falhas preservadas")
    ap.add_argument("--full", action="store_true", help="lista todos os 60 registros")
    args = ap.parse_args(argv)

    bloqueantes, preservados = executar(args.seed, args.full)
    if bloqueantes or (args.strict and preservados):
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
